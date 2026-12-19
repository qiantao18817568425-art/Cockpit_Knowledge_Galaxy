# 黑花死卡显示诊断手册

## 目录

- [1. 先建立物理屏映射](#1-先建立物理屏映射)
- [2. 四层显示模型](#2-四层显示模型)
- [3. 黑灰白绿花闪冻分型](#3-黑灰白绿花闪冻分型)
- [4. 差异实验](#4-差异实验)
- [5. 多屏公共点与单屏边界](#5-多屏公共点与单屏边界)
- [6. 首次 init 与恢复路径](#6-首次-init-与恢复路径)
- [7. 触发、直接失效点与伴随现象](#7-触发直接失效点与伴随现象)
- [8. 跨域路由](#8-跨域路由)
- [9. 证据、反证与排除项](#9-证据反证与排除项)
- [10. 责任矩阵](#10-责任矩阵)
- [11. 补充日志与最小实验](#11-补充日志与最小实验)
- [12. 匿名化示例](#12-匿名化示例)
- [13. 不得固化的案例常量](#13-不得固化的案例常量)

## 1. 先建立物理屏映射

物理屏、Android `displayId`、Weston output、DRM connector/CRTC、SoC 输出口和 SerDes link 不是同一个概念。先用项目证据填表；不要凭 `0/1/2`、日志打印顺序或屏幕名称猜映射。

| 物理对象 | 逻辑显示对象 | 合成/控制节点 | SoC 物理接口 | Bridge/SerDes 支路 | 内容源 | 映射证据 |
|---|---|---|---|---|---|---|
| 屏 A（写物理位置） | Android displayId 或 Weston output | HWC display、DRM CRTC/connector | DSI/eDP/DP/HDMI/LVDS 等现场值 | serializer/deserializer/link 现场值 | Android UI、Weston UI、AVM、独立视频或 MCU 内容 | dumpsys、Weston、DRM、设备树、原理图、受控 pattern |
| 屏 B（写物理位置） | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 |
| 屏 C（写物理位置） | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 | 待取证 |

映射至少用两类证据交叉确认：

1. 软件拓扑：`dumpsys SurfaceFlinger --display-id`、HWC/DRM 枚举、Weston heads/outputs。
2. 硬件拓扑：设备树、原理图、connector、bridge、SerDes link、reset/refclk/power 关系。
3. 受控实验：只对一个 output 显示唯一 pattern、关闭单支路或触发单 connector hotplug，观察对应物理屏。

映射未确认时，结论使用“物理屏 A”“connector X”等中性名称，并把映射列为缺失证据。

## 2. 四层显示模型

| 层 | 要回答的问题 | 典型正向证据 | 不能据此证明 |
|---|---|---|---|
| L1 背光与显示控制器 | 屏是否被允许发光；SoC 是否持续 scanout/commit | 背光命令与实测亮度、panel enable、CRTC/plane、vblank、frame done、DRM atomic commit | 背光亮不证明有像素；控制器 init 成功不证明运行期持续输出 |
| L2 物理链路 | 像素是否从 SoC 到达屏端 | HPD、link training、SerDes/video lock、CRC/误码、HActive/HSYNC/VSYNC、bridge 状态 | I2C 可读不证明高速视频链正常；单次 lock 值不证明故障全窗稳定 |
| L3 合成内容 | 合成结果是否正确且持续提交 | Android/Weston 截图、SurfaceFlinger layer、HWC validate/present、buffer id、fence、Weston repaint | 进程存活不证明有可见 layer；截图可能不含受保护层、独立 plane 或外部视频 |
| L4 视频源 | 业务源是否产帧且处于应显示状态 | AVM/camera/decoder 帧序号、RTSP、SDK 状态、业务 show/hide/start/stop | 某处有 FPS 不证明帧进入目标 display；源正常不证明合成和物理链路正常 |

对每层给出“正常、异常、未知”三态，不用单条日志把整层判成正常。直接失效点是最靠近用户现象、已有充分证据证明失败的节点；触发原因可以位于更上游或其他域。

## 3. 黑灰白绿花闪冻分型

| 现象 | 先确认 | 优先假设 | 关键区分证据 |
|---|---|---|---|
| 黑屏 | 背光是否亮、是否纯黑内容、所有内容还是单内容 | 背光/电源策略、空 layer、黑 buffer、scanout 停止、link loss、panel 未唤醒 | 截图、pattern、vblank、lock、panel enable |
| 灰屏 | 是否均匀灰、是否系统占位色、是否带残影 | 默认填充、颜色通路、未绑定内容、冻结后的残留 | 截图像素、layer dump、pattern、buffer id |
| 白屏 | 是否为屏端默认态或测试色 | panel/bridge 默认输出、时序缺失、buffer/色彩格式异常 | pattern、timing、链路状态、截图 |
| 绿屏 | 全绿还是局部色偏 | 像素格式/stride、色彩空间、buffer 内容、链路误码 | 源帧 dump、截图、pattern、CRC/误码 |
| 花屏/分屏/回卷 | 静态还是随运动变化 | timing、FIFO、stride/crop、格式、buffer 越界、信号完整性 | HActive/同步、buffer 元数据、pattern、误码计数 |
| 闪黑/闪屏 | 背光、vblank、lock、modeset 是否同步跳变 | 电源策略、模式切换、link 瞬断、content stop/start | 高频时间线、GPIO/lock IRQ、atomic modeset、帧序号 |
| 冻屏/卡帧 | 是同一画面重复还是屏端保持旧帧 | 应用不产帧、重复 buffer、fence 卡住、HWC/DRM 停提、link/panel 状态冻结 | buffer id、fence、present/vblank 计数、屏端帧计数 |

颜色只能缩小范围，不能单凭“白/绿/灰”定责。相机拍摄的颜色还受曝光、偏振、刷新扫描和环境光影响。

## 4. 差异实验

### 4.1 Android/Weston 截图

- 截图也异常：优先检查内容源、窗口/layer、合成或截图捕获点之前。
- 截图正常而物理屏异常：提高截图捕获点之后的 HWC plane、DRM、链路、panel 假设置信度。
- 截图结论必须写明是否包含受保护层、硬件 overlay、AVM 独立 plane；缺失这些层时不能排除其异常。
- Android 与 Weston 分别截图；一个系统的截图不能代表另一个系统的 output。

### 4.2 SoC pattern

先记录 pattern 的注入位置：合成前、CRTC/DSI/DP 输出、bridge、SerDes 还是屏端。

- pattern 正常：注入点之后的通路具备显示能力，优先查注入点之前。
- pattern 异常：优先查注入点及其下游。
- pattern 恢复只证明本次实验覆盖路径有效；退出 pattern 后再次异常时，继续检查内容重绑和模式恢复。

### 串行器能否独立生成指定图案

先把要求写成可观察的画面。例如绿、红、蓝三条竖带必须在同一帧内同时出现，确认顺序和宽度，并说明能否使用 SoC 像素输入或外部时钟。

按实际支路查串行器型号、手册版次、图案选择字段、可编程颜色数量、分区能力和时钟源。把字段编码同整寄存器写值分开。自定义单色、固定八色条和按时间轮播，均不足以证明能任意指定同屏色带。手册没有列出目标模式时，写明文档能确认的范围。

在台架上固定时序和目标屏，仅切换图案来源，回读配置并核对屏端同一帧，退出后检查业务画面。上游 PNG 像素正确仅验证素材。查表示例见 DS90UB981-Q1 的 SLUSE46 表 7-624 和 DS90UB983-Q1 的 SNLS606 表 7-376。

### 4.3 hotplug 与 retrain

| 恢复动作 | 常见实际范围 | 恢复后的合理推断 |
|---|---|---|
| link retrain | 重做物理链训练，通常不应重建全部内容和 connector 生命周期 | 提高链路状态/训练问题置信度 |
| hotplug | 可能包含 connector 重探测、modeset、retrain、plane/content 重绑 | 故障位于这些动作覆盖范围内，仍需拆分最小动作 |
| branch reset | 重置 bridge/SerDes/panel 某支路 | 提高该支路状态残留假设置信度 |
| 全显示域或整机重启 | 重走供电、init、枚举、内容绑定 | 区分力低，只能说明故障可恢复 |

继续把恢复动作拆成最小实验：先 retrain，再 connector reprobe，再 modeset，再 content rebind。只有其中一个动作可稳定恢复时，才可把边界收窄到该动作新增覆盖的状态。

## 5. 多屏公共点与单屏边界

多屏同时异常时，先按已确认映射求交集：

- 共同电源、reset、refclk、GPIO expander、显示时钟/域。
- 共同 display controller/bridge、驱动实例、hotplug 中断或恢复状态机。
- 共同合成进程、共享 buffer/fence、统一电源策略。
- 共同触发事件，如 suspend/resume、模式切换或系统重启。

三路同时 `lock=0` 是共同点线索，不自动证明三条线束同时损坏；检查共享 refclk/reset/供电和驱动是否漏做统一 retrain。

单屏异常时，优先检查其独立 connector、SerDes 支路、panel/reset/backlight、独立 plane 和独占内容源。若另一内容源能在同一物理屏正常显示，则物理屏及被共同使用的下游链路置信度下降，但不能排除内容专用 plane 或切换器。

## 6. 首次 init 与恢复路径

首次启动成功不能证明恢复路径正确。建立 init/resume/hotplug 三列差异表：

| 必要状态 | 首次 init | resume | hotplug/recovery |
|---|---|---|---|
| power/reset/refclk 顺序 | 是否配置 | 是否重建 | 是否重建 |
| GPIO direction 与 value | 是否都配置 | 断电后是否重新配置方向和值 | 是否只写 value |
| pinmux/interrupt mask/status | 是否清零并启用 | 是否重新初始化 | 是否重新 arm |
| controller mode/timing | 是否完整 modeset | 是否假设寄存器保留 | 是否强制 modeset |
| SerDes/bridge training | 是否执行 | 是否按每支路执行 | 是否因 hotplug 才执行 |
| plane/content binding | 是否绑定 | 是否重新提交首帧 | 是否重新绑定 |

重点查“写寄存器成功但硬件状态未生效”：器件断电后默认方向、模式页、锁存状态或中断配置可能变化。比较调用路径、寄存器快照和真实引脚/时钟，而不只看 API 返回值。

### SerDes 监控工作项的交接

分别追踪驱动探测、电源恢复、回调自行续排、停止和解绑。记录每次调用的启动轮次、设备实例、工作项及内嵌定时器标识、代次、调用者、入队结果和取消完成时间。恢复函数名本身不能证明整机已进入并退出休眠。

若监控回调出现延时入队告警，先核实它排入的具体工作项。用同版内核及模块布局验证告警对象和故障节点的关系。跨轮次的两条调度记录、交错的线程或相近的周期都不能证明同一任务被重复初始化。保留有故障而未见告警的反例。

最小验证先记录原行为，再只改变旧任务停止与新任务接管的顺序。若对象不同或旧代已退出，降低重叠调度假设的优先级。若能定位同一对象首次违规操作，再检查修正后正常监控、显示恢复与反复启动。方法来源见《MT8668_COM16反复KE_分析报告》E03、E09、E12、E14、E16。

## 7. 触发、直接失效点与伴随现象

对复杂显示恢复链使用三段式，不把一条链压成一个“根因”：

| 槽位 | 问题 | 合格表达 |
|---|---|---|
| 触发原因 | 为什么系统离开稳定态 | 某状态机竞态、错误模式切换或异常掉电触发了显示链重建 |
| 直接失效点 | 为什么用户持续看不到正确像素 | 恢复路径未重建必要 GPIO/connector/link/content 状态，屏未真正恢复 |
| 伴随现象 | 哪些日志与结果同时出现但未闭环因果 | lock 丢失、状态报文归零、队列告警、后续超时或重试 |

判断规则：

1. 触发必须早于直接失效点，并有可解释的传播机制。
2. 直接失效点必须能解释用户看到的黑、花、闪或冻。
3. 同一现象可在不同案件扮演不同角色：主动掉电后 lock 丢失可能是结果；运行中先失锁并导致无像素时可能是直接失效点。
4. “故障后可恢复”降低永久硬件损坏置信度，但不排除间歇硬件、电气时序或软件状态残留。
5. 修复验证分别覆盖触发机制、直接失效恢复和正常路径回归；“未复现”必须附场景、次数和路径覆盖。

## 8. 跨域路由

| 可观察条件 | 显示侧保留的问题 | 并行路由 |
|---|---|---|
| STR、D 状态、suspend/resume、wake、异常掉电先于黑屏 | 哪一显示状态在恢复中未重建 | `android-yocto-power-sleep-analysis` |
| 只有 AVM 无画面，或出现 show/hide/start/stop、Camera/RTSP/SDK 状态 | AVM 最终经过哪条 plane/接口到屏 | `avm-video-stream-diagnosis` |
| 冻屏伴随 CPU、内存、GPU、fence、队列持续恶化 | 最后一个更新的 buffer/present/vblank 节点 | `cockpit-performance-jank-diagnosis` |
| 冷启动/热启动后请求已成功但首帧不可见 | display-ready、首帧、layer visible 的缺口 | `cockpit-boot-hmi-startup-diagnosis` |

跨域分析分别输出触发 owner 与显示直接修复 owner。AVM 上游仍有帧但业务明确执行 stop 时，业务 stop 可是直接原因；队列满只能先列为加剧因素，除非证明它触发 stop 或丢失 restart。

## 9. 证据、反证与排除项

### 9.1 证据账本

| 假设 | 证据类别 | 时间/来源 | 支持或反对什么 | 局限 | 置信度 |
|---|---|---|---|---|---|
| 示例：物理链未恢复 | 直接/相关/背景/反证/缺失 | 共同事件锚点与日志源 | 写明可验证命题 | 覆盖窗口、采样率、时间基准 | 高/中/低 |

- **直接证据**：观测到失效节点本身，如目标 link 在整个故障窗未锁、present fence 持续不返回。
- **相关证据**：与假设一致但也有其他解释，如 hotplug 后恢复。
- **背景**：同窗出现但尚未建立因果的告警。
- **反证**：若假设成立本应异常、实际却正常的观测。
- **缺失**：作出判断所需但当前没有覆盖的数据。

### 9.2 排除项必须有边界

| 观测 | 最多可排除 | 仍不能排除 |
|---|---|---|
| SurfaceFlinger/Weston 进程存活 | 进程已死亡 | 无 layer、卡 fence、错误 display、下游链路故障 |
| 背光亮 | 背光完全未使能 | 黑 buffer、scanout/link/panel 数据异常 |
| I2C 读写成功 | 控制总线完全不可达 | 高速视频失锁、寄存器状态错误、GPIO 方向错误 |
| Android/Weston 截图正确 | 捕获点内的普通合成内容异常置信度下降 | overlay、受保护层、DRM/链路/panel |
| Camera/RTSP 有 FPS | 源端完全无帧 | 业务 stop、buffer 未路由、合成或物理链故障 |
| 一次 hotplug 恢复 | 永久不可恢复故障置信度下降 | 连接器状态机、retrain、modeset、重绑、间歇硬件 |

排除必须同时满足：日志覆盖完整故障窗、时间基准可信、观测点位于假设链路上、该观测确实是该假设的必要结果。

## 10. 责任矩阵

| 证据收敛点 | 初步责任域 | 需要闭环的证据 | 配合域 |
|---|---|---|---|
| 背光命令/电源策略与需求不符 | MCU/电源策略/车身状态 | 请求来源、状态机、实测 GPIO/电压 | 显示 BSP、屏厂 |
| CRTC/plane/vblank/fence 异常 | HWC/DRM/display BSP | commit 到硬件完成的断点 | Android/Weston、GPU |
| SerDes/bridge/connector 失锁 | 显示链路 BSP；必要时硬件 | 故障窗寄存器、训练、误码、refclk/reset | 线束、屏厂、硬件设计 |
| layer/buffer/content 异常 | HMI/应用、SurfaceFlinger/Weston/HWC | 可见性、buffer id、fence、截图 | Display BSP |
| AVM/camera/decoder 源停或业务主动 hide/stop | AVM/Camera/视频业务 | 调用者、reason、帧序号和状态机 | HWC/Display |
| suspend/resume 后未恢复显示状态 | 电源状态机为触发域；显示恢复为直接修复域 | 每次 suspend attempt 与恢复差异 | MCU、kernel、display |
| 多屏共享资源异常 | 平台显示/电源集成 | 已确认映射后的公共点 | 各支路 owner |

责任结论使用“初步责任域”，同时列出触发 owner、直接修复 owner、验证 owner。日志只有相关性时，不输出确定责任方。

## 11. 补充日志与最小实验

### 通用

- 故障前、触发、直接失效、恢复四个窗口；保留 monotonic/boottime 和一个跨系统共同事件锚点。
- 物理屏录像、背光实测、触发动作、持续时间、恢复动作及每次动作结果。
- 正常样本与异常样本使用相同采集点、相同场景和相同时间尺度。

### Android/Weston 与合成

- SurfaceFlinger display/layer、HWC validate/present、Window 可见性、buffer id、fence、截图。
- Weston heads/outputs、repaint、surface/view、renderer、screenshot；记录 output 与物理 connector 映射。
- secure/overlay/外部 plane 是否被截图覆盖。

### Kernel、控制器与物理链路

- DRM connector/encoder/CRTC/plane、atomic commit、vblank/frame done、underflow/timeout。
- SerDes/bridge 故障前后寄存器、lock/HPD IRQ、CRC/误码、training/retrain 结果。
- power/reset/refclk/panel enable、GPIO direction/value、pinmux、扩展 IO 默认值和恢复调用路径。
- I2C/SPI 访问结果与对应寄存器读回；不要只留 API success。

### 视频源

- 帧序号、eventTime、buffer id、解码/Camera/RTSP/SDK 状态、show/hide/start/stop 调用者与 reason。
- 源帧 dump、合成截图和物理屏录像按同一帧或同一事件锚点对齐。

### 最小区分实验

1. 同一故障态依次做截图、SoC pattern、单 link retrain、connector reprobe、modeset、content rebind。
2. 每一步只改变一个条件，记录是否恢复及恢复所需时间。
3. 对恢复步骤抓取前后寄存器/状态差异，形成下一次无需重启的确定性探针。

## 12. 匿名化示例

**现象：** 多块物理屏同时黑，背光亮；AP 显示控制器有 commit，控制总线和基础供电无异常；各独立 SerDes 支路均未锁。执行一次 hotplug 后恢复。

**四层判断：**

- L1 背光与控制器：部分正常，只能证明控制器仍工作和背光已使能。
- L2 物理链路：故障窗直接异常，是当前直接失效层。
- L3 合成内容：待截图/pattern 交叉验证，不因 commit 存在就判正常。
- L4 视频源：若所有内容同黑，暂不优先逐个源定责。

**边界：** 多支路同时失锁，先检查共享 refclk/reset/供电、统一恢复状态机和 hotplug IRQ；三条线束同时永久损坏的优先级较低，但尚未被排除。

**恢复实验解释：** hotplug 覆盖重探测、modeset、retrain 和内容重绑，不能直接写成“根因是 hotplug”。下一轮拆成单独 retrain、reprobe、modeset 与 rebind，找到最小恢复动作。

**初步责任域：** 显示链路 BSP/平台集成为主牵；若共享电气量异常，再由硬件域并行取证。结论保持为“link 未恢复是直接失效点，深层触发待区分”。

## 13. 不得固化的案例常量

以下信息每个项目、版本和硬件变体都可能不同，必须从本次证据获取：

- 物理屏对应的 displayId、Weston output、connector、CRTC、SerDes link。
- D1/D2/D3/D4 等电源枚举及数值含义。
- GPIO 极性、扩展 IO 默认方向、reset/refclk/power 顺序。
- lock/video-lock 状态码、寄存器地址、错误字段含义。
- 正常 FPS、超时、恢复时延、温度和误码阈值。
- 哪些 layer/plane 能被 Android 或 Weston 截图捕获。

案例经验只用于提出待验证假设；项目文档、代码定义、芯片手册和当前版本日志才可定义常量。
