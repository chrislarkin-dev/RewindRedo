//! Shared all-time history for the native and browser clients.
//! No recent-time default, offset, FTS candidate cap, or UI cache dependency.
use serde::{Deserialize, Serialize};
use sqlx::{Row, SqlitePool};

#[derive(Clone, Debug, Default, Deserialize, Serialize, PartialEq)]
pub struct Filter {
    #[serde(default)]
    pub ask: bool,
    #[serde(default)]
    pub kind: Option<String>,
    #[serde(default)]
    pub speaker_id: Option<i64>,
    pub q: String,
    pub start: Option<String>,
    pub end: Option<String>,
    pub ascending: bool,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Cursor {
    pub version: u8,
    pub filter: Filter,
    pub max_frame: i64,
    pub max_audio: i64,
    pub after: Option<(f64, String, i64)>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Record {
    pub speaker_id: Option<i64>,
    pub speaker_name: Option<String>,
    pub zoom_label: Option<String>,
    pub audio_source: Option<String>,
    pub id: String,
    pub kind: String,
    pub record_id: i64,
    pub timestamp: String,
    pub text: String,
    pub app_name: String,
    pub window_name: String,
    pub media_url: String,
    pub start_time: Option<f64>,
    pub end_time: Option<f64>,
}

#[derive(Debug, Serialize)]
pub struct Page {
    #[serde(skip_serializing_if="Vec::is_empty")]
    pub evidence:Vec<crate::ask::Evidence>,
    pub items: Vec<Record>,
    pub next_cursor: Option<String>,
    #[serde(skip_serializing_if="Option::is_none")]
    pub question: Option<crate::ask::Question>,
}

pub async fn page(
    pool: &SqlitePool,
    filter: Filter,
    cursor: Option<&str>,
    limit: usize,
) -> anyhow::Result<Page> {
    anyhow::ensure!((1..=100).contains(&limit), "limit must be 1..100");
    anyhow::ensure!(filter.q.len() <= 512, "query is too long");
    for date in [&filter.start, &filter.end].into_iter().flatten() {
        chrono::DateTime::parse_from_rfc3339(date)?;
    }
    if let (Some(start), Some(end)) = (&filter.start, &filter.end) {
        anyhow::ensure!(
            chrono::DateTime::parse_from_rfc3339(start)?
                < chrono::DateTime::parse_from_rfc3339(end)?,
            "start must precede end"
        );
    }
    anyhow::ensure!(
        filter
            .kind
            .as_deref()
            .is_none_or(|k| matches!(k, "screen" | "audio" | "mic" | "playback")),
        "invalid kind"
    );
    anyhow::ensure!(
        filter.speaker_id.is_none_or(|id| id > 0),
        "invalid speaker id"
    );
    let question=filter.ask.then(||crate::ask::Question::parse(&filter.q)).transpose()?;
    let (conditions,params)=if let Some(q)=&question { q.conditions()? } else {("1".into(),vec![])};
    let mut tx = pool.begin().await?;
    let mut state: Cursor = if let Some(token) = cursor {
        anyhow::ensure!(token.len() <= 8192, "cursor too long");
        let c: Cursor = serde_json::from_str(token)?;
        anyhow::ensure!(
            c.version == 1 && c.filter == filter,
            "cursor does not match filters"
        );
        c
    } else {
        Cursor {
            version: 1,
            filter: filter.clone(),
            after: None,
            max_frame: sqlx::query_scalar("SELECT COALESCE(MAX(id),0) FROM frames")
                .fetch_one(&mut *tx)
                .await?,
            max_audio: sqlx::query_scalar("SELECT COALESCE(MAX(id),0) FROM audio_transcriptions")
                .fetch_one(&mut *tx)
                .await?,
        }
    };
    let order = if filter.ascending { "ASC" } else { "DESC" };
    let cmp = if filter.ascending { ">" } else { "<" };
    // All identifiers/order fragments are constants. User values are bound.
    // Limit each indexed branch before merging, so the sort has at most 202 rows.
    let mut branches = Vec::new();
    for (table, kind, text, app, window, extra) in [
        (
            "frames",
            "screen",
            "COALESCE(full_text, accessibility_text, '')",
            "COALESCE(app_name,'')",
            "COALESCE(window_name,'')",
            "NULL AS start_time, NULL AS end_time, NULL AS speaker_id, NULL AS speaker_name, NULL AS zoom_label, NULL AS audio_source",
        ),
        (
            "audio_transcriptions",
            "audio",
            "COALESCE(transcription,'')",
            "COALESCE(device,'')",
            "''",
            "start_time, end_time, speaker_id, (SELECT name FROM speakers WHERE speakers.id = audio_transcriptions.speaker_id) AS speaker_name, zoom_label, CASE is_input_device WHEN 1 THEN 'mic' WHEN 0 THEN 'playback' END AS audio_source",
        ),
    ] {
        branches.push(format!("SELECT * FROM (SELECT id AS record_id, '{kind}' AS kind, timestamp, julianday(timestamp) AS sort_time, {text} AS text, {app} AS app_name, {window} AS window_name, {extra}
            FROM {table} WHERE id <= {maxid}
            AND (?9 IS NULL OR ?9 = '{kind}' OR ?9 = audio_source)
            AND (?10 IS NULL OR {speaker_filter})
            AND julianday(timestamp) IS NOT NULL
            AND (?1 IS NULL OR julianday(timestamp) >= julianday(?1))
            AND (?2 IS NULL OR julianday(timestamp) < julianday(?2))
            AND (?3 IS NULL OR (julianday(timestamp), '{kind}', id) {cmp} (?3, ?4, ?5))
            AND (?6 = '' OR {text} LIKE ?7 ESCAPE '\\' OR zoom_label LIKE ?7 ESCAPE '\\')
            AND ({conditions})
            ORDER BY julianday(timestamp) {order}, id {order} LIMIT ?8)",
            speaker_filter = if kind == "audio" { "speaker_id = ?10" } else { "0" },
            maxid = if kind == "screen" { state.max_frame } else { state.max_audio }));
    }
    let sql = format!(
        "{} UNION ALL {} ORDER BY sort_time {order}, kind {order}, record_id {order} LIMIT ?8",
        branches[0], branches[1]
    );
    let literal = filter
        .q
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_");
    let mut statement = sqlx::query(&sql)
        .bind(&filter.start)
        .bind(&filter.end)
        .bind(state.after.as_ref().map(|v| v.0))
        .bind(state.after.as_ref().map(|v| &v.1))
        .bind(state.after.as_ref().map(|v| v.2))
        .bind(if filter.ask {""} else {&filter.q})
        .bind(format!("%{literal}%"))
        .bind((limit + 1) as i64)
        .bind(&filter.kind)
        .bind(filter.speaker_id);
    for param in &params {statement=statement.bind(param);}
    let rows=statement.fetch_all(&mut *tx)
        .await?;
    tx.commit().await?;
    let more = rows.len() > limit;
    let mut items = Vec::new();
    for row in rows.iter().take(limit) {
        let kind: String = row.try_get("kind")?;
        let id: i64 = row.try_get("record_id")?;
        state.after = Some((row.try_get("sort_time")?, kind.clone(), id));
        items.push(Record {
            speaker_id: row.try_get("speaker_id")?,
            speaker_name: row.try_get("speaker_name")?,
            zoom_label: row.try_get("zoom_label")?,
            audio_source: row.try_get("audio_source")?,
            id: format!("{kind}:{id}"),
            media_url: if kind == "screen" {
                format!("/frames/{id}")
            } else {
                format!("/history/audio/{id}")
            },
            kind,
            record_id: id,
            timestamp: row.try_get("timestamp")?,
            text: row.try_get("text")?,
            app_name: row.try_get("app_name")?,
            window_name: row.try_get("window_name")?,
            start_time: row.try_get("start_time")?,
            end_time: row.try_get("end_time")?,
        });
    }
    let evidence=question.as_ref().map(|q|items.iter().filter_map(|item|q.evidence(item)).collect()).unwrap_or_default();
    Ok(Page {
        evidence,
        question,
        items,
        next_cursor: if more {
            Some(serde_json::to_string(&state)?)
        } else {
            None
        },
    })
}

pub async fn bounds(pool: &SqlitePool) -> anyhow::Result<serde_json::Value> {
    let mut result = serde_json::Map::new();
    for (label, ascending) in [("earliest", true), ("latest", false)] {
        let p = page(
            pool,
            Filter {
                ascending,
                ..Default::default()
            },
            None,
            1,
        )
        .await?;
        result.insert(label.into(), serde_json::to_value(p.items.first())?);
    }
    Ok(serde_json::Value::Object(result))
}
