[简体中文](https://github.com/lixon5110/Voltide/blob/v0.4.0/README.md) · [English](https://github.com/lixon5110/Voltide/blob/v0.4.0/README.en.md) · [日本語](https://github.com/lixon5110/Voltide/blob/v0.4.0/README.ja.md)

## Voltide 0.4.0 · macOS 13+

| Language | Apple silicon · ARM64 | Intel · x86_64 | Universal |
| --- | --- | --- | --- |
| **简体中文** | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-zh-Hans-arm64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-zh-Hans-arm64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-zh-Hans-intel-x86_64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-zh-Hans-intel-x86_64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-zh-Hans-universal.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-zh-Hans-universal.zip) |
| **English** | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-en-arm64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-en-arm64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-en-intel-x86_64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-en-intel-x86_64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-en-universal.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-en-universal.zip) |
| **日本語** | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-ja-arm64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-ja-arm64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-ja-intel-x86_64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-ja-intel-x86_64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-ja-universal.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-0.4.0-ja-universal.zip) |

[离线预览 · Interactive preview · プレビュー](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/Voltide-preview.html) · [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.4.0/SHA256SUMS.txt)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lixon5110/Voltide/v0.4.0/docs/images/health-dark.png">
  <img src="https://raw.githubusercontent.com/lixon5110/Voltide/v0.4.0/docs/images/health.png" width="960" alt="Voltide health score with sample readings">
</picture>

### 简体中文

选择一种语言和芯片版本，不确定芯片时选通用版。打开 DMG，将 Voltide 拖到“应用程序”后启动。简体中文版首次运行固定使用简体中文。英文和日文包使用各自的语言。

- 修复 Apple 芯片和 Intel MacBook 上间歇性的「未检测到电池」。唤醒时自动重试，只有电量缺失时仍显示可用的电压和瓦数。按 `⌘R` 可以重新连接传感器。
- 新增电池健康评分。点仪表盘的分数或按 `⌘3`，查看容量保留率、循环扣分和系统状态对应的上限。Voltide 在本机估算，缺少有效容量时不评分，不据此调整充电。
- 电力流向、图表切换和评分圆环的动画支持「减少动态效果」。修复了刷新时丢失图表光标、曲线跨越缺失读数，以及控制服务断连后仍显示旧操作的问题。
- 关闭仪表盘后 Dock 图标隐藏，菜单栏继续监测。右键读数即可重新打开。Voltide 不向 MagSafe 发送灯光控制指令，系统仍会根据实际状态调整颜色。已有服务的灯光设置保持不变。

**公开测试版** 使用 ad hoc 临时签名，未获 Developer ID 签名及 Apple 公证。监测无需管理员权限。Intel 版仅监测，充电控制需兼容的 Apple 芯片 MacBook 和可选的 batt 0.10.0 后台服务。截图使用示例数据，实体电池与指示灯行为仍需实机验证。[使用手册](https://github.com/lixon5110/Voltide/blob/v0.4.0/docs/guide.md)

### English

Pick one language and architecture, or choose Universal if unsure. Open the DMG and drag Voltide to Applications. The app starts in the package language, regardless of the macOS locale.

- Fixed intermittent battery detection on Apple silicon and Intel MacBooks. After wake, Voltide retries incomplete readings and shows available volts and watts while the level is missing. Press `⌘R` to reconnect the sensors.
- Click the new score or press `⌘3` for retained capacity, cycle deduction and the macOS condition cap. Voltide estimates the score locally, skips invalid capacities and never uses the score to control charging.
- Flow changes, charts and the score ring respect Reduce Motion. History keeps the cursor during refresh and leaves gaps for missing readings. Disconnecting the controller cancels pending slider gestures and charge confirmations.
- Close the dashboard to hide the Dock icon and leave the meter running. Right-click the readings to reopen. Voltide sends no MagSafe light commands. Charging can change the color naturally. Existing service settings are preserved.

**Public beta** with an ad hoc signature, no Developer ID or Apple notarization. Monitoring needs no admin access. Intel supports monitoring only. Charging controls require compatible Apple silicon and the optional batt 0.10.0 service. Screenshots use sample data. Battery and light behavior still need hardware validation. [Guide](https://github.com/lixon5110/Voltide/blob/v0.4.0/docs/guide.en.md)

### 日本語

言語とチップに合うファイルを1つ選びます。チップが不明な場合はユニバーサル版を選んでください。DMGを開き、Voltideを「アプリケーション」にドラッグします。システムの言語に関係なく、選んだ言語で起動します。

- AppleシリコンとIntelの両方で、内蔵バッテリーが一時的に認識されない問題を修正しました。スリープ解除後に再取得し、残量が不明でも取得できた電圧と電力を表示します。`⌘R` で再接続できます。
- スコアをクリックするか `⌘3` で容量維持率、充放電回数による減点、macOSの状態に応じた上限を確認できます。スコアはMac上で算出する目安です。容量データが不足している場合は表示しません。充電制御には使用しません。
- 電力の流れ、グラフの切り替え、スコアの円は「視差効果を減らす」に対応します。更新時にカーソルが消える問題、測定値が抜けた区間を線で結ぶ問題、接続が切れても充電操作が残る問題を修正しました。
- 閉じるとDockのアイコンが消え、メニューバーで測定を続けます。数値の右クリックで再表示できます。VoltideはMagSafeのランプに制御命令を送りません。充電状態によって自然に色が変わることがあります。既存サービスの設定は維持されます。

**公開ベータ版** はアドホック署名で、Developer ID署名とAppleの公証は受けていません。測定に管理者権限は不要です。Intel版は測定のみです。充電制御には対応するAppleシリコン搭載MacBookと任意のbatt 0.10.0サービスが必要です。画面はサンプルです。バッテリーとランプの動作には実機検証が必要です。[使い方](https://github.com/lixon5110/Voltide/blob/v0.4.0/docs/guide.ja.md)
