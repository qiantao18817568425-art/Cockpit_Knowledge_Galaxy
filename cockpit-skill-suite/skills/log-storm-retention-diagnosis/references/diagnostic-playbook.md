# 日志风暴与留存诊断手册

## 目录

- [1. 先保护现场](#1-先保护现场)
- [2. 先量化再读内容](#2-先量化再读内容)
- [3. fingerprint归一与聚类](#3-fingerprint归一与聚类)
- [4. producer、caller与provider边界](#4-producercaller与provider边界)
- [5. 正常异常对照与最早分歧](#5-正常异常对照与最早分歧)
- [6. 匿名Settings放大链](#6-匿名settings放大链)
- [7. cause、aggravator与consequence](#7-causeaggravator与consequence)
- [8. 性能与存储传播证据](#8-性能与存储传播证据)
- [9. retention与轮转连续性](#9-retention与轮转连续性)
- [10. callback与retry loop防护](#10-callback与retry-loop防护)
- [11. 安全缓解与A/B](#11-安全缓解与ab)
- [12. 证据账本、排除项与交叉路由](#12-证据账本排除项与交叉路由)
- [13. 责任矩阵](#13-责任矩阵)
- [14. 补充日志与最小实验](#14-补充日志与最小实验)
- [15. 输出模板与项目常量](#15-输出模板与项目常量)

## 1. 先保护现场

日志风暴会主动销毁自己的早期证据。开始全文读取前先做只读快照清单：

| 项目 | 必填信息 |
|---|---|
| 文件/流 | 来源、路径角色、轮转序号、压缩状态 |
| 大小 | 当前字节数、增长趋势、文件数 |
| 时间范围 | 首条/末条原始时间、时钟类型、时区、boot/session |
| 留存配置 | rotation方式、单文件/总quota、最大文件数或时间策略 |
| 存储 | 分区余量、inode、只读/错误状态 |
| 传输 | 压缩、上传、采集代理、drop/reject/retry计数 |

只记录与目标问题相关的元数据和脱敏样本。归档先列清单并定向提取，不递归解压原始日志仓。

### 1.1 安全采集顺序

1. 保存目录、文件元数据、轮转索引、boot ID与首末时间。
2. 保存目标时窗的原始只读副本或受控快照，并记录hash/来源。
3. 在副本上统计和fingerprint，不改写原始证据。
4. 再增加定向filter、caller audit或采样点。
5. 只有获批后才调整rate limit或轮转；生产环境不全局关闭日志。

## 2. 先量化再读内容

### 2.1 全局量化

每个日志集合计算：

| 指标 | 计算口径 | 用途 |
|---|---|---|
| total lines | 解析成功与失败行分别计数 | 判断规模和解析可信度 |
| total bytes | 原始/压缩后分别记录 | 评估写入与留存压力 |
| duration | 最早与最晚可信时间；注明时钟 | 作为速率分母 |
| lines/s | 按项目选择时间桶并报告峰值与基线 | 比较刷屏速率 |
| bytes/s | 同一时桶的原始字节增量 | 评估I/O和rotation |
| category/level | error/warn/info/debug或项目分类占比 | 判断日志结构，不把级别当根因 |
| module/process | 域、进程、服务、VM占比 | 找主导来源 |
| PID/TID | caller/worker线程占比 | 定位循环线程 |
| tag | tag/logger占比 | 定位打印点 |
| fingerprint | 归一模板占比 | 合并动态字段后的重复模式 |
| peak window | 峰值时窗及触发前后速率 | 找放大开始与留存风险 |

所有占比同时保留绝对行数/字节数；只给百分比会隐藏样本规模。

### 2.2 时间桶与峰值

时间桶大小由正常报告率、问题持续时间和项目预算决定，不固化秒级门槛。至少输出：

- 正常窗基线分布；
- 异常开始前、最早分歧、峰值和衰减/持续阶段；
- 峰值lines/s与bytes/s；
- 峰值fingerprint、PID/TID、tag和模块贡献；
- 无法解析时间戳的行及其占比。

先看“谁占比最高”只是定位入口，不能替代producer调用链。

## 3. fingerprint归一与聚类

### 3.1 可归一的动态字段

在保留原始样本的同时，可按日志格式识别并替换：

- wall clock、monotonic、epoch和耗时；
- request/transaction/correlation ID、UUID、session generation；
- PID/TID、线程序号、对象实例；
- 内存地址、指针、动态handle；
- 持续递增计数、sequence或随机值；
- 已脱敏设备标识、临时文件序号。

### 3.2 不应盲目归一

以下字段可能决定根因，默认保留或分类归一：

- setting key、topic、API、状态名和错误类别；
- 当前项目定义的reason、enum或result code；
- caller角色、模块、请求方向；
- 由“正常→异常”变化的关键数值；
- 文件轮转序号、boot/session generation。

数值只有被确认是动态噪声后才归一。不要用一条宽泛正则把所有数字变成占位符。

### 3.3 fingerprint账本

| 字段 | 内容 |
|---|---|
| fingerprint ID | 稳定hash或模板编号 |
| normalized template | 脱敏归一后的模板 |
| count/bytes/share | 总量及占比 |
| first/last/peak | 首次、末次和峰值时间 |
| PID/TID/tag/module | 来源分布 |
| representative raw | 脱敏原始代表样本 |
| caller/transaction | 已关联的请求身份 |

每簇保留首条、峰值窗和末条代表样本，避免只保存最高频的一条。

## 4. producer、caller与provider边界

### 4.1 四种角色

```text
state/trigger owner
  → caller/request producer
  → provider/callee
  → logger/log pipeline
```

- **state/trigger owner**：产生状态变化或不一致。
- **caller/request producer**：反复发起query/update/bind/retry。
- **provider/callee**：被动接收请求并返回结果。
- **logger**：在caller、Binder、provider或存储层打印同一事务。

同一read/status在Framework、Provider、State三层各打印一次，可能只是一次调用的三倍日志放大，不代表三层各自存在循环。

### 4.2 追到首个producer

优先使用：

1. caller package/uid/pid/tid与进程start time；
2. request/transaction/correlation ID；
3. Binder、socket、IPC或API audit；
4. 调用栈、Perfetto/trace、方法入口与返回；
5. observer/callback注册者和触发者；
6. state write、notify、refresh、bind/update的同一事务链。

若provider只记录“被query”，且没有主动notify、callback、写入或自调度证据，它是callee，不是循环producer。

### 4.3 provider何时升级

只有证明provider自身执行以下动作，才提高其责任：

- 主动写回同一状态并触发新observer；
- 返回不稳定结果导致caller反复刷新；
- 重复notify或自调度query；
- 锁、事务或异常响应触发明确retry；
- 过度打印显著放大I/O或留存损失。

最后一项通常是aggravator责任，不等于业务loop的cause。

## 5. 正常异常对照与最早分歧

使用同版本、同采集配置、同触发动作和相近运行阶段的正常窗与异常窗。对齐共同锚点后比较：

| 维度 | 正常窗 | 异常窗 | 首个差异 |
|---|---|---|---|
| state/input | 状态变化及值 | 状态变化及值 | 谁先偏离 |
| caller rate | request/update/bind速率 | 对应速率 | 首次异常增速 |
| fingerprint | 模板和占比 | 模板和占比 | 新增或放大模板 |
| callback/retry | 次数与间隔 | 次数与间隔 | 首次反馈闭环 |
| CPU/I/O/queue | 正常预算 | 异常指标 | 传播何时开始 |
| retention | 正常覆盖时间 | 异常覆盖时间 | 证据何时丢失 |

从触发点向后找第一条状态、调用频率或fingerprint差异。后期最大的日志簇可能只是循环稳定后的放大器。

## 6. 匿名Settings放大链

**现象：** 一个时间/状态变化后，显示mode发生切换；持久化auto值与内存判断不一致。随后Slice/SystemUI进入refresh/update/rebind循环，同一setting key被大量读取。Settings API、Provider与State层分别打印同一read，形成多层放大；Camera等历史错误此前已存在。

**候选因果链：**

```text
time/state change
→ display mode/auto状态不一致
→ observer/refresh触发
→ Slice/SystemUI update/rebind
→ caller反复query同一setting
→ Provider被动响应
→ Settings/Provider/State多层打印
→ 日志量与留存压力上升
```

### 6.1 结论边界

- 直接request producer候选是Slice/SystemUI refresh/update路径。
- 状态不一致的产生模块是更早trigger/cause候选。
- Provider在没有主动notify、写回或自调度证据时是被调用方，不得定为循环根因。
- 多层每次各打印一行属于日志放大器；需用transaction ID计算“一次request→多少行日志”。
- 早已存在且未发生状态变化的Camera错误进入背景/排除项。

### 6.2 必补证据

- setting read/write的caller、transaction ID、PID/TID和调用栈；
- observer注册、notify、callback、refresh、bind/update链；
- 持久化状态、内存状态和状态机判断的每次变化；
- 正常窗同一触发下是否发生rebind；
- Provider是否主动产生下一次请求。

## 7. cause、aggravator与consequence

### 7.1 三槽模型

| 槽位 | 定义 | 示例 |
|---|---|---|
| cause | 维持反馈循环或首次触发重复请求 | 状态不一致、observer自反馈、无终止retry |
| aggravator | 放大调用、日志或资源消耗 | 多层重复打印、无debounce/backoff、过细debug日志 |
| consequence | 循环之后出现的用户/系统影响 | CPU/sys/iow升高、存储写满、queue/drop、证据覆盖 |

同一模块可承担多个槽位，但每个槽位需要独立证据。不能因某tag打印最多就把它同时写成cause和性能根因。

### 7.2 传播链

```text
request loop
→ log formatting/Binder/provider调用增多
→ log write与rotation/compression/upload增多
→ CPU/sys、I/O、storage、queue压力
→ drop/延迟/轮转加快
→ 首个异常证据被覆盖或业务受影响
```

每个箭头至少需要同窗计数、时间先后和机制一致；最好用控制实验验证。

## 8. 性能与存储传播证据

### 8.1 CPU与调度

需要：

- producer、provider、logger、log daemon或压缩线程的CPU/线程占用；
- user/sys拆分、per-CPU、调度延迟或run queue；
- 日志速率上升先于CPU变化；
- 降低循环请求后CPU同步回落的A/B。

只有日志多或单张top快照，不足以定性能根因。

### 8.2 I/O与storage

需要：

- bytes/s与实际块设备写入、await/util、fsync或flush；
- 分区余量、inode、只读/ENOSPC/配额事件；
- rotation、压缩和上传线程的I/O；
- 正常/异常窗对照。

高iow与日志风暴同窗仍只是相关；需证明日志写入是主要负载或通过单变量A/B收敛。

### 8.3 queue与drop

记录：

- logger/logd/kernel buffer/采集代理/上传队列深度；
- enqueue、dequeue、drop、overwrite、reject、retry计数；
- 目标证据fingerprint是否在drop或覆盖前后消失；
- reader跟不上还是writer超预算。

queue full或drop counter只有关联目标时窗和日志流时才升级。

## 9. retention与轮转连续性

### 9.1 留存预算

| 项目 | 检查内容 |
|---|---|
| rotation | 按size/time/boot何时切换、文件序号、原子性 |
| quota | 单流、单进程、总目录和分区quota |
| capacity | free bytes、inode、预留空间、只读/错误状态 |
| compression | 触发、积压、失败、压缩前后大小 |
| upload | 队列、带宽、ACK、retry、drop |
| buffer | 内存环形缓冲、overwrite和reader lag |
| drop counter | 各层drop、reject、overwrite计数 |

预算来自项目保留目标、正常峰值和故障复现需求，不设通用文件大小或时长。

### 9.2 首分钟证据被覆盖

“首分钟”表示故障最早阶段，不是固定时长门槛。检查：

1. 触发锚点是否仍在最早可用文件内；
2. 第一个保留文件的首条时间是否晚于触发；
3. rotation index是否缺号、被覆盖或上传失败；
4. 高速fingerprint何时开始占满留存预算；
5. 早期低频但关键的state/caller日志是否先丢失。

### 9.3 跨文件连续性

对相邻文件记录：

- 前文件末条与后文件首条时间；
- wall clock、monotonic、boot ID/session是否一致；
- 重复区、空洞、乱序及rotation marker；
- 压缩/上传后的文件映射；
- 时钟回拨或重启造成的合法不连续。

wall clock不连续不自动等于日志丢失；需要boot/monotonic和rotation证据共同判断。

## 10. callback与retry loop防护

### 10.1 常见循环

| 循环类型 | 典型链 | 应验证的防护 |
|---|---|---|
| callback自反馈 | write→notify→callback→write | value-change guard、re-entrancy、idempotency |
| refresh/rebind | state mismatch→refresh→bind→read→mismatch | 单一状态源、generation、debounce |
| retry无终止 | error→immediate retry→same error | backoff、retry budget、circuit breaker |
| 多owner互写 | A更新B→B更新A | ownership、version/CAS、来源标记 |
| stale cache | 旧generation覆盖新值→刷新 | generation/token、单调版本 |
| listener重复注册 | 每次refresh新增listener | unregister、dedupe、生命周期 |

### 10.2 机制定义

- **idempotency**：重复输入不会产生额外状态变化。
- **debounce**：短时间多次触发合并为一次稳定动作；窗口来自项目需求。
- **backoff**：失败重试间隔按项目策略增长或调度。
- **circuit breaker**：连续失败达到项目条件后停止下游压力并保留诊断状态。
- **re-entrancy guard**：同一事务未完成时不重复进入。

仅添加日志rate limit不能修复业务循环。仅添加debounce也不能掩盖应可靠处理的状态变化；用业务不变量和A/B验证。

## 11. 安全缓解与A/B

### 11.1 生产环境

- 不全局关闭日志、不清空现场、不删除轮转文件；
- 先保存原始快照、caller关联和关键fingerprint；
- 使用tag/process/fingerprint定向filter或采样；
- rate limit必须保留首条、状态变化、错误计数和抑制计数；
- 记录配置变更时间、owner、回滚方式和影响范围。

### 11.2 实验室可逆A/B

每次只改变一个变量：

- 关闭或修正目标callback/retry loop；
- 只增加idempotency或re-entrancy guard；
- 只增加debounce/backoff/circuit breaker；
- 只降低某层重复日志，不改变业务请求；
- 只扩大rotation/quota，不改变producer。

比较request次数、fingerprint速率、CPU/I/O、drop和留存时间。恢复原配置后确认现象是否回归；所有实验需可回滚。

## 12. 证据账本、排除项与交叉路由

### 12.1 证据等级

| 类型 | 示例 |
|---|---|
| 直接证据 | caller stack显示refresh循环反复query；transaction ID贯穿三层 |
| 强相关证据 | 状态不一致先出现，随后caller rate和fingerprint激增 |
| 反证 | Provider无notify/write/self-schedule，降低其作为producer的优先级 |
| 背景噪声 | 故障前长期存在且速率未变化的错误 |
| 缺失证据 | 无caller audit、无正常窗、最早文件已覆盖、无drop counter |

### 12.2 必列排除项

- 打印最多的tag不自动是循环producer。
- 被反复query的Provider不自动是主动发起者。
- 三层打印同一read/status不等于三个独立循环。
- 后期最大刷屏不自动是最早触发。
- 日志风暴同窗CPU/iow升高不等于传播已闭环。
- queue full/drop没有目标流关联时不定根因。
- rate limit后日志变少不等于业务循环已修复。
- 日志被覆盖不等于最初事件没有发生。

### 12.3 交叉路由

- 已证明CPU/sys/iow、调度或queue后果：组合 `cockpit-performance-jank-diagnosis`。
- 分区、inode、文件系统、rotation/compression/upload异常：交给storage/filesystem/logging owner；外接USB介质异常时组合 `usb-typec-storage-diagnosis`。
- 启动阶段日志风暴覆盖里程碑或造成ready延迟：组合 `cockpit-boot-hmi-startup-diagnosis`。
- 跨MCU/Yocto/Android状态抖动或消息重复触发：组合 `cross-domain-message-state-diagnosis`。
- crash、WDT、VM/Host重建或dump丢失：组合 `cockpit-stability-crash-reset-diagnosis`。

本专项定位producer、放大链和留存；交叉专项解释已证明的下游机制。

## 13. 责任矩阵

| 最早断点 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| 外部state持续抖动 | source/跨域状态owner | source sequence、状态边沿、正常对照 | Cross-domain |
| 内存/持久化状态不一致 | 状态模型/同步owner | read/write、generation、首个分歧 | Provider、App |
| caller callback/refresh loop | caller/App/SystemUI/Slice | stack、transaction、observer、request rate | Framework、Provider |
| Provider主动notify/write回环 | Provider/Framework | 主动动作、callback链、state变更 | Caller、状态owner |
| retry无backoff/circuit breaker | retry机制owner | 错误、重试、预算、终止条件 | 下游callee |
| 多层重复打印放大 | 各logger/模块owner | 每transaction行数、必要性、抑制计数 | Logging平台 |
| log pipeline queue/drop | log daemon/采集代理owner | queue、drop、reader/writer rate | Producer、Performance |
| rotation/quota/上传失效 | Logging/Storage owner | 配置、capacity、连续性、错误 | Filesystem、运维 |
| CPU/I/O后果 | Producer首责，Performance验证 | 调用/日志速率到资源指标传播 | Logger、Storage |
| 首个事件已被覆盖 | Retention配置owner与producer共同 | 覆盖时间、预算、增长源 | Logging、业务owner |

触发owner、循环修复owner、日志放大owner和留存owner可以不同。Provider日志多不等于Provider业务主责。

## 14. 补充日志与最小实验

### 14.1 必补日志

- 正常/异常同配置窗口的总量、速率、PID/TID/tag/fingerprint统计。
- caller package/uid/pid/tid、request/transaction ID、调用栈和audit。
- observer/callback注册、notify、refresh、bind/update、retry与返回码。
- 状态持久化值、内存值、generation和状态机判断。
- CPU/per-thread、sys/iow、块设备I/O、queue/drop与时间对齐。
- rotation/quota、free bytes/inode、压缩/上传队列、文件首末时间和boot ID。

输出前脱敏账号、设备标识、路径中的唯一标识、token和敏感业务值。

### 14.2 最小实验

1. 不改日志配置，先对同一触发采集正常/异常并找首个fingerprint分歧。
2. 在实验室只阻断目标caller loop，观察Provider query、fingerprint和资源指标是否同步下降。
3. 只对Provider日志做rate limit，保持业务请求不变；若request仍高，证明它是aggravator而非cause修复。
4. 分别只增加idempotency、re-entrancy、debounce或backoff，比较最小有效防护。
5. 只扩大retention预算，验证早期证据可保留但业务loop仍存在。
6. 恢复原配置确认现象可回归，并记录所有抑制/drop计数。

## 15. 输出模板与项目常量

```markdown
## 结论
- 首个producer/最早分歧：
- cause：
- aggravator：
- consequence：
- 置信度：

## 量化
| 窗口 | lines | bytes | duration | lines/s | bytes/s | peak |

## Top分布
| fingerprint | count/share | PID/TID/tag | first/last/peak | 代表样本 |

## 调用与循环链
| trigger/state | caller | transaction | provider | next callback/retry |

## 留存
| rotation/quota | capacity/inode | compression/upload | drop | 时间连续性 |

## 责任与下一步
| Owner | 补充日志/最小实验 | 预期判定 |
```

以下内容必须从当前项目正常基线、日志预算和运行环境获取：lines/s、bytes/s、占比、峰值、时间桶、rotation、quota、free space/inode、drop、retry、debounce、backoff、circuit-breaker、CPU/I/O与留存阈值。历史案例只用于生成假设，不复制常量或责任结论。
