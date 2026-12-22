<p align="center"><img src="UI/mark.svg" width="82" height="82" alt=""></p>
<h1 align="center">Voltide</h1>
<p align="center">MacBook 菜单栏电池管理工具。平时限制充电，出门前充满一次。</p>
<p align="center">
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.1.0/Voltide-0.1.0-universal.dmg"><strong>下载 macOS 版</strong></a> ·
  <a href="https://github.com/lixon5110/Voltide/releases/tag/v0.1.0">发布说明与校验值</a> ·
  <a href="https://github.com/lixon5110/Voltide/releases/download/v0.1.0/Voltide-preview.html">离线交互预览</a> ·
  <a href="README.en.md">English</a>
</p>
<p align="center">
  <a href="https://github.com/lixon5110/Voltide/actions/workflows/macos.yml"><img src="https://github.com/lixon5110/Voltide/actions/workflows/macos.yml/badge.svg?branch=main" alt="macOS 构建与测试"></a>
  <img src="https://img.shields.io/badge/macOS-13%2B-117f72" alt="macOS 13 及以上">
  <img src="https://img.shields.io/badge/Universal-arm64%20%C2%B7%20x86__64-355762" alt="Universal">
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark.png">
  <img src="docs/images/overview.png" alt="Voltide 电池概览。灯塔与帆船下方显示充电上限、航行区间、电池读数及 24 小时电量趋势。">
</picture>

**v0.1.0 是首个公开测试版。** 安装应用后可直接监测。实际限充需要兼容的 Apple 芯片 MacBook 和可选的 [batt](https://github.com/charlie0129/batt/tree/v0.10.0) 后台服务。Intel MacBook 支持监测、历史和提醒。受固件与系统版本影响，各机型可用的控制项有所不同。

## 从菜单栏开始

1. 下载 DMG，打开后把 **Voltide** 拖入“应用程序”，从该目录启动。
2. 点击菜单栏的电池图标打开小窗，右键打开主窗口。关闭主窗口后，Voltide 留在菜单栏。
3. 只要电量提醒，可以直接前往 **设置 → 通知**。在仅监测模式下，达到提醒值之后仍会继续充电。
4. 如需控制充电，先退出其他限充软件，检查系统电池设置，再选 **设置 → 充电服务 → 安装服务**。查看授权说明，确认后由 macOS 请求管理员授权。默认上限 80%，在支持回充区间的直接控制模式下，低于 75% 才回充。

> 本版采用本机临时签名（ad hoc），未经 Apple Developer ID 签名和公证。若系统拦截，请先核对来源和 [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.1.0/SHA256SUMS.txt)。确认信任后，可按 [Apple 的说明](https://support.apple.com/zh-cn/102445) 在“系统设置 → 隐私与安全性”中对 Voltide 单独允许打开。也可以[从源码构建](#从源码构建)。

## 日常使用

| 场景 | 操作 |
| --- | --- |
| 长期接电 | 拖动滑杆设置充电上限，或选择常用档位。把上限设为 100% 解除限充。 |
| 避免频繁回充 | 在“充电控制”中调整航行模式的回充差值。例如 80% 上限搭配 5% 差值，形成 75–80% 区间。 |
| 临时出门 | 选择“充满一次”，完成后恢复原上限。也可按星期与时间安排充满或更改上限。 |
| 接电时降低电量 | 在可用的机型上选择“主动放电”，设置目标并确认。达到目标或 5、15、30 分钟保护期限时恢复供电，以先到者为准。 |
| 控制温度 | 直接控制模式下可开启“高温暂停”，冷却到阈值以下 3 °C 后恢复。校准期间暂停温控干预。 |
| 看电池消耗 | 对照适配器输入、系统功耗与电池功率，切换 6 小时、24 小时、7 天趋势。导出 CSV 可保留本机读数。 |
| 查看电池健康 | 查看容量、温度、循环、电压和电流。健康度以满充容量和设计容量估算，可能与系统显示不同。 |

<p align="center">
  <img src="docs/images/menu.png" width="36%" alt="浅色菜单栏小窗">
  &nbsp;&nbsp;&nbsp;
  <img src="docs/images/menu-dark.png" width="36%" alt="深色菜单栏小窗">
</p>

部分机型还支持 MagSafe 指示灯、睡眠前暂停、充电时防止闲置睡眠和电池校准。**校准是实验性功能**，可能持续数小时并产生额外损耗，仅在需要重新估算电量时使用。它无法恢复电池的物理容量。

<details>
<summary>查看首次启动、充电控制和功率流向</summary>
<p><img src="docs/images/missing-empty.png" alt="未安装服务时的首次启动"></p>
<p><img src="docs/images/control.png" alt="充电控制"></p>
<p><img src="docs/images/health.png" alt="功率流向与电池数据"></p>
</details>

截图和离线预览使用示例读数。正式应用从 IOKit 读取本机数据，缺失项显示为“—”。下载预览 HTML 后用浏览器打开，无需安装应用。

## 服务与数据

- **权限**　安装服务时，Voltide 从上游 GitHub 下载指定版本的 batt 0.10.0，校验压缩包和可执行文件的 SHA-256。服务以 root 身份随系统启动。本机管理员可访问它的 Unix 套接字。已有兼容的外部 batt 0.10.x 服务时，Voltide 可连接该服务。
- **退出**　关闭窗口可保留提醒、计划和温控。完全退出会停止这些应用内功能，已设上限和正在进行的后台校准仍可继续。睡眠或退出时，应用会尝试结束由它启动的手动放电。
- **存储**　无需账号。每 5 分钟采样一次，保留最近 7 天的数据和最近 60 条活动，保存在 `~/Library/Application Support/Voltide/state.json`。可在设置中暂停记录、导出和清除。
- **卸载**　先取消校准并恢复适配器供电，再从 **设置 → 充电服务 → 移除服务** 移除由 Voltide 安装的服务。按需清除历史、关闭登录启动，随后退出并移除应用。删除应用本身不会删除后台服务。

查看[兼容性、故障排查与恢复步骤](docs/guide.md)和[实现与测试说明](docs/development.md)。

## 从源码构建

在装有 Xcode Command Line Tools 和 Python 3 的 Mac 上运行以下命令。应用只依赖 macOS 系统框架及系统 libcurl，构建时不会安装充电服务。

```sh
git clone https://github.com/lixon5110/Voltide.git
cd Voltide
bash scripts/build.sh
open build/Voltide.app
```

构建输出为通用应用。运行 `bash scripts/package.sh` 在 `dist/` 生成 DMG、ZIP 和校验文件。运行 `bash scripts/check.sh` 还需要 Node.js 22 或更高版本。

## 致谢

充电控制通过 [batt](https://github.com/charlie0129/batt/releases/tag/v0.10.0) 的本地服务接口实现。batt 按 [GPL v2](https://github.com/charlie0129/batt/blob/v0.10.0/LICENSE) 单独分发。界面使用 [Lucide 图标](UI/Lucide-LICENSE.txt)，海岸插画和应用图标的源文件位于 [Artwork](Artwork)。Voltide 为独立项目，与 AlDente、Apple 和 batt 团队均无隶属关系。
