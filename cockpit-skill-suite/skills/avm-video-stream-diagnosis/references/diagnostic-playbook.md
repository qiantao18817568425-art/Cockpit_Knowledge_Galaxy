# AVM 视频流诊断 SOP

## 目录

- [1. 四类入口](#1-四类入口)
- [2. 端到端请求与画面链](#2-端到端请求与画面链)
- [3. 时间线与关联键](#3-时间线与关联键)
- [4. 四摄独立流表](#4-四摄独立流表)
- [5. 分支 A：采集或传输停流](#5-分支-a采集或传输停流)
- [6. 分支 B：业务主动隐藏停止](#6-分支-b业务主动隐藏停止)
- [7. 分支 C：Camera ISP/P1 卡死](#7-分支-ccamera-ispp1-卡死)
- [8. FOG、video lock、reset 与显示分离](#8-fogvideo-lockreset-与显示分离)
- [9. 加剧项与数值字段](#9-加剧项与数值字段)
- [10. 交叉路由](#10-交叉路由)
- [11. 证据、反证与排除项](#11-证据反证与排除项)
- [12. 责任矩阵](#12-责任矩阵)
- [13. 补充日志与最小实验](#13-补充日志与最小实验)
- [14. 匿名示例](#14-匿名示例)
- [15. 不得固化的常量](#15-不得固化的常量)

## 1. 四类入口

| 主入口 | 必要上下文 | 直接证据 | 首个问题 |
|---|---|---|---|
| A. 采集或传输停流 | request 与仲裁仍要求 AVM active，SDK 期望 streaming | 目标通道在最早可观测源点不再产生递增 frame/sequence/SOF，且未被主动 stop | 帧最早在哪个 source/link 节点停止 |
| B. ThunderAVM/业务主动隐藏停止 | 控制链改变 AVM 可见/运行状态 | `hide avm → stopAvm → SDK stop → streams STOPPED → UI hidden` 顺序闭环 | 谁、因什么 request/档位/策略触发 hide/stop |
| C. Camera ISP/P1 卡死 | Camera 流已请求，sensor/CAMSYS 处理链未闭环 | `Camsys No P1 done`、job 持续 processing、SOF/P1 done/CQ/IRQ 里程碑缺失 | 断在 sensor、SENINF、P1、ISP/CQ/IRQ 还是 HAL buffer |
| D. 有帧无画面 | 业务应显示，目标源持续出帧 | 同一帧在消费、合成或目标屏显示时异常 | 按第 8 节分查缓冲、合成和可见性 |

有多个缺陷时按时序区分直接失效和并行异常。缺少观测时保留分支，不能从观测点停流直接归因传感器。例如队列拥塞可能使恢复事件丢失，却不自动替代已经证实的主动 stop。

## 2. 端到端请求与画面链

以下为示例，按当前配置选择本地或网络路径。

`request/档位/按键 → ThunderAVM 仲裁 → SDK → camera ID/source → RTSP/decoder → buffer/first-frame → HWC/layer/display`

| 节点 | 必须记录 | 成功里程碑 | 常见断点 |
|---|---|---|---|
| request/档位/按键 | 来源、reason、值、时间、request ID | 请求满足进入条件 | 信号未产生、过期、互斥请求 |
| ThunderAVM 仲裁 | 输入请求集、优先级、当前/下一状态、退出原因 | 状态进入 starting/active | 被更高优先级覆盖、误判退出 |
| SDK | start/stop 调用者、参数、返回值、stream state | 目标 streams 启动 | 生命周期错序、重复 stop、未重启 |
| camera ID/source | 物理方向映射、source 类型、sensor/ADCC/SerDes | 对应源 ready | 映射错误、单路 source 故障 |
| RTSP/decoder | session、packet/sample、caps、decode sequence | 解码帧持续递增 | 断流、协商失败、decoder 卡住 |
| buffer/first-frame | enqueue/dequeue、frame ID、PTS、fence、首帧 | 首帧进入目标 surface/plane | 无 buffer、旧帧、fence/队列阻塞 |
| HWC/layer/display | layer、surface、visibility、z-order、displayId、video plane/FOG | layer 可见并持续 present | layer 隐藏/覆盖、plane/显示链异常 |

每个“成功”只覆盖当前节点。例如 SDK start success 不等于首帧可见；video lock 不等于有效图像；first-frame 到 surface 不等于 layer 位于最上层。

## 3. 时间线与关联键

按同一 request/session/camera/frame 建立里程碑：

1. 用户动作或车辆信号产生。
2. ThunderAVM 收到并完成仲裁。
3. SDK start 或已有 session 被复用。
4. 四路 source/RTSP/decoder 分别 ready。
5. 各路 first frame、算法合成 first frame、显示 first present。
6. 无画面时最早偏离、hide/stop、P1 timeout、lock loss 或 reset。
7. 恢复、重试或退出。

优先使用 monotonic/boottime、frame ID、request ID、session ID 和 camera ID。Android、Yocto、MCU 墙上时间未同步时，用档位变化、SDK 调用、GPIO/reset 等共同事件锚点校准，不直接按打印时间排序。

## 4. 四摄独立流表

先从项目配置、代码枚举或受控遮挡/断开实验确认 camera ID 与方向；不得沿用其他项目映射。

| 物理方向 | camera ID/source | sensor/SENINF/VC 或 SerDes | video lock/FOG | RTSP/decoder | first/last frame、FPS/sequence | fault/reset | 判断 |
|---|---|---|---|---|---|---|---|
| Front | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | Unknown |
| Rear | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | Unknown |
| Left | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | Unknown |
| Right | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | Unknown |

判断规则：

- 一路正常只证明该路及其已覆盖节点，不代表四摄正常。
- 单路异常优先查该 sensor/VC/SerDes/source/decoder 支路。
- 四路同时异常先找共同 request、供电、refclk、ADCC/J6M、ISP、带宽或服务生命周期。
- 四路源正常而合成画面缺块，转查算法输入绑定、纹理/buffer 与合成配置。

## 5. 分支 A：采集或传输停流

### 外部视频源/ADCC/J6M/RTSP

按以下方向找最早停止增长的计数：

`sensor/SerDes → ADCC/J6M input → ADCC/J6M output → video lock/FOG → RTSP packet/sample → decoder frame → AVM buffer`

- 对每路记录 first/last frame、序号、PTS、FPS 窗口和 timeout；不要用单个 FPS 快照。
- video unlock 可支持物理/传输链异常，但要确认它对应目标通道和故障全窗。
- input 正常而 output 停止，边界偏向 ADCC/J6M 处理或其 reset 状态机。
- RTSP packet 在而 decoder frame 不增，边界偏向 caps、解码、时间戳或消费队列。
- decoder frame 在而 AVM buffer 不增，边界偏向 SDK/绑定/buffer 传递。

### reset 判断

记录 reset 的触发条件、对象、次数、前后 lock/FPS/sequence 和结果。reset 是恢复策略；只有证明错误 reset 先中断健康流，或 reset loop 阻止稳定恢复，才把 reset 策略升级为直接原因。

## 6. 分支 B：业务主动隐藏停止

若同一时窗出现：

`RTSP 仍收帧 / Camera HAL 仍有 FPS → hide avm → stopAvm → SDK stop → streams STOPPED → UI hidden`

则当前无画面的直接证据是业务控制链主动拆流和隐藏 UI，不是摄像头硬件无帧。进一步判断：

1. hide/stop 是否由合法档位、按键、超时、优先级或页面退出触发。
2. 谁调用 `stopAvm`，reason、request/session 和前一状态是什么。
3. `streams STOPPED` 是 SDK stop 的预期结果，还是在 stop 之前已经异常停止。
4. 后续应有的 show/start 是否产生、被拒绝、丢失或卡在仲裁。

源端帧在 stop 前持续，是反对“源端先无帧导致退出”的证据；如果 stop 后源也停止，则通常是 teardown 的结果。只有证明 source fault 先触发了业务 stop，才把 source fault 上升为触发原因。

## 7. 分支 C：Camera ISP/P1 卡死

`Kernel API Dump` 通常是诊断状态转储，不等于 kernel panic。只有出现 panic/oops、致命异常栈、watchdog/reboot 或明确崩溃标记，才并行判断系统稳定性事件。

按以下链定位：

`sensor → SENINF/CSI/VC → CAMSYS P1 job → ISP/CQ → IRQ/SOF/EOF/frame done → HAL buffer`

| 观测组合 | 初步边界 | 下一步证据 |
|---|---|---|
| sensor 未 stream-on、无 sensor SOF | sensor 供电/MCLK/reset/I2C/配置 | 电气量、stream-on、sensor 状态与错误 |
| sensor SOF 无，SENINF 有 CRC/ECC/VC 错误 | sensor 到 SENINF/CSI 输入链 | lane、VC/DT、时钟、SerDes、SENINF 状态 |
| sensor SOF 有，`Camsys No P1 done`，job 长时间 processing | CAMSYS P1/ISP/CQ/IRQ/buffer | job ID、CQ submit/done、IRQ、DMA/fence、首个 timeout |
| P1 done 有，HAL/consumer 无 frame | HAL buffer/queue/consumer | enqueue/dequeue、buffer ID、fence、回调 |
| 多 sensor/P1 同时停 | 公共 ISP、时钟、电源、带宽或 reset | 公共资源、完整 kernel 时间线 |

不要因为日志出现 `job processing` 就断言卡死；必须证明同一 job 超过定义时限、无 done/IRQ、后续 job 不前进，并与目标 camera 的无帧窗口一致。

## 8. FOG、video lock、reset 与显示分离

- **FOG**：先查项目定义、输入输出与错误码；它可能位于视频桥接、状态监控或显示路径，不能凭名称定层。
- **video lock**：证明特定链路检测到载波/时序锁定，不证明帧内容、颜色、时间戳、解码或显示正确。
- **ADCC/J6M reset**：记录对象和覆盖范围；reset 后恢复提高“状态残留/可恢复链路”置信度，但不证明深层根因。
- **图层覆盖**：源帧、decoder、buffer 正常而无可见画面时，检查 AVM layer 是否创建、visible、绑定正确 display、z-order 是否被 overlay/SystemUI/HMI 覆盖。
- **显示链**：检查 HWC/Framebuffer/Weston、video plane、FOG 输出、present fence、背光与屏幕策略；与 source 证据分开输出。

源/显示差异实验：保存源帧或 decoder dump、AVM 合成输出、系统截图、layer dump 和物理屏录像。上游图像正确而物理屏错误，才提高显示链假设置信度。

## 9. 加剧项与数值字段

| 现象 | 默认级别 | 升级为直接/触发原因所需闭环 |
|---|---|---|
| `Send queue is full` | 控制或数据通道拥塞的加剧项 | 证明目标 show/start/request 被丢弃或 stop/状态乱序由此产生 |
| `unknown event id` | 协议/版本/注册异常的加剧项 | 证明该 event 正是本次必要控制事件，且未处理直接阻断主链 |
| `sample without caps` | 媒体协商异常线索 | 证明目标通道 sample 被拒绝，decoder/first-frame 因此不前进 |
| 过旧帧/stale frame | 时钟、积压或重放线索 | 证明该帧被丢弃或旧帧持续占用导致无新画面 |
| 瞬时低 FPS | 相关现象 | 定义采样窗/阈值并证明持续低帧导致 timeout、reset 或用户无画面 |

没有字段字典、代码枚举或生产者定义时，不解释 `-1`、状态数值、camera ID、event ID、errorType、reset reason 或阈值。`-1` 可能是未知、未初始化、无效、错误或合法哨兵值；只能先原样记录。

## 10. 交叉路由

| 可观察条件 | AVM Skill 保留的问题 | 并行路由 |
|---|---|---|
| buffer/first-frame 已到，layer/display 不可见、花屏或 FOG/video plane 异常 | AVM surface/plane 绑定和源帧证据 | `black-flower-freeze-diagnosis` |
| STR、suspend/resume、D 状态、供电/reset 时序先于掉流 | 四摄与 SDK 恢复路径是否重建 | `android-yocto-power-sleep-analysis` |
| 源帧存在但延迟、队列、CPU/GPU/decoder/算法持续积压 | frame age、queue、处理阶段最早变慢点 | `cockpit-performance-jank-diagnosis` |
| crash、KE、VM/进程重启、watchdog、真实 kernel panic | 崩溃前最后 AVM 状态及重启后的 cleanup | `cockpit-stability-crash-reset-diagnosis` |

交叉路由不替代 AVM 主链；分别输出触发 owner、AVM 直接失效点和跨域修复 owner。

## 11. 证据、反证与排除项

### 证据等级

- **直接证据**：目标主链节点本身停止或被主动 stop，如 frame sequence 不增、P1 job 无 done、业务完整 teardown。
- **相关证据**：与假设一致但有其他解释，如 video unlock、reset 后恢复、队列满。
- **背景**：同窗出现但尚未建立传播机制的告警。
- **反证**：若假设成立本应异常，实际却正常的观测。
- **缺失**：定责所需但当前没有覆盖的 camera/节点/时间窗。

### 排除边界

| 观测 | 最多支持排除 | 仍不能排除 |
|---|---|---|
| RTSP/Camera HAL 持续有帧 | 该观测点之前的“完全无帧” | 后续 decoder/buffer/layer/display 或业务 stop |
| 一路 camera 正常 | 该路已覆盖节点异常置信度下降 | 其他三路、算法合成、共同显示输出 |
| video lock 正常 | 该链路未完全失锁 | 黑帧、错误格式、旧帧、decoder/显示异常 |
| AVM 进程存活 | 进程已死亡 | 状态机 stop、线程卡住、无 surface、无帧 |
| `Kernel API Dump` | 只证明触发了状态转储 | kernel panic、也不能排除 Camera 子系统卡死 |
| reset 后恢复 | 永久不可恢复故障置信度下降 | 间歇硬件、状态残留、时序或错误 reset 策略 |

排除必须覆盖完整故障窗，并对应同一 request、camera 和 frame path。无法确认时输出“初步责任域 + 待验证假设 + 置信度”。

## 12. 责任矩阵

| 最早断点/证据 | 初步责任域 | 必须补齐的闭环 | 配合域 |
|---|---|---|---|
| request 未产生或值不满足 | 车辆信号/HMI/泊车业务 | 原始信号、规则、request ID | ThunderAVM |
| request 到达但仲裁主动 hide/stop 异常 | ThunderAVM/业务状态机 | 输入请求集、优先级、reason、调用栈 | HMI、SDK |
| 仲裁 active 但 SDK 未 start/误 stop | AVM SDK/生命周期 | API 调用者、返回值、state transition | ThunderAVM |
| 单路外部 source/video lock/RTSP 无帧 | 对应 sensor/SerDes/ADCC/J6M/视频链 | 四摄表、输入输出序号、lock、reset | Camera、硬件 |
| `No P1 done` 且 sensor/P1 链不闭环 | Camera BSP/CAMSYS/ISP | SOF、SENINF、job、CQ/IRQ、buffer | Sensor、HAL |
| decoder 有帧但 buffer/first-frame 缺失 | RTSP/decoder/SDK/buffer 绑定 | sample/caps、frame ID、queue/fence | AVM 算法 |
| first-frame 正常但 layer 不可见 | HWC/Weston/Display/图层策略 | surface、z-order、display、present | AVM、HMI |
| 队列/unknown event 证实丢关键控制 | IPC/消息协议 | producer/consumer 版本、队列记录、丢弃事件 | ThunderAVM |
| power/reset/crash 先触发 | 电源或稳定性为触发域；AVM 恢复为直接修复域 | 跨域统一时间线 | BSP、AVM |

责任结论区分触发责任、直接失效责任、防御性修复和验证 owner，不以“最后打印错误的模块”定责。

## 13. 补充日志与最小实验

### 控制与状态机

- request/档位/按键原始值、来源、有效期、request ID；ThunderAVM 输入集、仲裁结果、状态、reason。
- `show/hide/start/stop` 调用者、调用栈、session、返回值；SDK 与每路 stream 状态。
- 消息队列深度、enqueue/dequeue、丢弃策略、被丢事件、producer/consumer 版本和 event 字典。

### 四摄与外部视频链

- 每路 camera/source 映射、first/last frame、序号、PTS、FPS 窗口、drop/timeout。
- sensor/SerDes、ADCC/J6M input/output、video lock、FOG、RTSP packet/sample、caps、decoder frame。
- reset reason/count/对象、前后寄存器、恢复时间与最大重试保护。

### Camera ISP/P1

- sensor power/MCLK/reset/I2C/stream-on、SENINF VC/DT/CRC/ECC/SOF。
- CAMSYS P1 job ID、enqueue/start/processing/done、CQ submit/done、IRQ/SOF/EOF、DMA/buffer/fence。
- `Kernel API Dump` 前后的完整 Camera 日志，以及真正 panic/oops/reboot 标记的独立搜索结果。

### Buffer 与显示

- RTSP/decoder/算法/renderer 各阶段同一 frame ID、buffer、PTS、queue age 和 first-frame。
- surface/layer 创建、visible、z-order、displayId、HWC/Weston/video plane/FOG/present fence。
- 源帧 dump、合成输出、系统截图、layer dump 与物理屏录像。

### 最小区分实验

1. 保持 request active，分别旁路/固定一个 camera source，观察 source、decoder、first-frame 与 layer。
2. 禁止业务 stop 或记录 stop caller，对比无画面是否仍发生；不得在量产环境绕过安全规则。
3. 对单路做受控重连/retrain/reset，比较四摄独立计数，确认支路还是公共点。
4. 对 P1 路径用同一 job/frame 关联 sensor SOF、P1 done、CQ/IRQ 和 HAL buffer。
5. 源帧正常时强制可识别 test frame 到目标 plane，区分 AVM 内容与显示输出。

## 14. 匿名示例

**现象：** 用户看到 AVM 无画面。同一时窗 RTSP 仍收帧、Camera HAL 仍打印 FPS；随后业务依次记录 `hide avm → stopAvm → SDK stop → streams STOPPED → UI hidden`，并伴随 `Send queue is full` 与 `unknown event id`。

**判断：** 直接无画面原因是业务控制链主动拆流并隐藏 UI，不是源端真实无帧。队列满和未知事件先列为加剧项；只有证明它们导致错误 hide/stop，或丢失后续 show/start，才升级为触发原因。

**责任边界：** ThunderAVM/业务状态机先解释 stop caller、reason、请求集和仲裁；IPC owner 并行核对被丢事件与协议字典。Camera/RTSP 暂不作为首要责任域，但保留 stop 前后 frame sequence 以确认 teardown 边界。

**补证据：** request/session 关联、stop 调用栈、队列逐事件记录、event ID 字典、show/start 是否产生、每路 first/last frame 和 layer visibility。

## 15. 不得固化的常量

以下内容必须从当前项目、硬件变体和软件版本取证：

- camera ID 与 Front/Rear/Left/Right 的映射，sensor/VC/SerDes/RTSP source 关系。
- request/event/state/error 数值、`-1` 语义、FOG/video-lock 字段定义。
- 正常 FPS、帧龄、timeout、reset 条件/次数和 Camera job 时限。
- ADCC/J6M reset 覆盖对象、寄存器、GPIO 极性和恢复顺序。
- RTSP/caps/decoder 格式、buffer 数、queue 上限、丢弃策略。
- layer/displayId/video plane、z-order、截图捕获范围和屏幕策略。

案例只提供假设生成方式；代码枚举、字段字典、项目配置、芯片手册和当前版本日志才可定义常量。
