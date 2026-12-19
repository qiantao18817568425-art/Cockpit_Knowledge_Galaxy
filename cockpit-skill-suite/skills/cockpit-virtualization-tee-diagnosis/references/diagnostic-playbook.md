# 座舱虚拟化与 TEE 诊断 SOP

## 目录

- [1. 与稳定性诊断的边界](#1-与稳定性诊断的边界)
- [2. 强制关联表与时间基准](#2-强制关联表与时间基准)
- [3. virtqueue 端到端闭环](#3-virtqueue-端到端闭环)
- [4. virtio_gpu、fence 与 watchdog 链](#4-virtio_gpufence-与-watchdog-链)
- [5. VM kill、destroy 与 recreate](#5-vm-killdestroy-与-recreate)
- [6. TEE 异常分类](#6-tee-异常分类)
- [7. Cleanup 与取证缺口](#7-cleanup-与取证缺口)
- [8. 共享物理设备比较](#8-共享物理设备比较)
- [9. 安全与隐私](#9-安全与隐私)
- [10. 交叉路由](#10-交叉路由)
- [11. 证据、反证与排除项](#11-证据反证与排除项)
- [12. 责任矩阵](#12-责任矩阵)
- [13. 补充日志与最小实验](#13-补充日志与最小实验)
- [14. 匿名示例](#14-匿名示例)
- [15. 不得固化的案例常量](#15-不得固化的案例常量)

## 1. 与稳定性诊断的边界

稳定性诊断先回答 App process、Android guest、VM、Host、SoC 中哪一层停止并重新开始。本专项在已确认 VM/Guest 或虚拟设备边界后，深入以下链路：

`Guest frontend → virtqueue/transport → Host backend/VMM → physical device/driver`

以及：

`Guest/Host caller → TEE transport → secure service → response/result`

| 现象 | 首要入口 | 本专项保留的问题 |
|---|---|---|
| 单 App JE/NE/ANR，VM 连续 | stability/App | 仅当 crash 栈闭环到虚拟设备或 TEE 调用时进入 |
| Guest panic/WDT、Host 连续 | stability/DB-KE | 哪个虚拟事务先失效，VMM 是否仅执行恢复 |
| VMM KillAndWait、VM destroy/create | stability/VM | kill 原因、事务断点、TEE 或 backend 状态 |
| Host/SoC reset | stability/power | VM/TEE 是触发、受害者还是 cleanup |
| 源帧正常但虚拟 GPU/display 无输出 | display/AVM | virtio surface/context/fence 的最早断点 |

本专项不使用“VM 重启了”替代触发分析，也不使用“某设备名字出现在日志中”替代事务闭环。

## 2. 强制关联表与时间基准

每个案件先填表。未知项写 Unknown，不按日志顺序猜映射。

| 维度 | 必须记录 | 目的 |
|---|---|---|
| VM 身份 | VMID、instance/generation、create/destroy 序号 | 防止混合两轮 VM |
| Guest 连续性 | boot ID、uptime/boottime、kernel boot marker | 区分 Guest 先重启或被 Host kill |
| Host 连续性 | Host boot ID、uptime、VMM PID/generation | 区分 VM 重建与 Host reset |
| 执行线程 | Guest vCPU/TID、frontend thread、backend/VMM thread | 关联卡住线程与调度状态 |
| 虚拟设备 | device type、device instance、queue name/index | 区分 GPU、block、net 与多队列 |
| 事务 | request、descriptor chain、avail/used index、fence/job ID | 逐段追踪同一事务 |
| TEE | service UUID、command、caller、transaction ID、response class | 区分 transport 与 service |
| 时间 | Guest/Host monotonic/boottime、共同 kick/IRQ/kill 锚点 | 建立可信先后 |

报告中使用脱敏 UUID/command/caller 别名。原始映射只留在获批安全环境，不复制 secure payload。

Android、Host、secure world 时钟未同步时，用同一 request、virtqueue kick、interrupt injection、KillAndWait 或电源事件做共同锚点；没有共同锚点时保留各域局部顺序。

## 3. virtqueue 端到端闭环

### 标准里程碑

| 阶段 | 成功证据 | 首个缺失时的初步边界 |
|---|---|---|
| Guest frontend submit | command/request 创建，descriptor chain 有效 | Guest driver、调用方、内存/参数 |
| avail ring publish | avail index 增长，descriptor 可见 | frontend ring 管理、memory ordering |
| virtqueue kick/notify | notify 发送、transport doorbell 更新 | transport notify、event suppression |
| Host backend dequeue | 同一 queue/request 被取出 | VMM/backend thread、queue mapping、调度 |
| physical submit | job 进入 physical driver/device scheduler | backend 到物理驱动、context、依赖 |
| physical job/fence complete | firmware/driver 完成同一 job/fence | physical device、driver、前置 dependency |
| backend complete | status 写回、used ring index 增长 | backend completion、映射、memory ordering |
| interrupt injection | MSI/IRQ/virtual interrupt 送入目标 VM/vCPU | interrupt transport、mask、VMM |
| Guest callback | ISR/poll/worker 消费 used entry，唤醒 waiter | Guest interrupt、frontend callback、锁 |

仅有 Guest submit 不证明 Host 收到；仅有 physical complete 不证明 used ring 和 Guest callback 完成。每段至少使用同一 request/descriptor/fence ID 或可验证映射。

### 常见组合

| 观测组合 | 初步方向 |
|---|---|
| submit 有，avail index 不增 | frontend/descriptor/ring |
| avail 增，Host 无 dequeue | kick/transport/backend 调度或 queue 映射 |
| Host dequeue 有，physical job 未提交 | backend/physical driver 接口或 context |
| physical submit 有，fence 不完成 | physical job、dependency、firmware/driver |
| physical complete 有，used ring 不增 | backend completion/used ring |
| used ring 增，Guest 无 callback | virtual IRQ、mask、vCPU 调度、frontend |
| queue full 后节点保留并重试 | 检查重试是否有界、是否阻塞新事务、是否最终 dequeue |

queue full、write failed 或重试默认是相关证据。只有证明目标事务因此未进入下一阶段并触发用户故障，才升级为直接原因。

## 4. virtio_gpu、fence 与 watchdog 链

可闭环的用户故障链示例：

`virtio_gpu command/fence 不完成 → gpu_server 等待超时 → software watchdog 调用 abort → SIGABRT → VMM KillAndWait → VM destroy/recreate`

该链中：

- fence timeout 是最早已知的无进展节点；
- watchdog/abort 是检测与故障升级机制；
- KillAndWait/destroy/recreate 是直接终止与恢复策略；
- queue、backend、physical GPU/device 中哪一段先失败仍需逐段定位。

CPU/内存正常可降低通用资源耗尽优先级，但不能排除单 backend thread 未调度、锁死、单 queue/context 或 physical dependency 卡住。

物理 GPU 责任至少需要 physical job/fence、firmware/driver hang 或共享消费者同步异常。只有 Guest 侧 fence timeout 时，不把“GPU”名称直接解释为物理芯片故障。

## 5. VM kill、destroy 与 recreate

### 直接生命周期证据

同一 VMID/generation 出现以下链时，可确认 VM 被 Host 结束：

`KillAndWait → <VMID> terminated → <VMID> Destroyed → <guest reboot marker>/<VMID> → new generation create`

它不是 App kill。继续区分两类先后：

| 类型 | 关键顺序 | 所需证据 |
|---|---|---|
| Guest 先 fatal | Guest panic/WDT/abort 或 heartbeat 消失早于 Host kill | Guest pstore、last log、Host reaction reason |
| Host/VMM 先 kill | Host policy、TEE/backend timeout 或外部命令早于 Guest fatal | kill caller/reason、VMM timeline、Guest 无先行 fatal |

墙上时间不可信时，用 request、heartbeat、virtual interrupt、kill caller 和 generation 对齐。Guest 日志突然终止本身不能区分 Guest crash 与 Host 强杀。

VMM 的 restart policy 可能工作正常，只是在恢复上游故障。修复分别覆盖最初触发、kill/destroy 健壮性和 recreate 后资源重绑。

## 6. TEE 异常分类

`unexpected answer from TEE` 先归入以下一个待验证分支：

| 类别 | 定义 | 必需证据 |
|---|---|---|
| transport | request/response 未正确跨越 normal/secure world | transport queue、doorbell/IRQ、transaction ID |
| timeout | request 已到达但定义窗口内无 response | submit/receive 时间、timeout owner、secure service state |
| protocol/version | response 格式、command、版本或状态机不符合 caller 预期 | 双端版本、command、response class、解析错误 |
| service error | secure service 返回当前字典定义的业务/系统错误 | 脱敏 UUID、command、result code、service log |
| cleanup/stale response | VM/service 已 teardown，迟到 response 或旧 handle 被消费 | generation、teardown 时间、transaction 生命周期 |

重复出现 `Create → TEE 异常 → Destroy`，且同一脱敏 service/command 早于 kill，可提高 TEE/虚拟化优先级。缺 UUID、command、caller、response class/result 时只写“高优先级待验证”。

结果码必须查当前项目字典。不要从数值大小、正负号或其他项目枚举猜语义。

## 7. Cleanup 与取证缺口

VM Destroy 后常见后果包括：

- GPU/CMDQ/Display context missing；
- fence 被取消、queue flush、device detach；
- Host backend 释放映射失败或迟到回调；
- service reconnect、video/renderer init/deinit；
- dump、register 或取证服务因对象已消失而失败。

这些默认进入 cleanup 槽。要升级为触发，必须证明同一 context/queue 的异常在 destroy 前已出现并传播到 kill。

secure log 缺失、取证服务启动失败、dump/register capture failed 只说明证据不完整。分别记录失败阶段、errno/result、权限和对象生命周期，不把取证失败写成 VM 或 TEE 根因。

## 8. 共享物理设备比较

共享 GPU、display、block、network 或其他 physical device 时，建立消费者矩阵：

| 消费者 | queue/context | 同窗 request/fence | 是否超时 | 是否受 reset 影响 |
|---|---|---|---|---|
| 目标 VM | 待取证 | 待取证 | 待取证 | 待取证 |
| 其他 VM | 待取证 | 待取证 | 待取证 | 待取证 |
| Host 本地消费者 | 待取证 | 待取证 | 待取证 | 待取证 |

判断规则：

- 多个独立消费者同时停在 physical submit/complete，提高公共 device/driver/firmware 优先级；
- 仅目标 queue/context 异常，提高 frontend、transport、backend mapping 或 context 专属依赖优先级；
- 其他消费者正常降低 device-wide 故障置信度，但不能排除硬件 context/partition 局部问题；
- device reset 影响所有消费者是恢复覆盖范围，不自动证明最初由物理设备触发。

## 9. 安全与隐私

诊断输出只保留定位所需的最小元数据：

- 使用脱敏或哈希后的 service UUID、caller、request/transaction ID；
- 记录 command 类别、长度、response class 和当前字典结果码；
- 不复制 secure payload、key、token、证书、明文凭据或受保护内存；
- 不在普通日志中开启未经批准的 secure-world 全量 dump；
- 报告说明脱敏方法与安全映射的保管位置，不嵌入映射表。

需要安全域原始内容时，转交有权限的 TEE owner 在受控环境内验证，只返回脱敏结论。

## 10. 交叉路由

| 可观察条件 | 本专项保留问题 | 并行路由 |
|---|---|---|
| App/Guest/VM/Host/SoC 层级仍未知 | virtio/TEE 是否只是伴随日志 | stability |
| Guest panic、WDT、DB/KE、pstore fatal | 哪个虚拟事务位于 fatal 前 | DB/KE |
| source/buffer 已有，layer/fence/display 不可见 | virtio context/fence 与 surface 绑定 | display/AVM |
| suspend/resume、power state、CPU 调度先于 queue/TEE timeout | transport/backend 是否未恢复或未调度 | power/performance |

交叉路由分别输出最初触发 owner、虚拟化直接断点、VMM 恢复 owner 和业务可见后果。

## 11. 证据、反证与排除项

| 观测 | 最多支持排除 | 仍不能排除 |
|---|---|---|
| Guest submit 成功 | 调用方完全未发请求 | avail/kick/backend/physical/complete 失败 |
| Host dequeue 成功 | transport 前半段完全未通 | physical job、backend complete、Guest IRQ |
| physical fence 完成 | physical job 永久未完成 | used ring、interrupt、Guest callback |
| VM destroy/create | 单纯 App restart | Guest 先 fatal、Host policy、TEE/backend trigger |
| TEE unexpected answer | caller 收到异常 response | transport、版本、service、cleanup 中哪类 |
| 其他 VM/Host 正常 | device-wide 全局故障置信度下降 | 单 context/partition/queue 问题 |
| Destroy 后 GPU/context warning | 不支持其单独作为前序触发 | cleanup 或 destroy 前独立故障 |
| secure log/dump 缺失 | 当前证据不可用 | TEE、VMM 或 device 是否异常 |
| restart 后恢复 | 永久不可恢复故障置信度下降 | 状态残留、竞态、间歇后端/硬件 |

排除必须对应同一 VM generation、device/queue、request/fence、TEE transaction 和可信时间窗。

## 12. 责任矩阵

| 最早断点 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| frontend submit/descriptor/avail 异常 | Guest virtio driver/调用方 | request、descriptor、ring index、thread | Guest kernel |
| kick/virtual IRQ/transport 异常 | Hypervisor/virtio transport | notify、doorbell、interrupt、vCPU | Guest/Backend |
| Host 未 dequeue 或未 complete | Host backend/VMM | queue mapping、backend thread、used ring | Performance |
| physical job/fence 未完成 | Physical driver/device/firmware | job、context、dependency、共享消费者 | Backend/BSP |
| watchdog/abort 终止关键服务 | Guest service/恢复策略 | waiter stack、timeout、abort caller | Backend/VMM |
| KillAndWait/destroy/recreate | VMM/VM manager 恢复策略 | kill caller/reason、generation | Guest/TEE |
| TEE transport/protocol/timeout | TEE transport/集成 | 脱敏 UUID/command、双端版本、事务 | VMM/Service |
| secure service 返回错误 | 对应 secure service | 当前字典 result、service 状态 | Caller/TEE |
| destroy 后 cleanup 不健壮 | 资源所属 backend/GPU/Display | teardown 顺序、迟到 callback | VMM |
| secure log/dump 取证失败 | 取证基础设施 | capture 阶段、权限、对象生命周期 | TEE/VMM |

## 13. 补充日志与最小实验

### 补充日志

- VMID/generation、Guest/Host boot ID/uptime、VMM PID、create/destroy/kill reason。
- Guest frontend request、descriptor、avail/used index、kick、ISR/callback、waiter stack。
- Host backend queue mapping、dequeue/complete、backend thread sched/lock、interrupt injection。
- Physical driver/device job、context、fence、dependency、firmware/MMU/reset 与共享消费者。
- TEE 脱敏 UUID/command/caller、transaction、submit/response 时间、response class/result 和双端版本。
- Guest pstore/DB/KE、Host VMM、power state、CPU/IO/PSI，与统一事件锚点。
- cleanup 前后 context/fence/queue、取证失败阶段和错误结果；不采集 secure payload。

### 最小实验

1. 在隔离环境对同一 queue 发送已批准的可识别 test request，逐段记录 submit、kick、dequeue、physical complete、used、IRQ、callback。
2. 保持 workload 不变，比较目标 VM、其他 VM 和 Host 同一 physical device 的 job/fence，区分全局与单 context。
3. 执行正常受控 VM destroy/create，建立 cleanup warning 基准；比较异常 destroy 是否多出前序无进展节点。
4. 对 TEE 使用获批的非敏感 test transaction，分别验证 transport、版本协商和 service response；只保存脱敏元数据。
5. 对 power/performance 疑点固定事务，比较 suspend/resume 或 backend thread 调度前后；每次只改变一个条件。

## 14. 匿名示例

### 示例 A：virtio_gpu fence timeout 后 VM 重建

**现象：** 某 Guest 的 gpu service 报 virtio_gpu command 卡住和 fence timeout，software watchdog 随后 abort；Host 执行 KillAndWait 并 destroy/recreate 该 VM。同窗 CPU/内存正常，video service 反复 init/deinit，取证服务启动失败。

**判断：** 用户故障链为 fence 无进展→watchdog/abort→VMM kill→VM 重建。最早已知断点是 fence completion 缺失；尚不能区分 queue、backend 或 physical device。video service 先列背景/伴随状态，取证服务失败列证据缺口。补同一 fence 的 avail/kick、Host dequeue、physical job、used ring、IRQ/callback，并比较其他消费者。

### 示例 B：TEE 异常伴随 Create/Destroy 循环

**现象：** 多轮 VM create 后紧邻出现 `unexpected answer from TEE`，随后 VM destroy；现有日志没有 service UUID、command、caller、response class，也没有可用 secure log。

**判断：** 重复模式提高 TEE/虚拟化优先级，但不足以写 TEE 为最终根因。分支保持 transport、timeout、protocol/version、service error 与 cleanup。secure log 缺失是证据缺口。补脱敏 transaction 元数据、双端版本、kill caller/reason，并确认 TEE 异常是否始终早于 destroy。

## 15. 不得固化的案例常量

以下信息必须从当前项目、虚拟化版本和安全字典获取：

- VMID、instance/generation、vCPU/thread 与 device/queue 映射；
- descriptor layout、ring size、kick/IRQ 机制和 queue timeout；
- request、job、fence、context、firmware/reset 字段；
- TEE service UUID、command、protocol version、response/result code；
- VMM KillAndWait reason、watchdog threshold 和 restart policy；
- secure log 权限、脱敏规则、capture 能力和 retention；
- shared physical device 的 consumer/partition/context 拓扑。

案例经验只用于生成假设；当前代码、配置、字段字典、平台手册和同窗事务证据才可定义常量。
