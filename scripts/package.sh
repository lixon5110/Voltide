#!/bin/bash
# Build a separate Apple silicon app, an Intel app and a Universal app.
# Each is signed, mounted and compared to its own source bundle.
set -euo pipefail
cd "$(dirname "$0")/.."
universal="$PWD/build/Voltide.app"
version=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$universal/Contents/Info.plist")
codesign --verify --strict --deep "$universal"
lipo "$universal/Contents/MacOS/Voltide" -verify_arch arm64 x86_64
test ! -e "$universal/Contents/Resources/fixture.js"
mkdir -p dist
work=$(mktemp -d "$PWD/build/packages.XXXXXXXX")
mounted="$work/mount"
mkdir "$mounted"
artwork=false
smoke=false
for choice in "$@"; do
    case "$choice" in
        --artwork) artwork=true ;;
        --launch-test) smoke=true ;;
        *) printf 'Unknown packaging option %s\n' "$choice" >&2; exit 2 ;;
    esac
done

if $smoke; then
    test "${RUNNER_ENVIRONMENT:-}" = github-hosted
    xcrun clang -fobjc-arc -Wall -Wextra -Wno-deprecated-declarations tests/launch.m \
      -framework AppKit -framework CoreGraphics -framework Foundation -o "$work/launch"
fi

check_bundle() {
    local source="$1" package="$2" architecture="$3"
    local contents="$package/Contents"
    codesign --verify --deep --strict --verbose=2 "$package"
    if [[ "$architecture" == universal ]]; then
        lipo "$contents/MacOS/Voltide" -verify_arch arm64 x86_64
    else
        test "$(lipo -archs "$contents/MacOS/Voltide")" = "$architecture"
    fi
    test -f "$contents/Resources/UI/index.html"
    test -f "$contents/Resources/UI/flow.js"
    test -f "$contents/Resources/UI/strings.js"
    test ! -e "$contents/Resources/fixture.js"
    test ! -e "$contents/Resources/demo.js"
    cmp "$source/Contents/MacOS/Voltide" "$contents/MacOS/Voltide"
    cmp "$source/Contents/Info.plist" "$contents/Info.plist"
}

files=()
for variant in arm64 intel-x86_64 universal; do
    arch=${variant#intel-}
    base="Voltide-$version-$variant"
    folder="$work/$variant"
    mkdir -p "$folder/unpacked"
    app="$universal"
    if [[ "$arch" != universal ]]; then
        app="$folder/Voltide.app"
        ditto "$universal" "$app"
        lipo "$universal/Contents/MacOS/Voltide" -thin "$arch" -output "$app/Contents/MacOS/Voltide"
        chmod 755 "$app/Contents/MacOS/Voltide"
        codesign --force --sign "${CODESIGN_IDENTITY:--}" --timestamp=none "$app"
    fi
    check_bundle "$app" "$app" "$arch"
    ditto -c -k --keepParent --norsrc "$app" "dist/$base.zip"
    ditto -x -k "dist/$base.zip" "$folder/unpacked"
    check_bundle "$app" "$folder/unpacked/Voltide.app" "$arch"
    if $artwork; then
        python3 scripts/installer.py build "dist/$base.dmg" "$app"
    else
        mkdir "$folder/disk"
        ditto "$app" "$folder/disk/Voltide.app"
        ln -s /Applications "$folder/disk/Applications"
        hdiutil create -ov -format UDZO -fs HFS+ -volname Voltide -srcfolder "$folder/disk" "dist/$base.dmg"
    fi
    hdiutil verify "dist/$base.dmg"
    hdiutil attach -readonly -nobrowse -mountpoint "$mounted" "dist/$base.dmg"
    trap 'hdiutil detach "$mounted"' EXIT
    test "$(readlink "$mounted/Applications")" = /Applications
    check_bundle "$app" "$mounted/Voltide.app" "$arch"
    if $artwork; then python3 scripts/installer.py verify "$mounted"; fi
    if $smoke && [[ "$arch" == "$(uname -m)" ]]; then
        mkdir "$folder/installed"
        copy="$folder/installed/Voltide.app"
        ditto "$mounted/Voltide.app" "$copy"
        check_bundle "$app" "$copy" "$arch"
        echo "Checking first launch of the $arch app copied from the DMG"
        "$work/launch" "$copy/Contents/MacOS/Voltide"
    fi
    hdiutil detach "$mounted"
    trap - EXIT
    files+=("$base.dmg" "$base.zip")
    echo "Verified $variant disk image and ZIP"
done
cd dist
if [[ -f Voltide-preview.html ]]; then files+=(Voltide-preview.html); fi
shasum -a 256 "${files[@]}" > SHA256SUMS.txt
shasum -a 256 -c SHA256SUMS.txt
