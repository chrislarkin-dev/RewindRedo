#!/bin/zsh
set -eu
ROOT=${0:A:h:h:h}
export SCREENPIPE_DATA_DIR=${SCREENPIPEOS_DATA_DIR:-$ROOT/.screenpipeos-data}
# Finder and the standard launcher let the app obtain a credential only
# after a managed engine starts. Explicit origins connect to an external engine.
if [[ -n "${SCREENPIPEOS_API_URL:-}" && -z "${SCREENPIPEOS_API_KEY:-}" ]]; then
    export SCREENPIPEOS_API_KEY=$("$ROOT/target/debug/screenpipe" auth token)
fi
exec "$ROOT/screenpipeos/native/.build/LaunchNative" "$ROOT/screenpipeos/dist/RewindRedo.app"
