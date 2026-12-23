#!/bin/bash
# Build this checkout using Apple's Command Line Tools. Neither the release
# binary nor the optional charging service is downloaded or run here.
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
cd "$(dirname "$0")/.."
edition=${1:-zh-Hans}
case "$edition" in
    zh-Hans) message='正在本机编译 Voltide…' ;;
    en) message='Building Voltide on this Mac…' ;;
    ja) message='この Mac で Voltide をビルドしています…' ;;
    *) echo 'Usage: bash scripts/install-local.sh [zh-Hans|en|ja] [--stage /absolute/folder]' >&2; exit 2 ;;
esac
if [[ $(uname -s) != Darwin || $(uname -r | cut -d. -f1) -lt 22 ]]; then
    echo 'Voltide requires macOS 13 or newer.' >&2; exit 1
fi
if [[ $EUID == 0 ]]; then echo 'Run this installer as your own user, without sudo.' >&2; exit 1; fi
if ! xcrun --find clang >/dev/null 2>&1 || ! xcrun --find python3 >/dev/null 2>&1; then
    echo 'Install Apple Command Line Tools with xcode-select --install, then retry.' >&2; exit 1
fi
# Staging is also exercised by macOS CI with a temporary Applications folder.
if (( $# > 1 )) && [[ $# != 3 || $2 != --stage || ${3:-} != /* ]]; then
    echo 'Expected --stage and an absolute destination folder.' >&2; exit 2
fi
echo "$message"
CODESIGN_IDENTITY=- /bin/bash scripts/build.sh --language "$edition"
xcrun clang -O2 -mmacosx-version-min=13.0 -fobjc-arc -Wall -Wextra \
    -framework AppKit -framework Foundation scripts/InstallLocal.m -o build/InstallLocal
app=$(build/InstallLocal "$PWD/build/Voltide.app" "$edition" "${3:-}")
codesign --verify --strict --deep "$app"
echo "$app"
if [[ $# -lt 2 ]]; then /usr/bin/open "$app"; fi
