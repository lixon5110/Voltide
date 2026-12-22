<p align="center"><img src="UI/mark.svg" width="82" height="82" alt=""></p>
<h1 align="center">Voltide</h1>
<p align="center">A MacBook battery manager for your menu bar. Set a limit at your desk and top up before you leave.</p>
<p align="center">
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.1.0/Voltide-0.1.0-universal.dmg"><strong>Download for Mac</strong></a> ·
  <a href="https://github.com/lixon5110/Voltide/releases/tag/v0.1.0">Release notes and checksums</a> ·
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.1.0/Voltide-preview.html">Offline demo</a> ·
  <a href="README.md">简体中文</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/en-dark.png">
  <img src="docs/images/en.png" alt="Voltide shows the battery level, limit, recharge range, health, temperature, power and recent history.">
</picture>

**v0.1.0 is a public beta for macOS 13 or later.** The universal app runs on Apple silicon and Intel. Charge controls require a compatible Apple silicon MacBook and an optional [batt service](https://github.com/charlie0129/batt/tree/v0.10.0). Availability depends on firmware and macOS. Intel MacBooks support monitoring, charts, CSV export and alerts.

## Get started

1. Open the DMG, drag Voltide to **Applications** and launch it from there. Click its menu bar icon for quick controls or right-click for the main window.
2. Monitoring works without an administrator prompt. To hear from Voltide at a particular charge level, enable alerts under **Settings → Notifications**. In monitor mode, charging continues after the alert.
3. For hardware control, quit other charge managers and check your system battery settings. Choose **Settings → Charging service → Install**. Review the permissions and approve the macOS prompt only if you want to install the service. The initial limit is 80%. In direct mode, charging resumes below 75%.

This build is ad hoc signed and has no Developer ID signature or Apple notarization. If Gatekeeper intervenes, verify the source and [SHA-256 checksums](https://github.com/lixon5110/Voltide/releases/download/v0.1.0/SHA256SUMS.txt). If you trust the app, Apple's [instructions](https://support.apple.com/en-us/102445) explain the per-app **Open Anyway** option in System Settings → Privacy & Security. Another option is to build from source.

## Charging and monitoring

| Feature | Behavior |
| --- | --- |
| Charge limit | Use presets or the slider. Setting 100% releases the limit. Native mode may offer only specific targets. |
| Sailing mode | Set the gap between the upper limit and recharge point on supported hardware. |
| Top up once | Charge to full for a trip and keep the usual limit for later. Schedule a top-up or a new limit by weekday and local time. |
| Discharge | Confirm a target of at least 20%. Voltide restores adapter power at the target or a service deadline of 5, 15 or 30 minutes, whichever comes first. Keep the lid open. |
| Heat protection | In direct mode, temporarily lower the cap at the selected temperature. Restore the previous limit after a 3 °C drop. |
| Insights | Inspect power flow, temperature, cycles, estimated health, capacity, current and voltage. Explore 6 hours, 24 hours or 7 days of records. |
| Optional controls | MagSafe LED, sleep behavior and experimental calibration depend on device support. Calibration may take hours and adds wear. It cannot recover lost capacity. |

The app has English and Simplified Chinese interfaces and light, dark and automatic appearances. The screenshots and offline demo use sample data. The Mac app uses IOKit readings and marks unavailable values with a dash.

## What runs on this Mac

- Installation downloads batt 0.10.0 from its upstream GitHub release. Voltide checks the archive and executable against pinned SHA-256 values. The launch daemon runs as root at boot. Local administrators can access its Unix socket. The app can also connect to a compatible external batt 0.10.x daemon.
- Close the window to keep schedules, heat protection and alerts active. Quitting Voltide stops those features. A saved limit or a calibration session can continue in the background. Manual discharge has a service deadline and Voltide requests restoration on sleep or quit.
- Readings stay in `~/Library/Application Support/Voltide/state.json`. Voltide samples every five minutes and keeps seven days of readings and up to 60 events. Pause recording, clear records or export a CSV in Settings.
- To uninstall, cancel any calibration, restore wall power and remove the managed service in **Settings → Charging service**. Turn off login launch, clear records if desired, quit and remove the application. Deleting the app alone leaves its service installed.

## Build

Use a Mac with Xcode Command Line Tools and Python 3. A normal build requires no third-party package manager and does not install a service.

```sh
git clone https://github.com/lixon5110/Voltide.git
cd Voltide
bash scripts/build.sh
open build/Voltide.app
```

Use `bash scripts/package.sh` for the DMG and ZIP. With Node.js 22+, run `bash scripts/check.sh` for the policy, transport and native smoke tests. See [development notes](docs/development.md) for the offline preview, WebKit and protocol tests.

Voltide is an independent project. [batt](https://github.com/charlie0129/batt/releases/tag/v0.10.0) is distributed separately under [GPL v2](https://github.com/charlie0129/batt/blob/v0.10.0/LICENSE). [Lucide license](UI/Lucide-LICENSE.txt) · [Original artwork](Artwork).
