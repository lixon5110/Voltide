#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
node --test tests/engine.test.js tests/language.test.js tests/trace.test.js
python3 tests/transport.py
python3 tests/service.py
python3 tests/docs.py
sh -n Service/install.sh
sh -n Service/uninstall.sh
bash -n scripts/install-local.sh
bash -n tests/install-local.sh
python3 scripts/embed.py
if [[ $(uname -s) == Darwin ]]; then
    xcrun clang -mmacosx-version-min=13.0 -fobjc-arc -fblocks -O1 -Wall -Wextra -Wno-unused-parameter \
        -DVT_RUNTIME_TEST -INative -Ibuild tests/native.m Native/{Runtime.m,Power.m,LocalHTTP.c} \
        -framework Foundation -framework IOKit -framework JavaScriptCore -lcurl -o build/native-test
    VT_TEST_ROOT=$(mktemp -d "$PWD/build/runtime.XXXXXXXX") ./build/native-test
fi
