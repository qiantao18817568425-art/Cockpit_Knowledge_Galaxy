# 座舱触摸输入链诊断手册

## 目录

- [1. 固定输入链与独立 Monitor](#1-固定输入链与独立-monitor)
- [2. evdev 多点触控帧](#2-evdev-多点触控帧)
- [3. MotionEvent 多指解码](#3-motionevent-多指解码)
- [4. CANCEL、UP 与手势所有权](#4-cancelup-与手势所有权)
- [5. 逐层证据签名](#5-逐层证据签名)
- [6. 窗口与 Surface 生命周期](#6-窗口与-surface-生命周期)
- [7. disable/enable 与状态清理](#7-disableenable-与状态清理)
- [8. 坐标变换与 displayId](#8-坐标变换与-displayid)
- [9. 性能问题升级门槛](#9-性能问题升级门槛)
- [10. 显示与电源交叉路由](#10-显示与电源交叉路由)
- [11. 证据、反证与排除边界](#11-证据反证与排除边界)
- [12. 责任矩阵](#12-责任矩阵)
- [13. 补充日志与最小实验](#13-补充日志与最小实验)
- [14. 匿名示例](#14-匿名示例)
- [15. 不得固化的常量](#15-不得固化的常量)

## 1. 固定输入链与独立 Monitor

主链：`Touch IC/固件 → IRQ/总线 → kernel driver → evdev → EventHub/InputReader → InputDispatcher → InputChannel/InputTransport → 目标窗口/ViewRoot → App`

若项目存在 Yocto 或 MCU 跨域转发，把转发器插入实际位置并分别证明接收、坐标转换、序号和发送；不要默认每个项目都有同一桥接层。

Gesture Monitor 是 InputDispatcher 侧的独立分支：`InputDispatcher → Gesture Monitor/InputMonitor`

- Monitor 能旁路观察事件，不证明目标窗口或 App 收到事件。
- Monitor 调用 `pilferPointers` 后可夺取当前手势；原目标通常收到 `ACTION_CANCEL`，后续事件转给夺取方。
- 记录 Monitor 的创建者、PID/UID、token、displayId、可观察区域和夺取调用栈。

## 2. evdev 多点触控帧

先确认设备身份和能力，再解释事件。对 type-B 多点设备，按 `SYN_REPORT` 重建每帧：

| 字段 | 语义 | 诊断重点 |
|---|---|---|
| `ABS_MT_SLOT` | 选择随后字段所属的 slot | 同一帧可能更新多个 slot，不能只看最后一个 |
| `ABS_MT_TRACKING_ID >= 0` | 在当前 slot 建立/标识接触 | 新 ID 是接触开始的重要证据 |
| `ABS_MT_TRACKING_ID = -1` | 释放当前 slot | 缺失释放可能形成残留触点 |
| `ABS_MT_POSITION_X/Y` | 更新当前 slot 的原始坐标 | 结合 axis 范围、旋转和 viewport 解释 |
| `BTN_TOUCH 1/0` | 常见为总体接触按下/释放 | 是否存在、语义及生成方式以设备能力和驱动为准 |
| `BTN_TOUCH 2` | EV_KEY repeat 语义 | 可能提示 pressed state 残留；单次 REPEAT 不能证明硬件丢点 |
| `SYN_REPORT` | 提交一个完整输入帧 | 没有完整帧时不得把零散字段当一次触摸 |

同时检查：
1. 设备是否使用 type-B slot；type-A 设备不能套用 slot 规则。
2. IRQ 是否增长、总线是否报错、驱动是否上报 `SYN_DROPPED` 或重置。
3. 每个活动 slot 是否有唯一 tracking ID，结束时是否释放。
4. 最后一个触点离开后 pressed state 是否回到释放态。
5. 实际手指录像与原始帧是否能按时间一一对应。

“硬件丢点”至少需要证明实际接触存在，而对应 raw/IRQ/控制器数据在驱动前后缺失或错误。Framework 的 CANCEL、窗口无日志和坐标出界都不是该结论的充分证据。

## 3. MotionEvent 多指解码

`MotionEvent.getAction()` 是编码值。优先记录：
- `actionMasked = getActionMasked()`：动作类型。
- `actionIndex = getActionIndex()`：`POINTER_DOWN/POINTER_UP` 中发生变化的 index。
- `pointerCount = getPointerCount()`：该事件携带的指针数。
- 对每个 `index` 记录 `getPointerId(index)`、`getX(index)`、`getY(index)`、pressure/toolType。
- 同时记录 `deviceId`、`source`、`displayId`、`downTime`、`eventTime`、接收时间和消费结果。

| actionMasked | 含义 | 多指要点 |
|---|---|---|
| `ACTION_DOWN` | 新手势第一个指针开始 | 建立新的 downTime 和初始 touch target |
| `ACTION_POINTER_DOWN` | 额外指针加入 | actionIndex 指向新加入指针 |
| `ACTION_MOVE` | 活动指针更新 | 检查所有 pointerId；index 可变化，pointerId 才是手势内稳定身份 |
| `ACTION_POINTER_UP` | 非最后指针离开 | actionIndex 指向离开指针，手势仍继续 |
| `ACTION_UP` | 最后指针正常结束 | 正常结束当前手势 |
| `ACTION_CANCEL` | 当前手势被异常终止 | 所有当前指针作废，业务清状态并等待新的 DOWN |

不要只打印 `getX()/getY()`；它们默认读取 index 0，可能完全遗漏第二、第三指或发生变化的 actionIndex。跨事件跟踪使用 pointerId，不把 index 当永久身份。

## 4. CANCEL、UP 与手势所有权

`ACTION_CANCEL` 不等于 `ACTION_UP`：
- `UP` 表示正常释放，可用于完成点击/手势。
- `CANCEL` 表示当前序列不再可信，App 应清理按压、拖拽、velocity、pointer map 等状态，不触发正常完成语义。
- CANCEL 不证明内核漏了 UP，也不证明触摸 IC 丢点。
- CANCEL 后，原窗口在新的 `ACTION_DOWN` 到来前不应把后续事件当同一手势继续处理。

看到 `stealing touch` 或 `pilferPointers` 时，建立以下闭环：
1. 哪个 Monitor/系统手势组件发起夺取。
2. 夺取发生前谁是 touch target。
3. 原窗口是否立即收到 CANCEL。
4. 后续 MOVE/UP 被派给谁。
5. 下一次真实接触是否产生新的 DOWN 和新的 downTime。

若只看到 CANCEL 而没有夺取日志，还要检查窗口移除、设备重置、策略取消、显示切换和异常通道关闭。

## 5. 逐层证据签名

| 节点 | 证明到达的证据 | 典型断点 | 仍不能证明 |
|---|---|---|---|
| Touch IC/驱动 | raw data、IRQ、总线事务、驱动 frame | 无 IRQ、总线错误、固件复位、raw 缺接触 | evdev 已正确成帧 |
| evdev | 完整 slot/tracking/坐标/释放/SYN_REPORT | slot 残留、缺释放、错误坐标、SYN_DROPPED | InputReader 已映射到目标 display |
| InputReader | 设备加入/启用、RawEvent/NotifyMotion、viewport 映射 | 设备禁用、校准/显示关联错误、状态未 reset | Dispatcher 已选正确窗口 |
| InputDispatcher | inbound、touch state、target、dispatch entry | 无目标、策略丢弃、Monitor 夺取、窗口暂停/移除 | InputTransport 和 App 已消费 |
| InputTransport/窗口 | channel 可用、发送成功、接收与 finish/ack | broken channel、队列等待、窗口 token 变化 | 业务 View 一定记录或消费 |
| App | ViewRoot/window 入口、dispatchTouchEvent、父子 View 消费链 | 主线程阻塞、父层拦截、View 不可见或业务状态错误 | 更底层没有独立缺陷 |
| Gesture Monitor | monitor 收到、是否 pilfer、owner/token | 观察范围错误、意外夺取、未释放状态 | 目标 App 同时收到 |

把“InputReader 有事件”“Dispatcher 已选择目标”“Transport 已投递”“App 已消费”写成四个独立结论，不合并成“Android 有触摸”。

## 6. 窗口与 Surface 生命周期

按时间检查：目标窗口创建/更新/移除、input channel、visibility、touchable region、displayId、窗口 token、Surface 创建/销毁、焦点和 top window。
- 窗口隐藏或从 InputDispatcher 的 window list 移除，可能使当前手势 CANCEL 或后续 DOWN 改投其他窗口。
- Surface 销毁与输入窗口移除相关但不完全等价；必须分别取证，不能仅凭 Surface 日志判输入 channel 已消失。
- 焦点变化对按键和新目标选择重要；已建立的触摸流通常按 touch target 持续到 UP/CANCEL，因此“焦点丢失”本身不是当前流改投的充分证据。
- Overlay、Dialog、SystemUI、系统手势窗口和错误 touchable region 可让事件命中其他窗口，即使业务页面仍可见。
- “业务无日志”先确认埋点是在 window 入口、父 View、子 View 还是手势识别器；父层消费或日志过滤也会造成假象。

## 7. disable/enable 与状态清理

设备 disable、拔插、display switch、suspend/resume 或重新 enable 时，逐项验证：
1. 旧手势是否收到 CANCEL/释放通知。
2. 所有 MT slot 是否清空，tracking ID 是否结束。
3. `BTN_TOUCH`/pressed key state 是否回到释放。
4. EventHub/InputReader 是否按新 generation 重建设备并清理 mapper 状态。
5. InputDispatcher 的旧 touch target 与 Monitor ownership 是否清理。
6. 新接触是否从 ACTION_DOWN 开始，并生成新的 downTime。

若 enable 后首帧出现 `BTN_TOUCH REPEAT` 且 downTime 沿用旧值，优先提出“旧 pressed/gesture state 未清理”假设。继续区分：
- raw evdev 已带旧 slot/REPEAT：查驱动、设备复位和 evdev 状态同步。
- raw evdev 已是完整新 DOWN，但 InputReader 后仍沿用旧 downTime：查 InputReader mapper/设备生命周期。
- InputReader 已生成新 DOWN，而目标窗口仍无新流：查 Dispatcher touch state、Monitor ownership 和窗口生命周期。

单次 REPEAT 需要完整前后帧、设备能力和 disable/enable 序列支撑，不能单独定责。

## 8. 坐标变换与 displayId

按链路 `控制器 raw axis → 驱动/evdev 坐标 → InputReader calibration/viewport → display 逻辑坐标 → Window transform → View 本地坐标` 记录同一点坐标。

检查项：
- raw axis min/max、交换轴、反向、旋转、缩放、裁剪和 touch affine matrix。
- 输入设备与 physical display、displayId/port/uniqueId 的关联。
- MotionEvent 的 displayId 是否与目标窗口一致。
- Window touchable region、窗口偏移、缩放及多屏拼接边界。
- 显示旋转、分辨率或 mode switch 后 transform 是否同步更新。

底层有事件但坐标落在错误屏、屏外或其他窗口区域，是“路由/变换错误”，不是硬件丢点。

## 9. 性能问题升级门槛

高频 MOVE 通常只是触控报告率和手指运动的正常结果。只有观察到以下至少一类闭环证据，才把问题并行升级到 `cockpit-performance-jank-diagnosis`：
- InputDispatcher inbound/outbound/wait queue 持续增长或事件年龄持续增加。
- eventTime 到 App 接收/finish 的延迟持续超标，并与无响应窗口一致。
- `input dispatching timed out`、input timeout 或 ANR。
- App 主线程、渲染线程或 binder 长时间阻塞，且释放后积压事件集中到达。

先定义平台的报告率、延迟预算和采样窗口。单个时间点、单次慢事件或 MOVE 行数多不构成性能根因。

## 10. 显示与电源交叉路由

| 可观察条件 | 本 Skill 保留的问题 | 并行路由 |
|---|---|---|
| 屏幕切换、displayId 重建、分辨率/旋转、窗口或 Surface 生命周期先于异常 | 输入设备是否重新关联目标 display，坐标和 touch target 是否更新 | `black-flower-freeze-diagnosis` |
| display off/on、设备策略禁用、STR、suspend/resume、D 状态先于异常 | disable/enable 后 slot、pressed state、InputReader/Dispatcher 状态是否清理 | `android-yocto-power-sleep-analysis` |

显示域负责物理屏、display 生命周期和可见内容；电源域负责禁用/唤醒时序；触摸域负责输入设备、状态清理、映射与分发。分别给触发 owner 和直接修复 owner。

## 11. 证据、反证与排除边界

### 证据账本

| 假设 | 直接证据 | 相关证据 | 反证 | 缺失 | 置信度 |
|---|---|---|---|---|---|
| 示例：Monitor 夺取导致业务流终止 | pilfer 调用、原窗口 CANCEL、后续目标变化 | stealing touch 日志 | 未发生 target 变化 | Monitor owner/调用栈 | 高/中/低 |

### 常见观测的最大解释范围

| 观测 | 可以支持 | 不能直接推出 |
|---|---|---|
| InputReader 有事件 | evdev 之后已被 Reader 处理 | Dispatcher、窗口或 App 已收到 |
| Gesture Monitor 有事件 | Dispatcher 的 monitor 分支可见 | 业务窗口同时收到 |
| ACTION_CANCEL | 手势被异常终止 | 正常 UP、内核漏报、硬件丢点 |
| 业务无触摸日志 | 该埋点未记录 | App 入口无事件、底层无事件 |
| 一次 BTN_TOUCH REPEAT | 可能存在 repeat/残留 pressed state | 必然硬件故障或必然丢点 |
| disable/enable 后恢复 | 故障在该动作覆盖的重置范围 | 根因就是“需要重启设备” |

排除某层必须有完整故障窗、可信时基、该层入口与出口证据。结论证据不足时写“初步责任域 + 待验证假设 + 置信度”。

## 12. 责任矩阵

| 最早断点/证据 | 初步责任域 | 需要闭环的证据 | 配合域 |
|---|---|---|---|
| 控制器 raw/IRQ 已缺失或错误 | Touch IC/固件/硬件 | raw data、IRQ、总线、复位原因 | Kernel BSP、硬件 |
| 控制器有接触但 evdev 帧缺失/slot 残留 | 触摸 kernel 驱动/BSP | 完整 slot、tracking、SYN、设备 reset | Touch IC |
| evdev 正常而 InputReader 缺失或映射错误 | Android InputReader/EventHub、跨域转发 | device generation、mapper、viewport、序号 | BSP、显示 |
| Reader 正常而 Dispatcher 无目标/错误目标 | InputDispatcher/InputPolicy/WindowManager | touch state、window list、target、drop reason | 系统 UI、应用 |
| `pilferPointers` 后原窗口 CANCEL | 系统手势/Gesture Monitor owner | 创建者、调用栈、业务条件、后续 target | InputDispatcher、应用 |
| Dispatcher 已投递但 Transport/窗口异常 | InputTransport/WindowManager/App 进程 | channel、token、receive/finish、生命周期 | Framework、应用 |
| App 入口已收到但页面无响应 | 应用/View/手势识别或主线程 | dispatch/intercept/consume、线程与渲染 | 性能、HMI |
| display/power 切换后状态未清 | 输入生命周期为直接修复域；显示/电源为触发域 | disable/enable 与状态清理时间线 | 显示、电源、BSP |

不要把“最后出现日志的模块”直接作为责任方。触发、直接失效、防御性修复和验证 owner 可以不同。

## 13. 补充日志与最小实验

### 统一采集
- 同步录像、用户动作、物理屏、displayId、输入 deviceId、窗口 token 与 monotonic 时间。
- 故障前、触发、故障、恢复四个窗口；正常样本使用同一采集配置。

### 底层
- 触控器 raw/固件状态、IRQ 计数、I2C/SPI 错误、reset/ESD/watchdog。
- `getevent -lp` 或等价能力信息；带时间的完整 evdev 流，保留 `ABS_MT_SLOT/TRACKING_ID/POSITION`、`BTN_TOUCH`、`SYN_REPORT/SYN_DROPPED`。
- disable/enable、设备 remove/add、generation 和每个 slot 的前后状态。

### Framework 与窗口
- InputReader/EventHub 设备配置、viewport/display association、原始到逻辑坐标。
- InputDispatcher inbound、touch state、target、window list、drop/cancel reason、dispatch/finish 时间。
- Gesture Monitor/InputMonitor 创建、pilfer、owner/token/displayId 和调用栈。
- Window/Surface/input channel 的 add/update/remove、visibility、focus、touchable region。

### App
- Window/ViewRoot 入口及 `dispatchTouchEvent`、`onInterceptTouchEvent`、`onTouchEvent` 的 actionMasked/actionIndex/pointerId/坐标、downTime/eventTime、返回值。
- 主线程/渲染线程状态、ANR、input timeout 和事件处理耗时。

### 最小区分实验
1. 保持同一触摸动作，分别在 evdev、InputReader、Dispatcher、App 入口记录同一 pointerId/时间。
2. 禁止特定 Gesture Monitor 后复现，观察 stealing/CANCEL 与业务事件是否消失/恢复。
3. 分别只重建 input device、只重建窗口、只更新 display association，找到最小恢复动作。
4. disable 前主动释放所有触点与不释放做对照，比较 enable 后 slot、BTN_TOUCH、DOWN/downTime。
5. 用已知物理点或网格验证 raw→display→window 坐标，不通过“点击成功率”反推变换。

## 14. 匿名示例

**现象：** 多指操作后业务页面不再收到触摸。InputReader 和独立 Gesture Monitor 仍有事件；同窗出现 `stealing touch` 与原窗口 `ACTION_CANCEL`。设备 disable/enable 后首个底层报告出现 `BTN_TOUCH REPEAT`，业务 MotionEvent 仍沿用旧 downTime。

**初步结论：** 没有硬件丢点证据。当前手势被 Monitor 夺取并 CANCEL 是业务流中断的直接证据；enable 后未形成新 DOWN，提示旧 pressed/gesture state 未清理，是问题持续的第二条假设。

**分责方式：**

- 先由系统手势/Monitor owner 解释 pilfer 的业务条件和必要性。
- 若 raw evdev 保留旧 slot/REPEAT，由触摸驱动/BSP 检查设备复位和释放。
- 若 raw 已有完整新接触而 InputReader/Dispatcher 仍沿用旧 downTime，由 Framework 输入生命周期 owner 检查状态清理。
- App 应正确处理 CANCEL，但这不能解释系统为何没有后续新 DOWN。

**下一步：** 同时采集完整 slot 帧、Reader/Dispatcher touch state、Monitor pilfer 调用栈、窗口生命周期和 App 全指针 MotionEvent；移除 Monitor 与完整释放 slot 分别做单变量对照。

## 15. 不得固化的常量

以下内容必须从当前项目、版本和设备能力获取：

- `/dev/input/eventX` 编号、deviceId、input source 和触控协议类型。
- slot 数、tracking ID 范围、raw axis、旋转、缩放、displayId/port 映射。
- `BTN_TOUCH` 是否存在、repeat 能力和驱动上报习惯。
- 触控报告率、MOVE 频率、输入延迟预算、timeout/ANR 阈值。
- 窗口名称、token、touchable region、Gesture Monitor owner 与手势策略。
- display off/on、disable/enable、suspend/resume 的平台时序和清理责任。
- Android 版本中的日志字符串、内部队列名和实现细节。

案例经验只用于生成待验证假设；代码定义、设备能力、项目配置和当前版本日志才可定义常量。
