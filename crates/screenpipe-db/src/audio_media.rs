//! Durable audio file lifecycle. Raw-file expiry never deletes transcript rows.
#[path = "audio_journal.rs"]
mod journal;
pub use journal::journal_directory;
use crate::DatabaseManager;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use std::{
    collections::HashSet,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        LazyLock, Mutex,
    },
    time::{SystemTime, UNIX_EPOCH},
};

/// Shared by file publication and expiry. Never hold across model inference.
pub static AUDIO_MEDIA_MUTATION: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
static INSTANCE: LazyLock<String> = LazyLock::new(|| {
    format!(
        "{}-{}",
        std::process::id(),
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos()
    )
});
static INTENT_SEQUENCE: AtomicU64 = AtomicU64::new(0);
static ACTIVE_WRITERS: LazyLock<Mutex<HashSet<String>>> = LazyLock::new(Default::default);

/// Lives inside blocking encoding tasks too, so async cancellation cannot expose a live file.
pub struct AudioWriteLease(String);
impl Drop for AudioWriteLease {
    fn drop(&mut self) {
        ACTIVE_WRITERS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(&self.0);
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct AudioWriteIntent {
    pub id: String,
    pub instance: String,
    pub file_path: String,
    pub timestamp: DateTime<Utc>,
    pub duration_secs: f64,
    pub ready: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    encoded_identity: Option<String>,
}
impl AudioWriteIntent {
    pub fn new(file_path: String, timestamp: DateTime<Utc>, duration_secs: f64) -> Self {
        Self {
            id: format!(
                "{}-{}",
                *INSTANCE,
                INTENT_SEQUENCE.fetch_add(1, Ordering::Relaxed)
            ),
            instance: INSTANCE.clone(),
            file_path,
            timestamp,
            duration_secs,
            ready: false,
            encoded_identity: None,
        }
    }
    /// Bind the ready journal to the file published by the encoder.
    pub fn mark_encoded(&mut self) -> std::io::Result<()> {
        self.encoded_identity = Some(fingerprint(Path::new(&self.file_path), true)?);
        self.ready = true;
        Ok(())
    }
    pub fn active_writer(&self) -> bool {
        ACTIVE_WRITERS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .contains(&self.id)
    }
    pub fn writer_lease(&self) -> std::sync::Arc<AudioWriteLease> {
        ACTIVE_WRITERS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(self.id.clone());
        std::sync::Arc::new(AudioWriteLease(self.id.clone()))
    }
    pub fn valid(&self) -> bool {
        !self.id.is_empty()
            && self.id.len() <= 120
            && self.id.bytes().all(|b| b.is_ascii_digit() || b == b'-')
            && self.duration_secs.is_finite()
            && self.duration_secs > 0.0
            && self.duration_secs <= 86400.0
    }
}
/// The journal is written before encoding, so a DB outage cannot orphan raw audio.
pub fn write_intent(data_folder: &Path, intent: &AudioWriteIntent) -> std::io::Result<PathBuf> {
    if !intent.valid() {
        return Err(std::io::Error::other("invalid audio write intent"));
    }
    let bytes = serde_json::to_vec(intent).map_err(std::io::Error::other)?;
    journal::publish(data_folder, &intent.id, &bytes)
}

#[test]
fn ready_replaces_pending_after_interruption() {
    let data = std::env::temp_dir().join(format!("rr-intent-{}", std::process::id()));
    std::fs::create_dir(&data).unwrap();
    let mut intent = AudioWriteIntent::new("synthetic.wav".into(), Utc::now(), 30.0);
    let lease = intent.writer_lease();
    let path = write_intent(&data, &intent).unwrap();
    let read = || -> AudioWriteIntent {
        serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap()
    };
    let first = read();
    assert!(!first.ready && first.active_writer());
    std::fs::write(path.with_extension("0.tmp"), b"partial").unwrap();
    intent.ready = true;
    assert_eq!(write_intent(&data, &intent).unwrap(), path);
    drop(lease);
    let last = read();
    assert!(last.ready && !last.active_writer() && first.id == last.id);
    std::fs::remove_dir_all(data).unwrap();
}

/// Detect path replacement before a delayed cleanup retries an unlink.
pub fn file_fingerprint(path: &Path) -> std::io::Result<String> {
    fingerprint(path, false)
}

fn fingerprint(path: &Path, require_media: bool) -> std::io::Result<String> {
    let metadata = match std::fs::symlink_metadata(path) {
        Ok(v) => v,
        Err(e) if !require_media && e.kind() == std::io::ErrorKind::NotFound => return Ok("absent".into()),
        Err(e) => return Err(e),
    };
    if require_media && (!metadata.is_file() || metadata.len() == 0) {
        return Err(std::io::Error::other("audio media unavailable"));
    }
    let modified = metadata
        .modified()?
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        return Ok(format!(
            "{}:{}:{}:{}",
            metadata.dev(),
            metadata.ino(),
            metadata.len(),
            modified
        ));
    }
    #[cfg(not(unix))]
    {
        Ok(format!("{}:{}", metadata.len(), modified))
    }
}

impl DatabaseManager {
    /// Preserve the last raw-file reference before discarding a deleted recording's journal.
    /// Caller validates the storage path and holds AUDIO_MEDIA_MUTATION.
    pub async fn retire_deleted_audio_intent(
        &self,
        intent: &AudioWriteIntent,
    ) -> Result<(), sqlx::Error> {
        // A delayed tombstone must not authorize removal of a replacement.
        // For older journals rely on the original deletion job created by
        // the database trigger. Never infer ownership from today's path.
        let Some(fingerprint) = &intent.encoded_identity else {
            return Ok(());
        };
        sqlx::query("INSERT INTO audio_media_delete_jobs(file_path,reason,created_at,file_fingerprint) SELECT ?1,'explicit_delete',?2,?3 WHERE EXISTS(SELECT 1 FROM audio_write_tombstones WHERE audio_write_id=?4) ON CONFLICT(file_path) DO NOTHING")
            .bind(&intent.file_path).bind(Utc::now()).bind(fingerprint).bind(&intent.id).execute(&self.pool).await?;
        Ok(())
    }
    pub async fn audio_ring_enabled(&self) -> Result<bool, sqlx::Error> {
        Ok(
            sqlx::query_scalar::<_, i64>("SELECT enabled FROM audio_ring_policy WHERE id=1")
                .fetch_one(&self.pool)
                .await?
                != 0,
        )
    }
    pub async fn set_audio_ring(&self, enabled: bool) -> Result<(), sqlx::Error> {
        let mut tx = self.begin_immediate_with_retry().await?;
        sqlx::query("UPDATE audio_ring_policy SET enabled=?, last_error=NULL WHERE id=1")
            .bind(enabled)
            .execute(&mut **tx.conn())
            .await?;
        sqlx::query("INSERT INTO audio_ring_events(changed_at,enabled) VALUES(?,?)")
            .bind(Utc::now())
            .bind(enabled)
            .execute(&mut **tx.conn())
            .await?;
        tx.commit().await
    }
    /// Idempotent even if the original raw file has already expired.
    pub async fn register_audio_write(
        &self,
        intent: &AudioWriteIntent,
    ) -> Result<i64, sqlx::Error> {
        if !intent.valid() {
            return Err(sqlx::Error::Protocol("invalid audio write intent".into()));
        }
        let mut tx = self.begin_immediate_with_retry().await?;
        let deleted: i64 = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM audio_write_tombstones WHERE audio_write_id=?)",
        )
        .bind(&intent.id)
        .fetch_one(&mut **tx.conn())
        .await?;
        if deleted != 0 {
            tx.commit().await?;
            return Err(sqlx::Error::RowNotFound);
        }
        if let Some(id) =
            sqlx::query_scalar::<_, i64>("SELECT id FROM audio_chunks WHERE audio_write_id=?")
                .bind(&intent.id)
                .fetch_optional(&mut **tx.conn())
                .await?
        {
            tx.commit().await?;
            return Ok(id);
        }
        // A ready journal without media must remain retryable. Check only
        // new registrations so expiry and deliberate deletion still win.
        let fingerprint = fingerprint(Path::new(&intent.file_path), intent.ready)
            .map_err(|_| sqlx::Error::Protocol("audio file identity unavailable".into()))?;
        if intent.encoded_identity.as_ref().is_some_and(|expected| expected != &fingerprint) {
            return Err(sqlx::Error::Protocol("encoded audio file changed".into()));
        }
        let id = sqlx::query("INSERT INTO audio_chunks(file_path,timestamp,audio_write_id,media_duration_secs,audio_ring_managed,transcription_status,transcription_failure_reason,original_audio_path,audio_file_fingerprint)
            VALUES(?1,?2,?3,?4,COALESCE((SELECT enabled FROM audio_ring_events WHERE julianday(changed_at)<=julianday(?2) ORDER BY julianday(changed_at) DESC,id DESC LIMIT 1),0),?5,?6,?1,?7)")
            .bind(&intent.file_path).bind(intent.timestamp).bind(&intent.id).bind(intent.duration_secs)
            .bind(if intent.ready { "pending" } else { "failed" }).bind(if intent.ready { None } else { Some("capture_interrupted") }).bind(fingerprint)
            .execute(&mut **tx.conn()).await?.last_insert_rowid();
        tx.commit().await?;
        Ok(id)
    }
    pub async fn audio_media_publishable(&self, id: i64, path: &str) -> Result<bool, sqlx::Error> {
        Ok(sqlx::query_scalar::<_,i64>("SELECT EXISTS(SELECT 1 FROM audio_chunks WHERE id=? AND file_path=? AND evicted_at IS NULL)")
            .bind(id).bind(path).fetch_one(&self.pool).await? != 0)
    }
    /// Validate again after inference and serialize publication against expiry.
    pub async fn publish_audio_media<F>(
        &self,
        id: i64,
        path: String,
        writer: F,
    ) -> anyhow::Result<bool>
    where
        F: FnOnce() -> anyhow::Result<()> + Send + 'static,
    {
        // Dropping the caller must not cancel publication while its blocking encoder runs.
        // This owned task keeps the mutex and completes the post-write identity check.
        let pool = self.pool.clone();
        tokio::spawn(async move {
            let _guard = AUDIO_MEDIA_MUTATION.lock().await;
            let publishable: i64 = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM audio_chunks WHERE id=? AND file_path=? AND evicted_at IS NULL)")
                .bind(id).bind(&path).fetch_one(&pool).await?;
            if publishable == 0 { return Ok(false); }
            tokio::task::spawn_blocking(writer).await??;
            let fingerprint = file_fingerprint(Path::new(&path))?;
            let updated = sqlx::query("UPDATE audio_chunks SET audio_file_fingerprint=? WHERE id=? AND file_path=? AND evicted_at IS NULL")
                .bind(fingerprint).bind(id).bind(&path).execute(&pool).await?;
            if updated.rows_affected() == 0 {
                tokio::fs::remove_file(path).await?;
                return Ok(false);
            }
            Ok::<_, anyhow::Error>(true)
        }).await?
    }

    pub async fn any_ring_managed_audio(&self, ids: &[i64]) -> Result<bool, sqlx::Error> {
        for id in ids {
            if sqlx::query_scalar::<_, i64>(
                "SELECT COALESCE(audio_ring_managed,0) FROM audio_chunks WHERE id=?",
            )
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .unwrap_or(0)
                != 0
            {
                return Ok(true);
            }
        }
        Ok(false)
    }
    /// Caller holds AUDIO_MEDIA_MUTATION and has validated the local path.
    pub async fn expire_ring_chunk(
        &self,
        id: i64,
        path: &str,
        now: DateTime<Utc>,
    ) -> Result<bool, sqlx::Error> {
        let fingerprint = file_fingerprint(Path::new(path))
            .map_err(|_| sqlx::Error::Protocol("audio file identity unavailable".into()))?;
        let mut tx = self.begin_immediate_with_retry().await?;
        let recorded = sqlx::query_scalar::<_, Option<String>>(
            "SELECT audio_file_fingerprint FROM audio_chunks WHERE id=?1 AND file_path=?2
             AND audio_ring_managed=1 AND evicted_at IS NULL
             AND julianday(timestamp)+media_duration_secs/86400.0 <= julianday(?3)-60.0/1440.0"
        ).bind(id).bind(path).bind(now).fetch_optional(&mut **tx.conn()).await?;
        let Some(expected) = recorded else {
            tx.commit().await?;
            return Ok(false);
        };
        // A copied or replaced file cannot authorize its own deletion.
        if fingerprint != "absent" && expected.as_ref() != Some(&fingerprint) {
            return Err(sqlx::Error::Protocol("audio expiry identity mismatch".into()));
        }
        sqlx::query("INSERT INTO audio_media_delete_jobs(chunk_id,file_path,reason,created_at,file_fingerprint) VALUES(?,?,'audio_ring',?,?) ON CONFLICT(file_path) DO NOTHING")
            .bind(id).bind(path).bind(now).bind(fingerprint).execute(&mut **tx.conn()).await?;
        sqlx::query("UPDATE audio_chunks SET file_path='',evicted_at=?1,media_eviction_reason='audio_ring',
            transcription_failure_reason=CASE WHEN transcription_status='pending' THEN 'audio_expired_before_transcription' ELSE transcription_failure_reason END,
            transcription_status=CASE WHEN transcription_status='pending' THEN 'failed' ELSE transcription_status END WHERE id=?2")
            .bind(now).bind(id).execute(&mut **tx.conn()).await?;
        tx.commit().await?;
        Ok(true)
    }
    /// A committed batch keeps cleanup paths durably before secondary DB references disappear.
    pub async fn retire_merged_audio(&self, ids: &[i64]) -> Result<(), sqlx::Error> {
        let mut tx = self.begin_immediate_with_retry().await?;
        for id in ids {
            if let Some(row) = sqlx::query("SELECT file_path,audio_file_fingerprint FROM audio_chunks WHERE id=?")
                .bind(id)
                .fetch_optional(&mut **tx.conn())
                .await?
            {
                let path: String = row.try_get("file_path")?;
                if !path.is_empty() && !path.starts_with("cloud://") {
                    let fingerprint = file_fingerprint(Path::new(&path)).map_err(|_| {
                        sqlx::Error::Protocol("audio file identity unavailable".into())
                    })?;
                    let expected: Option<String> = row.try_get("audio_file_fingerprint")?;
                    if fingerprint != "absent" && expected.as_ref() != Some(&fingerprint) {
                        return Err(sqlx::Error::Protocol("merged audio identity mismatch".into()));
                    }
                    sqlx::query("INSERT INTO audio_media_delete_jobs(chunk_id,file_path,reason,created_at,file_fingerprint) VALUES(?,?,'merged',?,?) ON CONFLICT(file_path) DO NOTHING")
                        .bind(id).bind(&path).bind(Utc::now()).bind(fingerprint).execute(&mut **tx.conn()).await?;
                }
                sqlx::query("DELETE FROM audio_transcriptions WHERE audio_chunk_id=?")
                    .bind(id)
                    .execute(&mut **tx.conn())
                    .await?;
                sqlx::query("DELETE FROM audio_chunks WHERE id=?")
                    .bind(id)
                    .execute(&mut **tx.conn())
                    .await?;
            }
        }
        tx.commit().await
    }
}
