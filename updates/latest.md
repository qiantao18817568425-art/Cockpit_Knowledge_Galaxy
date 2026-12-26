# T12T 每周问题复盘 · 2026 年 12 月 21–26 日

截至北京时间 12 月 26 日 13:05:04。本次在 11:17 版基础上单独补入 W6。上次发布截至 12 月 20 日 21:02:10。

**6 项新增调查，3 项工程进展，0 项完成修复回归。公开套件的 21 项技能中，本周累计更新 18 项。** 按调查对象和原始样本归并。上期已发布的页面重入沿用原记录。客户版轮次、重复采集与工具回放归入原案。闭环要求修复与回归均有证据。

| 调查 | 主要发现 | 待确认 |
|---|---|---|
| 车辆设置置灰 | 原实例禁用，新实例启用 | 原控件状态写入和刷新 |
| Android 单次启动 | PMS 就绪至 WM 动画完成 4.854 秒 | 首个有效输入 |
| 两批启动时序 | 后批三轮桌面记录后约 1.96–2 秒停动画 | 最后满足的退出条件 |
| 解锁黑屏 | 项目确认 MCU 电源误判，背光未开启 | 仲裁分支与实屏回归 |
| 仪表上电黑屏有背光 | VP1 的 12 次行总长均为 0，中控正常 | 同步测量两端，区分发送、传输和接收配置 |
| 页面提示重启 | 系统收到含擦除参数的请求 | 动作映射、本轮执行结果与回归 |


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

## W5　页面提示重启，系统为何收到擦除请求

**确认请求，未确认本轮清除完成。** 12 月 23 日报告在本次复查时补入。[阅读脱敏报告](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/reset-request.html) · [案例导读](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/architecture-cases.html#reset-request)沿用案例编号 `case:reset-request`。本次依据报告内嵌摘录核对，未取得原包。

晚间有四次独立输入。前三次在已覆盖窗口内未见系统清除记录。第四次出现 MasterClear、rebootWipeUserData 和 --wipe_data，随后记录启动控制块写入成功并请求重启至 Recovery。

本轮证据止于重启请求。Data wipe complete 属于上午另一轮。页面到服务的动作映射、产品约定与晚间实际清除结果均待核对。

**验证办法**　用同版动作定义和只读记录核对提示、调用方和分发参数。先用隔离环境的模拟接收端验证普通重启不会请求擦除，再按本轮启动标识核对已有 Recovery 结果及数据状态。

**证据位置**　报告 E02–04 为早间对照，E09–22 覆盖晚间输入、分发、请求和范围限制。接口侧要在 Binder 入站时核对调用身份，避免将后续处理者误认成发起者。参考 [Binder 接口说明](https://developer.android.com/reference/android/os/Binder#getCallingUid())、[Android 恢复请求](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/core/java/android/os/RecoverySystem.java)及 [Recovery 执行分支](https://android.googlesource.com/platform/bootable/recovery/+/refs/heads/main/recovery.cpp)。平台资料仅用于界定通用阶段，项目实现以对应版本为准。

## W6　MT8668 仪表上电黑屏有背光，中控正常

**仪表视频行时序异常已定位，物理原因待测。** [阅读脱敏报告](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/mt8668-cluster-video.html) · [查看架构案例](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/architecture-cases.html#cluster-video)

背光负责照明，图像还需要逐行传输。仪表视频接收端没有建立有效行时序，因而有光却看不到正常画面。同次启动，中控 VP0 行总长为 2672。仪表 VP1 的 12 次行总长读数全部为 0，按本次配置应约为 2000。约 299.705 秒内记录了 292 组 DSI1 错误。

292 组是监测记录，不能换算为故障次数或丢帧数。同步和溢出位图均为 0x0e，若端口、寄存器页和四路配置无误，优先查逻辑 D0 的对齐。物理断点及最终责任仍未确认。

**验证办法**　先核对通道映射、反序和寄存器读清规则，再在同一轮黑屏时同步测量发送与接收端。分段注入测试图，最后确认仪表实屏内容正确、中控不受影响。

**从架构回看**　[主机输出映射](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/07.html#field-cases) · [背光控制](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/08.html#field-cases) · [仪表就绪](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/10.html#field-cases) · [显示接收](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/11.html#field-cases)

## 本周知识地图与验证重点

| 入口 | 本周容易混淆的两件事 | 下一步先取哪份证据 |
|---|---|---|
| W1、W5 · 应用与服务 | 新页面恢复和原控件恢复，服务收到请求和业务执行完成 | 同一实例的状态写入、事务入口及对应结果 |
| W2、W3 · 启动与交互 | 动画结束和首个有效输入，局部等待和并行路径的整机收益 | 同轮帧时间线与输入响应，逐项对照改动 |
| W4 · 电源与显示 | 已请求点亮和屏幕实际出光 | 对齐电源输入、仲裁结果、背光回读和实屏记录 |
| W6 · 仪表视频 | 屏幕有光和有效图像到达 | 对照双屏行总长、同步位图与实屏记录 |
| DDR · 资源与性能 | 理论峰值和可持续读写，预测节省和实测收益 | 核对缓冲访问次数，同窗记录 DDR、帧时延与频点 |

带宽专题独立于普通课程。计算依次看 [单帧与步长](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/25.html)、[多摄与多屏](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/26.html)、[整机预算](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/27.html)，优化单独看 [变量对照与实测](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/28.html)。先用同一组参数复算一条读写路径，再改一个变量，记录预测差额和实测差额。教学参数不作为实际车型指标。

本次保留 W1 至 W5，新增 W6。按 54 条导读来源的 SHA-256 统计，52 个指纹不同。两对启动图引用各自共用相同内容，保留各自的阅读用途。共 42 篇案例与方法，覆盖 16 章、87 处双向导读。在案例导读页可用“重启 擦除”组合检索，在银河首页可搜“恢复出厂设置”。

## 工程进展

- BootPerfetto 工具验收记录中有 33 项模拟检查通过，打包解压后 10 个文件哈希一致。原日志分段沿用 W2，实机采集覆盖和收益待测。
- 日志分析增加关键词登记与来源核对，纳入通用日志技能和两份公开提示词。
- 12 月 25 日完成一次本地技能同步。本轮 GitHub 更新以该版本为基线。
## 报告检索与归档

[问题分析报告库](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/index.html)可以按主题、运行域、正文类型和证据状态查找。W5 已补独立脱敏正文，保留 22 组证据的编号和选行。W6 的仪表行时序与 W4 的中控背光分开检索。报告上线不改变调查结论或回归状态。

## 本周调查涉及的技能

- [重启与擦除结果的运行轮次](../cockpit-skill-suite/skills/cockpit-stability-crash-reset-diagnosis/SKILL.md) · cockpit-stability-crash-reset-diagnosis
- [报告覆盖与修复状态](../cockpit-skill-suite/skills/tpm-report-5y-8d/SKILL.md) · tpm-report-5y-8d

- [日志关键词、恢复动作分轮与脱敏报告复核](../cockpit-skill-suite/skills/smart-cockpit-log-diagnosis/SKILL.md) · smart-cockpit-log-diagnosis
- [控件置灰与点击提示](../cockpit-skill-suite/skills/touch-input-chain-diagnosis/SKILL.md) · touch-input-chain-diagnosis
- [状态值到控件刷新](../cockpit-skill-suite/skills/cross-domain-message-state-diagnosis/SKILL.md) · cross-domain-message-state-diagnosis
- [解锁时的电源裁决](../cockpit-skill-suite/skills/android-yocto-power-sleep-analysis/SKILL.md) · android-yocto-power-sleep-analysis
- [背光状态、出光与双屏行时序](../cockpit-skill-suite/skills/black-flower-freeze-diagnosis/SKILL.md) · black-flower-freeze-diagnosis
- [桌面与锁屏并行启动](../cockpit-skill-suite/skills/cockpit-boot-hmi-startup-diagnosis/SKILL.md) · cockpit-boot-hmi-startup-diagnosis
- [启动分段与采集完整性](../cockpit-skill-suite/skills/cockpit-performance-jank-diagnosis/SKILL.md) · cockpit-performance-jank-diagnosis
- [跨域启动时间校准](../cockpit-skill-suite/skills/cockpit-virtualization-tee-diagnosis/SKILL.md) · cockpit-virtualization-tee-diagnosis
## 追加归档核对 · 12 月 26 日

这次处理历史材料，未扩大上面的调查时间窗。原先仅有关联导读的 36 份文件和 9 份待核文件均已有[独立脱敏页面](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/index.html)。45 份材料分属 41 组，共 262 条带来源定位的证据与检查项。统计按文件与用途，现场问题数不随网页数量增加。

- [升级结果汇总](../docs/case-reports/usb-result.html)与[工程源版本回退](../docs/case-reports/remount-data.html)用目标版本是否实际运行来区分。[挂载恢复流程](../docs/case-reports/mount-recovery-flow.html)是原机制的方案补充。
- [车模过渡](../docs/case-reports/model-entry.html)、[启动里程碑](../docs/case-reports/mt8678-boot.html)、[相机时序评审](../docs/case-reports/camera-ready.html)分别保留外拍帧、计时原点和候选监控条件。
- [总线采集](../docs/case-reports/can-wake-window.html)、[系统服务等待](../docs/case-reports/service-watchdog.html)、[双平台日志归档](../docs/case-reports/log-interop.html)和[内核异常群](../docs/case-reports/scp-integration.html)分别核查采集边界、首发层级、材料口径和重叠样本。

### 从报告回到诊断技能

- [相似主诉的分流、复扫、修订与证据定位、从多域材料恢复业务拓扑](../cockpit-skill-suite/skills/smart-cockpit-log-diagnosis/SKILL.md)
- [区分授权、采集与通话回路](../cockpit-skill-suite/skills/cockpit-audio-path-diagnosis/SKILL.md)
- [首帧计时与有效吞吐](../cockpit-skill-suite/skills/avm-video-stream-diagnosis/SKILL.md)
- [用业务终点验收启动](../cockpit-skill-suite/skills/cockpit-boot-hmi-startup-diagnosis/SKILL.md)
- [确认、分段与迟到回调、离线解码与总线边界](../cockpit-skill-suite/skills/cross-domain-message-state-diagnosis/SKILL.md)
- [区分故障簇与首发位置](../cockpit-skill-suite/skills/cockpit-db-ke-forensics/SKILL.md)
- [局部闪烁与画面交接](../cockpit-skill-suite/skills/black-flower-freeze-diagnosis/SKILL.md)
- [分离建链慢与物理断链](../cockpit-skill-suite/skills/automotive-ethernet-sgmii-diagnosis/SKILL.md)
- [检测窗、留存窗与分母](../cockpit-skill-suite/skills/log-storm-retention-diagnosis/SKILL.md)
- [共享核和稀疏内存观测](../cockpit-skill-suite/skills/cockpit-performance-jank-diagnosis/SKILL.md)
- [供电窗口与恢复竞争](../cockpit-skill-suite/skills/android-yocto-power-sleep-analysis/SKILL.md)
- [从服务崩溃追到系统等待](../cockpit-skill-suite/skills/cockpit-stability-crash-reset-diagnosis/SKILL.md)
- [选窗、拒投和被冻结的可见窗口](../cockpit-skill-suite/skills/touch-input-chain-diagnosis/SKILL.md)
- [从可读文件到整包验收](../cockpit-skill-suite/skills/usb-typec-storage-diagnosis/SKILL.md)
- [虚拟块设备与恢复循环](../cockpit-skill-suite/skills/cockpit-virtualization-tee-diagnosis/SKILL.md)
- [接入场景与下游故障](../cockpit-skill-suite/skills/wireless-phone-connectivity-diagnosis/SKILL.md)
- [按最后交付物分责](../cockpit-skill-suite/skills/tpm-issue-triage/SKILL.md)
- [项目结论与分支验证](../cockpit-skill-suite/skills/tpm-report-5y-8d/SKILL.md)

## 内存压力调参归档

已核对原配置表、修订版图解和 Android 16 首发源码，发布[11 项参数与验收步骤](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/pressure.html)。报告与第 06、23 章双向关联。配置讨论的候选值及实车验证状态见正文。
