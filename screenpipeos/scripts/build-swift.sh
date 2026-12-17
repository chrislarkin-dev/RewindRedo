#!/bin/zsh
set -euo pipefail
ROOT=${0:A:h:h:h}
cd "$ROOT"
OUT="$ROOT/screenpipeos/dist"
mkdir -p "$OUT"
STAGE=$(mktemp -d "$OUT/build-XXXXXX")
APP="$STAGE/RewindRedo.app"
BUNDLE_ID=${REWINDREDO_BUNDLE_ID:-com.13to5.RewindRedo}
SIGN=${REWINDREDO_SIGN_IDENTITY:--}
[[ "$BUNDLE_ID" =~ '^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$' ]] || { echo 'Invalid bundle ID'; exit 1; }
[[ -x target/debug/screenpipe ]] || { echo 'Build the Rust engine first';exit 1; }
node screenpipeos/web/build.mjs

mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$ROOT/screenpipeos/native/.build/ModuleCache"
swiftc -parse-as-library -O -target arm64-apple-macosx14.0 -module-cache-path "$ROOT/screenpipeos/native/.build/ModuleCache" "$ROOT/screenpipeos/native/Sources/"*.swift -o "$APP/Contents/MacOS/RewindRedo"
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>RewindRedo</string><key>CFBundleIdentifier</key><string>com.13to5.RewindRedo</string><key>CFBundleName</key><string>RewindRedo</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>2.8.0</string><key>CFBundleVersion</key><string>20</string>
<key>CFBundleIconFile</key><string>RewindRedo.icns</string>
<key>NSMicrophoneUsageDescription</key><string>RewindRedo records audio for local transcripts when you choose Start recording.</string>
<key>NSAudioCaptureUsageDescription</key><string>Include system audio in your local history while recording.</string>
<key>NSHighResolutionCapable</key><true/><key>LSMinimumSystemVersion</key><string>14.0</string><key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
cp "$ROOT/LICENSE.md" "$APP/Contents/Resources/LICENSE.md"
swiftc -parse-as-library -target arm64-apple-macosx14.0 -module-cache-path "$ROOT/screenpipeos/native/.build/ModuleCache" "$ROOT/screenpipeos/native/LaunchNative.swift" -o "$ROOT/screenpipeos/native/.build/LaunchNative"
ICON="$ROOT/screenpipeos/native/.build/RewindRedo.iconset"
mkdir -p "$ICON"
swift -module-cache-path "$ROOT/screenpipeos/native/.build/ModuleCache" "$ROOT/screenpipeos/native/Icon.swift" "$ICON"
iconutil -c icns "$ICON" -o "$APP/Contents/Resources/RewindRedo.icns"
plutil -replace CFBundleIdentifier -string "$BUNDLE_ID" "$APP/Contents/Info.plist"
R="$APP/Contents/Resources/runtime"
D="$R/target/debug"
mkdir -p "$D" "$R/screenpipeos/"{web/dist,docs,scripts}
cp screenpipeos/docs/{Guide.html,example-playbook.json} "$APP/Contents/Resources/"
cp screenpipeos/scripts/control.mjs "$R/screenpipeos/scripts/"
cp screenpipeos/web/{engine-control,storage,server,access}.mjs "$R/screenpipeos/web/"
cp screenpipeos/web/dist/{style.css,index.html,app.js,features.js} "$R/screenpipeos/web/dist/"
printf '[]\n' > "$R/screenpipeos/docs/features.json"
cp target/debug/screenpipe "$D/"
swiftc -parse-as-library -O -D RR_POLICY -emit-library -Xlinker -install_name -Xlinker @loader_path/libRewindRules.dylib -target arm64-apple-macosx14.0 -module-cache-path "$ROOT/screenpipeos/native/.build/ModuleCache" screenpipeos/native/Sources/CapturePlan.swift -o target/debug/libRewindRules.dylib
codesign --force --sign - target/debug/libRewindRules.dylib
cp target/debug/libRewindRules.dylib "$D/"
NODE=$(command -v node)
if [[ "$(lipo -archs "$NODE")" == "arm64" ]]; then cp "$NODE" "$R/node"
else lipo "$NODE" -thin arm64 -output "$R/node"; fi
chmod +x "$R/node"
python3 screenpipeos/scripts/bundle-media.py "$D"
typeset -a opts
opts=(--force --sign "$SIGN")
if [[ "$SIGN" == "Developer ID Application:"* ]]; then opts+=(--timestamp --options runtime); fi
for component in "$D/"*.dylib "$D/"{ffmpeg,ffprobe,screenpipe} "$R/node"; do
    codesign "${opts[@]}" "$component"
    codesign --verify --strict "$component"
done
NOTICES="$APP/Contents/Resources/Notices"
mkdir -p "$NOTICES"
FFROOT=$(python3 -c 'import pathlib,shutil;print(pathlib.Path(shutil.which("ffmpeg")).resolve().parent.parent)')
for notice in COPYING.GPLv3 COPYING.LGPLv3 LICENSE.md; do
    if [[ -f "$FFROOT/$notice" ]]; then cp "$FFROOT/$notice" "$NOTICES/FFmpeg-$notice"; fi
done
"$D/ffmpeg" -L > "$NOTICES/FFmpeg.txt" 2>&1
"$D/ffmpeg" -version >/dev/null
"$D/ffprobe" -version >/dev/null
"$R/node" --version
codesign "${opts[@]}" "$APP"
codesign --verify --deep --strict "$APP"
if [[ "$SIGN" == "Developer ID Application:"* ]]; then
    python3 screenpipeos/scripts/audit-mac.py "$APP" --require-developer-id > "$STAGE/audit.json"
else
    python3 screenpipeos/scripts/audit-mac.py "$APP" > "$STAGE/audit.json"
fi
if [[ -e "$OUT/RewindRedo.app" ]]; then mv "$OUT/RewindRedo.app" "$STAGE/Previous.app"; fi
mv "$APP" "$OUT/RewindRedo.app"
APP="$OUT/RewindRedo.app"
printf '%s\n' "$APP"
