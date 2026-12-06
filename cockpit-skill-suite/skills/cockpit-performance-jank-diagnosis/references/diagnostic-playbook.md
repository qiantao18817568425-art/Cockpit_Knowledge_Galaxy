# 座舱性能与卡顿诊断 SOP

## 目录

- [1. 数值语义闸门](#1-数值语义闸门)
- [2. 工具口径、归一化与采样](#2-工具口径归一化与采样)
- [3. Android 与 Yocto 平台分叉](#3-android-与-yocto-平台分叉)
- [4. 单进程受限与全局资源不足](#4-单进程受限与全局资源不足)
- [5. CPU、IO、内存、锁与调度](#5-cpuio内存锁与调度)
- [6. 端到端卡顿与帧链](#6-端到端卡顿与帧链)
- [7. 日志风暴与磁盘写入](#7-日志风暴与磁盘写入)
- [8. 交叉路由](#8-交叉路由)
- [9. 证据、反证与排除项](#9-证据反证与排除项)
- [10. 责任矩阵](#10-责任矩阵)
- [11. 补充日志与最小实验](#11-补充日志与最小实验)
- [12. 匿名示例](#12-匿名示例)
- [13. 不得固化的案例常量](#13-不得固化的案例常量)

## 1. 数值语义闸门

任何 `100M`、`200M`、`100%` 或裸数先填语义表。来源不明确时停止比较和定责。

| 值 | 必须补齐 | 可能语义 | 验证位置 |
|---|---|---|---|
| 100M/200M | 原始命令、字段名、文件、单位 | cgroup quota、CPU MHz、内存 MB、采样率或其他业务单位 | 命令帮助、配置、内核文件、字段字典 |
| CPU 100% | 工具、核数、进程或系统视角 | 单核满、系统归一到 100、`N×100%` 聚合 | top/mpstat/pidstat 版本与表头 |
| RES/PSS | KB/MB、进程、采样时刻 | 驻留内存、比例分摊内存 | top/smaps/dumpsys meminfo |
| cpu.max | quota 与 period 两个字段 | cgroup v2 CPU hard limit，`max` 表示无 hard quota | 当前 cgroup 文件 |
| cpu.cfs_quota_us | quota 与 period | cgroup v1 CPU hard limit | cpu.cfs_quota_us/period_us |
| CPU MHz | policy、cluster、current/max | 实际或报告频率 | cpufreq、工具字段定义 |

### 闸门问题

1. 该值来自哪条命令或哪个文件？
2. 字段原名、单位和采样周期是什么？
3. 是进程、线程、CPU、cluster、cgroup 还是整机？
4. 正常与异常是否使用同一工具和配置？
5. 值是配置上限、瞬时使用量、累计时间还是内存大小？

只有确认 `quota/period` 后才计算可用 CPU 核数；只有确认 MHz 字段后才讨论降频。top 的 100%/200% 是使用量时，不称为“分配量”。

## 2. 工具口径、归一化与采样

### CPU 总容量

先确认工具属于哪种口径：

- 系统 CPU 行总和固定为 100%；
- 系统或厂商工具总和为 `在线核数 × 100%`；
- 进程 `%CPU` 允许超过 100%，表示同时使用多个核；
- cgroup 视角只覆盖其允许 CPU 或 quota。

若已证明是 8 核 `N×100%` 口径，总容量为 800%。将各字段除以 800% 后报告整机占比。

### active busy 与等待

按工具定义分别计算：

- active executing：user + nice + sys + irq + sirq，以及工具明确属于执行态的字段；
- iowait：CPU 没有执行任务、等待 IO 的时间，单列；
- idle：空闲时间，单列；
- 其他字段按该工具定义单列，不强行并入 active。

不得只用 `总容量 - idle` 称为“CPU 正在忙”，因为该差值通常包含 iowait。load average 还可能包含不可中断睡眠任务，也不等于 CPU 百分比。

### 连续与成对采样

| 要求 | 合格方式 |
|---|---|
| 时间覆盖 | 包含稳定态、用户动作、首次卡顿、持续窗口和恢复 |
| 正常对照 | 同设备、版本、场景、负载、工具和采样周期 |
| 关联用户现象 | 用 input event、request、frame ID、PTS、vsync 或录像时间锚点 |
| 多尺度 | 短周期看尖峰，长周期看趋势、热降频和资源泄漏 |
| 采集开销 | 记录 tracing/logging 本身的 CPU、IO 和存储影响 |

单张 CPU 快照不能直接解释黑屏、卡顿或掉帧。整机有 idle 也不能排除单核、关键线程、cpuset 内的 CPU 或实时线程饥饿。

## 3. Android 与 Yocto 平台分叉

### Android

确认 process/thread、top-app/cpuset、调度优先级、Binder、Looper、GC、SurfaceFlinger、HWC 和 FrameTimeline。Activity 前后台策略只适用于有对应 Android 证据的进程。

### Yocto

一旦确认进程运行在 Yocto，转为以下证据：

- systemd unit、slice、启动命令和恢复/fallback 路径；
- `/proc/PID/cgroup` 与 cgroup v1/v2 实际层级；
- `CPUQuota`、`CPUWeight`、`cpu.max`、`cpu.cfs_quota_us/period_us`；
- cpuset、`Cpus_allowed_list`、CPU affinity；
- scheduler policy、priority、nice、实时预算；
- cpufreq、thermal、governor 和 power manager。

| 配置 | 含义边界 |
|---|---|
| CPUQuota/cpu.max/cfs_quota | hard quota 候选，需结合 period 计算 |
| CPUWeight/shares | 竞争时的相对权重，不是固定核数保证 |
| cpuset/AllowedCPUs | 可运行 CPU 范围，不代表这些 CPU 独占 |
| affinity/Cpus_allowed | 进程/线程约束，可能与 cgroup 叠加 |
| scheduler/nice | 调度优先级与策略，不等于 quota |

比较正常与异常进程是否由不同 unit、slice、恢复脚本或手工/fallback 路径拉起。相同可执行文件不保证进入相同 cgroup。

### MCU 边界

MCU 不直接配置某个 Yocto 进程的 CPUQuota。它可能通过 PowerStatus、DxMode、STR 或其他当前项目电源状态影响 Yocto power_manager，后者再调整 governor、cpufreq、cpuset 或 cgroup。责任链必须包含这个中间策略节点。

## 4. 单进程受限与全局资源不足

先做同窗横向比较：

| 现象 | 优先方向 | 关键证据 |
|---|---|---|
| 仅一个进程/线程低或慢 | unit/slice/cgroup、cpuset、scheduler、fallback 启动 | 正常/异常 PID 的配置与路径差异 |
| 同 cgroup 多进程同时受限 | 共享 quota/weight/cpuset | cgroup usage/throttle 与层级继承 |
| 所有进程和 cluster 都低 | thermal、cpufreq、governor、power state | 全局频率、温度、限频原因、PowerStatus |
| CPU正常但单业务慢 | 锁、Binder、IO、decoder、buffer/fence | thread state 与端到端阶段时延 |

`nr_throttled`、throttled time 或等价计数需要与用户卡顿窗口同步增长，才支持 quota 造成性能下降。配置不同但没有实际 throttle，只是相关证据。

## 5. CPU、IO、内存、锁与调度

### CPU 字段路由

| 观测 | 初步方向 | 下一步 |
|---|---|---|
| user 持续高 | 应用/算法/编码解码线程 | top -H、perf、线程栈、函数热点 |
| sys 持续高 | kernel、driver、系统调用、内存/网络/图形路径 | perf/ftrace、kworker、syscall、driver counter |
| iowait 持续高 | storage、日志、数据库、文件、buffer 等待 | iostat、pidstat -d、D 状态、块延迟 |
| irq/sirq 持续高 | 中断风暴、网络/存储/设备 IRQ | per-IRQ 增量、处理时长、设备映射 |
| 单核满、整机有 idle | 串行热点、affinity/cpuset、关键线程 | per-CPU、Cpus_allowed、runqueue、迁移 |

irq/sirq 很低时可降低中断风暴优先级，但只覆盖该采样窗口。sys 或 iow 的“高”由正常基线、持续时间和用户时延目标决定，不固化跨平台阈值。

### 内存与 GC

持续比较 PSS/RSS、Java/native heap、GC pause、allocation rate、page fault、reclaim、swap 和 OOM pressure。内存增长与卡顿需通过 GC、reclaim、swap 或分配失败的传播链闭环。

### 锁、Binder 与调度

检查主线程状态、Binder transaction、binder 线程池、锁持有者/等待者、futex、D 状态、runqueue、sched wakeup-to-run 延迟和优先级反转。CPU 总占用低时，线程仍可能长时间不可运行或等待锁。

### buffer 与 IO

记录队列深度、enqueue/dequeue、frame age、decoder/GOP buffer、fence、write/fsync、文件压缩和存储延迟。buffer 不足后主动丢帧是直接机制候选，但必须证明计数、目标流和用户掉帧窗口一致。

## 6. 端到端卡顿与帧链

固定主链：

`input/车辆请求 → 业务主线程 → Binder/IPC → service/DB/IO → decoder/算法 → buffer/fence → GPU/render → SurfaceFlinger/Weston → HWC/DRM → display/vblank`

| 阶段 | 成功里程碑 | 常见断点 |
|---|---|---|
| Input/request | 事件到达目标进程 | input queue、窗口、跨域转发延迟 |
| 主线程 | 开始并完成目标任务 | Looper 堵塞、GC、同步调用、锁 |
| Binder/IPC | transaction 发出并返回 | binder pool 耗尽、服务慢、跨域队列 |
| DB/IO | read/write 完成 | iowait、fsync、数据库锁、文件加载 |
| Decoder/算法 | frame/sequence 前进 | CPU/DSP、buffer 不足、主动丢帧 |
| GPU/render | render submit/fence 完成 | GPU 排队、shader、内存、fence timeout |
| SF/Weston/HWC | present/commit 完成 | 合成慢、HWC validate/present、plane 竞争 |
| Display | vblank/frame done | DRM、时序、物理链或屏端 |

用同一 transaction/frame ID 或时间锚点计算相邻阶段时延。SurfaceFlinger 掉帧后继续区分应用未按时提交、合成超时、HWC/DRM 慢或显示链异常。

黑屏可由内容、display 或稳定性故障造成。只有证明性能指标先恶化并阻断帧链，才把性能作为直接原因。

## 7. 日志风暴与磁盘写入

日志与性能存在双向因果：

1. 高频打印、重复错误、压缩、落盘和 fsync 可能增加 user/sys、iowait、存储队列并覆盖关键日志；
2. 底层故障、重试或超时也可能先制造日志风暴，日志只是加剧项或后果。

采集日志行数/秒、字节/秒、producer 线程 CPU、压缩线程、写入延迟、块设备 util/await 与丢日志计数。先定位最早重复错误，再判断它是否驱动资源恶化。

最小 A/B 仅在测试环境降低目标日志级别或重定向同一日志流；保持业务负载不变，并预先保存足够证据。性能恢复支持日志加剧假设，但不自动证明最初业务错误来自日志系统。

## 8. 交叉路由

| 可观察条件 | 性能侧保留问题 | 并行路由 |
|---|---|---|
| 上游 frame 正常，SF/HWC/DRM 后变慢或黑屏 | 最后一个按时完成的帧节点 | display |
| 仅 AVM 源、decoder、算法或四摄 buffer 异常 | 最早变慢的 AVM frame 节点 | AVM |
| 日志率、压缩和 IO 先于卡顿上升 | 哪个 producer/写入阶段造成压力 | log-storm |
| PowerStatus/DxMode/STR、降频或复位先发生 | 性能策略何时改变或帧链何时中断 | power/stability |

交叉路由分别输出触发 owner 与性能直接修复 owner，不以最后一个高指标定责。

## 9. 证据、反证与排除项

| 观测 | 最多支持排除 | 仍不能排除 |
|---|---|---|
| 8 核聚合中仍有明显 idle | 整机所有核持续打满 | 单核、关键线程、cpuset、锁、IO、GPU |
| iowait 高 | CPU 正在执行计算负载很高 | storage/log/buffer 等等待来源 |
| irq/sirq 低 | 该窗口中断风暴置信度下降 | 窗口外尖峰、单 IRQ 长处理 |
| CPU/内存正常 | 通用资源耗尽置信度下降 | Binder、锁、fence、decoder、display |
| 配置显示低 quota | 存在配置差异 | 实际发生 throttle 并导致卡顿 |
| SF 有 dropped frame | 显示帧错过截止时间 | 应用、GPU、HWC 或 display 中哪一层 |
| 日志很多 | 日志与问题同窗 | 日志是原因、加剧项还是后果 |
| 单张 top 正常 | 该瞬间无明显聚合异常 | 瞬时尖峰、趋势和端到端延迟 |

排除必须覆盖同一用户现象、进程/线程、frame 和采样窗口。证据分为直接、相关、背景、反证、缺失。

## 10. 责任矩阵

| 最早瓶颈 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| App 主线程/user 热点 | 应用/算法 | thread、trace、函数热点、frame deadline | Framework |
| Android cpuset/策略错误 | Android Framework/资源策略 | process state、cpuset、配置变化 | App/BSP |
| Yocto unit/cgroup/fallback 差异 | Yocto systemd/服务集成 | unit、slice、cgroup、启动路径、throttle | 业务服务 |
| 全局 thermal/cpufreq 限制 | Thermal/cpufreq/Power BSP | 温度、freq、governor、PowerStatus | MCU/Power Manager |
| 高 sys/driver 路径 | Kernel/BSP/driver | perf/ftrace、kworker、调用链 | 业务域 |
| 高 iow/storage/log | Storage/日志/数据服务 | iostat、D 状态、producer、write/fsync | 应用/BSP |
| Binder/锁/调度延迟 | Framework/服务/调度 | transaction、持锁者、sched latency | 调用方 |
| Decoder/buffer 主动丢帧 | 视频/AVM/decoder | frame、queue、drop reason、容量 | 性能/显示 |
| GPU/SF/HWC/display 慢 | Graphics/Display | FrameTimeline、fence、present、vblank | App/GPU BSP |
| 日志风暴闭环到卡顿 | 日志 producer/平台日志 | 日志率、CPU/IO 传播和 A/B | 原始故障 owner |

## 11. 补充日志与最小实验

### 连续采集

- `top -H`、per-CPU/mpstat、pidstat、线程名、CPU affinity 和 scheduler。
- cpufreq current/max、cluster、thermal、governor、throttle reason。
- CPU/IO/memory PSI、load/runqueue、schedstat、Perfetto/ftrace sched。
- iostat -x、pidstat -d、D 状态、块延迟、fsync、数据库和日志写入。
- PSS/RSS、heap、GC、page fault、reclaim、swap 和内存增长趋势。
- Binder、锁、IPC queue、decoder/frame、buffer/fence、GPU、SF/Weston、HWC/DRM、vblank。
- systemd unit/slice、cgroup v1/v2、cpu.max/cfs_quota、CPUWeight、cpuset、Cpus_allowed。
- PowerStatus、DxMode、STR 与 power_manager/governor/cgroup 状态转移。

### 最小实验

1. 先重复同一用户动作，正常/异常使用相同采集配置，确认最早阶段时延差异。
2. 对单进程限制，只改变 unit/cgroup 或使用已批准的同配置启动路径，观察 throttle 与时延；不同时改变频率和业务负载。
3. 对全局低性能，固定业务后只改变可控 power/governor 条件，比较所有进程、频率和帧时间。
4. 对 IO/日志，只在测试环境降低单一日志源或隔离写入，保持计算与输入一致。
5. 对帧链注入可识别 test frame/request，按 input、decoder、buffer、present、vblank 逐段测时。

## 12. 匿名示例

### 示例 A：8 核平台的 800% 快照

**现象：** 已确认工具总容量为 800%，快照为 user 250%、sys 180%、iow 110%、idle 260%，irq/sirq 很低；用户认为 CPU 打满导致黑屏。

**判断：** user、sys、iow、idle 分别占总容量 31.25%、22.5%、13.75%、32.5%。执行态 busy 约为 user+sys，即 53.75%；iowait 单列。该快照不支持整机 CPU 打满，但 sys 和 IO 等待值得连续调查；低 irq/sirq 降低该窗口中断风暴优先级。单张快照不能解释黑屏，补 per-CPU、top -H、freq/thermal、PSI、iostat、Perfetto 与显示帧链。

### 示例 B：Yocto 进程从 200M 变为 100M

**现象：** 用户称某 Yocto 进程“CPU 从 200M 降到 100M”。

**判断：** 未取得原始字段和单位前不分析。若确认是 cgroup quota，则比较正常/异常 PID 的 unit、slice、cpu.max 或 cfs_quota/period、CPUWeight、cpuset、Cpus_allowed 和启动路径。仅该进程变化时优先查 fallback/recovery 拉起配置；所有进程和频率都下降时转查 thermal/cpufreq/power。MCU 只作为 PowerStatus/DxMode/STR 的上游信号域，不能写成直接给进程分配 CPU。

## 13. 不得固化的案例常量

以下信息必须从当前项目、工具、硬件和版本获取：

- top 总口径、在线核数、字段定义和采样周期；
- 100M/200M 的单位与来源；
- cpu.max/cfs_quota period、CPUWeight、cpuset 和 systemd 属性；
- CPU cluster、频率、thermal、governor 与 PowerStatus 数值；
- sys、iow、irq、PSI、IO、FPS、jank、timeout 和 buffer 阈值；
- Android/Yocto 进程归属、启动路径、cgroup 层级和 scheduler；
- frame、fence、display、AVM source 与日志率的正常基线。

案例经验只用于生成假设；当前命令输出、配置、字段字典、代码和正常/异常成对数据才可定义常量。
