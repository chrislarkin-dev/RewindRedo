#!/bin/zsh
# Local, unsigned disk image for testing on this Mac.
set -euo pipefail
ROOT=${0:A:h:h:h}
OUT="$ROOT/screenpipeos/dist"
APP="$OUT/RewindRedo.app"
codesign --verify --deep --strict "$APP"
VERSION=$(plutil -extract CFBundleShortVersionString raw "$APP/Contents/Info.plist")
STAGE=$(mktemp -d /private/tmp/RewindRedo-package-XXXXXXXX)
trap 'rm -rf "$STAGE"' EXIT
mkdir "$STAGE/image"
ditto "$APP" "$STAGE/image/RewindRedo.app"
ln -s /Applications "$STAGE/image/Applications"
cp "$APP/Contents/Resources/Guide.html" "$STAGE/image/Guide.html"
hdiutil create -quiet -format UDZO -volname RewindRedo -srcfolder "$STAGE/image" "$STAGE/local.dmg"
hdiutil verify -quiet "$STAGE/local.dmg"
IMAGE="$OUT/RewindRedo-$VERSION-arm64.dmg"
cp "$STAGE/local.dmg" "$IMAGE"
hdiutil verify -quiet "$IMAGE"
shasum -a 256 "$IMAGE"
