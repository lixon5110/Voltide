[简体中文](https://github.com/lixon5110/Voltide/blob/v0.4.1/README.md) · [English](https://github.com/lixon5110/Voltide/blob/v0.4.1/README.en.md) · [日本語](https://github.com/lixon5110/Voltide/blob/v0.4.1/README.ja.md)

## Voltide 0.4.1 · macOS 13+

| Language | Apple silicon · ARM64 | Intel · x86_64 | Universal |
| --- | --- | --- | --- |
| **简体中文** | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-arm64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-arm64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-intel-x86_64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-intel-x86_64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-universal.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-universal.zip) |
| **English** | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-arm64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-arm64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-intel-x86_64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-intel-x86_64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-universal.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-en-universal.zip) |
| **日本語** | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-arm64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-arm64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-intel-x86_64.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-intel-x86_64.zip) | **[DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-universal.dmg)** · [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-ja-universal.zip) |

[离线预览 · Interactive preview · プレビュー](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-preview.html) · [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/SHA256SUMS.txt)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lixon5110/Voltide/v0.4.1/docs/images/dark.png">
  <img src="https://raw.githubusercontent.com/lixon5110/Voltide/v0.4.1/docs/images/overview.png" width="980" alt="Voltide power dashboard with example readings">
</picture>

### 简体中文

- 重做深色界面。功率流向用蓝色表示电脑用电、绿色表示充入电池。新增侧栏外观选择器和设置预览。
- 修复曲线末端圆点被裁切、深色菜单栏小窗与主窗口外观不同步的问题。保留实时电压、瓦数、健康评分和 Dock 行为。
- 想跳过「系统设置」里的手动放行，可以直接在本机编译安装。请先按 `⌘Q` 退出旧版 Voltide，确认信任本项目源码后，在「终端」执行下面的命令。

```sh
(d=$(mktemp -d) && /usr/bin/git -c advice.detachedHead=false clone -q --depth 1 -b v0.4.1 https://github.com/lixon5110/Voltide.git "$d" && /bin/bash "$d/scripts/install-local.sh" zh-Hans)
```

需要 Apple 命令行工具。首次使用如提示安装工具，按提示完成后再运行一次命令。脚本在本机编译通用版，安装到「应用程序」并启动。标准账户无写入权限时，新装会放在 `~/Applications`。不使用 `sudo`，不改安全设置，也不安装充电服务。

**公开测试版**。DMG 和 ZIP 内的应用使用 ad hoc 签名，尚无 Developer ID 签名及 Apple 公证，可能被 macOS 拦截。Intel 版仅监测。Apple 芯片机型可另选充电服务。应用不会发送 MagSafe 灯光指令。截图为示例读数。[使用手册](https://github.com/lixon5110/Voltide/blob/v0.4.1/docs/guide.md)

### English

- Updated the dark window and menu bar panel. Blue shows power to the Mac and green shows power into the battery. Choose a theme in the sidebar or preview it in Settings.
- Fixed clipped chart endpoints and mismatched window and popover appearances. Live voltage, watts, the health score and Dock behavior are unchanged.
- You can build locally without changing System Settings. Quit any existing copy with `⌘Q`. If you trust this source, paste this command into Terminal.

```sh
(d=$(mktemp -d) && /usr/bin/git -c advice.detachedHead=false clone -q --depth 1 -b v0.4.1 https://github.com/lixon5110/Voltide.git "$d" && /bin/bash "$d/scripts/install-local.sh" en)
```

Requires Apple Command Line Tools. If prompted, install the tools and repeat the command. It builds the universal app, installs it in Applications and launches it. New installs use `~/Applications` if the shared folder is read-only. It needs no `sudo`, leaves security settings unchanged and skips the optional charging service.

**Public beta.** Apps in DMGs and ZIPs have ad hoc signatures. macOS may block them because they lack Developer ID signing and Apple notarization. Intel supports monitoring only. The charging service is optional on supported Apple silicon Macs. Voltide sends no MagSafe light commands. Screenshots use sample data. [User guide](https://github.com/lixon5110/Voltide/blob/v0.4.1/docs/guide.en.md)

### 日本語

- ダークモードの配色を見直しました。Macへの給電は青、バッテリーへの充電は緑で表示します。サイドバーで切り替え、設定でプレビューできます。
- グラフの端の点が切れる問題と、ウインドウとポップオーバーの外観が一致しない問題を修正しました。電圧、電力、健康スコアの表示やDockの動作は従来どおりです。
- システム設定を変更せずに、このMacでビルドしてインストールできます。以前のVoltideを `⌘Q` で終了し、ソースが信頼できることを確認してから、ターミナルで次のコマンドを実行してください。

```sh
(d=$(mktemp -d) && /usr/bin/git -c advice.detachedHead=false clone -q --depth 1 -b v0.4.1 https://github.com/lixon5110/Voltide.git "$d" && /bin/bash "$d/scripts/install-local.sh" ja)
```

Appleのコマンドラインツールが必要です。インストール画面が表示されたら、完了後にコマンドをもう一度実行してください。ユニバーサル版をビルドし、「アプリケーション」にインストールして起動します。新規インストールで書き込み権限がない場合は `~/Applications` を使用します。`sudo` は不要です。セキュリティ設定は変更せず、充電サービスもインストールしません。

**公開ベータ版**。DMGとZIP内のアプリはアドホック署名を使用しています。Developer ID署名とAppleの公証がないため、macOSでブロックされる場合があります。Intel版はモニタリング専用です。対応するAppleシリコン搭載機では充電サービスを追加できます。MagSafeのランプを制御するコマンドは送信しません。画像の数値はサンプルです。[使い方](https://github.com/lixon5110/Voltide/blob/v0.4.1/docs/guide.ja.md)
