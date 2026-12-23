<p align="center"><strong>简体中文</strong> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a></p>

<h1 align="center"><img src="UI/mark.svg" width="36" height="36" alt=""> Voltide</h1>
<p align="center">Mac 菜单栏里的电池功率表。实时看电压、充放电瓦数和电力流向。</p>

<p align="center">
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-arm64.dmg"><img src="docs/images/arm64.svg" width="208" alt="下载 Apple 芯片版 ARM64 DMG"></a>
  &nbsp;
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-intel-x86_64.dmg"><img src="docs/images/intel.svg" width="208" alt="下载 Intel 版 x86_64 DMG"></a>
</p>
<p align="center"><a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-universal.dmg">通用版 DMG</a> · <a href="https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-preview.html">离线交互预览</a> · <a href="https://github.com/lixon5110/Voltide/releases/tag/v0.4.1">v0.4.1 测试版</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/status-dark.png">
    <img src="docs/images/status.png" width="528" alt="示例读数。菜单栏显示 12.14 V 和 +21.12 W。适配器输入 37.57 W，其中 21.12 W 充入电池。">
  </picture>
</p>

## 在本机安装，无需去设置里放行

如果 macOS 拦住了下载的应用，可以直接在 Mac 上编译安装。已有 Voltide 的话先按 `⌘Q` 退出。确认信任本仓库的源码后，打开「终端」粘贴这一行。

```sh
(d=$(mktemp -d) && /usr/bin/git -c advice.detachedHead=false clone -q --depth 1 -b v0.4.1 https://github.com/lixon5110/Voltide.git "$d" && /bin/bash "$d/scripts/install-local.sh" zh-Hans)
```

需要 Apple 命令行工具。首次使用如提示安装工具，按提示完成后再运行一次命令。脚本在本机编译通用版，安装到「应用程序」并启动。标准账户无写入权限时，新装会放在 `~/Applications`。不使用 `sudo`，不改安全设置，也不安装充电服务。

## 下载简体中文版

适用于 **macOS 13 及以上的 MacBook**。本页安装包首次打开固定使用简体中文，不受系统语言影响。[English](README.en.md) 和 [日本語](README.ja.md) 页面提供对应语言的安装包。每种语言都有三种架构，只需安装一份。

| 关于本机 | 架构 | 安装包 | 压缩包 |
| --- | --- | --- | --- |
| Apple 芯片（如 M1、M2、M3、M4） | ARM64 | [下载 DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-arm64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-arm64.zip) |
| Intel 处理器 | x86_64 | [下载 DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-intel-x86_64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-intel-x86_64.zip) |
| 不确定，或要在两种 Mac 上使用 | 通用 | [下载 DMG](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-universal.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/Voltide-0.4.1-zh-Hans-universal.zip) |

在苹果菜单  → 关于本机查看“芯片”或“处理器”。打开 DMG，按箭头把左侧 **Voltide** 拖入右侧的 **应用程序**，等拷贝完成后从“应用程序”启动。按 `⌘,` 可在“通用 → 语言”里切换语言或手动选择跟随系统。

<p align="center"><img src="docs/images/installer.png" width="530" alt="简体中文版安装示意图，按箭头从左向右拖入应用程序"></p>

> 公开测试版使用 ad hoc 临时签名，尚无 Apple Developer ID 签名和公证。安装前请确认来源并核对 [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.4.1/SHA256SUMS.txt)。系统拦截时，请先参阅 [Apple 的说明](https://support.apple.com/zh-cn/102445)，也可以[从源码构建](docs/development.md)。

## 从菜单栏看功率

`12.14 V  +21.12 W` 表示电池组电压为 12.14 伏，电池正在以 21.12 瓦充电。**正数表示充入，负数表示放出**。上图中适配器输入 37.57 W，其中 16.45 W 供给电脑。悬停看电流和分项读数，点数字展开小窗，点功率图打开实时曲线。`≈` 是估算值，`—` 表示读数不可用。

- **菜单栏** 可切换为整机功耗、适配器输入或单项显示，支持附加电量百分比。默认每秒采样一次，也可选 2 或 5 秒。传感器本身可能更新得更慢。
- **菜单小窗** 可显示功率流向、电压和电流。充电、暂停充电、电池供电和混合供电分别显示不同的流向。可关闭动效，系统开启“减少动态效果”时也会停用动画。
- **右键菜单栏数字** 或点小窗右上角的四格图标，打开仪表盘。此时 Dock 显示应用图标。点红色关闭按钮或按 `⌘W` 后，图标从 Dock 隐藏，菜单栏读数继续刷新。按 `⌘Q` 才会退出。

点侧栏底部的外观图标，或按 `⌘,` 打开设置，选择「跟随系统」「浅色」或「深色」。切换外观会保留图表光标。菜单栏小窗与控制窗口使用同一套颜色，支持「减少透明度」「增强对比度」和「减少动态效果」。

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark.png">
  <img src="docs/images/overview.png" width="1064" alt="仪表盘中的电池参数、健康度、实时趋势和功率流向">
</picture></p>

## 看一次峰值，或回顾一周

**功率监控** 显示最近 1、5、30 分钟的电池功率、电压、电流、整机功耗、适配器输入功率和电压、温度。移动鼠标或按方向键查看某一刻的读数。下方分别估算充入和放出的电量（Wh），跳过休眠和断读时段。可导出所选时间段的 CSV。

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/power-cursor-dark.png"><img src="docs/images/power-cursor.png" width="930" alt="用光标查看功率、平均值、峰值与充放电量"></picture></p>

**健康与历史** 提供 6 小时、24 小时和 7 天趋势。设置里可以开启低电量、电量上限和持续高功耗提醒。后者会在仅用电池且放电功率连续 2 分钟达到设定阈值后提醒。仪表盘的应用排名只计算应用主进程的 CPU 使用率，可随时关闭。

macOS 26 的侧栏和小窗使用原生液态玻璃，旧系统使用系统材质。上图与离线预览均使用示例数据，安装图为示意图。离线预览只在浏览器中运行。

## 如何看电池健康评分

点击仪表盘「电池健康」旁的数字，或按 `⌘3` 打开 **健康与历史**。图中的 **95 分** 来自 96% 的容量保留率，循环 126 次、设计循环 1,000 次，扣 1 分。点「评分说明」可核对这台 Mac 的数据和计算方式。

满充容量和设计容量缺一时显示 `—`。缺少循环数据时跳过该项，macOS 的检修提示会限制最高分。分数由 Voltide 在本机估算，检修请以系统提示为准。评分不会改变充电设置。

**电池识别** 同时适用于 Apple 芯片和 Intel。刚唤醒时读数不完整，应用会自动重试。电量暂不可用时，仍显示已读到的电压与功率。

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/health-dark.png">
  <img src="docs/images/health.png" width="860" alt="示例数据，容量保留率 96%，电池健康评分 95 分。下方为 24 小时电压曲线。">
</picture></p>

## 可选充电管理

两种芯片都能直接监测、提醒和导出，无需管理员权限。**Intel 版仅提供监测功能。** 在支持的 Apple 芯片 MacBook 上，先退出其他限充工具，再到 **设置 → 充电服务 → 安装服务**。推荐 macOS 15 或更新版本。授权后，Voltide 从 GitHub 下载并校验 [batt 0.10.0](https://github.com/charlie0129/batt/releases/tag/v0.10.0)，安装随系统启动的 root 服务。本机管理员可以访问该服务。

- 拖动电量条竖线可设上限。新装服务初始为 80%，直接控制模式低于 75% 回充。设为 100% 可解除自定义限充。
- 支持一次充满、按星期安排充电。航行模式、高温暂停、主动放电、睡眠行为和实验性校准取决于固件。校准耗时较长且增加充放电损耗。
- **MagSafe 灯色由系统管理。** Voltide 不写入指示灯设置，新装服务关闭灯光控制。实际充电状态变化时指示灯仍可能自然变色。已有服务接管灯光时会显示提示，需在原服务中处理。

构建机测试覆盖两种架构的启动和界面，充电协议通过模拟固件验证。实体 MacBook 上的限充、温控、放电和 MagSafe 灯色仍需实机验证。

## 隐私与卸载

无需账号。最近 30 分钟的实时读数只在内存中保存。历史记录默认每 5 分钟写入一次，保留最近 7 天和 60 条活动。应用名称和图标不写入记录。配置位于 `~/Library/Application Support/Voltide/state.json`。可在设置中暂停历史记录、导出 CSV 或清除数据。

关窗后提醒、计划和温控继续工作。完全退出后由后台服务管理的限充和校准可能继续。删除应用前，请先取消校准、恢复供电、将上限设回 100%，然后在 **设置 → 充电服务** 移除由 Voltide 安装的服务。外部服务请用原安装方式管理。

[使用手册与故障排查](docs/guide.md) · [构建与测试](docs/development.md) · [GitHub Actions](https://github.com/lixon5110/Voltide/actions/workflows/macos.yml)

Voltide 是独立项目。充电服务 [batt](https://github.com/charlie0129/batt/tree/v0.10.0) 按 [GPL v2](https://github.com/charlie0129/batt/blob/v0.10.0/LICENSE) 单独分发。图标使用 [Lucide](UI/Lucide-LICENSE.txt)，应用图标与安装背景源文件见 [Artwork](Artwork)。
