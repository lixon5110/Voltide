#!/bin/bash
# A universal AppKit application. No dependency manager or Xcode project generation.
set -euo pipefail
cd "$(dirname "$0")/.."
test "$(uname -s)" = Darwin || { echo 'Run this build on macOS with Xcode Command Line Tools.' >&2; exit 1; }
umask 022
python3 scripts/embed.py
name=Voltide
extra=(-DVT_DISTRIBUTION=1)
if [[ ${1:-} == --ui-test ]]; then
    name=VoltideProbe
    extra=(-DVT_UI_TEST -Itests tests/UIProbe.m)
fi
stage=$(mktemp -d "$PWD/build/stage.XXXXXXXX")
app="$stage/$name.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/UI"
cp Resources/Info.plist "$app/Contents/"
if [[ ${1:-} == --language ]]; then
    case "${2:-}" in zh-Hans|en|ja) ;; *) echo 'Expected zh-Hans, en or ja' >&2; exit 2 ;; esac
    /usr/libexec/PlistBuddy -c "Set :VTDefaultLanguage ${2%%-*}" "$app/Contents/Info.plist"
    /usr/libexec/PlistBuddy -c "Set :CFBundleDevelopmentRegion $2" "$app/Contents/Info.plist"
fi
cp Resources/AppIcon.icns Core/engine.js "$app/Contents/Resources/"
cp UI/* "$app/Contents/Resources/UI/"
if [[ "$name" == VoltideProbe ]]; then
    /usr/libexec/PlistBuddy -c 'Set :CFBundleIdentifier io.github.lixon5110.Voltide.Probe' "$app/Contents/Info.plist"
    cp tests/fixture.js "$app/Contents/Resources/"
fi
xcrun clang -arch arm64 -arch x86_64 -mmacosx-version-min=13.0 -O2 -fobjc-arc -fblocks \
    -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations \
    -Ibuild -INative Native/App.m Native/Activity.m Native/Runtime.m Native/Power.m Native/LocalHTTP.c \
    "${extra[@]}" \
    -framework Foundation -framework AppKit -framework IOKit -framework CoreFoundation \
    -framework WebKit -framework JavaScriptCore -framework ServiceManagement \
    -framework UserNotifications -framework UniformTypeIdentifiers -lcurl \
    -o "$app/Contents/MacOS/Voltide"
plutil -lint "$app/Contents/Info.plist"
lipo "$app/Contents/MacOS/Voltide" -verify_arch arm64 x86_64
codesign --force --sign "${CODESIGN_IDENTITY:--}" --timestamp=none "$app"
codesign --verify --deep --strict --verbose=2 "$app"
if [[ -d "build/$name.app" ]]; then mv "build/$name.app" "$stage/previous.app"; fi
mv "$app" "build/$name.app"
echo "Built $PWD/build/$name.app"
