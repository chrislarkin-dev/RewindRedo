#!/bin/zsh
set -eu
ROOT=${0:A:h:h:h}
APP="$ROOT/screenpipeos/dist/RewindRedo.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$ROOT/screenpipeos/native/.build/ModuleCache"
swiftc -parse-as-library -O -target arm64-apple-macosx14.0 -module-cache-path "$ROOT/screenpipeos/native/.build/ModuleCache" "$ROOT/screenpipeos/native/Sources/"*.swift -o "$APP/Contents/MacOS/RewindRedo"
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>RewindRedo</string><key>CFBundleIdentifier</key><string>local.rewindredo.history</string><key>CFBundleName</key><string>RewindRedo</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>1.4.0</string><key>CFBundleVersion</key><string>5</string>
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
codesign --force --sign - "$APP"
printf '%s\n' "$APP"
