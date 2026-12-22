<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong> · <a href="README.ja.md">日本語</a></p>

<h1 align="center"><img src="UI/mark.svg" width="36" height="36" alt=""> Voltide</h1>
<p align="center">See live volts and watts in the Mac menu bar. Click to see where the power goes.</p>

<p align="center">
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.dmg"><img src="docs/images/arm64.svg" width="208" alt="Download the Apple silicon ARM64 DMG"></a>
  &nbsp;
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.dmg"><img src="docs/images/intel.svg" width="208" alt="Download the Intel x86_64 DMG"></a>
</p>
<p align="center"><a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.dmg">Universal DMG</a> · <a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-preview.html">Offline preview</a> · <a href="https://github.com/lixon5110/Voltide/releases/tag/v0.2.0">v0.2.0 beta</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/status-en-dark.png">
    <img src="docs/images/status-en.png" width="528" alt="Sample readings. The menu bar shows 12.14 V and 16.45 W. The adapter supplies 37.57 W and the battery receives 21.12 W.">
  </picture>
</p>

## Pick a download

Voltide supports **MacBooks running macOS 13 or later**. In the Apple menu , choose **About This Mac** and look for Chip or Processor. Every build includes English, Japanese and Simplified Chinese. Voltide follows your system language by default. To switch, press `⌘,` and choose **General → Language**.

| About This Mac | Architecture | Installer | Archive |
| --- | --- | --- | --- |
| Apple silicon, such as M1, M2, M3 or M4 | ARM64 | [Download DMG](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.zip) |
| Intel processor | x86_64 | [Download DMG](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.zip) |
| Unsure, or using both kinds of Mac | Universal | [Download DMG](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.zip) |

Open the disk image, drag **Voltide** to **Applications** and launch it. Monitoring needs no administrator privileges. **Intel Macs support live readings, history, CSV export and alerts.** Charge control requires a compatible Apple silicon MacBook and an optional service. We recommend macOS 15 or later for that service.

> This public beta has an ad hoc signature. It has no Apple Developer ID signature or notarization. Check the source and [SHA-256 checksums](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/SHA256SUMS.txt). If macOS blocks the app and you trust the download, follow [Apple’s instructions](https://support.apple.com/en-us/102445) or [build from source](docs/development.md).

## Read the menu bar

By default, Voltide reads **battery voltage in V** and **system power in W** once per second. Hover over the numbers to see battery current, signed battery power and adapter input. Click the numbers to open the panel. Click a power path to see more data. Right-click the menu bar item or use the four-square button to open the window. Closing the window leaves the meter running.

- In **Settings → Menu bar**, pair voltage with battery or adapter watts, show a single value or add the battery percentage. Choose a 1, 2 or 5 second interval. Hardware sensors can update more slowly.
- **Battery watts** are positive when charging and negative when discharging. If system power is unavailable, the default pair labels the alternate reading **Batt**. `≈` marks an estimate and `—` means no reading is available.
- **Data** shows voltage, charge level, temperature and three power readings over 6 hours, 24 hours or 7 days. It also shows capacity, cycle count and estimated battery health. Sensor availability varies by model.

## Control charging

On a compatible Mac, quit any other charge managers and open **Settings → Charging service → Install**. After your confirmation, macOS asks for administrator approval. Voltide downloads [batt 0.10.0](https://github.com/charlie0129/batt/releases/tag/v0.10.0) from GitHub, verifies its checksums and installs it as a root service that starts at boot. Local administrators can control the service. Voltide can also connect to a compatible external installation of batt 0.10.x.

- Drag the marker or click **Limit** to choose a preset. The initial limit is 80%. In direct mode, charging resumes below 75%. Set the limit to 100% to release it.
- Choose **Top Up** for one full charge. The usual limit returns afterward. You can schedule a top-up or limit change by day and time.
- Depending on the hardware, you can adjust the recharge gap, pause charging at high temperatures, start a timed discharge, and manage sleep and MagSafe light behavior. Calibration is experimental. It can take hours and causes extra battery wear.

<details>
<summary>See the main window and settings</summary>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/en-dark.png">
  <img src="docs/images/en.png" width="748" alt="Overview showing charge limit, power flow, current and temperature">
</picture>
<p><img src="docs/images/en-settings.png" width="748" alt="Settings for the menu bar, language, service and history"></p>
</details>

Screenshots and the offline preview use sample data. Download the HTML file and open it in a browser to try the controls without changing your Mac. The release checks cover app launch and rendering on macOS runners for both architectures. Protocol tests use simulated firmware. Charging, discharge and temperature protection still need validation on physical MacBooks.

## Privacy and removal

No account is required. By default, Voltide records a sample every five minutes and keeps seven days of readings and the last 60 events on this Mac. You can pause history, export a CSV or clear records in Settings. Preferences live in `~/Library/Application Support/Voltide/state.json`.

Alerts, schedules and temperature protection run while the app is open, even with the window closed. Quitting stops those features. A limit or calibration managed by the background service may continue. Before deleting the app, cancel calibration, restore adapter power, set the limit to 100% and remove the managed service under **Settings → Charging service**. Manage an external service through its original installer.

[User guide and troubleshooting](docs/guide.en.md) · [Build and test](docs/development.md) · [GitHub Actions](https://github.com/lixon5110/Voltide/actions/workflows/macos.yml)

Voltide is an independent project. [batt](https://github.com/charlie0129/batt/tree/v0.10.0) is distributed separately under [GPL v2](https://github.com/charlie0129/batt/blob/v0.10.0/LICENSE). See the [Lucide icon license](UI/Lucide-LICENSE.txt) and [artwork sources](Artwork).
