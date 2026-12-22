## Voltide 首个公开测试版

在菜单栏调整日常充电上限，出门前临时充满一次。支持 macOS 13 及以上，界面提供简体中文、英文、浅色与深色。

**[下载 DMG](https://github.com/lixon5110/Voltide/releases/download/v0.1.0/Voltide-0.1.0-universal.dmg)** · [ZIP 版](https://github.com/lixon5110/Voltide/releases/download/v0.1.0/Voltide-0.1.0-universal.zip) · [离线交互预览](https://github.com/lixon5110/Voltide/releases/download/v0.1.0/Voltide-preview.html) · [SHA-256](https://github.com/lixon5110/Voltide/releases/download/v0.1.0/SHA256SUMS.txt)

![浅色概览，使用示例数据](https://raw.githubusercontent.com/lixon5110/Voltide/v0.1.0/docs/images/overview.png)

### 这版可以做什么

- 从主窗口或菜单栏设置上限、航行模式和临时满充，按星期与时间执行充电计划。
- 在支持的机型上开启高温暂停、定时主动放电、MagSafe 指示灯和睡眠设置。实验性校准需额外确认。
- 查看电量、温度、功率、循环和估算健康度。可将最近 7 天的本机数据导出为 CSV。
- 下载独立 HTML 后可在浏览器中试用。预览使用示例数据，无法控制电脑。

### 安装前请读

把 DMG 中的 Voltide 拖入“应用程序”。本版采用 ad hoc 临时签名，未获 Apple Developer ID 签名或公证。请核验下载来源与 SHA-256。若系统拦截且你确认信任该应用，请参阅 [Apple 官方指引](https://support.apple.com/zh-cn/102445)，或[自行构建](https://github.com/lixon5110/Voltide/tree/v0.1.0#从源码构建)。

**Apple 芯片 MacBook** 可在“设置 → 充电服务”中选择安装 batt 0.10.0。确认后由系统请求管理员授权，校验上游下载并注册随系统启动的 root 服务。初始上限为 80%。请先退出其他限充工具。功能取决于固件与系统支持。**Intel MacBook** 和未安装服务的设备可监测、查看趋势及设置提醒。

关闭窗口仍在菜单栏运行。完全退出应用后，已保存的限充和后台校准可能继续。卸载前请先结束校准、恢复供电，并在设置中移除由 Voltide 安装的服务。

构建机和模拟固件无法替代实体电池测试。此版本尚未在实体 MacBook 上验证充电电流、睡眠期间的行为和校准全流程。

[使用与恢复手册](https://github.com/lixon5110/Voltide/blob/v0.1.0/docs/guide.md) · [English instructions](https://github.com/lixon5110/Voltide/blob/v0.1.0/README.en.md) · [报告问题](https://github.com/lixon5110/Voltide/issues)
