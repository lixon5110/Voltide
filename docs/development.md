# Building and testing Voltide

[简体中文使用手册](guide.md) · [English overview](../README.en.md) · [Workflow](../.github/workflows/macos.yml)

## Build a universal application

Use a Mac with Xcode Command Line Tools and Python 3. Run commands at the repository root. No installation script runs as part of a build, a launch test or a package check.

```sh
bash scripts/build.sh
open build/Voltide.app
```

The build invokes Apple Clang for arm64 and x86_64 with a minimum deployment target of macOS 13. It checks the app property list, verifies both architectures and signs the bundle ad hoc. A local identity can be supplied through `CODESIGN_IDENTITY`. The build script does not submit the app for notarization.

To package both formats, run the following after building the app. The first command is optional and requires Node.js 22 or later.

```sh
node scripts/preview.mjs
bash scripts/package.sh
(cd dist && shasum -a 256 -c SHA256SUMS.txt)
```

The packaging script checks the disk image, mounts it read-only, expands the ZIP in a temporary directory, verifies the signatures and both architectures, then compares the executables with the original. The standalone preview, when present, is checksummed separately.

The GitHub release also includes an illustrated Finder window with icon positions and standard and Retina backgrounds. For that variant use Python 3.12 and the pinned packaging tools. They stay in the build directory.

```sh
python3 -m venv build/image-tools
source build/image-tools/bin/activate
python3 -m pip install --only-binary=:all: --require-hashes -r scripts/dmg-requirements.txt
bash scripts/package.sh --artwork
```

To regenerate the illustration files use `node Artwork/coast.mjs` followed by `node Artwork/installer.mjs`. Run `python3 Artwork/icon.py` to regenerate the app icon. The last two commands use Inkscape. Pre-rendered assets are included in the repository.

## Application boundaries

| Location | Responsibility |
| --- | --- |
| [Native/App.m](../Native/App.m) | AppKit window, status item, popover, native confirmations, login item, notifications, CSV file picker and the validated WebKit message handler. |
| [Native/Power.m](../Native/Power.m) | Read-only IOKit and IOPS measurements, service discovery and JSON conversion. The main app never writes SMC keys. |
| [Native/Runtime.m](../Native/Runtime.m) | Private JavaScriptCore context on a serial queue, atomic saves, and the two fixed administrator actions. |
| [Core/engine.js](../Core/engine.js) | Measurement normalization, capability gates, read-back, temporary override recovery, weekly schedules and history retention. |
| [Native/LocalHTTP.c](../Native/LocalHTTP.c) | Allowed methods, routes and payloads over local Unix sockets. No redirects or proxy. Responses are capped at 64 KiB. |
| [UI](../UI) | Local HTML, original SVG scenery, styles and presentation logic in a nonpersistent WKWebView. UI messages describe user intents. They cannot supply shell commands, service paths or arbitrary URLs. |
| [Service](../Service) | The two fixed scripts are embedded into the native binary at build time by [embed.py](../scripts/embed.py). |
| [tests](../tests) | Simulated sensors, protocol tests, offline preview, WebKit checks and the separate AppKit rendering probe. These fixtures are excluded from the distribution app. |

### Optional charging service

A fresh installation uses a fixed release of [batt v0.10.0](https://github.com/charlie0129/batt/releases/tag/v0.10.0). The source corresponds to [f92b264](https://github.com/charlie0129/batt/tree/f92b26475274a0261eab536737a51177041aaf50). The executable is downloaded only when the user chooses to install the service and grants authorization through macOS. Neither the daemon executable nor its source is bundled with Voltide.

| File | Pinned SHA-256 |
| --- | --- |
| `batt-v0.10.0-darwin-arm64.tar.gz` | `fe4e3900c3388278c3af0892ae17dae12f800667bad24ce538ffda2e811f0d8f` |
| `batt` inside that archive | `5c2106741d881844ed6fbaf656a61f58c16bea2cbed93270ee75203f9af65100` |

The daemon runs as root under launchd. Its files and upstream license live in `/Library/PrivilegedHelperTools/io.github.lixon5110.Voltide/`. The parent directory is owned by `root:admin` with mode `0710`. batt allows non-root socket clients, so the directory restricts traversal to local administrators. **Any process running as a local administrator can communicate with that service.** The application also recognizes an existing root-owned `/var/run/batt.sock` when accessible. The managed service uses `/Library/LaunchDaemons/io.github.lixon5110.Voltide.batt.plist`. Only the managed installation is eligible for removal through the app.

Temperature holds and manual discharge are recorded locally before a request is sent. On a stable connection the app checks the new state after a write. To avoid undoing someone else's changes it abandons automatic recovery when the service identity, temporary cap or timer no longer matches. A scheduled action is recorded before execution to avoid replay after a restart. A crash or connection loss can still require manual recovery. See the [user guide](guide.md).

## Tests

### Policy and local transport

```sh
bash scripts/check.sh
```

Requires Node.js 22+, Python 3, a C compiler, and libcurl headers. On Linux the script runs the policy tests, a Unix socket integration test and shell syntax checks. On macOS it also compiles and runs an isolated native test using JavaScriptCore and read-only IOKit. That binary uses a temporary state directory, forces monitor mode and only compiles the AppleScript authorization wrapper to check syntax.

The manifest check reads the installer as text, parses the launchd property list, and checks the socket path, initial configuration and administrator access. Run `python3 tests/service.py --download` to verify the pinned upstream archive, binary, license and macOS minimum. This check does not execute or extract the binary onto the system.

### WebKit, accessibility and offline preview

```sh
npm ci --ignore-scripts
npx playwright install webkit
npm run test:ui
node tests/preview.cjs
npm run capture
```

On Linux, WebKit may require extra system packages. Playwright documents them under `npx playwright install --with-deps webkit`. Screenshots appear in `build/shots/`. The tests navigate the app, exercise settings and controls, inspect keyboard and pointer interaction, run automated axe checks and detect layout overflow across screen sizes. The preview test verifies state sharing between the main window and menu, checks for HTTP requests and confirms system-only commands stay inert.

For a Mac-native rendering check, run the separate probe from the repository root on a Mac with a graphical session.

```sh
bash scripts/build.sh --ui-test
build/VoltideProbe.app/Contents/MacOS/Voltide
```

This runs a separate bundle with sample data, takes snapshots of the actual WKWebView in both appearances and the status item popover, and exits. It never connects to a charging service.

### Test the real protocol against simulated firmware

This optional macOS test requires Go 1.25.x. It uses the upstream v0.10.0 test fixture for the SMC, battery, sleep and native limit implementations. The real HTTP handlers, JSON file store, the app's C transport and Voltide's policy engine communicate through a temporary user-owned socket. It does not start launchd or access the live SMC.

```sh
git clone --branch v0.10.0 --depth 1 https://github.com/charlie0129/batt.git build/batt-fixture
bash scripts/contract.sh build/batt-fixture
```

The test checks the exact upstream commit, overlays a test file using Go's `-overlay` option, and loads the default JSON from the installer. The five profiles cover legacy, Tahoe, firmware-managed, native slider and native exact targets. Their capabilities differ. A successful test verifies requests and state transitions against those handlers. It cannot verify the charging current of a physical MacBook.

## Before a hardware rollout

Verify the app on an expendable test account with an attended, compatible MacBook. Compare reported values with System Information, observe a real stop and recharge cycle, verify temporary top-up cancellation, check lid and sleep behavior, and confirm restoration and removal. Keep a power adapter available. Only evaluate calibration separately if warranted. Record firmware, model, macOS and service versions when reporting a problem. Omit serial numbers, file paths containing a username and other identifying data.

## Staging a GitHub release

1. Wait for the macOS workflow to pass on the intended push to `main`. Review a single universal artifact, including the mounted disk image, both architectures, the preview and all three hashes in `SHA256SUMS.txt`. The two runners produce independent builds. Keep the four files from one artifact together.
2. Create a draft with a semantic version such as `v0.1.0` and set its target to the full commit SHA of that build. Use the same version as the app. Mark the release as a prerelease while hardware validation is pending.
3. Update [the staging manifest](../releases/draft.json) with the draft ID, source commit, run and artifact IDs, the SHA-256 of the downloaded artifact archive and the SHA-256 of its `SHA256SUMS.txt` file. Review the change before merging it to `main`.
4. [The staging workflow](../.github/workflows/stage-release.yml) checks the build provenance and hashes before attaching files to that draft. It does not run the archived app, replace existing files, create a tag or publish the release. Re-running it can resume an interrupted upload if the existing files match.
5. Compare the four GitHub asset digests with the reviewed files. Publish the draft manually, then verify the public tag and downloads.
