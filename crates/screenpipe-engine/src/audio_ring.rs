//! Optional rolling buffer for new audio recordings. Existing archives and text remain separate.
use crate::{
    retention::{self, RetentionMode},
    server::AppState,
    storage,
};
use axum::{extract::State, http::StatusCode, Json};
use chrono::{DateTime, Utc};
use screenpipe_db::{
    audio_media::{AudioWriteIntent, AUDIO_MEDIA_MUTATION},
    DatabaseManager,
};
use serde::Deserialize;
use serde_json::{json, Value};
use sqlx::Row;
use std::{
    path::{Component, Path, PathBuf},
    sync::Arc,
    time::Duration,
};

type ApiError = (StatusCode, Json<Value>);
fn error(code: StatusCode, message: &str) -> ApiError {
    (code, Json(json!({"error":message})))
}

/// Resolve through existing parents, never following a file symlink or leaving data/.
fn safe_audio_path(root: &Path, input: &str) -> anyhow::Result<PathBuf> {
    let data = root.join("data").canonicalize()?;
    let path = Path::new(input);
    anyhow::ensure!(
        path.is_absolute() && !path.components().any(|c| matches!(c, Component::ParentDir)),
        "audio path outside capture storage"
    );
    anyhow::ensure!(
        matches!(
            path.extension().and_then(|v| v.to_str()),
            Some("mp4" | "m4a" | "wav" | "aac" | "mp3" | "flac")
        ),
        "not a supported audio path"
    );
    if let Ok(metadata) = std::fs::symlink_metadata(path) {
        anyhow::ensure!(
            metadata.is_file() && !metadata.file_type().is_symlink(),
            "audio path is not a regular file"
        );
    }
    let mut ancestor = path
        .parent()
        .ok_or_else(|| anyhow::anyhow!("audio path has no parent"))?;
    let mut missing = Vec::new();
    while !ancestor.exists() {
        missing.push(
            ancestor
                .file_name()
                .ok_or_else(|| anyhow::anyhow!("audio parent unavailable"))?
                .to_os_string(),
        );
        ancestor = ancestor
            .parent()
            .ok_or_else(|| anyhow::anyhow!("audio parent unavailable"))?;
    }
    let mut normalized = ancestor.canonicalize()?;
    anyhow::ensure!(
        normalized.starts_with(&data),
        "audio path outside capture storage"
    );
    for part in missing.iter().rev() {
        normalized.push(part);
    }
    normalized.push(
        path.file_name()
            .ok_or_else(|| anyhow::anyhow!("audio filename unavailable"))?,
    );
    Ok(normalized)
}

pub async fn status(State(state): State<Arc<AppState>>) -> Result<Json<Value>, ApiError> {
    let mut value = status_for_db(&state.db).await.map_err(|_| {
        error(
            StatusCode::SERVICE_UNAVAILABLE,
            "Audio buffer status unavailable",
        )
    })?;
    let text = retention::retention_status(State(state))
        .await
        .ok()
        .map(|v| v.0);
    value["text_retention"] = json!(text);
    Ok(Json(value))
}
// Status clients need a warning, never the stored diagnostic string.
pub(crate) async fn cleanup_blocked(db: &DatabaseManager) -> Option<bool> {
    sqlx::query_scalar("SELECT last_error IS NOT NULL FROM audio_ring_policy WHERE id=1")
        .fetch_one(&db.pool)
        .await
        .ok()
}

pub async fn status_for_db(db: &DatabaseManager) -> anyhow::Result<Value> {
    let policy =
        sqlx::query("SELECT enabled,last_run,last_error FROM audio_ring_policy WHERE id=1")
            .fetch_one(&db.pool)
            .await?;
    let queued: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM audio_media_delete_jobs")
        .fetch_one(&db.pool)
        .await?;
    let failed: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM audio_media_delete_jobs WHERE last_error IS NOT NULL",
    )
    .fetch_one(&db.pool)
    .await?;
    let recovery_errors: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM audio_recovery_issues")
        .fetch_one(&db.pool)
        .await?;
    let protected: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM audio_chunks WHERE audio_ring_error IS NOT NULL AND evicted_at IS NULL").fetch_one(&db.pool).await?;
    let active: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM audio_chunks WHERE audio_ring_managed=1 AND evicted_at IS NULL",
    )
    .fetch_one(&db.pool)
    .await?;
    let expired: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM audio_chunks WHERE media_eviction_reason='audio_ring'",
    )
    .fetch_one(&db.pool)
    .await?;
    let gaps: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM audio_chunks WHERE media_eviction_reason='audio_ring' AND transcription_failure_reason='audio_expired_before_transcription'").fetch_one(&db.pool).await?;
    Ok(
        json!({"enabled":policy.try_get::<i64,_>("enabled")?!=0,"minutes":60,"scope":"recordings captured while enabled; existing archive is retained","boundary":"complete chunks; approximately 60 minutes plus one capture chunk and the cleanup interval","cleanup_interval_seconds":10,"last_run":policy.try_get::<Option<String>,_>("last_run")?,"last_error":policy.try_get::<Option<String>,_>("last_error")?,"pending_file_deletions":queued,"blocked_journals":recovery_errors,"protected_chunks":protected,"failed_file_deletions":failed,"retained_buffer_chunks":active,"expired_chunks":expired,"expired_before_transcription":gaps}),
    )
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Configure {
    pub enabled: bool,
}
// The local edition blocks the general retention endpoint. A saved policy
// can still conflict with a new buffer request even when no task is active.
async fn saved_text_conflict(root: &Path) -> anyhow::Result<bool> {
    let path = root.join("screenpipeos-retention.json");
    let meta = match tokio::fs::symlink_metadata(&path).await {
        Ok(meta) => meta,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(false),
        Err(e) => return Err(e.into()),
    };
    anyhow::ensure!(meta.is_file() && meta.len() <= 16384, "Invalid retention settings");
    let policy: retention::RetentionConfig = serde_json::from_slice(&tokio::fs::read(path).await?)?;
    Ok(policy.enabled && policy.mode == RetentionMode::All)
}

pub async fn configure(
    State(state): State<Arc<AppState>>,
    Json(body): Json<Configure>,
) -> Result<Json<Value>, ApiError> {
    let _guard = AUDIO_MEDIA_MUTATION.lock().await;
    storage::validate_capture_directory(&state.screenpipe_dir).map_err(|_| {
        error(
            StatusCode::SERVICE_UNAVAILABLE,
            "Reconnect the configured capture drive",
        )
    })?;
    let text_policy = retention::retention_status(State(state.clone()))
        .await
        .map_err(|_| {
            error(
                StatusCode::SERVICE_UNAVAILABLE,
                "Text retention status unavailable",
            )
        })?
        .0;
    if body.enabled && text_policy.enabled && text_policy.mode == RetentionMode::All {
        return Err(error(StatusCode::CONFLICT,"Finite deletion of transcript history is enabled. Choose a compatible text-retention policy before enabling the audio-only buffer."));
    }
    if body.enabled && saved_text_conflict(&state.screenpipe_dir).await.map_err(|_| {
        error(StatusCode::SERVICE_UNAVAILABLE, "Cannot verify saved retention settings")
    })? {
        return Err(error(StatusCode::CONFLICT, "Saved transcript deletion settings conflict with the audio buffer. Review retention settings before enabling it."));
    }
    state.db.set_audio_ring(body.enabled).await.map_err(|_| {
        error(
            StatusCode::SERVICE_UNAVAILABLE,
            "Audio buffer setting could not be saved",
        )
    })?;
    Ok(Json(
        json!({"enabled":body.enabled,"minutes":60,"existing_archive_retained":true}),
    ))
}

#[derive(Default, Debug)]
pub struct Report {
    pub expired: usize,
    pub deleted: usize,
    pub recovered: usize,
    pub errors: usize,
}
/// One bounded pass; public for disposable integration tests. No UI dependency.
pub async fn run_once(
    db: &DatabaseManager,
    root: &Path,
    now: DateTime<Utc>,
) -> anyhow::Result<Report> {
    storage::validate_capture_directory(root)?;
    let _guard = AUDIO_MEDIA_MUTATION.lock().await;
    let mut report = Report::default();
    // Persistent keyset across journal filenames: an invalid first page cannot starve later writes.
    // Keep only one page in memory, even when a long outage left many journal entries.
    let cursor: String =
        sqlx::query_scalar("SELECT journal_after FROM audio_ring_policy WHERE id=1")
            .fetch_one(&db.pool)
            .await?;
    let mut page = std::collections::BTreeSet::new();
    let directory = root.join("data/audio-write-intents");
    // Block redirected journal reads without skipping independent expiry work.
    let scan = async {
        let path = screenpipe_db::audio_media::journal_directory(&root.join("data"))?;
        let mut entries = tokio::fs::read_dir(path).await?;
        while let Some(entry) = entries.next_entry().await? {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.ends_with(".json") && name > cursor {
                page.insert(name);
                if page.len() > 100 {
                    page.pop_last();
                }
            }
        }
        Ok::<(), std::io::Error>(())
    }.await;
    if let Err(error) = scan {
        page.clear();
        if error.kind() != std::io::ErrorKind::NotFound {
            report.errors += 1;
        }
    }
    let next_cursor = if page.len() < 100 {
        String::new()
    } else {
        page.last().cloned().unwrap_or_default()
    };
    for name in page {
        let journal = directory.join(&name);
        let result: anyhow::Result<bool> = async {
            let metadata = tokio::fs::symlink_metadata(&journal).await?;
            anyhow::ensure!(
                metadata.is_file() && metadata.len() <= 16384,
                "invalid journal file"
            );
            let intent: AudioWriteIntent =
                serde_json::from_slice(&tokio::fs::read(&journal).await?)?;
            anyhow::ensure!(
                intent.valid() && name == format!("{}.json", intent.id),
                "invalid journal identity"
            );
            safe_audio_path(root, &intent.file_path)?;
            if intent.active_writer() {
                return Ok(false);
            }
            match db.register_audio_write(&intent).await {
                Ok(_) => {}
                Err(sqlx::Error::RowNotFound) => db.retire_deleted_audio_intent(&intent).await?,
                Err(e) => return Err(e.into()),
            }
            tokio::fs::remove_file(&journal).await?;
            Ok(true)
        }
        .await;
        match result {
            Ok(recovered) => {
                report.recovered += usize::from(recovered);
                sqlx::query("DELETE FROM audio_recovery_issues WHERE journal_name=?")
                    .bind(&name)
                    .execute(&db.pool)
                    .await?;
            }
            Err(_) => {
                report.errors += 1;
                sqlx::query("INSERT INTO audio_recovery_issues(journal_name,last_error) VALUES(?,'Audio journal recovery blocked; original journal retained') ON CONFLICT(journal_name) DO UPDATE SET last_error=excluded.last_error")
                    .bind(&name).execute(&db.pool).await?;
            }
        }
    }
    sqlx::query("UPDATE audio_ring_policy SET journal_after=? WHERE id=1")
        .bind(next_cursor)
        .execute(&db.pool)
        .await?;
    if db.audio_ring_enabled().await? {
        let rows = sqlx::query("SELECT id,file_path FROM audio_chunks WHERE audio_ring_managed=1 AND evicted_at IS NULL AND file_path!=''
            AND julianday(timestamp)+media_duration_secs/86400.0 <= julianday(?1)-60.0/1440.0
            AND (audio_ring_retry_at IS NULL OR julianday(audio_ring_retry_at)<=julianday(?1))
            ORDER BY (audio_ring_retry_at IS NOT NULL),julianday(timestamp)+media_duration_secs/86400.0,id LIMIT 100").bind(now).fetch_all(&db.pool).await?;
        for row in rows {
            let id: i64 = row.try_get("id")?;
            let path: String = row.try_get("file_path")?;
            let video: i64 =
                sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM video_chunks WHERE file_path=?)")
                    .bind(&path)
                    .fetch_one(&db.pool)
                    .await?;
            let expired = if safe_audio_path(root, &path).is_err() || video != 0 {
                Err(sqlx::Error::Protocol("protected audio path".into()))
            } else {
                db.expire_ring_chunk(id, &path, now).await
            };
            match expired {
                Ok(true) => report.expired += 1,
                Ok(false) => {}
                Err(_) => {
                    report.errors += 1;
                    sqlx::query("UPDATE audio_chunks SET audio_ring_retry_at=?, audio_ring_error='Audio path is protected or unavailable' WHERE id=?")
                        .bind(now + chrono::Duration::seconds(60)).bind(id).execute(&db.pool).await?;
                }
            }
        }
    }
    // Queue survives restarts and disabling future expiry. It also handles merged archive files.
    let jobs = sqlx::query(
        "SELECT id,file_path,file_fingerprint FROM audio_media_delete_jobs ORDER BY attempts,id LIMIT 100",
    )
    .fetch_all(&db.pool)
    .await?;
    for job in jobs {
        let id: i64 = job.try_get("id")?;
        let path: String = job.try_get("file_path")?;
        let active:i64=sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM audio_chunks WHERE file_path=?1 AND evicted_at IS NULL UNION ALL SELECT 1 FROM video_chunks WHERE file_path=?1)").bind(&path).fetch_one(&db.pool).await?;
        let expected: String = job.try_get("file_fingerprint")?;
        let identity = screenpipe_db::audio_media::file_fingerprint(Path::new(&path));
        let changed = identity
            .as_ref()
            .map(|v| v != "absent" && v != &expected)
            .unwrap_or(true);
        let result = if changed {
            Err(anyhow::anyhow!(
                "audio path was replaced; protecting current file"
            ))
        } else if active != 0 {
            Err(anyhow::anyhow!("file still referenced"))
        } else {
            match safe_audio_path(root, &path) {
                Ok(safe) => match tokio::fs::remove_file(safe).await {
                    Ok(()) => Ok(()),
                    Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
                    Err(e) => Err(e.into()),
                },
                Err(e) => Err(e),
            }
        };
        if result.is_ok() {
            sqlx::query("DELETE FROM audio_media_delete_jobs WHERE id=?")
                .bind(id)
                .execute(&db.pool)
                .await?;
            report.deleted += 1;
        } else {
            sqlx::query("UPDATE audio_media_delete_jobs SET attempts=attempts+1,last_error='File cleanup failed or path is protected' WHERE id=?").bind(id).execute(&db.pool).await?;
            report.errors += 1;
        }
    }
    let blocked: i64 = sqlx::query_scalar("SELECT (SELECT COUNT(*) FROM audio_recovery_issues)+(SELECT COUNT(*) FROM audio_chunks WHERE audio_ring_error IS NOT NULL AND evicted_at IS NULL)+(SELECT COUNT(*) FROM audio_media_delete_jobs WHERE last_error IS NOT NULL)").fetch_one(&db.pool).await?;
    sqlx::query("UPDATE audio_ring_policy SET last_run=?,last_error=? WHERE id=1")
        .bind(now)
        .bind(if report.errors > 0 || blocked > 0 {
            Some("Some audio cleanup or recovery work is blocked; retained files were protected")
        } else {
            None
        })
        .execute(&db.pool)
        .await?;
    Ok(report)
}

pub struct Worker(tokio::task::JoinHandle<()>);
impl Drop for Worker {
    fn drop(&mut self) {
        self.0.abort();
    }
}

pub fn start(state: Arc<AppState>) -> Worker {
    Worker(tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_secs(10));
        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            interval.tick().await;
            if run_once(&state.db, &state.screenpipe_dir, Utc::now())
                .await
                .is_err()
            {
                let _=sqlx::query("UPDATE audio_ring_policy SET last_error='Audio storage work unavailable; check the capture drive' WHERE id=1").execute(&state.db.pool).await;
            }
        }
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use screenpipe_db::audio_media::{write_intent, AudioWriteIntent};
    fn now() -> DateTime<Utc> {
        DateTime::parse_from_rfc3339("2026-12-03T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc)
    }
    async fn setup() -> (tempfile::TempDir, PathBuf, Arc<DatabaseManager>) {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("capture");
        std::fs::create_dir_all(root.join("data")).unwrap();
        let db = Arc::new(
            DatabaseManager::new(root.join("db.sqlite").to_str().unwrap(), Default::default())
                .await
                .unwrap(),
        );
        (temp, root, db)
    }
    async fn enable(db: &DatabaseManager) {
        db.set_audio_ring(true).await.unwrap();
        sqlx::query("UPDATE audio_ring_events SET changed_at='2023-01-01T00:00:00Z'")
            .execute(&db.pool)
            .await
            .unwrap();
    }
    async fn audio(
        db: &DatabaseManager,
        root: &Path,
        name: &str,
        age: i64,
        ready: bool,
    ) -> (i64, AudioWriteIntent) {
        let path = root.join("data").join(name);
        std::fs::write(&path, b"disposable raw audio bytes").unwrap();
        let mut intent = AudioWriteIntent::new(
            path.to_string_lossy().into_owned(),
            now() - chrono::Duration::seconds(age),
            30.0,
        );
        intent.ready = ready;
        let id = db.register_audio_write(&intent).await.unwrap();
        (id, intent)
    }
    async fn transcript(db: &DatabaseManager, id: i64, text: &str) {
        sqlx::query("INSERT INTO audio_transcriptions(audio_chunk_id,offset_index,timestamp,transcription,device) SELECT id,0,timestamp,?,'fixture' FROM audio_chunks WHERE id=?").bind(text).bind(id).execute(&db.pool).await.unwrap();
        sqlx::query("UPDATE audio_chunks SET transcription_status='transcribed' WHERE id=?")
            .bind(id)
            .execute(&db.pool)
            .await
            .unwrap();
    }
    async fn texts(db: &DatabaseManager) -> Vec<(i64, String)> {
        sqlx::query_as("SELECT id,transcription FROM audio_transcriptions ORDER BY id")
            .fetch_all(&db.pool)
            .await
            .unwrap()
    }
    #[tokio::test]
    async fn default_off_and_complete_chunk_expiry_preserve_text_and_existing_archive() {
        let (_temp, root, db) = setup().await;
        let (_, archive) = audio(&db, &root, "archive.wav", 7200, true).await;
        assert!(!db.audio_ring_enabled().await.unwrap());
        run_once(&db, &root, now()).await.unwrap();
        assert!(Path::new(&archive.file_path).exists());
        enable(&db).await;
        let (old, a) = audio(&db, &root, "old.wav", 3630, true).await;
        transcript(&db, old, "exact retained evidence").await;
        let (pending, p) = audio(&db, &root, "pending.wav", 4000, true).await;
        let (_, boundary) = audio(&db, &root, "boundary.wav", 3629, true).await;
        let before = texts(&db).await;
        let report = run_once(&db, &root, now()).await.unwrap();
        assert_eq!(report.expired, 2);
        assert_eq!(report.deleted, 2);
        assert!(!Path::new(&a.file_path).exists());
        assert!(!Path::new(&p.file_path).exists());
        assert!(Path::new(&boundary.file_path).exists());
        assert!(Path::new(&archive.file_path).exists());
        assert_eq!(texts(&db).await, before);
        assert_eq!(
            db.get_or_insert_audio_chunk(&p.file_path, Some(p.timestamp))
                .await
                .unwrap(),
            pending
        );
        let status = status_for_db(&db).await.unwrap();
        assert_eq!(status["expired_before_transcription"], 1);
        let page = screenpipe_db::history::page(&db.pool, Default::default(), None, 100)
            .await
            .unwrap();
        assert_eq!(page.items[0].text, "exact retained evidence");
        assert_eq!(run_once(&db, &root, now()).await.unwrap().deleted, 0);
    }
    #[tokio::test]
    async fn missing_legacy_identity_blocks_cleanup_across_retry_delay() {
        let (_temp, root, db) = setup().await;
        enable(&db).await;
        assert_eq!(cleanup_blocked(&db).await, Some(false));
        let (id, intent) = audio(&db, &root, "legacy.wav", 4000, true).await;
        transcript(&db, id, "legacy fixture").await;
        let before = texts(&db).await;
        sqlx::query("UPDATE audio_chunks SET audio_file_fingerprint=NULL WHERE id=?")
            .bind(id).execute(&db.pool).await.unwrap();
        let report = run_once(&db, &root, now()).await.unwrap();
        assert_eq!((report.expired, report.deleted, report.errors), (0, 0, 1));
        assert!(db.retire_merged_audio(&[id]).await.is_err());
        run_once(&db, &root, now() + chrono::Duration::seconds(10)).await.unwrap();
        assert_eq!(cleanup_blocked(&db).await, Some(true));
        assert_eq!(status_for_db(&db).await.unwrap()["protected_chunks"], 1);
        assert_eq!(texts(&db).await, before);
        assert!(Path::new(&intent.file_path).exists());
        db.delete_audio_chunk(id).await.unwrap();
        let report = run_once(&db, &root, now()).await.unwrap();
        assert_eq!((report.deleted, report.errors), (0, 1));
        assert_eq!(cleanup_blocked(&db).await, Some(true));
        assert!(Path::new(&intent.file_path).exists());
    }

    #[tokio::test]
    async fn restored_audio_requires_verified_identity_before_expiry_or_merge() {
        let (temp, root, db) = setup().await;
        enable(&db).await;
        let (id, intent) = audio(&db, &root, "restored.wav", 4000, true).await;
        transcript(&db, id, "retain this transcript").await;
        let before = texts(&db).await;
        let original = temp.path().join("original.wav");
        let copy = Path::new(&intent.file_path);
        std::fs::rename(copy, &original).unwrap();
        std::fs::copy(&original, copy).unwrap();
        let result = run_once(&db, &root, now()).await.unwrap();
        assert_eq!((result.expired, result.deleted, result.errors), (0, 0, 1));
        assert!(db.retire_merged_audio(&[id]).await.is_err());
        assert!(db.audio_media_publishable(id, &intent.file_path).await.unwrap());
        assert_eq!(texts(&db).await, before);
        assert_eq!(std::fs::read(&original).unwrap(), std::fs::read(copy).unwrap());

        // Simulate the verified relocation transaction after comparing the two files.
        let identity = screenpipe_db::audio_media::file_fingerprint(copy).unwrap();
        sqlx::query("UPDATE audio_chunks SET audio_file_fingerprint=? WHERE id=?")
            .bind(identity).bind(id).execute(&db.pool).await.unwrap();
        let later = now() + chrono::Duration::seconds(61);
        let result = run_once(&db, &root, later).await.unwrap();
        assert_eq!((result.expired, result.deleted, result.errors), (1, 1, 0));
        assert!(!copy.exists());
        assert_eq!(std::fs::read(original).unwrap(), b"disposable raw audio bytes");
        assert_eq!(texts(&db).await, before);
    }

    #[tokio::test]
    async fn explicit_deletion_after_restore_protects_unverified_copy() {
        let (temp, root, db) = setup().await;
        let (id, intent) = audio(&db, &root, "copy.wav", 5, true).await;
        let copy = Path::new(&intent.file_path);
        let original = temp.path().join("source.wav");
        std::fs::rename(copy, &original).unwrap();
        std::fs::copy(&original, copy).unwrap();
        db.delete_audio_chunk(id).await.unwrap();
        let result = run_once(&db, &root, now()).await.unwrap();
        assert_eq!((result.deleted, result.errors), (0, 1));
        assert_eq!(std::fs::read(original).unwrap(), std::fs::read(copy).unwrap());
    }

    #[tokio::test]
    async fn deletion_queue_survives_obstruction_and_restart_and_preserves_replaced_files() {
        let (_temp, root, db) = setup().await;
        enable(&db).await;
        let (id, intent) = audio(&db, &root, "retry.wav", 4000, true).await;
        transcript(&db, id, "keep after retry").await;
        {
            let _lock = AUDIO_MEDIA_MUTATION.lock().await;
            assert!(db
                .expire_ring_chunk(id, &intent.file_path, now())
                .await
                .unwrap());
        }
        let backup = root.join("data/retry-backup.wav");
        std::fs::rename(&intent.file_path, &backup).unwrap();
        std::fs::create_dir(&intent.file_path).unwrap();
        assert_eq!(run_once(&db, &root, now()).await.unwrap().deleted, 0);
        assert_eq!(
            status_for_db(&db).await.unwrap()["failed_file_deletions"],
            1
        );
        std::fs::remove_dir(&intent.file_path).unwrap();
        std::fs::rename(&backup, &intent.file_path).unwrap();
        let reopened =
            DatabaseManager::new(root.join("db.sqlite").to_str().unwrap(), Default::default())
                .await
                .unwrap();
        assert!(reopened.audio_ring_enabled().await.unwrap());
        assert_eq!(run_once(&reopened, &root, now()).await.unwrap().deleted, 1);
        assert_eq!(texts(&reopened).await[0].1, "keep after retry");
        let (id, intent) = audio(&db, &root, "replaced.wav", 4000, true).await;
        {
            let _lock = AUDIO_MEDIA_MUTATION.lock().await;
            db.expire_ring_chunk(id, &intent.file_path, now())
                .await
                .unwrap();
        }
        std::fs::write(
            &intent.file_path,
            b"different user content at the same path",
        )
        .unwrap();
        assert_eq!(run_once(&db, &root, now()).await.unwrap().deleted, 0);
        assert_eq!(
            std::fs::read(&intent.file_path).unwrap(),
            b"different user content at the same path"
        );
    }
    #[cfg(target_os = "macos")]
    #[tokio::test]
    #[ignore = "requires the workspace RewindMedia helper"]
    async fn encoded_pair_survives_interrupted_registration() {
        use screenpipe_audio::utils::ffmpeg::{read_audio_from_file, write_audio_to_file};
        let (_temp, root, db) = setup().await;
        let data = root.join("data");
        let mut pair = Vec::new();
        for (name, hz) in [("input", 440.0_f32), ("output", 880.0)] {
            let path = data.join(format!("{name}.mp4"));
            let mut intent = AudioWriteIntent::new(path.to_string_lossy().into_owned(), now(), 1.0);
            let lease = intent.writer_lease();
            write_intent(&data, &intent).unwrap();
            let samples: Vec<f32> = (0..16000)
                .map(|i| 0.25 * (std::f32::consts::TAU * hz * i as f32 / 16000.0).sin())
                .collect();
            write_audio_to_file(&samples, 16000, &path, false).unwrap();
            intent.mark_encoded().unwrap();
            let journal = write_intent(&data, &intent).unwrap();
            pair.push((intent, journal, lease, hz));
        }
        assert_eq!(run_once(&db, &root, now()).await.unwrap().recovered, 0);
        // Simulate cancellation after both encodes but before either SQL insert.
        let finished: Vec<_> = pair.into_iter().map(|(i, j, _, hz)| (i, j, hz)).collect();
        let report = run_once(&db, &root, now()).await.unwrap();
        assert_eq!((report.recovered, report.errors), (2, 0));
        assert_eq!(run_once(&db, &root, now()).await.unwrap().recovered, 0);
        for (intent, journal, hz) in finished {
            assert!(!journal.exists());
            let paths: Vec<String> = sqlx::query_scalar(
                "SELECT file_path FROM audio_chunks WHERE audio_write_id=? AND transcription_status='pending'"
            ).bind(&intent.id).fetch_all(&db.pool).await.unwrap();
            assert_eq!(paths, vec![intent.file_path]);
            let (pcm, rate) = read_audio_from_file(Path::new(&paths[0])).unwrap();
            assert_eq!(rate, 16000);
            assert!((14400..=19200).contains(&pcm.len()));
            assert!(pcm.iter().all(|v| v.is_finite()));
            // Measure the middle half second to exclude codec padding.
            let middle = &pcm[4000..12000];
            let cycles = middle.windows(2).filter(|w| w[0] <= 0.0 && w[1] > 0.0).count();
            assert!((cycles as f32 * 2.0 - hz).abs() < 8.0);
        }
    }

    #[tokio::test]
    async fn replaced_media_is_neither_registered_nor_deleted_by_stale_journal() {
        let (_temp, root, db) = setup().await;
        let data = root.join("data");
        let path = data.join("pair.mp4");
        let original = data.join("saved.mp4");
        std::fs::write(&path, b"original").unwrap();
        let mut intent = AudioWriteIntent::new(path.to_string_lossy().into_owned(), now(), 1.0);
        intent.mark_encoded().unwrap();
        let journal = write_intent(&data, &intent).unwrap();
        std::fs::rename(&path, &original).unwrap();
        std::fs::write(&path, b"replaced").unwrap();
        assert!(db.register_audio_write(&intent).await.is_err());
        let report = run_once(&db, &root, now()).await.unwrap();
        assert_eq!((report.recovered, report.errors), (0, 1));
        assert!(journal.exists());
        std::fs::remove_file(&path).unwrap();
        std::fs::rename(&original, &path).unwrap();
        assert_eq!(run_once(&db, &root, now()).await.unwrap().recovered, 1);
        let id = db.register_audio_write(&intent).await.unwrap();
        db.delete_audio_chunk(id).await.unwrap();
        run_once(&db, &root, now()).await.unwrap();
        assert!(!path.exists());
        std::fs::write(&path, b"new file").unwrap();
        write_intent(&data, &intent).unwrap();
        run_once(&db, &root, now()).await.unwrap();
        assert_eq!(std::fs::read(path).unwrap(), b"new file");
        assert!(!journal.exists());
    }

    #[cfg(target_os = "macos")]
    #[tokio::test]
    #[ignore = "requires the workspace RewindMedia helper"]
    async fn corrupted_encoded_media_is_blocked_before_recovery() {
        use screenpipe_audio::utils::ffmpeg::{read_audio_from_file, write_audio_to_file};
        let (_temp, root, db) = setup().await;
        let data = root.join("data");
        let path = data.join("damaged.mp4");
        let mut intent = AudioWriteIntent::new(path.to_string_lossy().into_owned(), now(), 1.0);
        write_audio_to_file(&vec![0.0; 16000], 16000, &path, false).unwrap();
        intent.mark_encoded().unwrap();
        let journal = write_intent(&data, &intent).unwrap();
        std::fs::write(&path, b"truncated").unwrap();
        assert!(read_audio_from_file(&path).is_err());
        let report = run_once(&db, &root, now()).await.unwrap();
        assert_eq!((report.recovered, report.errors), (0, 1));
        assert!(journal.exists());
        assert_eq!(std::fs::read(path).unwrap(), b"truncated");
    }

    #[tokio::test]
    async fn journal_recovers_once_and_deliberate_deletion_wins() {
        let (_temp, root, db) = setup().await;
        enable(&db).await;
        let path = root.join("data/recovered.wav");
        std::fs::write(&path, b"raw fixture").unwrap();
        let mut intent = AudioWriteIntent::new(
            path.to_string_lossy().into_owned(),
            now() - chrono::Duration::seconds(100),
            30.0,
        );
        intent.ready = true;
        let journal = write_intent(&root.join("data"), &intent).unwrap();
        assert_eq!(run_once(&db, &root, now()).await.unwrap().recovered, 1);
        assert!(!journal.exists());
        let id = db.register_audio_write(&intent).await.unwrap();
        assert_eq!(db.register_audio_write(&intent).await.unwrap(), id);
        write_intent(&root.join("data"), &intent).unwrap();
        db.delete_audio_chunk(id).await.unwrap();
        run_once(&db, &root, now()).await.unwrap();
        assert!(!journal.exists());
        assert!(
            !path.exists(),
            "Deleted journal must not orphan its raw file"
        );
        assert!(db.register_audio_write(&intent).await.is_err());
        // A legacy journal has no identity. Replaying it must not recreate
        // a deletion job for an unrelated file at the original path.
        std::fs::write(&path, b"unrelated").unwrap();
        write_intent(&root.join("data"), &intent).unwrap();
        run_once(&db, &root, now()).await.unwrap();
        assert_eq!(std::fs::read(path).unwrap(), b"unrelated");
        assert!(!journal.exists());
    }
    #[tokio::test]
    async fn missing_and_empty_ready_media_retry_without_phantom_rows() {
        let (_temp, root, db) = setup().await;
        let data = root.join("data");
        let path = data.join("late.mp4");
        let mut intent = AudioWriteIntent::new(path.to_string_lossy().into_owned(), now(), 1.0);
        intent.ready = true;
        let journal = write_intent(&data, &intent).unwrap();
        for empty in [false, true] {
            if empty {
                std::fs::write(&path, b"").unwrap();
            }
            let report = run_once(&db, &root, now()).await.unwrap();
            assert_eq!((report.errors, report.recovered), (1, 0));
            assert!(journal.exists());
            let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM audio_chunks")
                .fetch_one(&db.pool).await.unwrap();
            assert_eq!(count, 0);
        }
        std::fs::write(&path, b"returned fixture").unwrap();
        let report = run_once(&db, &root, now()).await.unwrap();
        assert_eq!((report.errors, report.recovered), (0, 1));
        assert!(!journal.exists());
        let issues: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM audio_recovery_issues")
            .fetch_one(&db.pool).await.unwrap();
        assert_eq!(issues, 0);
        let id = db.register_audio_write(&intent).await.unwrap();
        std::fs::remove_file(path).unwrap();
        assert_eq!(db.register_audio_write(&intent).await.unwrap(), id);
    }

    #[tokio::test]
    async fn interrupted_encoding_is_never_queued_as_ready() {
        let (_temp, root, db) = setup().await;
        let data = root.join("data");
        let path = data.join("partial.mp4");
        let intent = AudioWriteIntent::new(path.to_string_lossy().into_owned(), now(), 1.0);
        write_intent(&data, &intent).unwrap();
        std::fs::write(&path, b"partial").unwrap();
        assert_eq!(run_once(&db, &root, now()).await.unwrap().recovered, 1);
        let row: (String, String) = sqlx::query_as(
            "SELECT transcription_status,transcription_failure_reason FROM audio_chunks WHERE audio_write_id=?"
        ).bind(&intent.id).fetch_one(&db.pool).await.unwrap();
        assert_eq!(row, ("failed".into(), "capture_interrupted".into()));
        assert_eq!(std::fs::read(path).unwrap(), b"partial");
    }

    #[tokio::test]
    async fn live_writer_lease_and_abandoned_ready_journal() {
        let (_temp, root, db) = setup().await;
        let path = root.join("data/abandoned.wav");
        std::fs::write(&path, b"encoder completed but ready journal rewrite failed").unwrap();
        let intent = AudioWriteIntent::new(path.to_string_lossy().into_owned(), now(), 30.0);
        let lease = intent.writer_lease();
        let blocking_lease = lease.clone();
        let journal = write_intent(&root.join("data"), &intent).unwrap();
        drop(lease); // Async caller cancellation must not expose an active blocking encoder.
        assert_eq!(run_once(&db, &root, now()).await.unwrap().recovered, 0);
        assert!(journal.exists());
        drop(blocking_lease); // Recovery works in this same process when the writer finishes.
        assert_eq!(run_once(&db, &root, now()).await.unwrap().recovered, 1);
        assert!(!journal.exists());
        assert!(
            sqlx::query_scalar::<_, i64>(
                "SELECT COUNT(*) FROM audio_chunks WHERE audio_write_id=?"
            )
            .bind(&intent.id)
            .fetch_one(&db.pool)
            .await
            .unwrap()
                > 0
        );
    }
    #[tokio::test]
    async fn ordinary_record_deletion_queues_audio_without_a_journal() {
        let (_temp, root, db) = setup().await;
        let (id, intent) = audio(&db, &root, "delete-without-journal.wav", 10, true).await;
        transcript(&db, id, "deliberately deleted").await;
        assert!(!root.join("data/audio-write-intents").exists());
        db.delete_audio_chunk(id).await.unwrap();
        assert!(texts(&db).await.is_empty());
        assert_eq!(run_once(&db, &root, now()).await.unwrap().deleted, 1);
        assert!(!Path::new(&intent.file_path).exists());
    }
    #[tokio::test]
    async fn cancelled_publication_keeps_lock_until_blocking_writer_and_final_check_finish() {
        let (_temp, root, db) = setup().await;
        enable(&db).await;
        let (id, intent) = audio(&db, &root, "cancelled-publish.wav", 4000, true).await;
        let (entered_tx, entered_rx) = tokio::sync::oneshot::channel();
        let (finish_tx, finish_rx) = std::sync::mpsc::channel();
        let copy = db.clone();
        let path = intent.file_path.clone();
        let caller = tokio::spawn(async move {
            let target = path.clone();
            copy.publish_audio_media(id, path, move || {
                let _ = entered_tx.send(());
                finish_rx.recv()?;
                std::fs::write(target, b"replacement after async cancellation")?;
                Ok(())
            })
            .await
        });
        entered_rx.await.unwrap();
        caller.abort();
        let _ = caller.await;
        let copy = db.clone();
        let capture = root.clone();
        let cleanup = tokio::spawn(async move { run_once(&copy, &capture, now()).await.unwrap() });
        tokio::time::sleep(Duration::from_millis(30)).await;
        assert!(
            !cleanup.is_finished(),
            "expiry must wait for the actual writer"
        );
        finish_tx.send(()).unwrap();
        assert_eq!(cleanup.await.unwrap().deleted, 1);
        assert!(!Path::new(&intent.file_path).exists());
    }
    #[tokio::test]
    async fn late_transcription_preserves_expired_text_but_cannot_resurrect_deleted_capture() {
        let (_temp, root, db) = setup().await;
        enable(&db).await;
        let (id, intent) = audio(&db, &root, "late.wav", 4000, true).await;
        run_once(&db, &root, now()).await.unwrap();
        let device = screenpipe_db::AudioDevice {
            name: "fixture".into(),
            device_type: screenpipe_db::DeviceType::Input,
        };
        assert_eq!(
            db.insert_audio_chunk_and_transcription(
                &intent.file_path,
                "late but retained",
                0,
                "fixture",
                &device,
                None,
                Some(0.0),
                Some(1.0),
                Some(intent.timestamp),
                Some(&intent.id)
            )
            .await
            .unwrap(),
            id
        );
        assert_eq!(texts(&db).await[0].1, "late but retained");
        db.delete_audio_chunk(id).await.unwrap();
        assert!(matches!(
            db.insert_audio_chunk_and_transcription(
                &intent.file_path,
                "must stay deleted",
                0,
                "fixture",
                &device,
                None,
                Some(0.0),
                Some(1.0),
                Some(intent.timestamp),
                Some(&intent.id)
            )
            .await,
            Err(sqlx::Error::RowNotFound)
        ));
        assert!(texts(&db).await.is_empty());
        assert_eq!(
            sqlx::query_scalar::<_, i64>(
                "SELECT COUNT(*) FROM audio_chunks WHERE audio_write_id=?"
            )
            .bind(&intent.id)
            .fetch_one(&db.pool)
            .await
            .unwrap(),
            0
        );
    }
    #[tokio::test]
    async fn bad_first_pages_do_not_starve_recovery_or_expiry() {
        let (_temp, root, db) = setup().await;
        enable(&db).await;
        let journals = root.join("data/audio-write-intents");
        std::fs::create_dir_all(&journals).unwrap();
        for n in 0..700 {
            if n < 100 {
                std::fs::write(journals.join(format!("000-{n:03}.json")), b"invalid json").unwrap();
            }
            let (id, protected) =
                audio(&db, &root, &format!("protected-{n}.wav"), 8000 + n, true).await;
            sqlx::query("INSERT INTO video_chunks(file_path,device_name) VALUES(?,'fixture')")
                .bind(&protected.file_path)
                .execute(&db.pool)
                .await
                .unwrap();
            assert!(id > 0);
        }
        let path = root.join("data/later-journal.wav");
        std::fs::write(&path, b"recover me").unwrap();
        let mut intent = AudioWriteIntent::new(path.to_string_lossy().into_owned(), now(), 30.0);
        intent.ready = true;
        write_intent(&root.join("data"), &intent).unwrap();
        let (_, expired) = audio(&db, &root, "later-expiry.wav", 4000, true).await;
        let first = run_once(&db, &root, now()).await.unwrap();
        assert_eq!(first.expired, 0);
        assert_eq!(first.recovered, 0);
        let second = run_once(&db, &root, now()).await.unwrap();
        assert_eq!(second.recovered, 1);
        assert_eq!(second.expired, 0);
        let mut expired_count = 0;
        for n in 2..9 {
            expired_count += run_once(&db, &root, now() + chrono::Duration::seconds(n * 10))
                .await
                .unwrap()
                .expired;
        }
        assert_eq!(
            expired_count, 1,
            "untried work must progress even after earlier retry delays elapse"
        );
        assert!(!Path::new(&expired.file_path).exists());
        let status = status_for_db(&db).await.unwrap();
        assert_eq!(status["blocked_journals"], 100);
        assert_eq!(status["protected_chunks"], 700);
        assert!(!status["last_error"].is_null());
    }
    #[tokio::test]
    async fn publication_after_expiry_cannot_recreate_audio_and_merge_cleanup_is_durable() {
        let (_temp, root, db) = setup().await;
        enable(&db).await;
        let (id, intent) = audio(&db, &root, "race.wav", 4000, true).await;
        let path = intent.file_path.clone();
        let lock = AUDIO_MEDIA_MUTATION.lock().await;
        let copy = db.clone();
        let future = tokio::spawn(async move {
            let target = path.clone();
            copy.publish_audio_media(id, path, move || {
                std::fs::write(target, b"must not be recreated")?;
                Ok(())
            })
            .await
            .unwrap()
        });
        db.expire_ring_chunk(id, &intent.file_path, now())
            .await
            .unwrap();
        drop(lock);
        assert!(!future.await.unwrap());
        run_once(&db, &root, now()).await.unwrap();
        assert!(!Path::new(&intent.file_path).exists());
        let (secondary, file) = audio(&db, &root, "merged-secondary.wav", 100, true).await;
        db.retire_merged_audio(&[secondary]).await.unwrap();
        assert!(!db.audio_chunk_exists(secondary).await.unwrap());
        assert!(Path::new(&file.file_path).exists());
        db.set_audio_ring(false).await.unwrap();
        assert_eq!(run_once(&db, &root, now()).await.unwrap().deleted, 1);
        assert!(!Path::new(&file.file_path).exists());
    }
    #[cfg(unix)]
    #[tokio::test]
    async fn symlinks_outside_paths_and_screen_files_are_protected() {
        let (temp, root, db) = setup().await;
        enable(&db).await;
        let outside = temp.path().join("outside.wav");
        std::fs::write(&outside, b"untouched").unwrap();
        let link = root.join("data/link.wav");
        std::fs::write(&link, b"original").unwrap();
        for path in [&outside, &link] {
            let mut i = AudioWriteIntent::new(
                path.to_string_lossy().into_owned(),
                now() - chrono::Duration::hours(2),
                30.0,
            );
            i.ready = true;
            db.register_audio_write(&i).await.unwrap();
        }
        std::fs::remove_file(&link).unwrap();
        std::os::unix::fs::symlink(&outside, &link).unwrap();
        let (_, video) = audio(&db, &root, "screen.mp4", 7200, true).await;
        sqlx::query("INSERT INTO video_chunks(file_path,device_name) VALUES(?,'display')")
            .bind(&video.file_path)
            .execute(&db.pool)
            .await
            .unwrap();
        let report = run_once(&db, &root, now()).await.unwrap();
        assert_eq!(report.expired, 0);
        assert_eq!(report.errors, 3);
        assert_eq!(std::fs::read(outside).unwrap(), b"untouched");
        assert!(link.exists());
        assert!(Path::new(&video.file_path).exists());
    }
}
