# ScreenpipeOS shared API v1.0.0 · Build 9BB04BE7.001

One independent `screenpipe record` process owns capture, indexing and `db.sqlite`.
Both clients only use HTTP. Closing either client never stops the engine.
Default engine origin: `http://127.0.0.1:3030`. Never use a LAN bind.

All responses are private/no-store. Host must be exactly localhost, 127.0.0.1,
or [::1] with the engine's port; an Origin, when present, must exactly match
`http://<Host>`. The web server proxies the documented read endpoints and narrow explicit writes from its
own loopback origin. No arbitrary filesystem path or upstream URL is accepted.
Native clients send no Origin. Authentication is enabled by the normal engine
startup; the local credential is obtained with `screenpipe auth token` using the
same SCREENPIPE_DATA_DIR. Client launchers pass it as SCREENPIPEOS_API_KEY without
printing it. SCREENPIPE_API_KEY can explicitly configure the engine's key. The web
proxy holds the credential server-side; it never sends the credential to the browser.

## History

As of v1.8.0 · Build 9BB26EAB.010, pass `ask=true` and a URL-encoded `q` to search for evidence. For example, `source:playback "blue cover" yesterday` matches a phrase on the previous local calendar day. Use up to 12 terms within 512 bytes. Unquoted common question words are ignored. Every term must match the same record across text, speaker, app or window metadata. Optional filters include `person:"Robin Lee"` (confirmed Zoom label takes precedence), `app:Keynote`, `source:mic|playback|audio|screen`, and one of `today`, `yesterday` or `on:2026-12-16`.

Ask returns the parsed `question` and `evidence` excerpts keyed by record ID. A mention is a keyword match. Verify the original before acting. Owner and due fields require explicit labels. Keep the same query and mode when paging. The default literal mode follows below.

`GET /history?kind=&q=&start=&end=&ascending=false&limit=50&cursor=`

- Omit start/end for **All Time**. Dates are RFC3339, start inclusive, end exclusive.
- q is a literal substring of screen full_text/accessibility text or audio transcript,
  with SQLite's default ASCII case-insensitivity. Percent and underscore are literal.
- limit is 1–100, default 50. q is at most 512 bytes.
- ascending=true starts at the oldest matching record. Default newest first.
- Response: `{items: [Record], next_cursor: string|null}`.
- Treat the cursor as opaque and URL-encode it. Repeat exactly the same filters.
  The cursor captures maximum frame/audio IDs at the initial page, excluding later
  inserts even if backdated. Ordering is SQLite normalized Julian timestamp
  (millisecond precision), kind, integer ID; ties are deterministic in either direction.
  Deletions take effect immediately. Refresh without a cursor to see new captures
  or updated transcripts. This is not a snapshot of mutable text fields.
- No age cutoff, global result cap, or offset. Each indexed branch fetches at most
  limit+1 rows before merging. Substring searches may scan history; requests time out
  after 15 seconds, allowing a narrower date range rather than silent truncation.
- Record: `{id:"screen:123"|"audio:456", kind:"screen"|"audio", record_id:123,
  timestamp:"RFC3339", text:"...", app_name:"...", window_name:"...",
  audio_source:"mic"|"playback"|null, zoom_label:string|null, media_url:"/frames/123"|"/history/audio/456", start_time:number|null, end_time:number|null}`.
  Audio start/end are seconds within the recording chunk. Local time is a client display concern.

`GET /history/bounds` → `{earliest:Record|null, latest:Record|null}` across both types.

`GET /frames/:id` → screenshot JPEG, including extraction from retained MP4.
Missing/evicted media returns an error; textual history may still be available.

`GET /history/audio/:transcription_id` → local audio chunk; supports a single
HTTP byte range (including suffix ranges) for playback/seeking. Paths are resolved
from DB IDs and constrained to the configured capture directory.

`GET /history/status` → `{version,build,data_dir,storage_available,health,retention}`.
health includes status, frame_status, audio_status, message, verbose_instructions,
and latest capture timestamps. retention includes enabled, retention_days, mode,
last_cleanup, last_error. Enabled=false means indefinite, regardless of stored days.
When the engine is unreachable, clients show an offline/reconnect-drive message.

## Administrative endpoints (not browser-proxied)

`GET /retention/status` and `POST /retention/configure` with
`{"enabled":false}` for indefinite, or `{"enabled":true,"retention_days":30,"mode":"all"}`.
Mode `media` preserves text but evicts older media; `all` removes records and media.
The setting is atomically saved in the configured directory and restored on restart.
Explicit `--retention-days`/`--retention-mode` take precedence. `--retention-days 0`
is the fresh-directory default. `POST /retention/run` requests cleanup; poll status.

`POST /data/delete-range` is the upstream deliberate deletion API. It takes start/end timestamps and local_only=true
for local files. Tests only use disposable fixtures; neither client offers deletion.

## Web launcher controls (v1.1)

The local web origin also exposes GET /control/status and explicit same-origin
POST /control/browse, /control/start and /control/stop. These supervise the single engine process;
they are not engine endpoints. The launcher checks the executable, port and storage directory before stopping a managed process.

Optional kind=audio or kind=screen filters on the server across all pages. Omit
kind for both. Changing kind invalidates the previous cursor.

## Speaker review (v1.2.0 · Build 9BB06A6A.003)

History records now also expose nullable speaker_id and speaker_name. Only audio
records can have a detected speaker group. A name is a user-supplied display label,
not proof of identity. The optional positive-integer speaker_id filter works
across All Time and every cursor page; changing it invalidates the old cursor.

POST /history/speakers/:id/label accepts exactly {"name":"..."}. Empty name removes
the label. Names are trimmed, at most 80 characters, and cannot contain control
characters. This updates one existing group only; it never merges groups or
changes embeddings or transcript assignments. Missing groups return 404.

The web proxy exposes this narrow write path under /api, requiring the exact
Origin, X-ScreenpipeOS-Control: 1, application/json, and at most 1024 request bytes.
No arbitrary speaker metadata, reassignment, merge or deletion is browser-proxied.
The native client can use the same authenticated engine endpoint.

ScreenpipeOS does not start the upstream calendar-based automatic name/merge
worker. Detected voice grouping remains available; names are entered explicitly.
The GUI calls persisted names saved labels and keeps the numeric group ID visible.

## Optional raw-audio loop (v1.3.0 · Build 9BB06ACB.004)

GET /history/audio-policy returns enabled (default false), minutes (60), scope,
boundary, cleanup_interval_seconds (10), last_run, last_error,
pending_file_deletions, failed_file_deletions, retained_buffer_chunks,
expired_chunks, expired_before_transcription, blocked_journals, protected_chunks,
and text_retention (the separate history-retention status).

POST /history/audio-policy accepts exactly {"enabled":true|false}. This enrolls
new recordings while enabled; it does not enroll existing archive rows. Turning
back on also resumes expiry for previously enrolled recordings. Turning off stops
new expiry but does not cancel committed file-deletion jobs. Whole-history finite
deletion and this audio-only mode are mutually exclusive through configuration
APIs (409 on conflict). Unknown fields are rejected (422); unavailable capture
storage or persistence returns 503. No arbitrary duration, path or SQL is accepted.

The browser proxy permits only these GET/POST paths, with the same exact-Origin,
X-ScreenpipeOS-Control: 1, JSON and 1024-byte rules as speaker labels. Merely
viewing the panel never enables expiry. Native clients can call the same API.
GET /history/audio/:id returns 410 when its raw audio was deliberately evicted;
the transcript record remains available through /history.
