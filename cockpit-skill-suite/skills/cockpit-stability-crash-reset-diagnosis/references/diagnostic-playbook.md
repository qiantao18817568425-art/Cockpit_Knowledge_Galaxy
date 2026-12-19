# 座舱崩溃与复位诊断 SOP

## 目录

- [1. 失效与重启层级](#1-失效与重启层级)
- [2. 连续性与启动类型](#2-连续性与启动类型)
- [3. 三槽证据账本](#3-三槽证据账本)
- [4. App、Framework 与进程级异常](#4-appframework-与进程级异常)
- [5. Android guest、kernel 与 DB/KE](#5-android-guestkernel-与-dbke)
- [6. VM、Hypervisor 与 TEE](#6-vmhypervisor-与-tee)
- [7. Host、Hardware WDT 与电源链](#7-hosthardware-wdt-与电源链)
- [8. Display、GPU、Camera 与 AVM 边界](#8-displaygpucamera-与-avm-边界)
- [9. 交叉路由](#9-交叉路由)
- [10. 证据、反证与排除项](#10-证据反证与排除项)
- [11. 责任矩阵](#11-责任矩阵)
- [12. 补充日志与最小实验](#12-补充日志与最小实验)
- [13. 匿名示例](#13-匿名示例)
- [14. 不得固化的案例常量](#14-不得固化的案例常量)

## 1. 失效与重启层级

从用户现象向下逐层确认“谁停止、谁仍连续、谁重新创建”。

| 层级 | 典型对象 | 直接证据 | 不等于 |
|---|---|---|---|
| L1 App process | Java/Native App、业务服务 | `FATAL EXCEPTION`、tombstone、signal、ANR、LMKD/OOM kill、PID 变化 | Framework 或系统重启 |
| L2 Framework | system_server、SystemUI、zygote、关键 native service | system_server death/restart、zygote 重建、Framework boot phase 重走 | guest kernel 或 VM 必然重启 |
| L3 Android guest/kernel | Android kernel 与完整 guest OS | guest boot ID/uptime 重置、bootloader/kernel 启动、panic/WDT/reboot | Host 或 SoC 必然复位 |
| L4 VM/hypervisor | VM instance、VMID、vCPU、虚拟设备 | VM terminate/destroy/create、hypervisor kill/reboot marker | App kill |
| L5 Host/Yocto/SOS | 宿主 OS、VM manager、Power Manager | Host boot ID/uptime 重置、Host boot sequence、全部 guest 生命周期变化 | MCU/PMIC 必然复位 |
| L6 SoC/AP | AP、BootROM/bootloader、SoC reset domain | 所有 AP OS 连续性中断、bootloader 重走、SoC reset reason | 冷启动或 MCU 复位必然发生 |
| L7 MCU/PMIC | MCU、PMIC、整车电源域 | MCU reset counter、PMIC POR/UVLO、rail 掉电、全域冷启 | 单纯软件 reboot |

SystemUI 崩溃可表现黑屏、状态栏消失或界面重载；system_server 崩溃可重建 Android Framework。两者都需连续性证据才能升级为 guest、VM 或 SoC 重启。

## 2. 连续性与启动类型

### 必填连续性表

| 域 | 身份与连续性 | 重建 marker | 原因字段 |
|---|---|---|---|
| App/服务 | PID、start time、service generation | ActivityManager/systemd/service restart | exit code、signal、watchdog |
| Android guest | boot ID、uptime/boottime、system_server PID | init/zygote/boot completed | boot reason、pstore/DB |
| VM | VMID、instance/generation、create/destroy | Kill/terminate/destroy/create | VMM reason、caller |
| Host/Yocto/SOS | boot ID、uptime、VM manager PID | Host kernel/systemd 启动 | Host reset/boot reason |
| SoC/AP | bootloader counter、reset registers | BootROM/LK/U-Boot 等当前项目 marker | SoC/WDT/reset reason |
| MCU/PMIC | MCU uptime/reset counter、rail | MCU boot、PMIC POR | MCU/PMIC reason |

### 类型判定

| 类型 | 应满足的组合 |
|---|---|
| 进程/服务重启 | 所在 OS boot ID 与 uptime 连续，仅 PID/服务实例变化 |
| Framework 重建 | guest 连续，system_server/zygote 等 Framework marker 重走 |
| VM 重建 | Host 连续，VM destroy/create，guest boot ID/uptime 重置 |
| AP/SoC reset | AP 上各 OS 连续性中断并重走 bootloader；MCU 可连续 |
| 冷启动 | 电源/PMIC 与相关域均重新开始，具备当前项目定义的冷启/POR 证据 |
| STR resume | boot ID 与系统实例保持连续，有 suspend entry、低功耗驻留和 resume 闭环，无 bootloader/reset 链 |

单个 `bootreason`、一段启动日志或服务 ready 不能独立完成类型判定。`power_loss` 不能冒充 STR resume，服务重启也不能冒充系统重启。

### 多轮串口的计数与归属

用早期引导和宿主计时重新开始划分轮次。把刷写后的主动软件复位标为分界，保留首段已在运行、末段串口中断等覆盖限制。每轮填一行。

| 运行轮次 | 本轮最早异常与位置 | 转储完成标记与文件可用性 | 下一轮记录的上次原因 | 能确认的重启范围 |
|---|---|---|---|---|
| 待填 | 直接现场或缺失 | 标记是否出现、文件是否可读 | 归属已核对或未知 | 已观察到的层级及缺口 |

- 先核实启动原因字段描述哪一轮。转储、复位执行和下一轮回报可能对应同一次异常。分别列出所属轮次，不能按标记条数相加。
- mini 转储完成标记只说明该步骤被记录，另核文件完整性和可用性。当冷复位记录紧随转储完成时，先按恢复动作处理。要判断供电诱因，另找异常前的电源轨、复位寄存器或 MCU 证据。VMM 喂狗消息的累计值不能换算为崩溃次数。
- 若串口停在 Oops 之后，保留故障结论，把后续是否复位列为未知。仅有转储线索时，保留故障类型和位置未知。

《MT8668_COM16反复KE_分析报告》E02 至 E15 中，五轮运行 A 至 E 的转储覆盖 A 至 D。直接 Oops 在 A、D、E，下一轮记录的 panic 回指 A、B、D。两组各有三条，只有 A、D 重合。

## 3. 三槽证据账本

每条日志只进入一个主槽；需要跨槽引用时写明传播机制。

| 槽位 | 问题 | 合格证据 |
|---|---|---|
| A 直接 kill/reset | 哪个机制真正结束对象生命周期 | fatal signal、panic/reset marker、VM destroy、HW_WDT、rail drop |
| B kill/reset 前诱因 | 什么可能触发 A | timeout、资源增长、TEE/driver/Camera 错误、电源状态变化 |
| C 销毁/重启后 cleanup | A 发生后哪些资源释放或重建 | device detach、CMDQ/Mali/GPU warning、service reconnect、queue flush |

因果规则：

1. 槽 B 必须早于槽 A，并证明能传播到 A，才升级为触发原因。
2. 槽 A 必须解释观察到的生命周期结束层级。
3. 槽 C 默认是后果；只有独立证据证明同类错误在 A 前已发生并触发 A，才另建前序事件。
4. 恢复或重启只说明故障可恢复，不自动等于根因。

## 4. App、Framework 与进程级异常

| 类型 | 直接证据 | 边界 |
|---|---|---|
| Java Exception/JE | 目标 process、`FATAL EXCEPTION`、异常栈和退出 | 仅证明进程级，除非进一步触发 system_server/VM 机制 |
| Native Exception/NE | tombstone、fatal signal、backtrace、process | SIGABRT 可由软件 watchdog 主动触发，不自动代表内存损坏 |
| ANR | ANR reason、blocked thread、binder/input/service timeout | ANR 是无响应证据，是否 kill/restart 需另证 |
| OOM/LMKD | allocation failure、memory growth、LMKD victim/kill | 被杀进程与内存增长源可能不同 |
| SystemUI/服务重启 | PID、service restart、UI 重载 | OS uptime 连续时不称系统重启 |
| system_server death | system_server crash/watchdog、Framework 重建 | guest 是否 reboot 仍看 boot ID/uptime |

反复应用崩溃可造成业务状态反复回默认值，看起来像整车信号抖动；先用 PID 与进程栈确认，不向下扩责到 MCU 或车辆信号。

## 5. Android guest、kernel 与 DB/KE

典型 kernel 直接证据包括 panic、Oops 后明确 reboot、hard lockup/watchdog、RCU stall/hung task 闭环到 reset，以及 pstore/ramoops/mrdump 中的致命栈。

边界规则：

- Oops 可能被内核继续运行；必须寻找 panic/reboot 或连续性中断。
- `Kernel API Dump`、Camera API dump、task dump 或状态 dump 只表示触发诊断转储，不等于 kernel panic。
- `mrdump none`、`exp_type` 无 dump 或无 Call trace 不单独证明“没有底层问题”；需与 Hardware Reboot/WDT 证据组合。
- 对任何 DB/KE、异常包、tombstone、panic dump 或 watchdog 包，先调用 `cockpit-db-ke-forensics`，严格执行其固定八步：manifest/metadata/integrity → class/type 与 dump availability → boot/VM/process identity → PC/LR/SP/fault status → matched-build symbols/backtrace → first fatal → preceding context → reset corroboration。本手册不另立简化读取顺序；稳定性侧只消费取证结果判定真实复位层级。
- reboot reason 和 WDT 位只按当前项目字典解释，并与 boot ID、reset register 和上层事件交叉验证。

若 Camera、VCP、mailbox、IRQ 或 buffer 异常位于 reset 前，先列诱因；只有同一对象的 timeout/reset 调用链最终进入 kernel fatal/reset，才升级为触发。

## 6. VM、Hypervisor 与 TEE

### VM 销毁签名

下列同一 VMID 的连续链是 VM 生命周期直接证据：

`KillAndWait → <VMID> terminated → <VMID> Destroyed → <guest reboot marker>/<VMID> → <VM create/guest boot>`

它证明 Android guest 所在 VM 被宿主结束并重建，不是 App kill。继续补齐：

- 谁调用 KillAndWait；
- reason code、超时对象和 watchdog owner；
- Host 是否连续；
- guest 是否先 panic/reboot，还是宿主先 kill；
- VM destroy 与下一次 create 的 instance/generation。

### TEE 证据升级

`unexpected answer from TEE` 紧邻 VM kill 时是高价值相关证据。以下组合提高 virtualization-TEE 优先级：

1. 同一 VM 生命周期中 TEE 异常早于 kill；
2. 多轮重复 `Create → TEE 异常 → Destroy`；
3. command/caller/timeout 可解释 VMM 为什么终止 VM。

缺少 service UUID、command ID、caller、请求/响应和 secure log 时，只写“TEE/虚拟化高优先级待验证”。TEE 告警也可能发生在 cleanup 或失败恢复路径。

## 7. Host、Hardware WDT 与电源链

### Hardware WDT 组合

以下证据组合优先判硬件 watchdog 直接拉复位：

- 异常包 class/type 为 `Hardware Reboot`；
- TFA 出现 `watch dog timeout`；
- RGU/HW_WDT 或当前平台等价复位标记；
- 无 process info；
- 无 panic、Oops、Call trace；
- mrdump none 或 exp_type 表示无标准 dump。

该组合不按 JE/NE，也不按有标准 kernel fatal 栈的典型 KE。继续追查 watchdog owner、最后喂狗、超时窗口与复位寄存器；dump 缺失可能是来不及落盘或取证链失败。

### ACC/IGN/Low2/backupBat 场景

当 ACC/IGN 下降、Low2/Standby、backupBat、VM stop/服务停止与 WDT 同窗：

1. 先区分有序电源切换与异常 watchdog；
2. 对齐 Host Power Manager、备电切换、VM heartbeat/stop/sleep-done；
3. 检查 rail 与 reset 是否提前变化；
4. 把 Camera/Sensor/SerDes/I2C/ESD 放入前序诱因槽，直到建立到 WDT 的传播链。

第一路由是 Host/Yocto/SOS Power、backup power 和 WDT 集成，不因日志属于某业务模块就直接定责该模块。

## 8. Display、GPU、Camera 与 AVM 边界

VM Destroy 后的 CMDQ、Mali、GPU、Display warning 通常来自 context teardown、fence 取消、设备解绑或资源已不存在，默认进入 cleanup 槽。

升级为 reset 前触发需要同时满足：

- 相同 GPU/display context 的异常在 VM kill 前出现；
- fence/command/watchdog 或 driver fatal 形成直接调用链；
- 时间基准、VMID 和资源 ID 一致；
- 排除 destroy 本身制造告警。

Camera/Sensor/SerDes/I2C/ESD 同理：频繁或更早出现只提高调查优先级，不替代 kernel、VM 或 Hardware WDT 的直接证据。AVM 无画面可能是 VM reset 后果，也可能是独立源/显示故障，按帧、layer 和 VM 时间线区分。

## 9. 交叉路由

| 可观察条件 | 稳定性侧保留问题 | 并行路由 |
|---|---|---|
| VM destroy/create、TEE 异常、VMM kill | 真实 VM 生命周期与 kill reason | virtualization-TEE |
| panic/Oops/tombstone/DB/KE dump | 哪一层 fatal、是否真正 reset | DB-KE |
| ACC/IGN、Low2、backupBat、rail/reset | 哪个电源事件先于连续性中断 | power |
| GPU/Display/AVM/Camera 异常 | 位于槽 B 还是槽 C，是否有传播链 | display/AVM |

交叉路由分别输出触发 owner、直接 kill/reset owner、cleanup owner；不让业务告警覆盖生命周期证据。

## 10. 证据、反证与排除项

| 观测 | 最多支持排除 | 仍不能排除 |
|---|---|---|
| 单 PID 变化、boot ID/uptime 连续 | 所在 OS 已整体重启 | 服务 watchdog、Framework 重建、反复 crash |
| system_server 重启、guest uptime 连续 | guest kernel reboot | Framework watchdog 或 zygote 重建 |
| VM destroy/create、Host 连续 | 单纯 App kill | guest 先 fatal、VMM/TEE/heartbeat 触发 |
| bootloader 重走、AP uptime 重置 | 单服务重启 | 软件 reboot、WDT、外部 reset、掉电 |
| `Kernel API Dump` | 仅确认有状态转储 | panic、hang、Camera 子系统卡死 |
| VM Destroy 后 GPU warning | 不能支持 GPU 先触发 | cleanup 或 kill 前独立 GPU hang |
| 无 panic/Oops/Call trace | 没有标准致命栈 | Hardware WDT、dump 丢失、来不及落盘 |
| Camera/I2C/ESD 在 reset 前 | 与故障同窗 | 它们触发 WDT/VM kill |
| reboot reason 单值 | 当前字段被记录 | 字段映射、真实层级和完整因果 |

排除必须覆盖完整故障窗，并对应同一 boot、VMID、process 和时间基准。使用直接、相关、背景、反证、缺失五类证据。

## 11. 责任矩阵

| 最早断点 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| JE/NE/ANR/OOM 导致单进程重启 | App/Native service | stack、PID、victim、资源增长 | Framework/内存 |
| system_server/Framework 重建 | Android Framework | watchdog/crash、blocked thread、guest 连续性 | App/BSP |
| guest kernel fatal/reset | Kernel/BSP/driver | pstore、panic/WDT、最后调用链 | DB/KE、硬件 |
| VMM KillAndWait/VM destroy | Hypervisor/VM manager | caller、reason、VM generation | Guest kernel、TEE |
| 重复 TEE 异常后 VM destroy | TEE/虚拟化集成 | UUID、command、caller、secure log | VMM、Guest |
| Hardware Reboot/HW_WDT | Host/WDT/SoC 平台 | last kick、owner、TFA、reset register | PMIC/MCU |
| ACC/IGN/backupBat 链先触发 | Host Power/备电集成 | 电源状态机、rail、VM stop/heartbeat | MCU/PMIC |
| kill 后 GPU/Display cleanup | 资源所属 BSP 负责清理健壮性 | destroy 前后 context/fence | VMM/Display |
| Camera/AVM 疑点未闭环 | 对应域只做验证 owner | 源帧、timeout、fatal 传播链 | Stability |

## 12. 补充日志与最小实验

### 通用日志

- 每个域的 boot ID、uptime/boottime、PID/start time、VMID/generation 和 bootloader/reset marker。
- Android：logcat、ANR、tombstone、LMKD/OOM、dropbox、AEE/DB、pstore/ramoops/mrdump。
- VM/Host：VMM/Hypervisor、KillAndWait caller/reason、VM heartbeat、create/destroy、Host boot ID。
- TEE：service UUID、command、请求/响应、caller、timeout、secure log。
- WDT/硬件：TFA、last kick、watchdog owner、RGU/SoC/MCU/PMIC reset registers 和当前字典。
- Power：ACC/IGN、Low2、backupBat、rail/reset、VM stop/sleep-done 及统一时间锚点。
- Display/AVM：kill 前后 GPU/CMDQ/fence/context、Camera/Sensor/SerDes、帧与 layer 状态。

### 最小区分实验

1. 在隔离环境分别受控重启单进程、system_server、Android VM，建立 PID、boot ID、uptime 和 VM marker 基准签名。
2. 对 VM 问题仅执行一次受控 VM restart，比较正常 destroy/create 与异常 KillAndWait/TEE 路径。
3. 对 cleanup 疑点执行正常 VM 销毁，观察是否稳定复现相同 GPU/Display warning；若能复现，提高后果判定置信度。
4. 对电源场景用相同 ACC/IGN/Low2 流程采集正常与异常样本，比较 backupBat、heartbeat、rail 和 last kick 的最早差异。
5. Hardware WDT 注入仅限获批实验环境；比较其异常包、TFA、dump availability 和 reset registers，不在量产环境主动触发。

## 13. 匿名示例

### 示例 A：Android VM 被销毁

**现象：** Host 依次打印 `KillAndWait`、VM terminated/destroyed、收到 VM reboot；重建时出现 WDT 类 boot reason。kill 前有 Camera 错误和 TEE 异常，destroy 后出现 CMDQ/Mali/GPU warning。

**判断：** 直接失效层是 Android VM，不是 App。TEE 紧邻 kill 属高优先级诱因；缺 service UUID、command 与 caller 时保持待验证。Camera 仅列前序疑点。destroy 后 GPU/Display 告警进入 cleanup 槽。补 VMM kill reason、Guest pstore/WDT、TEE secure log 和统一 VMID 时间线。

### 示例 B：Hardware WDT 直接复位

**现象：** 异常包标记 Hardware Reboot，TFA 有 watchdog timeout 和 HW_WDT；无 process info、panic/Oops/Call trace，且没有标准 mrdump。复位前出现 ACC/IGN、Low2、backupBat、VM stop，并夹杂 Camera/SerDes/I2C 告警。

**判断：** 直接机制偏硬件 watchdog 拉复位，不按 JE/NE 或典型 kernel panic 定性。第一责任入口为 Host Power/备电/WDT，补 last kick、owner、reset registers 和电源时间线。Camera/SerDes/I2C 仅为诱因候选，除非证明它们阻塞关键路径并导致喂狗失败。

## 14. 不得固化的案例常量

以下信息必须从当前项目、硬件变体和软件版本获取：

- VMID、VM generation、VMM reason、TEE UUID/command；
- boot/reboot/reset reason、WDT status、异常 class/type；
- RGU、SoC、MCU、PMIC 寄存器地址、位定义和清除语义；
- watchdog owner、timeout、heartbeat 与 last-kick 阈值；
- ACC/IGN、Low2、backupBat、电源枚举和状态值；
- mrdump/exp_type、DB/KE 类型及 dump availability 字段；
- GPU/CMDQ/Display context、Camera/Sensor/SerDes ID 与正常 cleanup 签名。

案例经验只用于生成假设；当前字段字典、代码、平台手册和同窗实测才可定义常量。
