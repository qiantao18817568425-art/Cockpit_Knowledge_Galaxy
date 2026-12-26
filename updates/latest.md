# T12T 每周问题复盘 · 2026 年 12 月 21–26 日

截至北京时间 12 月 26 日 10:09:09。上次发布截至 12 月 20 日 21:02:10。

**4 项新增调查，3 项工程进展，0 项完成修复回归。原 21 项技能中更新 8 项。** 按调查对象和原始样本归并。上期已发布的页面重入沿用原记录。客户版轮次、重复采集与工具回放归入原案。闭环要求修复与回归均有证据。

| 调查 | 主要发现 | 待确认 |
|---|---|---|
| 车辆设置置灰 | 原实例禁用，新实例启用 | 原控件状态写入和刷新 |
| Android 单次启动 | PMS 就绪至 WM 动画完成 4.854 秒 | 首个有效输入 |
| 两批启动时序 | 后批三轮桌面记录后约 1.96–2 秒停动画 | 最后满足的退出条件 |
| 解锁黑屏 | 项目确认 MCU 电源误判，背光未开启 | 仲裁分支与实屏回归 |


[复盘数据](latest.json) · [架构案例](../docs/case-reports/architecture-cases.html) · [21 项技能](../cockpit-skill-suite/skills/) · [完整提示词](../prompts/t12t-analysis-full.txt)

## W1　车辆设置置灰，重建后才观察到启用

**现象已确认，原控件最后写入者待查**　12 月 21 日复核故障录像、重启后同版记录和相邻版本的操作对照。

旧控件的一次布局记录显示禁用，重建后新控件显示启用。重启后同版窗口内，限定车设进程的三组整数读取共 7 + 57 + 68 = 132 次，实值均为 2。默认参数与描述镜像行已排除。

同版取样发生在重启后。异版五次禁用判断后 6–16 ms 内申请提示，仅支持对照路径。录像当次触摸去向、提示文案和原实例是否自行恢复仍待证。

**验证办法**　在同版本留驻原页与重建页面，记录状态新鲜度、启用条件、观察者代次、点击和提示资源。以原控件在条件满足后可用且提示正确为验收点。

**证据位置**　车辆设置置灰报告 V01、E43–49、E51、E53–54、E70–76。同版主日志 L40600–49050，重建后 L57447。

## W2　Android 单轮开机耗时

**已复算阶段，待实机对照**　12 月 22 日一份启动日志。留存副本与原件登记的 SHA-256 相同，机型和构建待补。

PMS 就绪到 WM 动画完成共 4,854 ms。依次为到 AMS 就绪 1,182 ms、到启屏 1,110 ms、到 SF 停动画 2,561 ms、到 WM 完成 1 ms。启屏到 WM 的 2,562 ms 已包含末两段。

14.713 秒是 WM 标记的时刻。若以同起点 14 秒作假设目标，相差 713 ms。实际可操作时间及可优化量需要新的测量。

**验证办法**　同版多轮同时采集 Perfetto、动画退出信号、屏上首帧与首个有效输入。核实采集确实覆盖启动前段，比较同一业务终点。

**证据位置**　boot_time.log L13–25 与 Android 开机时间轴。

## W3　MT8668 桌面出现后开机动画仍持续约两秒

**并行等待已定位，优化收益待测**　12 月 22 日两批 5 + 6 轮。首批客户图选源 2、3 轮。后批客户图 1、2、3 对应源 4、5、6。核对了 152 个文件指纹与 76 对时钟锚点。

后批源 4–6 轮桌面 Displayed 到动画停止分别为 1996.440、1955.369、1996.384 ms。Launcher 主线程等待车服务约 1 秒后超时。启屏时 Keyguard 尚未连接，连接到绘制回调仅约 8–12 ms。

同批源 2、3 轮在桌面记录后 35.716、15.712 ms 即启屏，仍等待 2115.827、2126.044 ms 才停止动画。桌面与 SystemUI 并行，单路耗时无法直接折算为整机收益。源 5 的完整构建指纹待补。

**验证办法**　按同版基线、仅桌面异步、仅延后 SystemUI 非必要组件、两者合并四组采样。对齐绑定、发布、回调、合成及真实可操作时刻，同时验证锁屏安全。

**证据位置**　两批启动时间轴、动画退出逐轮证据与 SystemUI 核验。源 4 主日志 L25106、28653、33199–33200、34305、36787、37106，bootprof L94–96。

| 后批源轮次 | 桌面到停动画 | 桌面等车服务 | 启屏到锁屏服务连接 | 连接到绘制回调 |
|---|---:|---:|---:|---:|
| 4 | 1996.440 ms | 1000.146 ms | 324.952 ms | 12.262 ms |
| 5 | 1955.369 ms | 1000.170 ms | 251.729 ms | 8.733 ms |
| 6 | 1996.384 ms | 1000.159 ms | 338.344 ms | 7.947 ms |
## W4　MT8668 解锁后中控黑屏

**项目确认 MCU 电源误判，修复待回归**　12 月 24 日复核。项目确认 MCU 误判电源状态，使中控背光未开启。部分 Yocto 记录依据当时保存的取证摘录。

指定接收路径共 1,038 条，四段分别 45、102、45、846 条。末段 846 条 ON 跨 84.479 秒。关灯发生在模式 2→1 之后、1→15 之前。重新握手仍为 15。哨兵退出约 800 ms 后切到 2，随后约 5 ms 见使能，切换后 21 ms 回读开。

模式与点火同包值来自第一次上电，第二次解锁只有更新部分字段的证据。回读开仅反映背光状态。MCU 内部仲裁分支、实屏出光及修复效果还需核实。

**验证办法**　同步采集 MCU 输入、优先级和退出定时器，联合 Host 命令、背光回读与屏幕录像，对照哨兵启停和连续解锁，验证每轮均正常出光。

**证据位置**　解锁后中控黑屏报告 E02、E06、E08、E09、E14–17、E24、E32。通信接收末段 L12011–64917。

## 工程进展

- BootPerfetto 工具验收记录中有 33 项模拟检查通过，打包解压后 10 个文件哈希一致。原日志分段沿用 W2，实机采集覆盖和收益待测。
- 日志分析增加关键词登记与来源核对，纳入通用日志技能和两份公开提示词。
- 12 月 25 日完成一次本地技能同步。本轮 GitHub 更新以该版本为基线。
## 本周更新的技能

- [日志关键词释义](../cockpit-skill-suite/skills/smart-cockpit-log-diagnosis/SKILL.md) · smart-cockpit-log-diagnosis
- [控件置灰与点击提示](../cockpit-skill-suite/skills/touch-input-chain-diagnosis/SKILL.md) · touch-input-chain-diagnosis
- [状态值到控件刷新](../cockpit-skill-suite/skills/cross-domain-message-state-diagnosis/SKILL.md) · cross-domain-message-state-diagnosis
- [解锁时的电源裁决](../cockpit-skill-suite/skills/android-yocto-power-sleep-analysis/SKILL.md) · android-yocto-power-sleep-analysis
- [背光状态与实际出光](../cockpit-skill-suite/skills/black-flower-freeze-diagnosis/SKILL.md) · black-flower-freeze-diagnosis
- [桌面与锁屏并行启动](../cockpit-skill-suite/skills/cockpit-boot-hmi-startup-diagnosis/SKILL.md) · cockpit-boot-hmi-startup-diagnosis
- [启动分段与采集完整性](../cockpit-skill-suite/skills/cockpit-performance-jank-diagnosis/SKILL.md) · cockpit-performance-jank-diagnosis
- [跨域启动时间校准](../cockpit-skill-suite/skills/cockpit-virtualization-tee-diagnosis/SKILL.md) · cockpit-virtualization-tee-diagnosis