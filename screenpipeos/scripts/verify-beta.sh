#!/bin/zsh
# Run against a workspace bundle, never an installed copy. No live capture.
set -euo pipefail
cd "${0:A:h:h:h}"
APP="$PWD/screenpipeos/dist/RewindRedo.app"
[[ -d "$APP" && ! -L "$APP" ]] || { echo "Build the Mac app first." >&2; exit 1; }
[[ -z "${PYTHONOPTIMIZE:-}" ]] || { echo "Python assertions must be enabled." >&2; exit 1; }
command -v chrome-headless >/dev/null
TEMP_ROOT=$(mktemp -d "${TMPDIR:-/tmp}/RewindRedoRules-XXXXXXXX")
trap 'rm -rf "$TEMP_ROOT"' EXIT
swiftc -parse-as-library -module-cache-path "$PWD/screenpipeos/native/.build/ModuleCache" screenpipeos/native/Sources/CapturePlan.swift screenpipeos/native/Sources/ManualSnapshot.swift screenpipeos/native/Sources/SnapshotControls.swift screenpipeos/native/Sources/VisualTimeline.swift screenpipeos/native/VerifyManualSnapshot.swift -o "$TEMP_ROOT/manual"
"$TEMP_ROOT/manual"
swiftc -parse-as-library -module-cache-path "$PWD/screenpipeos/native/.build/ModuleCache" screenpipeos/native/Sources/TimedRestart.swift screenpipeos/native/VerifyTimedRestart.swift -o "$TEMP_ROOT/timed-restart"
"$TEMP_ROOT/timed-restart"
swiftc -parse-as-library -module-cache-path "$PWD/screenpipeos/native/.build/ModuleCache" screenpipeos/native/Sources/SettingsRevision.swift screenpipeos/native/VerifySettingsRevision.swift -o "$TEMP_ROOT/settings-revision"
"$TEMP_ROOT/settings-revision"
swiftc -parse-as-library -target arm64-apple-macosx14.0 -module-cache-path "$PWD/screenpipeos/native/.build/ModuleCache" screenpipeos/native/Sources/{CapturePlan,ManualSnapshot,SearchHighlights}.swift screenpipeos/native/VerifySnapshotOCR.swift -o "$TEMP_ROOT/ocr"
"$TEMP_ROOT/ocr"
python3 screenpipeos/scripts/verify-snapshot-words.py
python3 screenpipeos/scripts/verify-thumbnail-benchmark.py
swiftc -parse-as-library -module-cache-path "$PWD/screenpipeos/native/.build/ModuleCache" screenpipeos/native/Sources/EngineHealth.swift screenpipeos/native/VerifyEngineHealth.swift -o "$TEMP_ROOT/health"
"$TEMP_ROOT/health"
python3 screenpipeos/scripts/verify-destination.py
python3 screenpipeos/scripts/verify-audit.py "$APP"
swiftc -parse-as-library -D HISTORY_PROBE -target arm64-apple-macosx14.0 \
  -module-cache-path "$PWD/screenpipeos/native/.build/ModuleCache" \
  screenpipeos/native/Sources/*.swift screenpipeos/native/VerifyRules.swift -o "$TEMP_ROOT/check"
SCREENPIPEOS_DATA_DIR="$TEMP_ROOT" "$TEMP_ROOT/check" "$APP/Contents/Resources/runtime/target/debug/libRewindRules.dylib"
python3 screenpipeos/scripts/verify-media.py "$APP"
python3 screenpipeos/scripts/verify-movie.py
python3 screenpipeos/scripts/verify-sounds.py
python3 screenpipeos/scripts/verify-restore.py "$APP"
python3 screenpipeos/scripts/verify-installed.py "$APP" --speech --browser --hybrid
for test in watchdog overload restart security-unit guide redo concepts; do
  node "screenpipeos/web/tests/$test.mjs"
done
echo "PASS workspace beta checks. Independent Mac acceptance remains separate."
