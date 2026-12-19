# 跨域消息与状态诊断手册

## 目录

- [1. 双链拓扑](#1-双链拓扑)
- [2. 关联标识与时钟归一](#2-关联标识与时钟归一)
- [3. 强制分层证据](#3-强制分层证据)
- [4. 物理byte与frame边界](#4-物理byte与frame边界)
- [5. channel liveness与topic freshness](#5-channel-liveness与topic-freshness)
- [6. request-response与pub-sub](#6-request-response与pub-sub)
- [7. sequence断点与分责](#7-sequence断点与分责)
- [8. timeout、unknown与queue full边界](#8-timeoutunknown与queue-full边界)
- [9. consumer freshness与状态字典](#9-consumer-freshness与状态字典)
- [10. 恢复动作](#10-恢复动作)
- [11. 证据账本、排除项与交叉路由](#11-证据账本排除项与交叉路由)
- [12. 责任矩阵](#12-责任矩阵)
- [13. 补充日志与最小实验](#13-补充日志与最小实验)
- [14. 匿名单channel周期timeout案例](#14-匿名单channel周期timeout案例)
- [15. 输出模板与项目常量](#15-输出模板与项目常量)

## 1. 双链拓扑

### 1.1 业务消息链

每个案件先画当前实际链路：

```text
source/上游CAN或传感器
  → producer/cache
  → serialize/encode
  → RPC channel/session/topic
  → framing/transport
  → receive/decode
  → router/subscriber
  → consumer cache/freshness
  → 业务状态机/用户结果
```

如果存在MCU、Gateway、Yocto、Android、QNX或多个VM，分别标出每一跳的输入、输出、进程、实例与owner。不要用“MCU发了”“Android没收到”跨过中间层。

### 1.2 物理byte链

业务链之外另画实际承载链；只保留当前项目存在的路径：

```text
UART：sender buffer → UART driver/DMA/FIFO → TX/RX/flow control
    → peer FIFO/DMA/driver → receiver buffer

SPI：producer buffer → SPI controller/DMA → CS/CLK/data lines
   → peer controller/driver → consumer buffer

Ethernet：socket/IPC → protocol stack → netdev/MAC/PHY
        → link/peer → peer stack/socket

CAN：source ECU/sensor → CAN controller/transceiver → bus
   → gateway CAN RX/driver → producer/cache
```

常见组合可能是：`CAN source → gateway cache → RPC topic → UART → consumer`。CAN上游停止与UART物理中断是两个不同断点。

### 1.3 必填关联表

| 维度 | 记录项 |
|---|---|
| 域/实例 | source、producer、gateway、sender、receiver、consumer、boot/generation |
| 业务对象 | request、response或topic名称，字段与当前协议版本 |
| 事务关联 | request ID、sequence、generation、source timestamp |
| RPC | channel、session、topic、连接/重连状态 |
| transport | 物理端口/controller、framing、流控、byte/frame计数 |
| consumer | last-good、first-stale、arrival timestamp、source age、状态机输入输出 |

项目常量未知时写“未知”，不得猜channel ID、状态值或周期。

## 2. 关联标识与时钟归一

不同域的wall clock不能直接排序。优先用两个以上系统都能看到的共同锚点：

- 同一request ID或topic sequence；
- CAN状态边沿及gateway publish；
- UART/RPC reconnect、session generation；
- ACC/KL15、电源状态或用户操作；
- source timestamp与接收arrival timestamp组合。

建立时间映射：

| 字段 | 说明 |
|---|---|
| 原始时间 | 保留日志原值 |
| 时钟类型 | wall clock、monotonic、boottime、epoch、MCU tick |
| 单位/时区 | 从当前系统确认 |
| 锚点 | 与哪个共同事件对齐 |
| offset/换算 | 当前样本的映射关系 |
| 误差 | 明确范围或未知 |

无法换算时保留各域局部顺序，只写“在各自时钟域内先后”，不制造跨域因果。

## 3. 强制分层证据

| 层级 | 合格成功证据 | 典型断点 | 仍不能证明 |
|---|---|---|---|
| source/上游CAN | 报文/传感器更新、source sequence/timestamp | 报文停止、signal无更新、bus-off | gateway cache已更新 |
| producer/cache | cache写入、generation、目标sequence递增 | 未订阅、映射错误、旧值不刷新 | 已序列化/发送 |
| serialize | schema/version、encode成功、payload长度/sequence | 编码失败、字段丢失、版本不匹配 | transport已发送 |
| RPC channel/session | session建立、heartbeat、channel收发 | 断连、重建、单channel阻塞 | 目标topic新鲜 |
| physical byte | TX/RX byte、IRQ/DMA/FIFO及peer计数 | byte停止、流控卡住、线路中断 | frame正确、topic已路由 |
| frame/error | frame计数、CRC/parity/framing/overrun | 丢帧、校验错、失步、溢出 | RPC消息被正确分发 |
| receive/decode | 目标sequence到达、decode成功 | 丢包、版本/长度错误 | subscriber已消费 |
| router/topic | route目标、subscription、callback投递 | topic映射错误、filter、队列丢弃 | consumer cache已更新 |
| consumer/freshness | cache更新、last-good/source age | stale、generation不一致、旧值覆盖 | 业务状态机执行正确 |
| 业务状态机 | 输入、状态转换、输出/ACK | enum解释、guard、去抖、超时处理 | 上游没有独立缺陷 |

把“发送方有日志”“channel有heartbeat”“receiver进程存活”和“业务状态正确”写成独立结论。

### CAN 回放图形空白时先检查观测工具

1. 记录实际加载的工程、回放文件、通道、报文与 DBC 版本。核实过滤条件和时间窗，按信号独立解码原帧，记录样本数、相对时间与值。不要凭工程目录名推断输入版本。
2. 与缓存或导出值逐信号、逐点对照。稀疏列要剔除空单元格而保留零值。同一时间可以有多路更新，不能把 CSV 行数当成信号样本数。若原帧有值但缓存为空，先查映射、解码和绑定。
3. 缓存有值时，区分坐标轴未显示、曲线不可见、时间窗没有数据。保留原工程和 DBC，单独调整轴标签宽度或时间窗，比较前后截图。长枚举名或尾空格需要单变量复测才可认定为诱因。
4. 分开记录仿真和原工程的结果。坐标轴恢复只证明布局可见。关闭前在原工程用相同输入重新回放，同时核对波形、时间和值。TSMaster 案例的对照材料为 cache.csv、simulatedAll.csv 和两种工程的截图。

## 4. 物理byte与frame边界

### 4.1 整条物理链中断需要什么

支持整链UART/SPI/Ethernet/CAN中断的证据包括：

- 同一controller/port上所有业务byte或frame计数同时停止；
- peer两端TX/RX计数出现对应断点；
- controller reset、driver remove、link down、bus-off或流控长期阻塞；
- framing、parity、overrun、CRC、DMA/FIFO错误与丢失时窗闭环；
- 示波器、逻辑分析仪或总线抓包显示物理传输停止/损坏。

### 4.2 其他channel继续的反证

若确认是同一物理controller/port：

- 其他channel/topic持续收发；
- PM response、heartbeat或其他MCU消息继续；
- TX/RX byte计数继续增长；
- 没有framing/parity/overrun/CRC或掉线证据；

则降低“整条物理UART中断”的优先级。优先检查目标source、producer、channel、topic路由和consumer freshness。

这组反证仍不能排除：

- 单帧损坏或payload相关decode失败；
- per-channel credit/flow control耗尽；
- 局部队列、优先级或buffer问题；
- 短暂物理错误未被计数器捕获；
- 目标消息在发送前就已停止。

### 4.3 frame错误必须关联目标消息

记录错误增量、controller、方向和时间；只有能证明目标sequence所在frame被丢、损坏或延迟时，才把错误升级为直接原因。历史累计错误或无关channel错误放入背景项。

## 5. channel liveness与topic freshness

### 5.1 四个状态不得合并

```text
physical link alive
≠ RPC channel/session alive
≠ target topic fresh
≠ consumer/business state updated
```

heartbeat通常只覆盖channel/session或peer进程存活。它不证明producer持续更新目标topic，也不证明router和subscriber完成消费。

### 5.2 freshness账本

| 字段 | 诊断用途 |
|---|---|
| last-good | 最后一次已闭环到consumer的目标消息 |
| first-stale | 首次被判过期的时刻与判定者 |
| sequence | 在各层比较增长、缺口、重复、回绕 |
| source timestamp | source实际采样/更新时刻 |
| publish timestamp | producer发布时刻 |
| arrival timestamp | receiver/router/subscriber到达时刻 |
| generation | session、producer、cache或subscription世代 |
| source age | 使用同一时基或校准后计算的数据年龄 |

sequence回绕、timestamp单位、freshness阈值和generation语义只按当前协议定义。

## 6. request-response与pub-sub

### 6.1 request-response链

```text
consumer发起request
→ request编码/入队/发送
→ producer收到并匹配request ID
→ producer生成response
→ response编码/返回
→ receiver收到/解码
→ request ID匹配并唤醒等待者
```

timeout至少分为：

| 最早断点 | 方向 |
|---|---|
| request未创建/未发送 | consumer/client状态机 |
| request已发、producer未收 | channel/transport/route |
| producer已收、未生成response | producer/source/cache |
| response已生成、receiver未收 | transport/channel/router |
| receiver已收、未匹配等待者 | request ID/session generation/consumer |

### 6.2 pub-sub链

```text
source更新 → producer cache更新 → publish/sequence递增
→ serialize/transport → router/topic匹配 → subscriber callback
→ consumer cache更新 → freshness/state machine
```

Pub-sub没有每次显式response；不能把consumer freshness timeout等同于RPC request timeout。需要找到哪个周期性publish里程碑先停止。

## 7. sequence断点与分责

沿同一目标消息对比各层sequence：

| 观测 | 最早断点 | 首查方向 |
|---|---|---|
| source/CAN sequence已停 | source或上游CAN | 传感器、ECU、CAN报文、DBC/订阅 |
| source递增、gateway/producer sequence停 | gateway映射或producer cache | CAN RX、signal解析、cache更新、publish trigger |
| producer sequence递增、sender byte/frame无对应增长 | serialize/发送队列 | 编码、topic映射、queue、channel credit |
| sender有目标frame、receiver无对应sequence | physical/frame/transport | 两端计数、抓包、CRC、flow control |
| receiver sequence递增、router/subscriber缺失 | router/topic/subscription | filter、queue、session generation |
| subscriber收到、consumer cache仍旧 | consumer/freshness | cache写入、旧generation、并发覆盖 |
| consumer已更新、业务状态不变 | 业务状态机 | enum、guard、去抖、前置条件 |

目标消息在gateway/producer处已停止时，不因下游channel heartbeat正常或异常而跳过上游source。producer递增而receiver缺失时，才把优先级移到serialize、transport、channel和router。

## 8. timeout、unknown与queue full边界

### 8.1 最大解释范围

| 观测 | 可以支持 | 升级为根因还需要 |
|---|---|---|
| 周期timeout | freshness/request期限到达 | 同一topic/request在哪层停止 |
| unknown event | 当前层无法解释输入 | 当前字典、原始字段、是否丢弃目标消息 |
| queue full | 某队列当时无容量 | 目标sequence入队失败/延迟、队列owner与恢复 |
| retry/reconnect | 触发恢复机制 | 原始失败层和首次异常 |
| heartbeat继续 | channel/peer liveness | 目标topic publish/route/consume |

### 8.2 错误升级条件

只有同时关联同一channel/session generation、目标topic/request ID、sequence和时间窗，并证明消息被drop、延迟超过当前项目期限或response无法匹配，才把timeout、unknown或queue full列为直接原因。

没有关联ID的单条错误进入“相关或背景”槽，不覆盖sequence证据。

## 9. consumer freshness与状态字典

### 9.1 freshness判定

确认谁计算source age、使用哪个时钟、阈值来自何处、cache在何时更新。跨域wall clock未校准时，不用简单相减计算age。

检查：

- last-good是否来自当前generation；
- first-stale前是否有新消息到达但未写cache；
- stale后是否继续重复旧值；
- consumer是否因状态门槛忽略新值；
- 多producer是否发生旧timestamp覆盖新值。

### 9.2 状态字典

状态枚举、错误码、负值、invalid/unknown语义必须来自当前IDL、DBC、protobuf/schema、源码或接口文档，并记录版本。

裸`-1`、unknown event或未识别码值最多证明“当前层记录了未知值”。在字典缺失时不得解释为断线、无效、超时、传感器故障或任何业务状态。

## 10. 恢复动作

| 恢复动作 | 能支持 | 不能自动证明 |
|---|---|---|
| restart producer/gateway | source订阅、cache和publish状态被重建 | 上游CAN正常或producer必然根因 |
| rebind subscriber | subscription/router/consumer状态被重建 | transport没有问题 |
| reconnect channel | session、credit、queue被重建 | 物理UART中断 |
| 清cache | freshness和generation状态被重建 | 原消息正确到达 |
| 重启整机/VM | 全链路重新初始化 | 任何具体层责任 |

恢复前保存last-good、first-stale、各层sequence、generation、queue和物理计数。用最小恢复动作定位覆盖范围，不把动作名称写成根因。

## 11. 证据账本、排除项与交叉路由

### 11.1 证据等级

| 类型 | 示例 |
|---|---|
| 直接证据 | gateway目标sequence停止；producer发布但receiver无对应sequence |
| 强相关证据 | consumer周期stale与目标publish停止同窗 |
| 反证 | 同UART其他channel持续、无frame/CRC/parity/overrun错误 |
| 背景噪声 | 无关联ID的queue full、unknown event、历史timeout |
| 缺失证据 | 无各层sequence、无字典、无时钟锚点、无producer cache日志 |

### 11.2 必列排除项

- 同物理链其他消息继续且无底层错误，不支持整条UART中断。
- heartbeat/liveness正常不证明目标topic新鲜。
- consumer timeout不证明request一定发出或producer一定收到。
- unknown或`-1`没有当前字典时不解释业务含义。
- queue full没有目标sequence drop证据时不定根因。
- restart/rebind恢复不等于根因。
- 不同域wall clock未校准时不直接排序。

### 11.3 交叉路由

- suspend、wake、D状态或rail/reset先于消息异常：组合 `android-yocto-power-sleep-analysis`。
- 开机阶段HMI/Launcher/首帧等待某状态：组合 `cockpit-boot-hmi-startup-diagnosis`。
- 音频路由、功放、AEC/ASR控制消息：组合 `cockpit-audio-path-diagnosis`。
- AVM start/stop、Camera帧与视频状态：组合 `avm-video-stream-diagnosis`。
- 有线MDIO/PCS/SGMII或无线STA/SoftAP问题：分别组合 `automotive-ethernet-sgmii-diagnosis` 或 `wireless-phone-connectivity-diagnosis`。
- 已证明queue/backlog、调度延迟或处理超期：组合 `cockpit-performance-jank-diagnosis`。

交叉专项解释业务机制；本专项继续保留消息链的最早缺失里程碑。

## 12. 责任矩阵

| 最早断点 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| source/CAN不再更新 | source ECU/传感器/CAN | bus报文、sequence、CAN错误、DBC | Gateway、硬件 |
| CAN有更新、producer cache不更新 | Gateway解析/映射/producer | CAN RX、signal decode、cache write | Source、协议 |
| producer不publish | Producer/topic逻辑 | trigger、sequence、serialize前状态 | Source、RPC |
| encode失败或版本不匹配 | 序列化/协议集成 | schema版本、字段、返回码 | 双端owner |
| 全部byte/frame停止 | transport driver/物理链 | 双端计数、controller、波形/抓包 | 硬件、BSP |
| 仅目标channel/session异常 | RPC/channel owner | generation、credit、queue、reconnect | Transport、producer |
| producer递增、receiver缺失 | serialize/transport/channel | 同一sequence的发送/接收里程碑 | BSP、RPC |
| receiver收到、router不投递 | Router/topic/subscription | route、filter、callback queue | Receiver、consumer |
| subscriber收到、cache stale | Consumer/freshness | cache write、generation、source age | Router、业务 |
| cache新鲜、状态不变 | 业务状态机 | 当前字典、guard、输入输出 | 产品/协议 |
| 跨域时序无法对齐 | Time-sync/日志owner | 共同锚点、offset、误差 | 各域owner |

责任落到最后一个有输入但没有预期输出的最小域。最后打印timeout的consumer通常只是检测者。

## 13. 补充日志与最小实验

### 13.1 统一关联日志

- 记录domain、process/VM、boot/session generation、channel/topic、request ID/sequence。
- 各层同时记录source、publish、arrival与consume timestamp，并注明时钟类型。
- 记录正常、last-good、first-stale、timeout、恢复与恢复后首个fresh消息。

### 13.2 source与producer

- 上游CAN报文/传感器sequence、接收计数、bus-off/error与当前DBC版本。
- Gateway signal decode、producer cache写入、publish trigger和generation。
- encode结果、schema版本、payload长度及目标sequence；不输出敏感payload。

### 13.3 RPC与transport

- channel/session create、heartbeat、credit、queue、reconnect及generation。
- 每topic/request的enqueue/send/dequeue/receive/decode/route计数。
- UART/SPI/Ethernet/CAN两端byte/frame、IRQ/DMA/FIFO和flow-control状态。
- framing/parity/overrun/CRC、drop、retry与错误增量。

### 13.4 router、consumer与状态机

- route/filter/subscription、subscriber callback、callback queue。
- consumer cache write、last-good、first-stale、source age和generation。
- 状态机输入、当前枚举字典、guard、转换、输出/ACK。

### 13.5 最小实验

1. 在获批环境向producer注入递增的脱敏测试sequence，绕过上游source；观察全链是否到consumer。
2. 保持物理链和其他topic不变，仅发布目标topic，逐层核对同一sequence。
3. 保持heartbeat正常，受控停止目标publish，验证freshness检测但不把heartbeat当数据证据。
4. 分别只rebind subscriber、只reconnect channel、只restart producer，定位最小恢复范围。
5. 同步抓取Gateway CAN RX与producer sequence，区分source停止和publish停止。
6. 仅在物理层仍有疑点时做loopback/总线抓包或波形实验，并与其他channel计数对照。

## 14. 匿名单channel周期timeout案例

**现象：** 同一UART上的climate与door消息持续更新，speed topic按固定检查周期触发stale/timeout。channel heartbeat持续，未见framing、parity、overrun、CRC或物理掉线证据。Gateway处speed sequence在last-good后停止，而其他producer sequence仍递增。

**分层判断：**

- 整条UART物理中断：被其他channel持续收发和无底层错误反证，优先级低。
- RPC channel/session：heartbeat证明liveness，但不证明speed topic fresh。
- speed topic：consumer timeout是检测结果；首个已知断点是Gateway/producer不再产生新speed sequence。
- 上游方向：先查CAN speed报文/source、Gateway订阅/解析、producer cache与publish trigger。
- 下游transport/router：在producer sequence没有递增时不是首查；若后续证明producer已递增而receiver缺失，再升级。

**责任边界：** Gateway/source/CAN owner先提供speed报文与producer sequence闭环；RPC/UART owner提供同物理链反证和per-topic计数；consumer owner提供freshness规则，不因其打印timeout而承担首责。

**最小实验：** 保持UART、channel和其他topic不变，在producer侧注入递增speed测试sequence。若consumer恢复，断点在上游source到producer；若producer已发布而receiver缺失，再沿serialize、frame、transport和router逐层查同一sequence。

## 15. 输出模板与项目常量

```markdown
## 结论
- 最早断点：
- 直接失效：
- 待验证触发：
- 置信度：

## 双链拓扑
- 业务消息链：
- 物理byte链：

## 时间与freshness
| 层 | 时钟/锚点 | last-good | first-stale | sequence/generation | source age |

## 分层证据
| source | producer | serialize | channel | byte/frame | receiver/router | consumer/state |

## 责任与下一步
| Owner | 补充日志/最小实验 | 预期判定 |
```

以下内容必须从当前项目定义获取：channel/session/topic ID、sequence位宽与回绕、request ID、framing格式、CRC、状态枚举、unknown/负值、DBC/IDL/schema版本、timeout、heartbeat/freshness周期、队列门槛、UART/SPI/CAN/Ethernet端口及时间偏移。历史案例只用于生成假设，不复制常量或责任结论。
