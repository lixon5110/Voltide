#!/bin/bash
# Build nine independent, signed app bundles. --verify-only mounts the
# downloaded release artifacts again on a second host without rebuilding.
set -euo pipefail
cd "$(dirname "$0")/.."
universal="$PWD/build/Voltide.app"
plist=/usr/libexec/PlistBuddy
version=$("$plist" -c 'Print :CFBundleShortVersionString' Resources/Info.plist)
smoke=false
verify=false
for choice in "$@"; do
    case "$choice" in
        --artwork) ;; # Always include localized drag-to-install artwork.
        --launch-test) smoke=true ;;
        --verify-only) verify=true ;;
        *) printf 'Unknown packaging option %s\n' "$choice" >&2; exit 2 ;;
    esac
done

mkdir -p build dist
work=$(mktemp -d "$PWD/build/packages.XXXXXXXX")
mounted="$work/mount"
mkdir "$mounted"
if $verify; then
    (cd dist && shasum -a 256 -c SHA256SUMS.txt)
else
    codesign --verify --strict --deep "$universal"
    lipo "$universal/Contents/MacOS/Voltide" -verify_arch arm64 x86_64
    test ! -e "$universal/Contents/Resources/fixture.js"
fi
if $smoke; then
    test "${RUNNER_ENVIRONMENT:-}" = github-hosted
    test "${GITHUB_ACTIONS:-}" = true
    xcrun clang -fobjc-arc -Wall -Wextra -Wno-deprecated-declarations tests/launch.m \
      -framework AppKit -framework CoreGraphics -framework Foundation -o "$work/launch"
fi

check_bundle() {
    local package="$1" architecture="$2" edition="$3"
    local contents="$package/Contents"
    codesign --verify --deep --strict --verbose=2 "$package"
    if [[ "$architecture" == universal ]]; then
        lipo "$contents/MacOS/Voltide" -verify_arch arm64 x86_64
    else
        test "$(lipo -archs "$contents/MacOS/Voltide")" = "$architecture"
    fi
    test "$("$plist" -c 'Print :VTDefaultLanguage' "$contents/Info.plist")" = "${edition%%-*}"
    test "$("$plist" -c 'Print :CFBundleDevelopmentRegion' "$contents/Info.plist")" = "$edition"
    test "$("$plist" -c 'Print :CFBundleShortVersionString' "$contents/Info.plist")" = "$version"
    test "$("$plist" -c 'Print :CFBundleIdentifier' "$contents/Info.plist")" = io.github.lixon5110.Voltide
    cmp Core/engine.js "$contents/Resources/engine.js"
    cmp Resources/AppIcon.icns "$contents/Resources/AppIcon.icns"
    for source in UI/*; do cmp "$source" "$contents/Resources/$source"; done
    test ! -e "$contents/Resources/fixture.js"
    test ! -e "$contents/Resources/demo.js"
}
compare_apps() {
    cmp "$1/Contents/MacOS/Voltide" "$2/Contents/MacOS/Voltide"
    cmp "$1/Contents/Info.plist" "$2/Contents/Info.plist"
    cmp "$1/Contents/_CodeSignature/CodeResources" "$2/Contents/_CodeSignature/CodeResources"
}

files=()
for edition in zh-Hans en ja; do
  for variant in arm64 intel-x86_64 universal; do
    arch=${variant#intel-}
    base="Voltide-$version-$edition-$variant"
    folder="$work/$edition-$variant"
    mkdir -p "$folder/unpacked"
    app="$folder/Voltide.app"
    if ! $verify; then
        ditto "$universal" "$app"
        if [[ "$arch" != universal ]]; then
            lipo "$universal/Contents/MacOS/Voltide" -thin "$arch" -output "$app/Contents/MacOS/Voltide"
            chmod 755 "$app/Contents/MacOS/Voltide"
        fi
        "$plist" -c "Set :VTDefaultLanguage ${edition%%-*}" "$app/Contents/Info.plist"
        "$plist" -c "Set :CFBundleDevelopmentRegion $edition" "$app/Contents/Info.plist"
        codesign --force --sign "${CODESIGN_IDENTITY:--}" --timestamp=none "$app"
        check_bundle "$app" "$arch" "$edition"
        ditto -c -k --keepParent --norsrc "$app" "dist/$base.zip"
        python3 scripts/installer.py build "$edition" "dist/$base.dmg" "$app"
    fi
    ditto -x -k "dist/$base.zip" "$folder/unpacked"
    unpacked="$folder/unpacked/Voltide.app"
    check_bundle "$unpacked" "$arch" "$edition"
    if ! $verify; then compare_apps "$app" "$unpacked"; fi
    hdiutil verify "dist/$base.dmg"
    hdiutil attach -readonly -nobrowse -mountpoint "$mounted" "dist/$base.dmg"
    trap 'hdiutil detach "$mounted"' EXIT
    test "$(readlink "$mounted/Applications")" = /Applications
    check_bundle "$mounted/Voltide.app" "$arch" "$edition"
    compare_apps "$unpacked" "$mounted/Voltide.app"
    python3 scripts/installer.py verify "$edition" "$mounted"
    if $smoke && [[ "$arch" == "$(uname -m)" || "$arch" == universal ]]; then
        mkdir "$folder/installed"
        copy="$folder/installed/Voltide.app"
        ditto "$mounted/Voltide.app" "$copy"
        check_bundle "$copy" "$arch" "$edition"
        state="$HOME/Library/Application Support/Voltide/state.json"
        test ! -e "$state"
        echo "Launching $base on $(uname -m) from a copy of the mounted image"
        "$work/launch" "$copy/Contents/MacOS/Voltide"
        # Only a clean, ephemeral GitHub-hosted VM reaches this branch.
        if [[ -f "$state" ]]; then mv "$state" "$folder/first-launch.json"; fi
    fi
    hdiutil detach "$mounted"
    trap - EXIT
    files+=("$base.dmg" "$base.zip")
    echo "Verified $edition $variant disk image and ZIP"
  done
done
cd dist
if [[ -f Voltide-preview.html ]]; then files+=(Voltide-preview.html); fi
if ! $verify; then shasum -a 256 "${files[@]}" > SHA256SUMS.txt; fi
shasum -a 256 -c SHA256SUMS.txt
