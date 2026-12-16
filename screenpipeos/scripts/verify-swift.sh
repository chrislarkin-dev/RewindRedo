#!/bin/zsh
set -eu
ROOT=${0:A:h:h:h}
export SCREENPIPE_DATA_DIR=${SCREENPIPEOS_DATA_DIR:-$ROOT/.screenpipeos-test/shared}
export SCREENPIPEOS_PORT=${SCREENPIPEOS_PORT:-3031}
export SCREENPIPEOS_API_URL=${SCREENPIPEOS_API_URL:-http://127.0.0.1:$SCREENPIPEOS_PORT}
export SCREENPIPEOS_API_KEY=${SCREENPIPEOS_API_KEY:-$("$ROOT/target/debug/screenpipe" auth token)}
swiftc -parse-as-library -D HISTORY_PROBE -target arm64-apple-macosx14.0 -module-cache-path "$ROOT/screenpipeos/native/.build/ModuleCache" "$ROOT/screenpipeos/native/Sources/"*.swift "$ROOT/screenpipeos/native/VerifyHistory.swift" -o "$ROOT/screenpipeos/native/.build/VerifyHistory"
exec "$ROOT/screenpipeos/native/.build/VerifyHistory"
