# Building and testing Voltide

[简体中文](guide.md) · [User guide](guide.en.md) · [日本語](guide.ja.md) · [Workflow](../.github/workflows/macos.yml)

## Build a universal application

Use a Mac with Xcode Command Line Tools and Python 3. Run commands at the repository root. No installation script runs as part of a build, a launch test or a package check.

```sh
bash scripts/build.sh
open build/Voltide.app
```

The build invokes Apple Clang for arm64 and x86_64 with a minimum deployment target of macOS 13. It checks the app property list, verifies both architectures and signs the bundle ad hoc. A local identity can be supplied through `CODESIGN_IDENTITY`. The build script does not submit the app for notarization.

## Install from a checkout

On macOS 13 or later, run `bash scripts/install-local.sh zh-Hans` from a trusted checkout. Substitute `en` or `ja` for a different default language. Quit any existing instance first. The [installer](../scripts/install-local.sh) uses the Apple Clang and Python tools, builds the same two architectures as the release, checks the ad hoc signature, installs the app and launches it. No precompiled app is pulled into this path. Local preferences take precedence over package defaults.

The [copy helper](../scripts/InstallLocal.m) checks the bundle ID and build number, rejects links and uses Foundation’s same-volume replacement API. The default target is `/Applications`, with `~/Applications` as the fallback for new installations if the shared folder is read-only. An existing copy is updated in its original location. Pass `--stage /absolute/path` after the edition to test installation in that directory without launching. The helper is separate from the app and leaves the charging service and security preferences alone.

A local build requires Command Line Tools. The downloaded binaries are ad hoc signed. An ordinary downloaded DMG may still trigger Gatekeeper until it is signed with a Developer ID certificate and notarized.

## Build the localized packages

Use Python 3.12 with the pinned disk image tools. Node.js 22 or later builds the standalone preview. Run these commands after building the app.

```sh
python3 -m venv build/image-tools
source build/image-tools/bin/activate
python3 -m pip install --only-binary=:all: --require-hashes -r scripts/dmg-requirements.txt
node scripts/preview.mjs
bash scripts/package.sh
(cd dist && shasum -a 256 -c SHA256SUMS.txt)
```

Packaging copies the universal app, selects an architecture with `lipo` when necessary, sets `VTDefaultLanguage` and `CFBundleDevelopmentRegion` and signs each finished bundle. Each edition (`zh-Hans`, `en`, `ja`) ships in `arm64`, `intel-x86_64` and `universal`. Each combination has a DMG and a ZIP. The release includes 18 packages, the offline preview and a manifest of the 19 SHA-256 checksums.

Each disk image is mounted read-only. The verifier checks the Applications link, Finder placement, window geometry, volume icon and 1× and 2× TIFF frames. It checks both the mounted app and the expanded ZIP against the architecture, language, source resources and signature. The two bundles must have identical executable, property list and code resources.

On clean GitHub-hosted Macs, `--launch-test` copies the native and universal apps from the mounted images. [The launch check](../tests/launch.m) starts each production executable, waits for the window, then requests a normal quit. It refuses to run with an existing service or state file. A second Intel job uses `--verify-only --launch-test` to verify the exact macOS 26 release archive without rebuilding. Hosted Macs do not verify physical battery behavior.

Run `node Artwork/installer.mjs` to regenerate the Finder backgrounds and guide illustrations. `node Artwork/shadows.mjs` builds small reusable card edges and `python3 Artwork/icon.py` builds the app icon. These development tools use Inkscape. Pre-rendered assets are included.

## Application boundaries

| Location | Responsibility |
| --- | --- |
| [Native/App.m](../Native/App.m) | AppKit window, status item, popover, native confirmations, login item, notifications, CSV file picker and the validated WebKit message handler. |
| [Native/Power.m](../Native/Power.m) | IOKit and internal-battery IOPS readings, native menu titles, service discovery and JSON conversion. The app never writes SMC keys. |
| [Native/Activity.m](../Native/Activity.m) | Optional CPU ranking for main processes of visible applications. Sampling and icon rendering run off the main thread. |
| [Native/Runtime.m](../Native/Runtime.m) | Private JavaScriptCore context on a serial queue, atomic saves, and the two fixed administrator actions. |
| [Core/engine.js](../Core/engine.js) | Measurement normalization, capability gates, read-back, temporary override recovery, weekly schedules and history retention. |
| [Native/LocalHTTP.c](../Native/LocalHTTP.c) | Allowed methods, routes and payloads over local Unix sockets. No redirects or proxy. Responses are capped at 64 KiB. |
| [UI](../UI) | Local HTML, SVG power paths, three-language strings, styles and presentation logic in a nonpersistent WKWebView. UI messages describe user intents. They cannot supply shell commands, service paths or arbitrary URLs. |
| [Service](../Service) | The two fixed scripts are embedded into the native binary at build time by [embed.py](../scripts/embed.py). |
| [tests](../tests) | Simulated sensors, protocol tests, offline preview, WebKit checks and the separate AppKit rendering probe. These fixtures are excluded from the distribution app. |

### Window materials and motion

The AppKit host selects `NSGlassEffectView` at runtime on macOS 26 or later and `NSVisualEffectView` on earlier releases. The system glass surfaces sit behind the local WebKit controls. A guarded WebKit configuration SPI (`_setDrawsBackground:`) removes the opaque document backing when supported. This interface is outside the public SDK and may change. If it is absent, the view uses the built-in opaque presentation. Review this integration before considering Mac App Store distribution.

The sidebar and the Settings previews write the same `appearance` preference. A cached explicit choice in `VTLastAppearance` colors the launch frame. The engine's saved setting takes priority on the first sample. AppKit forwards the effective appearance, contrast and transparency preferences to both WebKit views, including a parked popover. The offline preview uses media queries. Display changes do not issue sensor requests.

The popover and main window keep separate render trees. Meter changes update text nodes, retarget ribbon coordinates and reuse the animated gradients. Plots outside the viewport skip live redraws. The display follows Reduce Motion and the in-app motion setting. Closing the window switches to accessory activation and leaves the native meter queue and status item intact.

### Live readings and languages

The serial meter queue owns its own JavaScriptCore context. Once every 1, 2 or 5 seconds it reads a small set of properties from `AppleSmartBattery`. It falls back to the internal IOPS power source for missing voltage or current. It prefers `InstantAmperage` and preserves a real zero. The fast path calls only `electric`. It never executes a charging command or records history. The menu bar receives changed readings. Visible charts also receive time-stamped samples when the reading is unchanged. A 30-minute RAM buffer keeps at most 3,601 rows and marks interruptions, sleep and clock changes. Weighted means and Wh estimates exclude gaps and split sign changes at zero. [Trace math](../UI/trace.js) retains both extrema when decimating the display. The cursor and calculations use raw samples. The native CSV exporter writes UTC timestamps with milliseconds. Screen sleep stops this timer. A separate 15-second policy loop handles service state and five-minute history samples.

Battery watts equal millivolts times signed milliamps divided by one million. Direct `SystemLoad` and `SystemPowerIn` take priority. If needed, Voltide derives input from the adapter's measured voltage and current, and estimates system demand from input minus signed battery power. On battery alone, the discharge rate can estimate demand. An estimate gets `≈` on screen. The default meter uses battery volts and signed battery watts. The optional system load pair labels a battery fallback when no system reading is available. Missing fields stay empty in CSV.

The app supports `zh`, `en` and `ja`. [Native language selection](../Native/VTLanguage.h) uses the signed edition, with `zh` as the default even on other system locales. Only the explicit System option looks up the first supported preferred language. A switch to another language edition applies its language while preserving all other settings. The device descriptor carries that choice to WebKit. [UI messages](../UI/strings.js) group three translations per key and support numbered arguments for natural word order. Alerts, notifications, menus and tooltips use the same language preference. The tests check argument parity, system fallback and preference persistence. Preview controls are localized separately in [the offline shell](../tests/preview.html).

### Detection and health score

`Native/Power.m` ranks internal IOPS sources and excludes empty slots and UPS entries. It treats the battery registry and IOPS as independent sources. An explicit absence invalidates only that source. The JSON bridge emits `true` or `false` for presence, and the engine also accepts the old integer encoding. A battery can be present before a valid percentage arrives. The app retries every two seconds for about six seconds on notebooks, resets its live meter on wake or refresh, and invalidates in-flight samples across power-source changes. Partial readings cannot authorize new charge actions. Restoring a temporary hold or ending discharge remains possible.

`b.health` and `health_percent` are retained capacity, rounded to an integer and capped at 100. The engine rejects mismatched inputs above 130% of design. `b.rating.value` subtracts up to ten points based on the ratio of actual cycles to the reported design count. Fair, Poor, Check Battery and Permanent Battery Failure cap the result at 89, 69, 69 and 49 respectively. No cycle limit is inferred from the CPU type. Missing capacity yields no score. A missing counter skips the deduction. These are Voltide display rules only. See [the scoring example](guide.en.md#check-the-health-score).

The native tests exercise synthetic registry and IOPS dictionaries through NSJSONSerialization and JavaScriptCore. The WebKit probe sends the same type of input to the actual status item, dashboard and health page on both hosts. CI does not measure a physical MacBook battery.

### Optional charging service

A fresh installation uses a fixed release of [batt v0.10.0](https://github.com/charlie0129/batt/releases/tag/v0.10.0). The source corresponds to [f92b264](https://github.com/charlie0129/batt/tree/f92b26475274a0261eab536737a51177041aaf50). The executable is downloaded only when the user chooses to install the service and grants authorization through macOS. Neither the daemon executable nor its source is bundled with Voltide.

| File | Pinned SHA-256 |
| --- | --- |
| `batt-v0.10.0-darwin-arm64.tar.gz` | `fe4e3900c3388278c3af0892ae17dae12f800667bad24ce538ffda2e811f0d8f` |
| `batt` inside that archive | `5c2106741d881844ed6fbaf656a61f58c16bea2cbed93270ee75203f9af65100` |

The daemon runs as root under launchd. Its files and upstream license live in `/Library/PrivilegedHelperTools/io.github.lixon5110.Voltide/`. The parent directory is owned by `root:admin` with mode `0710`. batt allows non-root socket clients, so the directory restricts traversal to local administrators. **Any process running as a local administrator can communicate with that service.** The application also recognizes an existing root-owned `/var/run/batt.sock` when accessible. The managed service uses `/Library/LaunchDaemons/io.github.lixon5110.Voltide.batt.plist`. Only the managed installation is eligible for removal through the app.

New installations set `controlMagSafeLED` to `disabled`, leaving the MagSafe indicator under system control. The transport rejects the LED route for every payload. Existing service configurations remain unchanged.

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
node tests/status.cjs
```

On Linux, WebKit may require extra system packages. Playwright documents them under `npx playwright install --with-deps webkit`. Screenshots appear in `build/shots/`. The tests navigate the app, exercise settings and controls, inspect keyboard and pointer interaction, run automated axe checks and detect layout overflow across screen sizes. The preview test verifies state sharing between the main window and menu, checks for HTTP requests and confirms system-only commands stay inert.

For a Mac-native rendering check, run the separate probe from the repository root on a Mac with a graphical session.

```sh
bash scripts/build.sh --ui-test
build/VoltideProbe.app/Contents/MacOS/Voltide
```

This runs a separate bundle with sample data. It checks native glass availability on macOS 26, menu localization and status text, captures the dashboard, power view and popover, then closes and reopens the window to verify both activation policies. The WebKit stress test runs a separate sequence of interrupted power transitions. It checks gradient clocks, clip paths, graph cursor retention and both motion preferences. Frame intervals depend on the rendering host. It never connects to a charging service.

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

1. Wait for the macOS workflow to pass on the intended push to `main`. Review `Voltide-packages-macos-26`, including the nine disk images and matching ZIPs, the preview and all nineteen hashes in `SHA256SUMS.txt`. Keep the twenty files from this one artifact together.
2. Create a draft with a semantic version such as `v0.4.1` and set its target to the full commit SHA of that build. Use the same version as the app. Mark the release as a prerelease while hardware validation is pending.
3. Update [the staging manifest](../releases/draft.json) with the draft ID, source commit, run and artifact IDs, the SHA-256 of the downloaded artifact archive and the SHA-256 of its `SHA256SUMS.txt` file. Review the change before merging it to `main`.
4. [The staging workflow](../.github/workflows/stage-release.yml) checks the build provenance and hashes before attaching files to that draft. It does not run the archived app, replace existing files, create a tag or publish the release. Re-running it can resume an interrupted upload if the existing files match.
5. Compare the twenty GitHub asset digests with the reviewed files. Publish the draft manually, then verify the public tag and downloads.
