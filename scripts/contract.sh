#!/bin/bash
# Build the upstream HTTP handlers on macOS, using its simulated SMC test fixture.
# No privileged actions or live battery controls. Use a separate v0.10.0 checkout.
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
upstream="$1"
test "$(git -C "$upstream" rev-parse HEAD)" = "f92b26475274a0261eab536737a51177041aaf50"
mkdir -p build
cc -O2 -Wall -Wextra -Werror -DVT_TEST -INative tests/contract/request.c Native/LocalHTTP.c -lcurl -o build/contract-request
export VOLTIDE_DEFAULTS="$root/build/contract-defaults.json"
export VOLTIDE_REQUEST="$root/build/contract-request" VOLTIDE_CLIENT="$root/tests/contract/client.cjs"
python3 - "$upstream" <<'PY'
from pathlib import Path
import json, sys
install = Path("Service/install.sh").read_text().splitlines()
initial = next(line.split("'")[1] for line in install if line.endswith(" > batt.json"))
Path("build/contract-defaults.json").write_text(json.dumps(json.loads(initial)))
dest = Path(sys.argv[1]).resolve() / "pkg/daemon/voltide_test.go"
src = Path("tests/contract/voltide_test.go").resolve()
Path("build/contract-overlay.json").write_text(json.dumps({"Replace": {str(dest):str(src)}}))
PY
cd "$upstream"
go test -v -count=1 -timeout=120s -run '^TestVoltideClient$' \
  -overlay "$root/build/contract-overlay.json" \
  -ldflags '-X github.com/charlie0129/batt/pkg/version.Version=v0.10.0' ./pkg/daemon
