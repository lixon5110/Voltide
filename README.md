<p align="center"><strong>简体中文</strong> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a></p>

<h1 align="center"><img src="UI/mark.svg" width="36" height="36" alt=""> Voltide</h1>
<p align="center">在 Mac 菜单栏直接看电压和功耗。点一下，看电力如何流向电脑和电池。</p>

<p align="center">
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.dmg"><img src="docs/images/arm64.svg" width="208" alt="下载 Apple 芯片版 ARM64 DMG"></a>
  &nbsp;
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.dmg"><img src="docs/images/intel.svg" width="208" alt="下载 Intel 版 x86_64 DMG"></a>
</p>
<p align="center"><a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.dmg">通用版 DMG</a> · <a href="https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-preview.html">离线交互预览</a> · <a href="https://github.com/lixon5110/Voltide/releases/tag/v0.2.0">v0.2.0 测试版</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/status-dark.png">
    <img src="docs/images/status.png" width="528" alt="示例读数。菜单栏显示 12.14 V 和 16.45 W。适配器输入 37.57 W，其中 21.12 W 充入电池。">
  </picture>
</p>

## 选哪个版本

适用于 **macOS 13 及以上的 MacBook**。打开苹果菜单  → 关于本机，查看“芯片”或“处理器”。三个版本都有简体中文、英语和日语，默认跟随系统。也可以按 `⌘,`，在 **通用 → 语言** 里切换。

| 关于本机 | 架构 | 安装包 | 压缩包 |
| --- | --- | --- | --- |
| Apple 芯片（如 M1、M2、M3、M4） | ARM64 | [下载 DMG](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-arm64.zip) |
| Intel 处理器 | x86_64 | [下载 DMG](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-intel-x86_64.zip) |
| 不确定，或要在两种 Mac 上使用 | 通用 | [下载 DMG](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.dmg) | [ZIP](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/Voltide-0.2.0-universal.zip) |

打开 DMG，将 **Voltide** 拖到“应用程序”后启动。监测电压和功耗无需管理员权限。**Intel 版支持监测、趋势、导出和提醒。** 充电控制需要兼容的 Apple 芯片 MacBook 及可选服务，建议使用 macOS 15 或更新版本。

> 这是公开测试版，采用 ad hoc 临时签名，尚无 Apple Developer ID 签名和公证。请核对来源和 [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.2.0/SHA256SUMS.txt)。若系统拦截，在确认信任后可参阅 [Apple 的打开指引](https://support.apple.com/zh-cn/102445)，也可[从源码构建](docs/development.md)。

## 读懂电压和功率

菜单栏默认每秒读取一次**电池电压 V** 和 **Mac 整机功耗 W**。悬停可查看电池电流、充放电功率和适配器输入。单击数字展开小窗，点图中任一路查看详细数据。右键或点四格按钮打开主窗口，关闭主窗口后读数会留在菜单栏。

- **设置 → 菜单栏** 可改为电池电压与充放电功率、适配器电压与输入功率，或只显示一项。可加上电量百分比，刷新间隔可选 1、2、5 秒。传感器本身可能更新得更慢。
- **电池功率** 为正表示充入，负数表示放出。整机功耗无法取得时，默认组合会明确标出“电池”并显示充放电功率。`≈` 表示估算，`—` 表示缺少读数。
- **数据** 可以查看电压、温度、电量和三种功率的 6 小时、24 小时或 7 天趋势，以及容量、循环次数和估算健康度。读数来自 macOS，机型不同，可读取的项目也有差异。

<p align="center">
  <img src="docs/images/status-battery.png" width="48%" alt="电池供电，整机功耗 17.56 W">
  <img src="docs/images/status-hold.png" width="48%" alt="使用适配器，整机功耗 16.45 W">
</p>

## 管理充电

在支持的 Mac 上，先退出其他限充工具，再进入 **设置 → 充电服务 → 安装服务**。确认后由 macOS 请求管理员授权。Voltide 从 GitHub 下载并校验 [batt 0.10.0](https://github.com/charlie0129/batt/releases/tag/v0.10.0)，注册随系统启动的 root 服务。本机管理员可访问该服务。已有兼容的外部 batt 0.10.x 时也可连接。

- 拖动电量条的竖线或点“上限”选择档位。初始上限为 80%，直接控制模式下低于 75% 回充。设为 100% 可解除限充。
- 出门前点“充满一次”，完成后恢复原上限。也可按星期和时间安排临时充满或更改上限。
- 按硬件能力提供航行模式、高温暂停、定时放电、睡眠选项和 MagSafe 灯设置。校准属于实验功能，可能耗时数小时并产生额外充放电损耗。

<details>
<summary>查看主窗口、混合供电、菜单栏设置和 Intel 模式</summary>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark.png">
  <img src="docs/images/overview.png" width="748" alt="电池概览">
</picture>
<p><img src="docs/images/status-mix.png" width="528" alt="适配器和电池共同向 Mac 供电"></p>
<p><img src="docs/images/settings.png" width="748" alt="菜单栏显示和语言选项"></p>
<p><img src="docs/images/status-intel.png" width="528" alt="Intel 版的监测和提醒"></p>
</details>

截图和离线预览使用示例数据。下载预览 HTML 后用浏览器打开，操作只在该页面有效。发布前会在两种架构的 macOS 构建机上测试启动和界面，充电协议通过模拟固件测试。实际限充、放电和温控仍需在有电池的实机上验证。

## 隐私与卸载

无需账号。默认每 5 分钟在本机写入一个样本，保留最近 7 天的数据和 60 条活动记录。可在设置中暂停记录、导出 CSV 或清除记录。配置保存在 `~/Library/Application Support/Voltide/state.json`。

关闭窗口后，提醒、计划和温控继续运行。完全退出应用会停止这些功能，已设置的限充和后台校准可能继续。移除应用前，请取消校准、恢复供电，把上限设回 100%，再从 **设置 → 充电服务** 移除由 Voltide 安装的服务。外部服务请用原安装方式管理。

[使用手册与故障排查](docs/guide.md) · [构建与测试](docs/development.md) · [GitHub Actions](https://github.com/lixon5110/Voltide/actions/workflows/macos.yml)

Voltide 是独立项目。充电服务 [batt](https://github.com/charlie0129/batt/tree/v0.10.0) 按 [GPL v2](https://github.com/charlie0129/batt/blob/v0.10.0/LICENSE) 单独分发。图标使用 [Lucide](UI/Lucide-LICENSE.txt)，应用图标与安装背景源文件见 [Artwork](Artwork)。
