# Android / Yocto 休眠唤醒诊断手册

## 目录

- [1. 三类事件](#1-三类事件)
- [2. suspend attempt 台账](#2-suspend-attempt-台账)
- [3. 稳定睡眠与夜间反复证据](#3-稳定睡眠与夜间反复证据)
- [4. 冷启动、重启与 STR resume](#4-冷启动重启与-str-resume)
- [5. 项目电源状态表](#5-项目电源状态表)
- [6. Framework wake caller](#6-framework-wake-caller)
- [7. suspend blocker 与 clkchk](#7-suspend-blocker-与-clkchk)
- [8. 真实 wake IRQ](#8-真实-wake-irq)
- [9. CarPower 与 DisplayPower 竞态](#9-carpower-与-displaypower-竞态)
- [10. fallback、重试与恢复](#10-fallback重试与恢复)
- [11. 交叉路由](#11-交叉路由)
- [12. 证据、反证与排除项](#12-证据反证与排除项)
- [13. 责任矩阵](#13-责任矩阵)
- [14. 补充日志与最小实验](#14-补充日志与最小实验)
- [15. 匿名示例](#15-匿名示例)
- [16. 不得固化的常量](#16-不得固化的常量)

## 1. 三类事件

| 类型 | 必要证据 | 正确结论 | 常见误判 |
|---|---|---|---|
| F. Framework 主动 wake | `PowerManager.wakeUp` 调用者、理由和调用前后 wakefulness | 某软件组件发出 wake 请求；再判断请求是否生效 | 直接写成“该组件把已休眠系统唤醒” |
| B. Blocked/abort | suspend 阶段、首个失败 callback/返回值、blocker 或 pending wake | 该 attempt 未形成稳定睡眠 | 把 `suspend exit` 或后续 IRQ 写成睡后唤醒 |
| W. Wake after suspend | 成功进入低功耗态、稳定区间、wake source/IRQ 与 resume 顺序 | 系统睡着后由已映射设备唤醒 | 只凭裸 IRQ 号或单条 wakeup 日志定责 |

三类事件可在同一夜出现，但必须落到各自 attempt。Framework wake 可能发生在系统已醒、准备睡或真正睡后；只有跨层时间线才能判断实际影响。

## 2. suspend attempt 台账

每次新的 suspend 请求分配唯一 ID，如 `A001`。不要用墙上时间相近把不同 attempt 合并。

| 字段 | 记录内容 |
|---|---|
| Attempt ID / boot ID | 当前 boot 内唯一编号及 boot 标识 |
| 请求与前置状态 | MCU/CarPower/D 状态、wakefulness、interactive、wakelock、display 请求 |
| Entry 阶段 | freeze、device suspend、late、noirq、platform enter 的开始/结果 |
| 首个偏离点 | 首个非零返回、pending wake、clkchk/blocker、超时或取消者 |
| 进入结果 | 未发起、前置阻塞、late/noirq abort、已进入、未知 |
| 稳定区间 | 低功耗进入锚点、结束锚点、持续时间、SoC/MCU residency 证据 |
| Wake/exit | wake source/IRQ、resume callbacks、用户可见恢复 |
| 后续动作 | retry、fallback、reset、重启、业务恢复及结果 |

建议结果枚举：`NOT_ATTEMPTED`、`BLOCKED_BEFORE_ENTRY`、`ABORTED_LATE_NOIRQ`、`ENTERED_STABLE`、`ENTERED_IMMEDIATE_WAKE`、`UNKNOWN`。枚举是分析标签，不替代项目原始状态。

同一日志中的 `PM: suspend entry` 与 `PM: suspend exit` 也可能包围一次失败；必须看 platform enter/residency、callback 返回和 abort reason。

## 3. 稳定睡眠与夜间反复证据

稳定睡眠区间从“平台已进入目标低功耗态”的可信锚点开始，到第一条 wake/resume 锚点结束。screen off、背光灭、服务停止、MCU 请求 sleep 或日志静默都不能单独作为开始点。

可用证据：

- kernel suspend trace 与 platform enter/exit。
- SoC 低功耗 residency/counter、RTC 或 PMU 统计。
- MCU 与 AP 的 sleep ack/wake handshake。
- 同一 boot 内连续 boottime 和 wake source 计数差。

“整夜反复拉起”至少输出：

1. 成功睡眠—唤醒完整周期数量。
2. 每次 attempt 的稳定睡眠时长和相邻周期间隔。
3. 每次 wake source/caller 分布及重复模式。
4. 失败 attempt、未睡着区间与真实 wake 周期分别计数。
5. 夜间观察覆盖率和日志缺口。

只有一次 noirq abort、一次 Framework wake 或一次 IRQ wake 时，结论应为“观察到单次事件，不能证明整夜反复拉起”。

## 4. 冷启动、重启与 STR resume

| 类型 | 关键证据 | 不能只看 |
|---|---|---|
| 冷启动 | bootloader/early kernel 初始化、全新 boot ID、上电/boot reason、boottime 重置 | UI 重新出现、服务启动日志 |
| 重启/reset | 同一问题前有 shutdown/panic/watchdog/reset marker，随后 boot ID/uptime 重置 | 单个进程重启、Launcher 重建 |
| STR resume | boot ID 保持、boottime 连续、内存态保留、PM resume callback 与设备恢复 | `resume` 字样或屏幕点亮 |

先定启动层级，再解释显示、触摸、音频或应用恢复；把重启当 resume 会错误分配恢复责任。

## 5. 项目电源状态表

D1、D2、D3_SA、D3_Sleep、D4、KL15、ACC、PwrMode 等语义来自当前项目状态表、代码枚举和版本配置。使用以下模板，不复制其他项目数值：

| 原始值/名称 | 当前项目定义 | 进入条件 | AP/MCU/网络/显示预期 | 是否允许 suspend | 定义来源 |
|---|---|---|---|---|---|
| D1 | 待取证 | 待取证 | 待取证 | 待取证 | 状态表/代码 |
| D2 | 待取证 | 待取证 | 待取证 | 待取证 | 状态表/代码 |
| D3_SA | 待取证 | 待取证 | 待取证 | 待取证 | 状态表/代码 |
| D3_Sleep | 待取证 | 待取证 | 待取证 | 待取证 | 状态表/代码 |
| D4 | 待取证 | 待取证 | 待取证 | 待取证 | 状态表/代码 |

状态名相同也可能在车型或版本间含义不同。没有定义时原样记录，不用“D3 一定深睡”等经验解释。

## 6. Framework wake caller

对每次 `PowerManager.wakeUp`/PowerManagerService wake 请求记录：

- PID、TID、UID、进程/package、线程名和完整调用栈。
- eventTime、reason/tag/details、调用 API 与上游业务事件。
- 调用前后 wakefulness、interactive、DisplayPower 状态和当前 attempt。
- 请求是否被接受、忽略、合并或因 eventTime 过旧失效。
- 是否伴随 wakelock/userActivity、CarPower 状态变化或屏幕请求。

将 caller 与业务 owner 绑定，例如 Telecom/HFP、闹钟、网络、车辆信号或系统 UI；名称只表示调用来源，不等于调用合理或不合理。若调用发生在稳定睡眠前，它可能阻止/取消休眠，而不是一次睡后 resume。

## 7. suspend blocker 与 clkchk

先找最早失败阶段和返回值：Framework 未请求、wakelock/suspend blocker、freezer、device、late、noirq、platform enter、pending wake 分别是不同边界。

`suspend_noirq`/`clkchk` 报 CRTC、PLL、SMI 等仍活跃时，按链路追查：

`CarPower/Display request → DisplayPower/DRM atomic disable → CRTC/plane → SMI/interconnect → PLL/clock consumer → runtime-PM usage → noirq clkchk/abort`

检查：

1. 哪个 device suspend callback 本应关闭资源，是否执行、顺序和返回值。
2. DRM/显示是否仍有 active CRTC/plane、pending commit、vblank/fence 或唤屏请求。
3. PLL/SMI 的 enable/prepare count、最后 consumer 和 parent clock。
4. runtime-PM status、usage count、autosuspend、device link 与未释放引用。
5. clkchk 是报告者还是实际返回失败者；不要把检查模块当资源 owner。

该类 attempt 若在 noirq abort，没有稳定区间，结论是“根本没睡着”。后续 IRQ 可能是 pending/伴随事件，不能自动改写为 wake cause。

## 8. 真实 wake IRQ

只有 attempt 已 `ENTERED_STABLE` 或有可信低功耗进入证据，才进入 IRQ 定责。

每个当前 boot 都重新完成映射：

1. 从 `/proc/interrupts` 获取当前 Linux IRQ、irqchip/domain、设备/驱动和计数。
2. 用 `wakeup_sources`、sysfs wakeup 配置、驱动日志和 PM trace 确认 wake source 名称与时间。
3. 用 irqchip、设备树/ACPI、驱动注册关系把 Linux IRQ 映射到硬件线和设备。
4. 检查 suspend 前 pending 状态、edge/level trigger、polarity、mask/unmask、wakeup enable。
5. 比较入睡前后 interrupt/wakeup 计数，并读取设备状态寄存器确认触发原因与清除结果。

裸 IRQ 号会随内核、设备树、探测顺序或 irqdomain 映射变化。`IRQ N wakeup` 不能跨版本固化，也不能脱离当前 boot 的映射直接定责。

## 9. CarPower 与 DisplayPower 竞态

建立共同时间线：

`MCU/车辆电源状态 → CarPower request/ack → Android wakefulness → DisplayPowerController request → DRM/backlight → suspend attempt`

重点检查：

- CarPower 正进入 sleep 时，是否有晚到的 display on、userActivity 或 `wakeUp` 请求。
- DisplayPower 尚未完成 off/DRM disable，CarPower 是否已经允许 kernel suspend。
- sleep 被取消后，运行资源、display 请求和 CarPower ack 是否重新建立。
- resume 时 DisplayPower 是否早于/晚于 power state 恢复，导致黑屏或再次唤屏。
- 每个 request 的 generation/token、来源、期望状态和 supersede/cancel 关系。

CarPower 是车辆策略，DisplayPower 是显示请求执行链；先出现不等于根因。要证明竞态导致 CRTC/PLL/SMI 未关、错误 wake 或恢复黑屏。

## 10. fallback、重试与恢复

按四个槽位输出：

| 槽位 | 示例 |
|---|---|
| 触发 | 晚到 wake 请求、车辆状态变化、设备引用未释放、真实外设中断 |
| 直接失效点 | noirq callback abort、clock 未关、稳定睡眠后 IRQ |
| fallback/retry | 退回浅睡、再次 suspend、强制关钟、重试次数 |
| 恢复动作 | reset、重启服务、重启 AP、重新拉起显示/业务 |

retry 成功只证明第二次路径可工作；reset 后恢复只降低永久故障置信度。只有证明 fallback/retry 自身形成循环、丢状态或触发额外 wake，才把它升级为原因。

## 11. 交叉路由

| 可观察条件 | 本 Skill 保留的问题 | 并行路由 |
|---|---|---|
| resume 后黑屏、背光/CRTC/layer 恢复异常 | power/display 时序和 display request | `black-flower-freeze-diagnosis` |
| resume/enable 后无触摸、slot/pressed state 残留 | input device 启停时序 | `touch-input-chain-diagnosis` |
| resume 后无声、HFP/Telecom 音频链异常或音频触发 wake | wake caller 与 power attempt | `cockpit-audio-path-diagnosis` |
| panic、KE、watchdog、VM/AP/Yocto/MCU reset 或 boot ID 变化 | 休眠前后 PM 状态与 reset 边界 | `cockpit-stability-crash-reset-diagnosis` |

跨域路由分别输出电源触发 owner、专项直接修复 owner 与联合验证 owner。

## 12. 证据、反证与排除项

### 证据等级

- **直接证据**：attempt 的首个 abort callback、被接受的 wake 请求、稳定睡眠后已映射 wake source。
- **相关证据**：活跃 clock、pending IRQ、显示请求、fallback 后恢复。
- **背景**：同窗但未与 attempt 关联的告警。
- **反证**：假设要求异常但实际正常，如 SOF/clock/计数不变或 caller 请求被忽略。
- **缺失**：boot ID、attempt 阶段、稳定区间、caller、IRQ 映射等缺口。

### 常见观测的最大解释范围

| 观测 | 可以支持 | 不能直接推出 |
|---|---|---|
| `PowerManager.wakeUp` | 某 caller 发出软件请求 | 系统此前已睡、请求生效、硬件 wake source |
| `PM: suspend entry` | kernel 开始一次 attempt | 成功进入目标低功耗态 |
| `PM: suspend exit` | attempt 流程结束 | 一定经历稳定睡眠 |
| clkchk CRTC/PLL/SMI active | 相关资源未关并可能阻塞 | clkchk 自身是根因、具体 consumer 已知 |
| `wakeup_sources` 有计数 | 某源有活动/历史事件 | 本 attempt 就由它唤醒 |
| 裸 IRQ wake 日志 | kernel 记录某 IRQ | 当前设备映射、真实 trigger 或根因 |
| screen off/D3 | UI/项目状态发生变化 | AP 已成功 STR |

排除必须关联同一 boot、同一 attempt 和完整时间窗。证据不足时输出“初步责任域 + 待验证假设 + 置信度”。

## 13. 责任矩阵

| 最早断点/证据 | 初步责任域 | 必须补齐的闭环 | 配合域 |
|---|---|---|---|
| Telecom/HFP/业务调用 wakeUp | 对应 Framework/业务 owner | caller 栈、reason、前后状态、业务条件 | PowerManager、音频 |
| CarPower 与 Android 状态不一致 | 车辆电源策略/跨域服务 | request/ack/generation 与 MCU 状态 | Android Power、MCU |
| Display 请求导致 CRTC/PLL/SMI 未关 | DisplayPower/DRM/显示 BSP | display request、atomic disable、clock consumer | CarPower、clock BSP |
| 非显示 device/runtime-PM 阻塞 | 对应设备驱动/BSP | callback、usage count、未释放引用 | PM core、业务 |
| 稳定睡眠后已映射 IRQ 唤醒 | IRQ 对应设备/驱动 | 当前 boot 映射、pending/trigger/wakeup enable、状态寄存器 | irqchip、硬件 |
| MCU/网络 wake handshake 异常 | MCU/网络/跨域通信 | wake reason、CAN/network、AP handshake | Android/Yocto PM |
| resume 后单项业务未恢复 | 对应 display/touch/audio/应用 owner | suspend/resume callback 与业务状态 | 电源集成 |
| panic/reset 代替 resume | 稳定性/平台 owner | crash/reset 层级、boot reason | 电源、功能域 |

clkchk、PM core 或 wakeup logger 可能只是报告者。责任结论区分触发责任、直接阻塞/唤醒责任、防御性修复和验证 owner。

## 14. 补充日志与最小实验

### 统一 attempt 证据

- boot ID、boottime/monotonic、wall clock、attempt ID；Android/Yocto/kernel/MCU 共同事件锚点。
- kernel suspend_resume trace、device callback、abort reason、platform residency、suspend stats。
- CarPower/PowerManager wakefulness、wakelock、DisplayPower、screen/backlight 与 MCU handshake。

### caller 与 blocker

- `PowerManager.wakeUp` 的 PID/TID/UID/process/package/thread、调用栈、reason/tag/eventTime 和返回/状态变化。
- clk summary、enable/prepare count、clock consumer、runtime-PM status/usage、DRM CRTC/plane/atomic/fence。
- wake lock/suspend blocker、freezer、device/late/noirq callback 的开始、结束和返回值。

### IRQ 与 wake source

- 当前 boot 的 `/proc/interrupts` 前后快照、`wakeup_sources`、last wake reason、irqchip/domain、设备树/驱动映射。
- pending、trigger type、polarity、mask、wakeup enable、interrupt count delta 和设备状态寄存器。

### 最小实验

1. 正常与失败 attempt 使用同一 trace，对比首个不同 callback、clock 和 runtime-PM 引用。
2. 在安全台架分别保持 display fully off 与发出受控 display request，验证 CRTC/PLL/SMI blocker 链。
3. 对特定 wake caller 做受控业务触发，确认 request 是否被接受及落在哪个 attempt；不绕过安全/紧急通信规则。
4. 在安全台架逐个配置允许的 wake source，验证 IRQ 映射、trigger、计数和设备状态。
5. 夜间自动生成 attempt 台账，统计完整周期、稳定睡眠时长、失败类型和 wake 分布。

## 15. 匿名示例

日志中先后出现三类事件，但不能串成一次 wake：

| Attempt/事件 | 观测 | 正确判断 |
|---|---|---|
| A001 / Framework | Telecom/HFP 线程调用 `PowerManager.wakeUp` | 软件主动请求；先查 caller、reason 和调用时 wakefulness，不能证明睡后唤醒 |
| A002 / noirq | `clkchk` 报 CRTC/PLL/SMI 未关，`suspend_noirq` abort | 本次根本没睡着；追 DisplayPower/DRM/clock consumer/runtime-PM |
| A003 / true wake | 有成功进入与稳定睡眠区间，随后当前 boot 已映射的 IRQ 计数增加并开始 resume | 这是独立 attempt 的真实设备唤醒；查 pending、trigger、wakeup enable 和设备状态 |

用户称“整夜反复拉起”时，以上各一次只证明三个单次事件。必须补齐多个完整成功睡眠—唤醒周期、间隔和稳定睡眠时长后才能确认；A002 计入休眠失败，不计为“睡后被拉起”。

## 16. 不得固化的常量

以下内容必须从当前项目、boot、硬件变体和软件版本取证：

- D1/D2/D3_SA/D3_Sleep/D4、KL15/ACC/PwrMode 的数值和语义。
- Linux IRQ 号与设备映射、irqchip/domain、trigger/polarity 和 wakeup enable。
- 稳定睡眠、立即唤醒、超时、时钟门限和夜间频率阈值。
- CRTC/PLL/SMI 名称、clock tree、runtime-PM consumer 和 callback 顺序。
- CarPower/DisplayPower state、request reason、generation/token 与业务优先级。
- wake reason/tag、wakeup source 字段、fallback/retry 策略和最大次数。

案例只提供分叉与取证方法；项目状态表、代码枚举、设备树、当前 boot 运行数据和芯片手册才可定义常量。
