#!/bin/zsh
set -eu
ROOT=${0:A:h:h:h}
SCREENPIPE_DATA_DIR=$(node "$ROOT/screenpipeos/web/storage.mjs")
export SCREENPIPE_DATA_DIR
export RUST_LOG=${RUST_LOG:-error}
export SCREENPIPE_LOG=${SCREENPIPE_LOG:-error}
export SCREENPIPE_NO_REMINDERS=1
export SCREENPIPE_NO_UPDATE_CHECK=1
export REWINDREDO_REQUIRE_RULES=1
exec "$ROOT/target/debug/screenpipe" record --data-dir "$SCREENPIPE_DATA_DIR" --port "${SCREENPIPEOS_PORT:-3030}" --disable-telemetry --audio-transcription-engine whisper-tiny "$@"
