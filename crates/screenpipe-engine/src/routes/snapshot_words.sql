-- Only the paired full-image Apple OCR row. A second row of any kind
-- makes the association ambiguous. Bound bytes before loading into Rust.
SELECT o.text_json
FROM frames f JOIN ocr_text o ON o.frame_id = f.id
WHERE f.id = ?1 AND f.id > 0 AND f.video_chunk_id IS NULL
  AND f.snapshot_path <> '' AND f.name = f.snapshot_path
  AND f.synced_at IS NULL AND f.text_source IN ('ocr', 'hybrid')
  AND o.ocr_engine = 'AppleNative'
  AND length(CAST(o.text_json AS BLOB)) BETWEEN 2 AND 262144
  AND NOT EXISTS (SELECT 1 FROM ocr_text other
                  WHERE other.frame_id = f.id AND other.rowid <> o.rowid)
LIMIT 1
