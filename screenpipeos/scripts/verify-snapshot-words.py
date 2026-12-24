# Offline only. Exercise the engine's exact SQL with disposable rows.
import sqlite3
from pathlib import Path

sql = (Path(__file__).resolve().parents[2] /
       "crates/screenpipe-engine/src/routes/snapshot_words.sql").read_text()
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE frames(id INTEGER PRIMARY KEY, video_chunk_id, snapshot_path,
                    name, synced_at, text_source);
CREATE TABLE ocr_text(frame_id, ocr_engine, text_json);
CREATE INDEX idx_ocr_text_frame_id ON ocr_text(frame_id);
INSERT INTO frames VALUES(7,NULL,'seven.jpg','seven.jpg',NULL,'ocr');
INSERT INTO ocr_text VALUES(7,'AppleNative','[{"text":"Glacier"}]');
INSERT INTO ocr_text VALUES(8,'AppleNative','[{"text":"Harbor"}]');
""")
def matches(frame=7):
    return db.execute(sql, (frame,)).fetchall()

assert matches() == [('[{"text":"Glacier"}]',)]
assert not matches(8)
db.execute("UPDATE frames SET text_source='hybrid'")
assert matches() == [('[{"text":"Glacier"}]',)]
for change in [
    "UPDATE frames SET text_source='accessibility'",
    "UPDATE frames SET video_chunk_id=1",
    "UPDATE frames SET snapshot_path=NULL",
    "UPDATE frames SET snapshot_path='other.jpg'",
    "UPDATE frames SET synced_at='yesterday'",
    "UPDATE ocr_text SET ocr_engine='other'",
    "UPDATE ocr_text SET text_json=zeroblob(262145)",
    "INSERT INTO ocr_text VALUES(7,'other','[]')",
    "INSERT INTO ocr_text VALUES(7,'AppleNative','[]')",
]:
    db.execute("SAVEPOINT invalid")
    db.execute(change)
    assert not matches(), change
    db.execute("ROLLBACK TO invalid")
    db.execute("RELEASE invalid")
print("PASS exact OCR and hybrid snapshots, missing frame and nine exclusions")

# Verify the actual copy repair helper preserves paired OCR eligibility.
from relocate import move_media_paths

db.executescript("""
CREATE TABLE video_chunks(file_path);
CREATE TABLE audio_chunks(file_path);
UPDATE frames SET name='/old/seven.jpg', snapshot_path='/old/seven.jpg';
INSERT INTO frames VALUES(9,NULL,'/old/nine.jpg','User label',NULL,'ocr');
INSERT INTO frames VALUES(10,NULL,'/older/ten.jpg','/older/ten.jpg',NULL,'ocr');
INSERT INTO ocr_text VALUES(9,'AppleNative','[]');
""")
assert move_media_paths(db, "/old/", "/new folder/") == 2
assert matches() == [('[{"text":"Glacier"}]',)]
assert not matches(9)
assert db.execute("SELECT name,snapshot_path FROM frames ORDER BY id").fetchall() == [
    ("/new folder/seven.jpg", "/new folder/seven.jpg"),
    ("User label", "/new folder/nine.jpg"),
    ("/older/ten.jpg", "/older/ten.jpg"),
]
db.executescript("""
DROP TABLE frames;
CREATE TABLE frames(snapshot_path);
INSERT INTO frames VALUES('/old/legacy.jpg');
""")
assert move_media_paths(db, "/old/", "/new/") == 1
assert db.execute("SELECT snapshot_path FROM frames").fetchone() == ("/new/legacy.jpg",)
print("PASS paired snapshot relocation, custom label, sibling path and legacy schema")
