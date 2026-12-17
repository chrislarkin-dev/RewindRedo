-- User-confirmed, local-to-one-transcript attribution. Never updates voice groups.
ALTER TABLE audio_transcriptions ADD COLUMN zoom_label TEXT;
CREATE INDEX IF NOT EXISTS rr_audio_source ON audio_transcriptions(is_input_device,id);
