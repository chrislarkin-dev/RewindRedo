-- Audio retention is opt-in and separate from transcript retention.
ALTER TABLE audio_chunks ADD COLUMN audio_write_id TEXT;
ALTER TABLE audio_chunks ADD COLUMN original_audio_path TEXT;
ALTER TABLE audio_chunks ADD COLUMN audio_file_fingerprint TEXT;
CREATE INDEX idx_original_audio_path ON audio_chunks(original_audio_path) WHERE original_audio_path IS NOT NULL;
ALTER TABLE audio_chunks ADD COLUMN media_duration_secs REAL;
ALTER TABLE audio_chunks ADD COLUMN audio_ring_managed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE audio_chunks ADD COLUMN media_eviction_reason TEXT;
ALTER TABLE audio_chunks ADD COLUMN audio_ring_retry_at TEXT;
ALTER TABLE audio_chunks ADD COLUMN audio_ring_error TEXT;
CREATE UNIQUE INDEX idx_audio_write_id ON audio_chunks(audio_write_id) WHERE audio_write_id IS NOT NULL;
CREATE INDEX idx_audio_ring_expiry ON audio_chunks((audio_ring_retry_at IS NOT NULL), julianday(timestamp) + media_duration_secs / 86400.0, id)
    WHERE audio_ring_managed = 1 AND evicted_at IS NULL;
CREATE TABLE audio_ring_policy (
    id INTEGER PRIMARY KEY CHECK (id=1),
    enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
    last_run TEXT,
    last_error TEXT,
    journal_after TEXT NOT NULL DEFAULT ''
);
INSERT INTO audio_ring_policy(id, enabled) VALUES(1, 0);
CREATE TABLE audio_recovery_issues (journal_name TEXT PRIMARY KEY, last_error TEXT NOT NULL);
CREATE TABLE audio_ring_events (
    id INTEGER PRIMARY KEY,
    changed_at TEXT NOT NULL,
    enabled INTEGER NOT NULL CHECK(enabled IN (0,1))
);
CREATE INDEX idx_audio_ring_events_time ON audio_ring_events(julianday(changed_at),id);
CREATE TABLE audio_media_delete_jobs (
    id INTEGER PRIMARY KEY,
    chunk_id INTEGER,
    file_path TEXT NOT NULL UNIQUE,
    reason TEXT NOT NULL,
    file_fingerprint TEXT NOT NULL,
    created_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT
);

CREATE TABLE audio_write_tombstones (audio_write_id TEXT PRIMARY KEY, deleted_at TEXT NOT NULL);
CREATE TRIGGER audio_write_deleted BEFORE DELETE ON audio_chunks WHEN OLD.audio_write_id IS NOT NULL
BEGIN
  INSERT OR IGNORE INTO audio_write_tombstones VALUES(OLD.audio_write_id,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
  INSERT INTO audio_media_delete_jobs(chunk_id,file_path,reason,file_fingerprint,created_at)
    SELECT OLD.id,OLD.file_path,'record_deleted',COALESCE(OLD.audio_file_fingerprint,'unverified'),strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE OLD.file_path!='' AND OLD.evicted_at IS NULL
    ON CONFLICT(file_path) DO NOTHING;
END;
