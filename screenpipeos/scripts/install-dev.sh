#!/bin/zsh
# Install a per-user development copy. Never elevate, stop an app or run a hook.
set -euo pipefail
ROOT=${0:A:h:h:h}
SRC="$ROOT/screenpipeos/dist/RewindRedo.app"
BASE="$HOME/Applications"
DEST="$BASE/RewindRedoDev.app"
ID=com.13to5.RewindRedo.dev
[[ $EUID != 0 && ! -L "$BASE" && ! -L "$DEST" ]] || exit 1
mkdir -p "$BASE"
[[ -O "$BASE" ]] || exit 1
verify_id() {
    [[ "$(plutil -extract CFBundleIdentifier raw "$1/Contents/Info.plist")" == "$2" ]] || exit 1
    codesign --verify --deep --strict "$1"
}
check_idle() {
    if pgrep -f "^$DEST/Contents/" >/dev/null; then
        echo "Stop the Dev engine and quit RewindRedoDev before updating." >&2
        exit 1
    fi
}
verify_id "$SRC" com.13to5.RewindRedo
if [[ -e "$DEST" ]]; then verify_id "$DEST" "$ID"; fi
check_idle
STAGE=$(mktemp -d "$BASE/.rrdev-XXXXXXXX")
APP="$STAGE/RewindRedoDev.app"
ditto "$SRC" "$APP"
plutil -replace CFBundleIdentifier -string "$ID" "$APP/Contents/Info.plist"
plutil -replace CFBundleName -string RewindRedoDev "$APP/Contents/Info.plist"
plutil -insert CFBundleDisplayName -string RewindRedoDev "$APP/Contents/Info.plist"
codesign --force --sign - "$APP"
verify_id "$APP" "$ID"
if [[ "${1:-}" == "--check-only" ]]; then
    rm -rf "$STAGE"
    echo "Verified Dev bundle. No changes to installed applications."
    exit 0
fi
check_idle
if [[ -e "$DEST" ]]; then mv "$DEST" "$STAGE/previous.app"; fi
if ! mv "$APP" "$DEST"; then
    if [[ -d "$STAGE/previous.app" ]]; then mv "$STAGE/previous.app" "$DEST"; fi
    exit 1
fi
verify_id "$DEST" "$ID"
if [[ -d "$STAGE/previous.app" ]]; then
    mv "$STAGE/previous.app" "$HOME/.Trash/RewindRedoDev-$(date +%s).app"
fi
if [[ -f "$STAGE/.DS_Store" ]]; then unlink "$STAGE/.DS_Store"; fi
rmdir "$STAGE"
echo "$DEST"
