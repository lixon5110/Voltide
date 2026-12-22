[简体中文](https://github.com/lixon5110/Voltide/blob/v0.2.0/README.md) · [English](https://github.com/lixon5110/Voltide/blob/v0.2.0/README.en.md) · [日本語](https://github.com/lixon5110/Voltide/blob/v0.2.0/README.ja.md)

## Voltide 0.2.0 · macOS 13+

| Mac | DMG | ZIP |
| --- | --- | --- |
| Apple silicon · ARM64 | **[ARM64.dmg](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.dmg)** | [ARM64.zip](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.zip) |
| Intel · x86_64 | **[Intel.dmg](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.dmg)** | [Intel.zip](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.zip) |
| Universal · ARM64 + Intel | **[Universal.dmg](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.dmg)** | [Universal.zip](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.zip) |

[离线预览 · Offline preview · プレビュー](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-preview.html) · [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/SHA256SUMS.txt)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lixon5110/Voltide/v0.2.0/docs/images/status-dark.png">
  <img src="https://raw.githubusercontent.com/lixon5110/Voltide/v0.2.0/docs/images/status.png" width="528" alt="Voltide menu bar and power flow with sample readings">
</picture>

### 简体中文

- 菜单栏默认每秒显示电池电压和系统功耗，可切换到电池或适配器读数。点开小窗即可查看谁在供电、每路用了多少瓦。`≈` 表示估算值。
- 界面支持中文、英语和日语。按 `⌘,` 在“通用 → 语言”里切换。新增电压趋势和 12 列 CSV，保留旧版历史记录。
- 打开 DMG，将 Voltide 拖到“应用程序”。若不确定芯片型号，可用通用版。两种架构都支持监测和提醒。限充、临时满充和定时放电需要兼容的 Apple 芯片 MacBook，以及需管理员授权的可选 batt 服务。
- **测试版** 使用 ad hoc 临时签名，未经 Apple Developer ID 签名和公证。请核对下载来源和校验值。已测试两种架构上的启动和界面，充电控制通过模拟固件验证，实机充放电仍待验证。[使用手册](https://github.com/lixon5110/Voltide/blob/v0.2.0/docs/guide.md)

### English

- The menu bar shows battery volts and system watts once a second by default. Switch to battery or adapter readings and click to see how power flows. `≈` marks estimates.
- Choose English, Japanese or Simplified Chinese in **Settings → General → Language**. Voltage graphs and a 12-column CSV export preserve existing history.
- Drag Voltide to Applications. If unsure, use the universal build. Both architectures support monitoring and alerts. Charging controls require a compatible Apple silicon MacBook and the optional batt service, which needs administrator approval.
- **Beta** with an ad hoc signature. No Apple Developer ID signature or notarization. Verify the download and checksums. Launch and rendering are tested on both architectures. Charging tests use simulated firmware. Physical charging behavior still needs validation. [User guide](https://github.com/lixon5110/Voltide/blob/v0.2.0/docs/guide.en.md)

### 日本語

- 初期設定ではバッテリー電圧とMacの消費電力を1秒ごとに表示します。バッテリーやアダプタの測定値にも切り替えられます。クリックすると電力の流れを確認できます。`≈` は推定値です。
- 「設定」→「一般」→「言語」で日本語、英語、簡体字中国語を選べます。電圧グラフと12列のCSV出力に対応し、旧版の履歴も引き継ぎます。
- Voltideを「アプリケーション」にドラッグしてください。機種がわからない場合はユニバーサル版を選べます。測定と通知は両方の機種に対応します。充電の制御には、対応するAppleシリコン搭載MacBookと、管理者の認証が必要な追加サービスbattを使用します。
- **ベータ版** はアドホック署名です。AppleのDeveloper IDによる署名と公証は受けていません。配布元とチェックサムを確認してください。両アーキテクチャで起動と画面表示をテストしています。充電制御のテストには模擬ファームウェアを使用しており、実機での充放電は検証が必要です。[使い方](https://github.com/lixon5110/Voltide/blob/v0.2.0/docs/guide.ja.md)
