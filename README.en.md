<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong> · <a href="README.ja.md">日本語</a></p>

<h1 align="center"><img src="UI/mark.svg" width="36" height="36" alt=""> Voltide</h1>
<p align="center">Live battery voltage and signed watts in the Mac menu bar. Click to see where the power goes.</p>

<p align="center">
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-arm64.dmg"><img src="docs/images/arm64.svg" width="208" alt="Download the Apple silicon ARM64 DMG"></a>
  &nbsp;
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-intel-x86_64.dmg"><img src="docs/images/intel.svg" width="208" alt="Download the Intel x86_64 DMG"></a>
</p>
<p align="center"><a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-universal.dmg">Universal DMG</a> · <a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-preview.html">Offline preview</a> · <a href="https://github.com/lixon5110/Voltide/releases/tag/v0.4.1">v0.4.1 beta</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/status-en-dark.png">
    <img src="docs/images/status-en.png" width="528" alt="Sample readings. The menu bar shows 12.14 V and +21.12 W. The adapter supplies 37.57 W and the battery receives 21.12 W.">
  </picture>
</p>

## Install locally without a security exception

If macOS blocks the downloaded app, you can build this release on your Mac. Quit any running copy with `⌘Q`. Once you trust the source, paste this line into Terminal.

```sh
(d=$(mktemp -d) && /usr/bin/git -c advice.detachedHead=false clone -q --depth 1 -b v0.4.1 https://github.com/lixon5110/Voltide.git "$d" && /bin/bash "$d/scripts/install-local.sh" en)
```

Requires Apple Command Line Tools. If prompted, install the tools and repeat the command. It builds the universal app, installs it in Applications and launches it. New installs use `~/Applications` if the shared folder is read-only. It needs no `sudo`, leaves security settings unchanged and skips the optional charging service.

## Download Voltide in English

For **MacBooks running macOS 13 or later**. These installers open in English regardless of the system language. Choose [简体中文](README.md) or [日本語](README.ja.md) for the other editions. The default edition is Simplified Chinese. Install just one copy.

| About This Mac | Architecture | Installer | Archive |
| --- | --- | --- | --- |
| Apple silicon, such as M1, M2, M3 or M4 | ARM64 | [Download DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-arm64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-arm64.zip) |
| Intel processor | x86_64 | [Download DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-intel-x86_64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-intel-x86_64.zip) |
| Unsure, or using both kinds of Mac | Universal | [Download DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-universal.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-universal.zip) |

Choose Apple menu  → About This Mac and look for Chip or Processor. Open the DMG, drag **Voltide** on the left to **Applications** on the right, then open the copy in Applications. Press `⌘,` and choose **General → Language** to change languages or follow macOS.

<p align="center"><img src="docs/images/installer-en.png" width="530" alt="Installation illustration showing Voltide on the left and Applications on the right"></p>

> This public beta is ad hoc signed. It has no Apple Developer ID signature or notarization. Check the source and [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/SHA256SUMS.txt) before installing. See [Apple’s guidance](https://support.apple.com/en-us/102445) if macOS blocks an app, or [build from source](docs/development.md).

## Read the menu bar

`12.14 V  +21.12 W` means the pack measures 12.14 volts and is charging at 21.12 watts. **Positive watts mean charging. Negative watts mean discharging.** In the example above the adapter supplies 37.57 W, with 16.45 W going to the Mac. Hover for details, click to open the popover, or click its diagram to inspect live readings. `≈` marks estimates. Missing readings appear as `—`.

- **Menu Bar** lets you switch to system load, adapter input or a single value and add the battery level. The meter samples every second by default, with 2 and 5 second options. Hardware sensors may update less often.
- **Popover** lets you choose the power diagram, voltage, current and watts. The diagram changes as the Mac switches between charging, holding, discharging and drawing from both sources. You can turn off motion effects. Voltide also respects Reduce Motion.
- **Right-click the readings** or use the four-square button to open the dashboard with its Dock icon. The red close button or `⌘W` hides the icon and leaves the menu bar meter running. Use `⌘Q` to quit.

Use the appearance icon at the bottom of the sidebar or press `⌘,` to choose Auto, Light or Dark. Both windows change together and the graph cursor stays in place. Voltide respects Reduce Transparency, Increase Contrast and Reduce Motion.

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/en-dark.png">
  <img src="docs/images/en.png" width="1064" alt="Battery and adapter specifications, live graphs, power flow and battery health">
</picture></p>

## Inspect a spike or look back over a week

**Power Monitor** shows the past 1, 5 or 30 minutes of battery watts, voltage, current, system load, adapter watts and volts, and temperature. Use the pointer or arrow keys to inspect a sample. Energy in and out is estimated separately in Wh, excluding sleep and gaps. Export the selected interval to CSV.

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/en-power-cursor-dark.png"><img src="docs/images/en-power-cursor.png" width="930" alt="Inspecting a sample, average and peak battery power and energy transferred"></picture></p>

**Health & History** covers 6 hours, 24 hours or 7 days. Settings include battery alerts and an optional sustained power alert after 2 minutes at or above a chosen discharge rate on battery. The dashboard can also show CPU usage for each app’s main process. You can turn this list off.

The sidebar and popover use native Liquid Glass on macOS 26 and system materials on earlier releases. Screenshots and the standalone preview use sample data. The installation image is an illustration.

## Read the battery health score

Click the number next to **Battery Health** or press `⌘3` to open **Health & History**. In this example, the battery retains 96% of its design capacity. At 126 cycles out of a rated 1,000, Voltide subtracts one point for a **score of 95**. Select **How it works** to check your own numbers.

Missing capacity data leaves the score blank. Missing cycle data skips the deduction. The condition reported by macOS can cap the score. Voltide calculates this estimate locally and never adjusts charging based on it. Follow macOS guidance for service.

**Battery detection** Both Apple silicon and Intel builds retry incomplete battery readings after wake. Available voltage and power readings stay visible even when the charge level is missing.

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/en-health-dark.png">
  <img src="docs/images/en-health.png" width="860" alt="Sample 95-point score, 96% capacity retained and a 24-hour voltage chart.">
</picture></p>

## Optional charge control

Monitoring, alerts and exports work on both architectures without admin access. **Intel Macs support monitoring only.** For charge control on a compatible Apple silicon MacBook, quit other charge managers and select **Settings → Charging service → Install**. We recommend macOS 15 or later. With administrator approval, Voltide downloads and verifies [batt 0.10.0](https://github.com/charlie0129/batt/releases/tag/v0.10.0) and installs a root service that starts at boot. Local administrators can access it.

- Drag the marker to change the limit. A new service starts at 80%. Direct mode resumes below 75%. Set 100% to release the custom limit.
- Top up once or set a weekly schedule. Sailing mode, heat protection, timed discharge, sleep settings and experimental calibration depend on the hardware. Calibration can take hours and adds battery wear.
- **MagSafe colors stay under system control.** Voltide sends no LED commands. New service installations disable light management. The light can still change naturally with the charging state. If an existing service controls it, Voltide displays a notice and preserves its configuration.

The macOS build hosts test launch and rendering on both architectures. Charging protocol tests use simulated firmware. Real battery behavior, temperature control and MagSafe colors still need hardware validation.

## Privacy and removal

No account is required. The 30-minute live buffer is held in memory. By default, local history stores one sample every five minutes for seven days and keeps 60 events. App names and icons stay out of the records. Preferences live in `~/Library/Application Support/Voltide/state.json`. Pause history, export CSV or clear data in Settings.

Alerts, schedules and temperature protection continue after you close the window. A limit or calibration managed by the service may continue after you quit. Before deleting Voltide, cancel calibration, restore adapter power, set the limit to 100% and remove the managed service under **Settings → Charging service**. Manage external installations with their original installer.

[User guide and troubleshooting](docs/guide.en.md) · [Build and test](docs/development.md) · [GitHub Actions](https://github.com/lixon5110/Voltide/actions/workflows/macos.yml)

Voltide is an independent project. [batt](https://github.com/charlie0129/batt/tree/v0.10.0) is distributed separately under [GPL v2](https://github.com/charlie0129/batt/blob/v0.10.0/LICENSE). See the [Lucide icon license](UI/Lucide-LICENSE.txt) and [artwork sources](Artwork).
