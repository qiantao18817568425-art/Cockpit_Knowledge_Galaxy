# 座舱启动与 HMI 诊断手册

## 目录

- [1. 启动类型与连续性](#1-启动类型与连续性)
- [2. 固定启动里程碑](#2-固定启动里程碑)
- [3. success、alive与可见性边界](#3-successalive与可见性边界)
- [4. 早到请求与ready后重放](#4-早到请求与ready后重放)
- [5. generation、token与request关联](#5-generationtoken与request关联)
- [6. 多屏映射](#6-多屏映射)
- [7. 跨域时间归一](#7-跨域时间归一)
- [8. HMI依赖图与ready定义](#8-hmi依赖图与ready定义)
- [9. 电源状态字典](#9-电源状态字典)
- [10. 恢复动作](#10-恢复动作)
- [11. 证据账本、排除项与交叉路由](#11-证据账本排除项与交叉路由)
- [12. 责任矩阵](#12-责任矩阵)
- [13. 补充日志与最小实验](#13-补充日志与最小实验)
- [14. 匿名早到请求案例](#14-匿名早到请求案例)
- [15. 输出模板与项目常量](#15-输出模板与项目常量)

## 1. 启动类型与连续性

先确认“哪一层重新开始”，再比较耗时或ready顺序：

| 类型 | 应有的连续性组合 | 不等于 |
|---|---|---|
| 冷启动 | 相关电源域、bootloader、OS boot ID/uptime重新开始 | STR resume、单VM重建 |
| STR resume | boot ID/实例连续，有suspend entry、驻留与resume闭环 | cold boot、service restart |
| VM recreate | Host连续，目标VM destroy/create且generation变化 | Host/SoC重启 |
| process restart | OS/VM连续，仅目标PID/start time变化 | Framework或VM重建 |
| service restart | 服务实例/generation变化，所在进程与OS可能连续 | 进程一定崩溃 |

填写连续性表：

| 域 | 标识 | 连续/重建证据 | 原因字段 |
|---|---|---|---|
| MCU/Power | uptime、reset counter、power generation | power/reset marker | 当前项目reason |
| Host/Yocto | boot ID、uptime、systemd实例 | boot/service marker | boot/reset reason |
| VM/Guest | VMID、generation、guest boot ID | create/destroy/boot | VMM reason |
| Android | boot ID、system_server/zygote | boot phase、boot completed | boot reason |
| App/Service | PID、start time、service token | bind/restart | exit/restart reason |
| Display | display generation、connector/CRTC | add/remove/modeset | hotplug/power reason |

单条“service started”“boot completed”或进程PID变化不能独立确定启动类型。

## 2. 固定启动里程碑

每个案件按以下顺序记录；某项目并行发生时保留真实依赖，不强行制造串行耗时：

```text
power/reset valid
→ display link/DRM ready
→ OS/VM ready
→ service ready
→ resource/DB/config ready
→ 业务request产生
→ request接收/仲裁
→ pipeline/render init
→ first frame submit/present
→ layer visible
→ HMI ready
```

### 2.1 里程碑证据表

| 里程碑 | 合格证据 | 首个缺失时的方向 | 不能单独推出 |
|---|---|---|---|
| power/reset valid | rail/reset ACK、当前D状态、设备power-on完成 | Power/MCU/BSP | display链ready |
| display link/DRM ready | connector/CRTC可用、modeset/commit前提、link lock | DRM/HWC/panel链 | layer已有内容 |
| OS/VM ready | 当前实例boot marker、核心IPC可用 | OS/VM/虚拟化 | 业务service ready |
| service ready | bind/register及可处理请求的显式状态 | service依赖/生命周期 | resource或UI ready |
| resource/DB/config ready | 挂载、读取、解析、版本/配置可用 | 文件系统/资源/DB | request已产生 |
| request产生 | caller记录ID、generation、目标内容 | caller/触发条件 | receiver已接受 |
| 接收/仲裁 | receiver匹配ID、策略接受/排队/拒绝 | IPC/router/arbiter | pipeline启动或可见 |
| pipeline/render init | decoder/player/render/surface初始化结果 | pipeline/资源/Surface | first frame已提交 |
| first frame submit | buffer生成并提交到正确surface | producer/BufferQueue | compositor已present |
| first frame present | compositor/HWC latch/present/commit/fence | HWC/DRM/display | layer可见 |
| layer visible | 正确display上的layer可见、alpha/crop/z-order有效 | Window/SF/HWC/overlay | HMI业务ready |
| HMI ready | 当前项目定义的窗口、数据、交互与业务状态闭环 | Launcher/HMI/依赖服务 | 所有业务都ready |

“最后一个有输入但没有预期输出”的里程碑是直接修复域。慢日志或最后打印模块不自动成为owner。

## 3. success、alive与可见性边界

### 3.1 常见观测的最大解释范围

| 观测 | 可以证明 | 不能证明 |
|---|---|---|
| request API success/accepted | 请求被接口接受或入队 | 已仲裁、执行、渲染或显示 |
| service alive/binder可达 | 进程和接口存活 | service业务ready或依赖齐全 |
| resource加载成功 | 目标资源可读取/解析 | decoder出帧、layer可见 |
| pipeline init success | pipeline对象和前置资源初始化 | first frame submit/present |
| Surface创建 | producer有目标surface对象 | surface属于当前display/generation且可见 |
| first frame submit | buffer送入queue | compositor/HWC已present |
| first frame present | 显示合成提交完成 | layer未被遮挡、透明、裁剪或放到错误屏 |
| HMI进程存活 | HMI进程存在 | Launcher窗口、数据和业务状态ready |

没有first-frame、present或layer-visible证据时，结论必须停在“pipeline初始化完成，实际可见性未闭环”。

### 3.2 layer可见性检查

逐屏检查：

- layer是否属于当前display和当前surface generation；
- layer visibility、alpha、crop、transform、z-order与buffer尺寸；
- 是否被Launcher、SystemUI、黑色overlay或其他窗口覆盖；
- HWC/DRM commit、fence、vblank与panel/link是否完成；
- layer是否提交后立即移除、隐藏或被旧token替换。

## 4. 早到请求与ready后重放

请求早于power/display/resource ready时，必须识别receiver的实际语义：

| 处理类型 | 合格证据 | ready后应验证 |
|---|---|---|
| reject | 明确错误/状态码且未入队 | caller是否订阅ready并重试 |
| drop | 收到但无队列/无结果，或明确丢弃日志 | 是否存在丢失统计与补偿 |
| defer | 标记pending，等待依赖 | ready事件是否触发继续执行 |
| queue | request ID入队并保留generation | ready后是否flush、顺序和去重正确 |
| stale generation | request属于旧VM/service/display世代 | 当前caller是否重新发新request |
| early execute | pipeline在不可见surface上启动 | display ready后是否重新绑定/重现首帧 |

### 4.1 ready后检查顺序

```text
power-ready/display-ready/resource-ready到达
→ receiver更新ready状态
→ pending queue/replay/retrigger
→ 重新仲裁并绑定当前generation
→ pipeline执行
→ first frame submit/present
→ layer visible
```

若ready后没有retrigger、replay或queue flush，早到request即使返回success，也可能不会产生当前世代的可见输出。

### 4.2 幂等与重复

replay需要当前request ID、generation与去重策略。防重复逻辑不能把“旧世代已执行”错误地当成“当前世代已完成”。

## 5. generation、token与request关联

至少记录：

| 关联项 | 用途 |
|---|---|
| boot/VM generation | 区分Guest/VM重建前后 |
| service generation/PID | 区分旧服务实例与当前实例 |
| display generation | 区分hotplug、modeset或display重建 |
| surface/layer token | 关联buffer、layer与目标display |
| request ID | 关联caller、receiver、arbiter、pipeline和结果 |
| content/resource ID | 证明渲染的确是目标内容 |
| HMI/window token | 关联Launcher/HMI窗口生命周期 |

常见错误：

- 旧request在VM recreate后被日志重放，看似当前已请求；
- 新service读取旧pending cache，但token已失效；
- request ID重复使用，成功结果来自上一世代；
- display重建后surface仍指向旧generation；
- first frame属于其他屏或其他内容。

没有generation时，最多写“同名请求/服务”，不得假设同一实例。

## 6. 多屏映射

每个physical screen单独填写：

| physical screen | displayId/port | connector/CRTC | layer/surface | content | window/HMI | 状态 |
|---|---|---|---|---|---|---|
| `<SCREEN-A>` | 当前映射或未知 | 当前映射或未知 | token/名称或未知 | 目标内容 | 当前窗口 | ready/visible/未知 |

要求：

- 物理屏、logical displayId、DRM connector/CRTC、SurfaceFlinger layer和业务content逐级关联；
- 多屏同时异常时检查共享power、DRM/HWC、VM或仲裁层；
- 单屏异常时收窄到该connector、layer、窗口或内容支路；
- 未提供display mapping时不得猜displayId或把一个屏的首帧当作全部屏可见。

## 7. 跨域时间归一

Android、Yocto、MCU、Kernel和VM可能使用wall clock、monotonic、boottime、epoch或tick。优先选择两个以上域共同出现的锚点：

- ACC/KL15/power状态边沿；
- VM create/destroy或Guest boot marker；
- display power/connector ready；
- 同一request ID的send/receive；
- first frame、layer add或HMI ready事件。

填写：

| 原始时间 | 域/时钟类型 | 共同锚点 | 归一时间 | 误差 |
|---|---|---|---|---|

只有墙上时间且未校准时，保留各域局部顺序。不得把Android与MCU wall clock直接排序并计算“启动耗时”。

## 8. HMI依赖图与ready定义

### 8.1 ready依赖图

按当前项目画实际依赖：

```text
Power/Display ready
  ├─ OS/VM IPC ready
  ├─ Vehicle data/config ready
  ├─ Resource/DB ready
  ├─ SystemUI/WindowManager ready
  └─ Launcher/HMI service + window + business state ready
```

对每个节点记录ready输入、显式ready输出、依赖、generation和失败/超时。找到“最后ready节点”和“首个未ready节点”。

### 8.2 存活不等于ready

- PID存在不代表主线程、Binder注册或依赖完成；
- Binder注册不代表资源、DB或车辆数据可用；
- Launcher进程存在不代表窗口已显示；
- HMI window visible不代表业务数据与交互状态ready；
- `boot completed`不代表每个业务服务ready。

HMI ready必须使用当前项目明确定义的组合条件，并记录哪个模块发布ready以及谁消费该状态。

## 9. 电源状态字典

D1、D2、D3_SA、D3_Sleep、D4的含义、屏幕/SoC允许状态、转换顺序和超时全部来自当前项目字典、状态机代码或接口文档。

每次案件记录：

- 原始状态值与发布域；
- 当前字典版本及语义；
- 状态转换request/ACK；
- display/power/resource在该状态是否允许ready；
- request在该状态应reject、defer、queue还是执行。

不得把其他项目的D状态含义、合法顺序或时间门槛复制过来。字典缺失时只写原始状态名和“语义待确认”。

## 10. 恢复动作

| 恢复动作 | 能支持 | 不能自动证明 |
|---|---|---|
| 重启业务service | service状态、依赖和pending请求被重建 | service是最初触发者 |
| 切页面/重建window | window、layer和token被重建 | pipeline或display硬件正常 |
| 唤屏/display off-on | display power、modeset和layer重新提交 | 根因是power策略 |
| VM recreate | Guest、service和display generation重建 | Host/VM manager是根因 |
| 整机重启 | 全链路重新开始 | 任一具体模块责任 |

恢复前保存generation、request、ready依赖、pending queue、surface/layer和首帧状态。用最小恢复动作确定覆盖范围。

## 11. 证据账本、排除项与交叉路由

### 11.1 证据等级

| 类型 | 示例 |
|---|---|
| 直接证据 | request被drop；ready后无retrigger；无first-frame而pipeline仅init成功 |
| 强相关证据 | request早于display-ready，且当前世代无后续request |
| 反证 | 进程/service存活，降低进程死亡假设但不证明ready |
| 背景噪声 | 无关联token的旧世代warning、其他屏的首帧 |
| 缺失证据 | 无generation、无多屏映射、无present/layer-visible日志 |

### 11.2 必列排除项

- request success不等于request已执行或画面可见。
- service alive不等于service/HMI ready。
- pipeline init success不等于first frame submit/present。
- first frame present不等于目标layer在正确屏可见。
- ready前请求没有replay证据时，不能假设系统自动补播。
- 旧generation日志不能证明当前世代已完成。
- 重启、切页面或唤屏恢复不等于根因。
- 不同域wall clock未校准时不能直接排序。

### 11.3 交叉路由

- suspend/resume、D状态、rail/reset或display power未闭环：组合 `android-yocto-power-sleep-analysis`。
- first frame已present但屏幕仍黑、layer/显示链异常：组合 `black-flower-freeze-diagnosis`。
- ready/request/ACK跨MCU、Yocto、Android缺失：组合 `cross-domain-message-state-diagnosis`。
- milestone延迟且有queue、线程阻塞、CPU/I/O证据：组合 `cockpit-performance-jank-diagnosis`。
- process、VM、Host或SoC重建层级不清：组合 `cockpit-stability-crash-reset-diagnosis`。
- AVM start/stop、Camera源帧或视频layer异常：组合 `avm-video-stream-diagnosis`。

交叉专项解释对应机制；本专项保留启动依赖和可见性里程碑。

## 12. 责任矩阵

| 首个未完成里程碑 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| power/reset valid缺失 | MCU/Power/BSP | rail、reset、状态request/ACK | 硬件、显示 |
| display link/DRM未ready | DRM/HWC/panel/Display BSP | connector、CRTC、link、modeset | Power、硬件 |
| OS/VM未ready | OS/VM/虚拟化 | boot/generation、关键IPC | Stability、Power |
| service未ready | service owner/启动编排 | bind、依赖、ready输出 | OS、Framework |
| resource/DB/config未ready | 资源/存储/配置owner | mount、read、parse、版本 | Service、性能 |
| request未产生 | caller/业务触发状态机 | trigger、generation、request ID | Cross-domain、产品 |
| request未接收/仲裁 | IPC/router/arbiter | send/receive、policy、queue | Caller、receiver |
| ready前request未replay | receiver生命周期/编排 | early语义、pending、ready event | Caller、Power/Display |
| pipeline未init | Player/Renderer/Decoder | resource、surface、返回码 | Service、Display |
| 无first frame submit | 内容生产/render pipeline | buffer生成、queue、token | Decoder、Surface |
| submit后无present | SurfaceFlinger/HWC/DRM | latch、fence、commit、vblank | Display BSP |
| present后layer不可见 | Window/SF/HWC/Launcher | display mapping、z-order、alpha/crop | HMI、SystemUI |
| layer可见但HMI未ready | Launcher/HMI业务状态机 | 数据、窗口、交互、ready依赖 | Vehicle data、App |
| 跨域时间无法对齐 | Time-sync/日志owner | 共同锚点、offset、误差 | 各域owner |

触发owner、直接修复owner、恢复owner可以不同。最后输出warning的模块不自动承担首责。

## 13. 补充日志与最小实验

### 13.1 统一关联日志

- boot ID、uptime、VM/service/display generation、PID、request ID、token、content ID。
- 每个ready里程碑的输入、输出、失败、依赖和时钟类型。
- Android/Yocto/MCU共同锚点与换算误差。

### 13.2 Power/Display

- D状态原值、当前字典、状态request/ACK、rail/reset与display power。
- DRM connector/CRTC、modeset、HWC present、fence、vblank、link lock。
- 多屏physical screen/displayId/layer/content映射。

### 13.3 Service/Request/Resource

- service bind/register/ready、依赖图、资源/DB/config结果。
- request生成、send/receive、仲裁、reject/drop/defer/queue、pending与generation。
- power/display/resource ready后的retrigger/replay/flush及去重结果。

### 13.4 Render/HMI

- pipeline init、decoder/player状态、首个buffer及first frame submit。
- Surface/BufferQueue、SF layer、present/fence、visibility、z-order、alpha/crop。
- Launcher/SystemUI/HMI window、数据ready、业务状态机和交互ready。

### 13.5 最小实验

1. 在获批环境分别于ready前和ready后发送同一内容的新generation request，比较处理语义。
2. 保持request不变，只注入display-ready事件，观察pending是否replay；再保持ready不变，只重新发request。
3. 使用不同request ID/token追踪caller→receiver→pipeline→first frame→layer visible。
4. 分别只重启service、只重建window、只唤屏，定位最小恢复范围。
5. 多屏逐个禁用非目标内容或使用脱敏测试layer，确认目标display映射与覆盖关系。
6. 对正常与异常启动使用相同日志点，比较最后ready与首个未ready节点；时间差只用于当前样本。

## 14. 匿名早到请求案例

**现象：** 按当前项目字典，业务request在D3_SA阶段产生并被接口接受，service和资源可用，pipeline init success。之后系统才进入当前字典定义的D2/D1并出现display-ready；ready后没有同generation的retrigger/replay，也没有first frame submit/present或layer-visible证据，HMI ready更晚才出现。

**判断：**

- request accepted、service alive和pipeline init成功均已成立，但只覆盖各自里程碑。
- 最早缺失的可见性里程碑是first frame submit；随后present与layer-visible也未闭环。
- request早于display-ready，且ready后无retrigger/replay，首要假设是早到请求被drop、停在旧/不可见surface、或pending未在当前generation继续执行。
- 不能据pipeline init success宣布动画/HMI已显示，也不能用后续HMI ready倒推早期内容曾可见。
- D3_SA、D2、D1语义只来自当前案件字典；阶段之间的时间差只描述本次样本，不构成通用阈值。

**责任边界：** request receiver/启动编排owner先解释early-request语义和ready后补偿；render owner提供first-frame证据；Display/HWC owner提供present与layer-visible证据；Power owner确认状态与display-ready时序，但不因request发生在某D状态就自动定责。

**最小实验：** 使用新generation和新request ID，在display-ready前发送一次并保留pending，再在ready后只触发replay；另一个样本直接在ready后发新request。比较两者是否产生first frame、present和可见layer，定位是early-request生命周期还是render/display链。

## 15. 输出模板与项目常量

```markdown
## 结论
- 启动类型：
- 最后成功/首个缺失里程碑：
- 直接失效：
- 待验证触发：
- 置信度：

## 连续性与关联
| 域 | boot/VM/service/display generation | request/token | 连续或重建 |

## 跨域时间线
| 归一时间 | 域 | 里程碑 | evidence | generation/request |

## 多屏映射
| physical screen | displayId | connector/CRTC | layer/content | visible/HMI ready |

## 责任与下一步
| Owner | 补充日志/最小实验 | 预期判定 |
```

以下内容必须从当前项目定义获取：D1/D2/D3_SA/D3_Sleep/D4语义、boot/VM/service/display generation、request/token格式、displayId与物理屏映射、ready条件、启动/首帧阈值、timeout、重试/重放策略、layer名称和内容优先级。历史案例仅用于生成假设，不复制状态含义、时间差或责任结论。
