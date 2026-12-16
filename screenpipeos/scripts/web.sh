#!/bin/zsh
set -eu
ROOT=${0:A:h:h:h}
exec node "$ROOT/screenpipeos/web/server.mjs" "$@"
