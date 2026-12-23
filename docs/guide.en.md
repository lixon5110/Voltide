# Using Voltide

[English home](../README.en.md) · [简体中文](guide.md) · [日本語](guide.ja.md) · [Download v0.4.1](https://github.com/lixon5110/Voltide/releases/tag/v0.4.1)

## Install locally without a security exception

If macOS blocks the downloaded app, you can build this release on your Mac. Quit any running copy with `⌘Q`. Once you trust the source, paste this line into Terminal.

```sh
(d=$(mktemp -d) && /usr/bin/git -c advice.detachedHead=false clone -q --depth 1 -b v0.4.1 https://github.com/lixon5110/Voltide.git "$d" && /bin/bash "$d/scripts/install-local.sh" en)
```

Requires Apple Command Line Tools. If prompted, install the tools and repeat the command. It builds the universal app, installs it in Applications and launches it. New installs use `~/Applications` if the shared folder is read-only. It needs no `sudo`, leaves security settings unchanged and skips the optional charging service.

## Dark mode and appearance

Use the appearance icon at the bottom of the sidebar or press `⌘,` to choose Auto, Light or Dark. Both windows change together and the graph cursor stays in place. Voltide respects Reduce Transparency, Increase Contrast and Reduce Motion.

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/en-settings-dark.png">
  <img src="images/en-settings.png" width="860" alt="Settings with Auto, Light and Dark previews">
</picture></p>

## First launch

1. Choose **Apple menu  → About This Mac**. Use ARM64 for an Apple chip or x86_64 for an Intel processor. The universal build runs on either. Install just one version. For an upgrade, quit the old app before replacing it in Applications.
2. Open Voltide. The menu bar might read `12.14 V  +21.12 W`. Click the numbers for the power flow, click a path for detailed readings, or right-click the numbers to open Dashboard.
3. Choose **Menu Bar** in the sidebar to select readings and include the battery level. The default polling interval is one second. Two and five seconds are also available. Hardware updates may be slower. Live polling pauses when the display sleeps.
4. In **Settings → General → Language**, choose System, 简体中文, English or 日本語. Closing the main window leaves the meter running. Use a single metric if screen space is limited.

| Reading | Meaning |
| --- | --- |
| Battery volts and system watts | Pack voltage and total system demand. Voltide uses direct readings first. With enough data it can estimate system demand from battery discharge or adapter input minus signed battery watts. `≈` marks estimates. |
| Battery volts and watts | Pack voltage multiplied by current. Positive power means charging, negative power means discharging. This is the default pair. When you choose system watts on a Mac with no system reading, `Batt` identifies the fallback. |
| Adapter volts and watts | Voltage and actual input from the external source. The rating of a power brick is its nominal capacity. Missing measurements appear as `—`. |

When the Mac is charging, part of the adapter input goes to the battery. Under heavy load the Mac may draw from both sources. Sample timing and conversion losses can account for differences between the numbers. The diagram reserves room for small readings.

<p align="center"><img src="images/status-en.png" width="528" alt="Example of an adapter powering the Mac and charging the battery"></p>

The `zh-Hans`, `en` and `ja` installers start in Simplified Chinese, English and Japanese respectively. Drag Voltide to Applications in the direction shown, then launch that copy. Switching editions applies the new package language. A manual language choice persists within the same edition. Legacy automatic language settings adopt the package language. The former default pairs migrate to battery volts and signed watts.

## Dashboard and live readings

The Dock icon appears when the control window opens. Close the window or press `⌘W` to hide the Dock icon and keep the menu bar meter. Right-click the numbers or click the grid in the popover to reopen. Launch at login starts in the menu bar. Press `⌘Q` to quit.

Open **Power Monitor** with `⌘6`. Choose 1, 5 or 30 minutes. The orange dashed line marks the time-weighted average over consecutive samples. Focus the graph and use Left, Right, Home and End to inspect individual readings. Energy in and out in Wh always refers to battery watts, even when viewing voltage or current. The live buffer clears on quit and works independently of saved history.

Live CSV adds `adapter_milliamps` for adapter current. A 1 in `system_watts_estimated` marks an estimate. A 1 in `continuous` indicates a link to the previous sample. The first row and the first readings after sleep or a gap have a 0. Missing values and gaps are excluded from energy calculations.

<picture><source media="(prefers-color-scheme: dark)" srcset="images/en-power-cursor-dark.png"><img src="images/en-power-cursor.png" width="880" alt="Sample power history with a time cursor and energy totals"></picture>

- In **Popover**, choose flow, numbers and motion effects. Reduce Motion is respected. macOS 26 uses native Liquid Glass. Earlier systems use system materials.
- Open Settings with the gear or `⌘,`. Enable notifications and select a sustained discharge threshold. Alerts require two minutes at or above the threshold on battery and are spaced at least 15 minutes apart.
- The dashboard samples the main process of up to two leading apps while visible. 100% CPU represents approximately one core. Child processes are excluded. CPU use does not measure app watts. Disable the list in Settings at any time. App names and icons stay out of records.

**MagSafe** stays under system control. Voltide sends no light commands. New service installations disable LED management. Charging state changes may naturally change the color. If a previous service controls the light, check the notice in Settings and disable light management in the original service.

## Check the connection

The bottom right of Dashboard shows the current service state. Select it to see the service source, version and control mode. Monitoring and alerts work on Intel and Apple silicon MacBooks on macOS 13 or later. Charge control needs compatible Apple silicon hardware. macOS 15 or later is recommended for the service. Support depends on [firmware and macOS](https://github.com/charlie0129/batt/blob/v0.10.0/docs/compatibility.md).

| State | What to do |
| --- | --- |
| Monitor only | Use readings, history and reminders. A reminder leaves charging active. |
| Connected / Limit active | Choose a supported limit from 30% to 100%. Use 100% to release the limit. |
| Limit pending | Keep the adapter connected. Refresh in a few minutes while macOS applies the target. |
| macOS top-up | The system is temporarily charging to full. Conflicting schedules are skipped. |
| No battery | Desktop Macs and external UPS devices cannot provide internal battery controls. |

Before enabling controls, quit other charge managers and review the system battery settings. **Settings → Charging service → Install** requests administrator approval to download and verify batt 0.10.0. This root service starts at boot. Other processes running as a local administrator can access it. An accessible external batt 0.10.x at `/var/run/batt.sock` can also be used. Manage it through its own installer.

## Limits, temperature and schedules

- **Direct mode** controls charging with upper and lower thresholds. In Charging, Sailing mode switches between 5 and 1 percentage points. With a limit of 80% and a gap of 5 points, charging resumes below 75%. The gap can be adjusted when the switch is on.
- **Firmware mode** can let the battery discharge to the limit while connected. **Native mode** uses the targets offered by macOS, which decides when to resume charging. **Adapter mode**, when offered by an external service, switches between external power and the battery. Its minimum recharge gap is 5 points. Manual discharge and calibration are unavailable in this mode.
- **Heat protection** temporarily lowers the limit in direct mode if the temperature and battery level allow it. The default threshold is 37 °C, adjustable from 32 to 45 °C. Charging resumes 3 °C below the threshold. Keep Voltide running. System thermal protection remains essential.
- **Top Up** requires external power and a normal limit below 100%. For example, schedule it at 07:30 on weekdays to start charging before leaving. This is the start time. The original limit returns after the top-up.
- Keep Voltide running for schedules. You can set eight non-overlapping schedules in local time. On waking, a schedule less than five minutes late may still run. Only the most recent due action runs. Calibration, discharge, a temperature hold or an active override may cause a skip. Use **Activity** to check what happened. Enable Launch at login to resume after a restart.

## Discharge and calibration

Keep the lid open, leave the adapter connected, and keep Voltide running. Choose a discharge target below the current level and at least 20%. **Restore power** ends the session early. Voltide tries to restore adapter power when it detects the target, excessive heat, lid closure, sleep or quit. A separate deadline is stored by the service.

| Starting level | Maximum duration |
| --- | --- |
| 21–35% | 5 minutes |
| 36–60% | 15 minutes |
| 61–100% | 30 minutes |

Periodic checks may overshoot the target. Stay nearby. If power fails to return, end calibration or choose Restore power, reconnect the adapter and refresh. If the service disconnected, reopen Voltide. If the level keeps dropping quickly, save your work, shut down normally and check the power supply.

**Calibration is experimental.** The upstream defaults discharge to about 15%, charge to full, hold for around two hours, then return to the original limit. External services can use other values. Allow several hours with the lid open and power connected. Cancel on the Calibration page and verify power has returned. Quitting Voltide leaves the service running. Calibration adds wear and cannot restore lost capacity.

## Check the health score

Click the number next to Battery Health or press `⌘3`. Select **How it works** in **Health & History** to see the inputs, deduction and cap. Voltide estimates this score locally. The score never controls charging. Follow macOS guidance for service.

1. Divide full charge capacity by design capacity, multiply by 100 and round to the nearest integer. Cap at 100. Missing or incompatible capacities show `—`.
2. Divide the cycle count by the battery’s rated cycle count, multiply by 10, round and subtract at most 10 points. Skip this step if either count is unavailable. Voltide never assumes a 1,000-cycle rating.
3. Apply the maximum for the macOS condition. Fair caps the result at 89, Poor or Service recommended at 69, and Replace at 49. Normal and unknown conditions add no cap. The minimum is zero.

Bands are 90–100 Excellent, 80–89 Good, 70–79 Watch and 0–69 Low. In the example, 5,824 ÷ 6,068 rounds to 96%. At 126 of 1,000 rated cycles, the deduction is one point, giving 95. Charge level, instantaneous power and temperature do not affect the score. The capacity chart and `health_percent` in CSV exports continue to show capacity retention.

### When readings disappear

At startup, after wake or after a manual refresh, Voltide retries incomplete charge readings every two seconds for about six seconds. Available volts and watts still appear. New charge commands are unavailable until the charge level returns. Press `⌘R` to reconnect the sensors. If the problem persists, check for an internal battery in System Settings → Battery. An external UPS does not count as an internal battery.

## Data and removal

Health & History opens with a voltage graph below the score. It includes maximum capacity and cycle counts. Choose 6 hours, 24 hours or 7 days. Hover over the graph or focus it and use the arrow keys to inspect readings. The first point appears after the first sample. Samples are saved every five minutes and retained for seven days. Gaps in the graph indicate missing readings.

| CSV fields | Contents |
| --- | --- |
| `timestamp_utc`, `level_percent` | ISO 8601 UTC time and battery level in percent |
| `temperature_c`, `battery_watts` | Battery temperature in °C and signed battery power |
| `external_power`, `health_percent`, `cycles` | Adapter present (1 or 0), estimated health in percent, cycle count |
| `battery_volts`, `system_watts` | Pack voltage and system power, which can be estimated |
| `adapter_watts`, `adapter_volts`, `battery_milliamps` | Adapter input power and voltage, signed battery current in mA |

Missing readings and the five new fields in records from v0.1 are blank. Clearing local data removes readings and the activity log while keeping preferences and schedules. Exported files are yours to manage.

To uninstall, end calibration and discharge, restore power, set 100%, then remove the managed service from **Settings → Charging service**. Verify normal charging, disable Launch at login, quit and delete the app. If you already deleted it, reinstall the same version to remove the service. To remove preferences too, use Finder’s Go to Folder to locate `~/Library/Application Support/Voltide` and move that directory to the Trash after quitting.

**Shortcuts** — `⌘1` through `⌘5` open Dashboard, Charge Control, Health & History, Schedule and Calibration. `⌘6` through `⌘9` open Power Monitor, Sleep Behavior, Shortcuts and Popover. `⌘,` opens Settings, `⌘R` refreshes, `⌘W` closes the window, and `⌘Q` quits the app.
