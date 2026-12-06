# 座舱音频链路诊断 SOP

## 目录

- [1. 先确认对象与真实架构](#1-先确认对象与真实架构)
- [2. 诊断入口与端到端链](#2-诊断入口与端到端链)
- [3. 时间线与关联键](#3-时间线与关联键)
- [4. 播放无声链](#4-播放无声链)
- [5. TTS 回灌、AEC 与误控制链](#5-tts-回灌aec-与误控制链)
- [6. HAL 后级、功放与硬件链](#6-hal-后级功放与硬件链)
- [7. DTC、电源与启动顺序](#7-dtc电源与启动顺序)
- [8. 爆音、卡音、丢音与音源冲突](#8-爆音卡音丢音与音源冲突)
- [9. 交叉路由](#9-交叉路由)
- [10. 证据、反证与排除项](#10-证据反证与排除项)
- [11. 责任矩阵](#11-责任矩阵)
- [12. 补充日志与最小实验](#12-补充日志与最小实验)
- [13. 匿名示例](#13-匿名示例)
- [14. 不得固化的案例常量](#14-不得固化的案例常量)

## 1. 先确认对象与真实架构

先填对象表；未知值保持未知，不按其他车型或版本猜测。

| 对象 | 必须记录 | 证据来源 |
|---|---|---|
| 现象 | 无声、爆音、卡音、丢音、误识别、错误扬声器；持续或间歇 | 用户录像、录音、复现步骤 |
| 音源 | 媒体、通话、导航、提示音、TTS、AVAS 或其他业务源 | request、Usage/Stream、session |
| 目标 | zone、device、route、speaker、internal/external amp | AudioPolicy、配置、原理图 |
| 场景 | 首次启动、切源、通话、OTA/业务状态、suspend/resume、远程唤醒 | 状态机与共同事件锚点 |
| 执行路径 | Android、DSP 直出、Yocto 或混合 | 调用链、mixer、HAL/DSP/ALSA 数据 |

### 架构分叉

| 路径 | 典型数据链 | Echo Reference 候选点 | 首要 owner |
|---|---|---|---|
| Android | App/AudioTrack → AudioPolicy → AudioFlinger → HAL → DSP/AFE | AudioFlinger、HAL 或 DSP 的实际 far-end tap | Android Audio、HAL/DSP BSP |
| DSP 直出 | 业务请求 → DSP tone/TTS/playback → AFE | DSP 内部实际播放 tap | DSP/AFE 集成 |
| Yocto | App → PulseAudio → ALSA PCM/mixer → kernel audio → DSP/codec | Pulse monitor、ALSA loopback 或 DSP tap，按实现确认 | Yocto Audio、驱动/DSP |
| 混合 | 一个系统发请求，另一个系统或 DSP 实际出声 | 必须跟随真实播放数据，不跟随控制请求 | 跨系统集成 owner |

`AudioTrack` 存在不能证明本次声音走 Android；业务请求出现在 Android 也不能证明 PCM 在 Android 生成。用同一音源的 session、buffer、route 和硬件活动交叉确认。

## 2. 诊断入口与端到端链

| 主入口 | 首个问题 | 优先证据 |
|---|---|---|
| 全车无声 | 所有音源共享的最早断点在哪里 | 公共 route、HAL/DSP、codec/bus/amp |
| 单音源无声 | 该业务是否请求播放并通过状态门控 | App、Focus、Usage、Zone、session |
| TTS 被 ASR 收入 | 播放时 ASR 是否门控，或 AEC 是否有效 | 同窗 playback/MIC/reference/AEC PCM |
| 爆音/卡音/丢音 | 是控制切换、buffer 饥饿还是 clock/硬件瞬态 | route/focus/session、XRUN、时钟与 mute 时序 |
| 通话/媒体/提示音冲突 | 谁抢占、duck、切 zone 或复用错误 session | Focus 栈、策略、route 和音量曲线 |
| 电源切换后异常 | 哪个音频状态未恢复 | suspend/resume、rail/reset/mute/ready |

播放链固定写成：

`App/业务状态 → Focus → Usage/Stream/Zone/Route → Mixer/AudioFlinger 或 Pulse/ALSA → HAL → DSP/AFE → codec/数字链路 → amp → speaker`

采集回灌链固定写成：

`TTS 数据 → 实际播放点 → 扬声器/数字泄漏 → MIC/AFE → AEC 前 MIC + Echo Reference → AEC 后 → ASR → NLU → VehicleService/车辆控制`

## 3. 时间线与关联键

按“触发前稳定态 → 请求 → 数据开始 → 最早偏离 → 用户现象 → 恢复动作”建立时间线。

优先关联：request ID、AudioTrack/AudioRecord session、output/input handle、zone/device、frame/PTS、DSP port、DTC source 和 monotonic/boottime。

Android、Yocto、DSP、MCU 墙上时间未同步时，用可共同观测的播放请求、GPIO、DTC 或电源事件校准。没有共同锚点时只写各域局部顺序。

## 4. 播放无声链

| 节点 | 正向证据 | 不能据此证明 |
|---|---|---|
| App/业务状态 | request、Track 创建、write 递增、业务允许播音 | Focus、路由及扬声器有声 |
| Focus | request/gain、无预期外 loss、duck 符合策略 | Track 持续写入或 route 正确 |
| Usage/Zone/Route | 当前策略选择目标 device/zone，音量和 mute 符合预期 | Mixer/HAL/硬件实际出声 |
| Mixer/Flinger | 目标 track active、output thread/mix buffer 前进、无持续 underrun | HAL 后级正常 |
| Pulse/ALSA | sink/stream 正确、PCM 指针前进、mixer 未静音 | kernel/DSP/硬件正常 |
| HAL | stream open/write、route 参数与目标 session 对应 | DSP 真正消费及总线有数据 |
| DSP/AFE | port active、playback counter 前进、mute off | codec、A2B/CLD、amp 和 speaker 正常 |
| 硬件后级 | rail/reset/enable/ready 正确，总线与 amp 输入有信号 | speaker 机械与线束一定正常 |

单音源无声先查业务门控、Focus、Usage、Zone、Route；所有音源无声先找 HAL/DSP 之后的公共点。业务状态明确禁止播音时，Track 未创建可能是策略预期结果，应追溯状态来源而非直接判 App 播放失败。

用连续窗口判断 `write`、buffer、underrun 和 route transition；单次状态快照不能覆盖瞬时切换。

## 5. TTS 回灌、AEC 与误控制链

### 最低闭环

TTS 播放期间必须至少满足一项：

1. ASR/唤醒链明确暂停或门控，且没有其他录音 session 绕过；
2. 实际播放路径的 Echo Reference 到达 AEC，AEC 后 PCM 显著抑制本机 TTS。

`AudioTrack` 与 `AudioRecord/ASR` 同时运行只证明播录重叠。普通 logcat 未出现 `AEC` 只属于缺失证据，不属于“无 AEC”的直接证据。

### PCM 证据组

同一问题窗口采集并对齐：

- 实际 playback/far-end PCM；
- MIC/AFE 原始或 AEC 前 PCM；
- Echo Reference PCM；
- AEC 后、送入 ASR 的 PCM；
- ASR N-best、置信度、唤醒/门控状态；
- NLU intent 与 VehicleService 调用来源。

保持相同采样率、通道定义和时间基准；记录算法延迟、增益、路由和 session。可比较波形相关性、延迟及 AEC 前后残余能量，但不固化跨项目阈值。

| 观测组合 | 初步边界 |
|---|---|
| 实际播放有声，Reference 无对应信号 | reference tap/route 集成缺口；先查真实播放架构 |
| Reference 正确，AEC 后仍保留明显 TTS | AEC 对齐、参数、非线性或算法效果 |
| AEC 后干净，ASR 仍收到同句 | ASR 输入点不一致、另一 AudioRecord/session 或事件时间线错误 |
| ASR 已门控仍发生识别 | 门控覆盖不全、状态竞态或另一识别链 |
| ASR→NLU→车控闭环，但无 PCM | 只能证明结果链，不能区分声学回灌、数字回路或算法误识别 |

车控执行端若只是执行上游合法 intent，通常不是声学根因；对高风险动作缺少来源校验、置信度门槛或确认机制时，另列安全兜底缺陷。

## 6. HAL 后级、功放与硬件链

当同一 session 已证明 App 写入、策略 route 正确、Mixer/Flinger 前进、HAL/DSP playback 有效且 mute off，仍无声时，把直接边界移到 HAL 后：

`DSP/AFE → codec → I2S/TDM/A2B/CLD 等实际数字链 → amp → speaker`

### 功放架构先分叉

| 当前项目架构 | 检查项 | 不应继续追查 |
|---|---|---|
| internal amp | SoC/codec 内置输出、rail、reset、mute、enable、ready、speaker | 项目未使用的 external amp handshake |
| external amp/EAMP | 外部 amp 供电、reset、enable、ready、总线/控制握手、故障脚 | 内置路径的假设性状态 |
| 未确认 | 配置、设备树/BOM、实际器件响应和信号路径 | 任何固定数值语义 |

`I2C NACK` 只证明本次访问未应答。先检查器件是否已上电、脱离 reset、时钟/总线选择正确，再区分地址、总线和器件故障。

“驱动打印 ready/mute off”需用寄存器读回、GPIO/电压和真实数字波形交叉验证。恢复后 probe 成功只说明恢复样本正常。

## 7. DTC、电源与启动顺序

把 DTC 拆成三部分：

1. **生产者**：哪个驱动、DSP 或控制器首次检测并生成；
2. **传输/转报者**：MCU、网关或服务是否只转发；
3. **消费者**：诊断服务如何映射、去重和展示。

状态码、故障位、EAMP 数值和设备枚举只按当前版本 DTC 表与代码定义解释。MCU 转报 SoC DTC 不等于 MCU 本地检出。

Kernel probe/resume 日志发生在 SoC 已运行之后，只能证明 Linux 驱动相对顺序。判断 MCU 拉 SoC 前的音频电源时序，需要 MCU/PMIC 事件、rail、reset、enable 的共同时间线或示波器证据。

`bootreason=power_loss` 表示本次启动原因语义，不能替代 STR suspend/resume 证据。STR 需有 suspend attempt、低功耗驻留及对应 resume 闭环。

## 8. 爆音、卡音、丢音与音源冲突

| 现象 | 控制面分支 | 数据/硬件分支 |
|---|---|---|
| 切源爆音 | route、session、Focus 切换顺序 | amp mute/unmute、时钟锁定、首尾 buffer |
| 周期卡音 | 重复 start/stop、错误 duck、session 抖动 | underrun/XRUN、线程调度、DSP/ALSA buffer |
| 随机丢音 | Focus loss、zone/device 被切走 | write stall、DMA/IRQ、A2B/clock unlock、链路重训 |
| 通话覆盖媒体 | HFP/通话策略、优先级、duck/restore | SCO/PCM route、采样率切换和恢复 |
| 提示音不响 | 业务状态门控、Usage/zone、并发策略 | 短音首帧、mixer、amp 唤醒时延 |
| 异音/共振 | 音效/ANC/ENC/标定状态 | 频点、增益、削顶、扬声器/门板机械 |

连续采集 buffer level、underrun/overrun、write/read latency、sample rate/format、PLL/clock、DMA/IRQ 和 amp fault。只有证明队列或时钟异常先于可感知故障，才升级为直接原因。

## 9. 交叉路由

| 可观察条件 | 音频侧保留问题 | 并行责任域 |
|---|---|---|
| suspend/resume、远程唤醒、rail/reset 先于无声 | 哪个 route/DSP/amp 状态未恢复 | power |
| CPU/IO/DSP 负载、XRUN、调度延迟持续恶化 | 最早停止前进的 audio buffer/thread | performance |
| Android、Yocto、MCU 状态或 DTC 顺序冲突 | 真实数据路径及首个跨域断点 | cross-domain |
| 进程/VM crash、watchdog、重启先发生 | 崩溃前最后 audio 状态与恢复缺口 | stability |

交叉路由分别输出触发 owner 与音频直接修复 owner，不因跨域事件存在而丢失音频证据链。

## 10. 证据、反证与排除项

| 观测 | 最多支持排除 | 仍不能排除 |
|---|---|---|
| Track running/write 递增 | App 完全未送数据 | Focus 后续变化、错误 route、HAL/后级 |
| Focus gain | 未获得焦点 | Track 暂停、错误 zone、硬件无声 |
| HAL write success | HAL API 立即失败 | DSP 未消费、数据静音、后级故障 |
| DSP playback/mute off | DSP 完全未进入播放态 | codec/bus/amp/speaker 与假状态 |
| Camera/其他业务有声音 | 已覆盖公共后级部分可工作 | 目标音源专用 route/session 错误 |
| 普通日志无 AEC | 当前日志面无记录 | DSP/SDK AEC 或 reference 存在与效果 |
| I2C NACK | 本次访问无应答 | 未上电、reset、地址、mux、总线或器件故障 |
| 重启/复位后恢复 | 永久不可恢复故障置信度下降 | 状态残留、时序、间歇硬件 |

每条排除必须覆盖同一音源、session、zone、route 和完整故障窗。证据分类使用直接、相关、背景、反证、缺失五类。

## 11. 责任矩阵

| 最早断点 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| 业务未请求或状态门控错误 | 音源应用/HMI/业务状态机 | request、状态来源、规则与 session | Audio Framework |
| Focus/Usage/Zone/Route 错误 | AudioPolicy/Framework/车型策略 | Focus 栈、策略选择、配置版本 | 音源应用 |
| Mixer/Flinger 或 Pulse/ALSA 不前进 | Android/Yocto Audio | track/sink、buffer、thread、XRUN | HAL/性能 |
| HAL/DSP route、playback 或 reference 缺失 | Audio HAL、DSP/AFE BSP | handle、port、counter、PCM、参数 | Framework/ASR |
| AEC 后残余明显 | AEC 算法与集成 | reference 对齐、AEC 前后 PCM、配置 | HAL/DSP、ASR |
| ASR/NLU 在干净输入上仍误判 | ASR/NLU | 实际输入 PCM、N-best、置信度、上下文 | Audio、车控 |
| HAL 后 codec/A2B/CLD/amp 未 ready | Audio Driver/硬件后级 | rail、reset、mute、enable、ready、波形 | MCU/硬件 |
| DTC 仅由 MCU 转报 | DTC 生产者先解释 | 当前 DTC 表、源字段、首次检测点 | MCU/诊断服务 |
| 队列/时钟异常闭环到卡音丢音 | Audio 性能/时钟/链路 | buffer、XRUN、PLL、DMA/IRQ | BSP/系统性能 |

## 12. 补充日志与最小实验

### 通用日志

- 覆盖故障前稳定态、触发、最早偏离、用户现象和恢复；保留 monotonic/boottime。
- Android：AudioTrack/AudioRecord session、Focus 栈、AudioPolicy route/zone、AudioFlinger track/thread/mixer、HAL 参数与 counters。
- Yocto：PulseAudio stream/sink/source、ALSA PCM/mixer、XRUN、kernel audio driver。
- DSP/AFE：port、route、playback/capture counter、reference tap、mute、clock、fault。
- 后级：codec/A2B/CLD/amp 寄存器，rail、reset、enable、ready、mute、fault pin 和实际总线波形。
- 语音链：playback、MIC、reference、AEC 前后 PCM，ASR 门控/N-best，NLU intent 和车控调用来源。
- DTC/电源：生产者、转报者、当前字典，MCU/PMIC/SoC 电源共同时间线。

### 最小区分实验

1. 固定音源、zone、音量和 route，在已确认注入点播放可识别 test PCM，逐层确认最后可观测数据点。
2. HAL/DSP 已闭环但无声时，只改变一个后级条件：internal/external 分支、单 rail/reset/mute/enable 或已定义的安全 test tone，并保存动作前后状态。
3. TTS 回灌时依次比较：ASR 门控、扬声器静音/替代输出、reference 存在性、AEC 开关/配置；每次仅改变一个条件，非量产环境才绕过安全策略。
4. 卡音/丢音时保持业务请求不变，分别固定 route、扩大观测 buffer、锁定可控 clock 条件，寻找第一个恢复变量。
5. 用正常与异常样本执行相同采集，比较状态转移和寄存器，不以“未复现”替代覆盖说明。

## 13. 匿名示例

### 示例 A：TTS 后误触发车控

**现象：** 提示 TTS 播放时 AudioTrack 与 AudioRecord/ASR 重叠，识别结果进入 NLU 并触发车辆动作；普通 logcat 没有 AEC 字样。

**判断：** 结果链已闭环，但声学回灌、数字回路和算法误识别尚未分叉。当前直接设计缺口是没有证据证明“ASR 已门控”或“AEC 有效”至少一项。先由 Audio/HAL/DSP/语音集成共同补 playback、MIC、reference、AEC 前后 PCM；不直接定责 ASR 厂商。若 reference 缺失，修复实际播放路径的 reference；若 reference 正确但 AEC 后仍残留，再转算法/参数；车控侧并行评估高风险 intent 的安全确认。

### 示例 B：Android 链路正常但整车无声

**现象：** 同一 session 已证明 Track 写入、Focus/route 正确、Flinger/HAL/DSP playback 前进且 mute off，物理扬声器仍无声；当前配置为 internal amp。

**判断：** 最早未闭环点位于 HAL/DSP 后的 codec/数字链/内置 amp/speaker。停止追查未使用的 external amp handshake，检查 CLD/A2B 等实际器件是否存在于本车，再测 rail、reset、enable、ready、mute 和总线波形。若出现 I2C NACK，先验证器件供电；若 DTC 由 MCU 转报，先向 DTC 生产者取证。Kernel probe 顺序不能证明 MCU 上电前时序。

## 14. 不得固化的案例常量

以下信息必须从当前项目、硬件变体、软件版本和字段字典获取：

- EAMP/internal/external amp 数值语义及真实器件拓扑；
- DTC code、status byte、生产者和 MCU 转报字段；
- GPIO 极性、rail/reset/mute/enable/ready 顺序；
- Audio Usage、zone、device、route、session 和优先级配置；
- AEC 所在层、reference tap、PCM 通道、采样率、延迟及效果阈值；
- buffer 大小、XRUN/timeout、clock/PLL、功放唤醒和恢复阈值；
- `power_loss`、STR、电源枚举及车型状态值含义。

案例经验只用于生成假设；当前配置、代码定义、DTC 表、芯片手册和同窗实测才可定义常量。
