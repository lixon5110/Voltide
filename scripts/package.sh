#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app="$PWD/build/Voltide.app"
version=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$app/Contents/Info.plist")
codesign --verify --strict --deep "$app"
test ! -e "$app/Contents/Resources/fixture.js"
mkdir -p dist
folder=$(mktemp -d "$PWD/build/disk.XXXXXXXX")
ditto "$app" "$folder/Voltide.app"
ln -s /Applications "$folder/Applications"
base="Voltide-$version-universal"
ditto -c -k --keepParent --norsrc "$app" "dist/$base.zip"
hdiutil create -ov -format UDZO -fs HFS+ -volname Voltide -srcfolder "$folder" "dist/$base.dmg"
hdiutil verify "dist/$base.dmg"
cd dist
shasum -a 256 "$base.zip" "$base.dmg" > SHA256SUMS.txt
shasum -a 256 -c SHA256SUMS.txt
