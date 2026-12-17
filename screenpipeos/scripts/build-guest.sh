#!/bin/zsh
set -euo pipefail
ROOT=${0:A:h:h:h}
cd "$ROOT"
plates=$1
APP="$ROOT/screenpipeos/dist/RewindRedo Guest.app"
R="$APP/Contents/Resources/runtime"
mkdir -p "$APP/Contents/MacOS" "$R/target/debug" "$R/screenpipeos/scripts" "$R/screenpipeos/web" "$R/samples"
cp screenpipeos/dist/RewindRedo.app/Contents/Info.plist "$APP/Contents/"
cp screenpipeos/dist/RewindRedo.app/Contents/Resources/{RewindRedo.icns,LICENSE.md} "$APP/Contents/Resources/"
plutil -replace CFBundleIdentifier -string local.rewindredo.guest.demo "$APP/Contents/Info.plist"
plutil -replace CFBundleName -string 'RewindRedo Guest' "$APP/Contents/Info.plist"
cp screenpipeos/scripts/control.mjs "$R/screenpipeos/scripts/"
cp screenpipeos/web/{engine-control,storage}.mjs "$R/screenpipeos/web/"
cp screenpipeos/native/guest-data.mjs "$R"
cp target/debug/{screenpipe,RewindMedia} "$R/target/debug/"
lipo /usr/local/bin/node -thin arm64 -output "$R/node"
chmod +x "$R/node"
codesign --force --sign - "$R/node"
for file in cover monday; do
    sips -s format jpeg "$plates/$file.png" --out "$R/samples/$file.jpg" >/dev/null
done
say -v Samantha -o "$ROOT/screenpipeos/dist/guest-review.aiff" 'Use the blue from the first Glacier cover. Send a proof to the design team before print.'
afconvert -f WAVE -d LEI16@16000 screenpipeos/dist/guest-review.aiff "$R/samples/review.wav"
swiftc -parse-as-library -O -D GUEST_DEMO -target arm64-apple-macosx14.0 -module-cache-path "$ROOT/screenpipeos/native/.build/ModuleCache" "$ROOT/screenpipeos/native/Sources/"*.swift "$ROOT/screenpipeos/native/GuestDemo.swift" -o "$APP/Contents/MacOS/RewindRedo"
codesign --force --sign - "$APP"
codesign --verify --deep --strict "$APP"
ditto -c -k --keepParent "$APP" "$ROOT/screenpipeos/dist/RewindRedo-Guest.zip"
