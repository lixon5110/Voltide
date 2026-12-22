#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app="$PWD/build/Voltide.app"
version=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$app/Contents/Info.plist")
codesign --verify --strict --deep "$app"
test ! -e "$app/Contents/Resources/fixture.js"
mkdir -p dist
base="Voltide-$version-universal"
ditto -c -k --keepParent --norsrc "$app" "dist/$base.zip"
if [[ ${1:-} == --artwork ]]; then
    python3 scripts/installer.py build "dist/$base.dmg"
else
    folder=$(mktemp -d "$PWD/build/disk.XXXXXXXX")
    ditto "$app" "$folder/Voltide.app"
    ln -s /Applications "$folder/Applications"
    hdiutil create -ov -format UDZO -fs HFS+ -volname Voltide -srcfolder "$folder" "dist/$base.dmg"
fi
hdiutil verify "dist/$base.dmg"
# Re-open both distribution formats to catch a broken archive, signature or path.
check_bundle() {
    local contents="$1/Voltide.app/Contents"
    codesign --verify --deep --strict --verbose=2 "$1/Voltide.app"
    lipo "$contents/MacOS/Voltide" -verify_arch arm64 x86_64
    test -f "$contents/Resources/UI/index.html"
    test ! -e "$contents/Resources/fixture.js"
    test ! -e "$contents/Resources/demo.js"
    cmp "$app/Contents/MacOS/Voltide" "$contents/MacOS/Voltide"
}
unpacked=$(mktemp -d "$PWD/build/unpacked.XXXXXXXX")
ditto -x -k "dist/$base.zip" "$unpacked"
check_bundle "$unpacked"
mounted=$(mktemp -d "$PWD/build/mount.XXXXXXXX")
hdiutil attach -readonly -nobrowse -mountpoint "$mounted" "dist/$base.dmg"
trap 'hdiutil detach "$mounted"' EXIT
test "$(readlink "$mounted/Applications")" = /Applications
check_bundle "$mounted"
if [[ ${1:-} == --artwork ]]; then python3 scripts/installer.py verify "$mounted"; fi
hdiutil detach "$mounted"
trap - EXIT
cd dist
shasum -a 256 "$base.zip" "$base.dmg" > SHA256SUMS.txt
if [[ -f Voltide-preview.html ]]; then shasum -a 256 Voltide-preview.html >> SHA256SUMS.txt; fi
shasum -a 256 -c SHA256SUMS.txt
