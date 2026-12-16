-- Normalized time keys support mixed RFC3339 offsets and deterministic ties.
CREATE INDEX IF NOT EXISTS screenpipeos_frames_time_id ON frames(julianday(timestamp), id);
CREATE INDEX IF NOT EXISTS screenpipeos_audio_time_id ON audio_transcriptions(julianday(timestamp), id);
