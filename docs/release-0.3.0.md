[简体中文](https://github.com/lixon5110/Voltide/blob/v0.3.0/README.md) · [English](https://github.com/lixon5110/Voltide/blob/v0.3.0/README.en.md) · [日本語](https://github.com/lixon5110/Voltide/blob/v0.3.0/README.ja.md)

## Voltide 0.3.0 · macOS 13+

| Language | Apple silicon · ARM64 | Intel · x86_64 | Universal |
| --- | --- | --- | --- |
| **简体中文** | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-zh-Hans-arm64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-zh-Hans-arm64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-zh-Hans-intel-x86_64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-zh-Hans-intel-x86_64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-zh-Hans-universal.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-zh-Hans-universal.zip) |
| **English** | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-en-arm64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-en-arm64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-en-intel-x86_64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-en-intel-x86_64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-en-universal.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-en-universal.zip) |
| **日本語** | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-ja-arm64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-ja-arm64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-ja-intel-x86_64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-ja-intel-x86_64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-ja-universal.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-0.3.0-ja-universal.zip) |

[离线预览 · Interactive preview · プレビュー](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/Voltide-preview.html) · [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.3.0/SHA256SUMS.txt)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lixon5110/Voltide/v0.3.0/docs/images/dark.png">
  <img src="https://raw.githubusercontent.com/lixon5110/Voltide/v0.3.0/docs/images/overview.png" width="960" alt="Voltide dashboard with sample readings">
</picture>

### 简体中文

选择一种语言和芯片版本，不确定芯片时选通用版。打开 DMG，将 Voltide 拖到“应用程序”后启动。简体中文版首次运行固定使用简体中文。英文和日文包使用各自的语言。

- 菜单栏默认每秒显示电池电压和充放电功率，正数充入、负数放出。点击功率流向图，查看最近 1、5 或 30 分钟的曲线、峰值、平均值和充放电量，可导出 CSV。
- 仪表盘新增电池、健康度和适配器参数、应用主进程 CPU 使用率及功耗提醒。macOS 26 使用原生液态玻璃，动画支持减少动态效果。
- 关闭仪表盘后 Dock 图标隐藏，菜单栏继续监测。右键读数即可重新打开。Voltide 不向 MagSafe 发送灯光控制指令，系统仍会根据实际状态调整颜色。已有服务的灯光设置保持不变。

**公开测试版** 使用 ad hoc 临时签名，未获 Developer ID 签名及 Apple 公证。监测无需管理员权限。Intel 版仅监测，充电控制需兼容的 Apple 芯片 MacBook 和可选的 batt 0.10.0 后台服务。截图使用示例数据，实体电池与指示灯行为仍需实机验证。[使用手册](https://github.com/lixon5110/Voltide/blob/v0.3.0/docs/guide.md)

### English

Pick one language and architecture, or choose Universal if unsure. Open the DMG and drag Voltide to Applications. The app starts in the package language, regardless of the macOS locale.

- See battery volts and signed watts in the menu bar. Positive means charging, negative means discharging. Click the flow diagram for 1, 5 or 30 minutes of readings, averages, peaks, energy in Wh and CSV export.
- The dashboard adds battery health, adapter readings and main-process CPU usage. Set a sustained discharge alert in Settings. Native Liquid Glass is available on macOS 26. Animations respect Reduce Motion.
- Close the dashboard to hide the Dock icon and leave the meter running. Right-click the readings to reopen. Voltide sends no MagSafe light commands. Charging can change the color naturally. Existing service settings are preserved.

**Public beta** with an ad hoc signature, no Developer ID or Apple notarization. Monitoring needs no admin access. Intel supports monitoring only. Charging controls require compatible Apple silicon and the optional batt 0.10.0 service. Screenshots use sample data. Battery and light behavior still need hardware validation. [Guide](https://github.com/lixon5110/Voltide/blob/v0.3.0/docs/guide.en.md)

### 日本語

言語とチップに合うファイルを1つ選びます。チップが不明な場合はユニバーサル版を選んでください。DMGを開き、Voltideを「アプリケーション」にドラッグします。システムの言語に関係なく、選んだ言語で起動します。

- メニューバーに電圧と充放電電力を表示します。プラスは充電、マイナスは放電です。電力の流れをクリックすると、直近1分、5分、30分のグラフ、平均・最大値、充放電量とCSV書き出しを利用できます。
- ダッシュボードでバッテリーの状態、アダプタ、アプリのメインプロセスのCPU使用率を確認できます。放電電力の通知にも対応します。macOS 26ではLiquid Glassを使用し、「視差効果を減らす」に対応しています。
- 閉じるとDockのアイコンが消え、メニューバーで測定を続けます。数値の右クリックで再表示できます。VoltideはMagSafeのランプに制御命令を送りません。充電状態によって自然に色が変わることがあります。既存サービスの設定は維持されます。

**公開ベータ版** はアドホック署名で、Developer ID署名とAppleの公証は受けていません。測定に管理者権限は不要です。Intel版は測定のみです。充電制御には対応するAppleシリコン搭載MacBookと任意のbatt 0.10.0サービスが必要です。画面はサンプルです。バッテリーとランプの動作には実機検証が必要です。[使い方](https://github.com/lixon5110/Voltide/blob/v0.3.0/docs/guide.ja.md)
