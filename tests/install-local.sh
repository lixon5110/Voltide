#!/bin/bash
# Use only the disposable GitHub macOS runner. Never touch its Applications folder.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $(uname -s) == Darwin && ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted ]]
out=$(mktemp -d "$PWD/build/local-install.XXXXXXXX")
folder="$out/模拟安装 Applications"
app="$folder/Voltide.app"
plist="$app/Contents/Info.plist"
xcrun clang -fobjc-arc -Wall -Wextra -Wno-deprecated-declarations tests/launch.m \
    -framework AppKit -framework CoreGraphics -framework Foundation -o "$out/launch"
for language in zh-Hans ja en; do
    bash scripts/install-local.sh "$language" --stage "$folder"
    codesign --verify --strict --deep "$app"
    lipo "$app/Contents/MacOS/Voltide" -verify_arch arm64 x86_64
    test "$(/usr/libexec/PlistBuddy -c 'Print :VTDefaultLanguage' "$plist")" = "${language%%-*}"
    test "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleDevelopmentRegion' "$plist")" = "$language"
    diff -r UI "$app/Contents/Resources/UI"
    cmp Core/engine.js "$app/Contents/Resources/engine.js"
    test ! -e "$app/Contents/Resources/UI/stale"
    state="$HOME/Library/Application Support/Voltide/state.json"
    test ! -e "$state"
    "$out/launch" "$app/Contents/MacOS/Voltide"
    if [[ -f "$state" ]]; then mv "$state" "$out/$language.json"; fi
    echo "Installed and launched $language on $(uname -m)"
    if [[ "$language" != en ]]; then touch "$app/Contents/Resources/UI/stale"; fi
done
if bash scripts/install-local.sh unsupported --stage "$folder"; then exit 1; fi
protect() {
    local status=0
    build/InstallLocal "$PWD/build/Voltide.app" en "$out/$1" || status=$?
    test "$status" = 3
}
mkdir -p "$out/unknown/Voltide.app" "$out/alias"
echo 'keep' >"$out/unknown/Voltide.app/user-file"
protect unknown
test "$(cat "$out/unknown/Voltide.app/user-file")" = keep
ln -s "$app" "$out/alias/Voltide.app"
protect alias
test -L "$out/alias/Voltide.app"
mkdir "$out/newer"
ditto "$app" "$out/newer/Voltide.app"
/usr/libexec/PlistBuddy -c 'Set :CFBundleVersion 9999' "$out/newer/Voltide.app/Contents/Info.plist"
protect newer
test "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$out/newer/Voltide.app/Contents/Info.plist")" = 9999
codesign --verify --strict --deep "$app"
echo "Source installer preserved unrelated files, symlinks and newer versions."
