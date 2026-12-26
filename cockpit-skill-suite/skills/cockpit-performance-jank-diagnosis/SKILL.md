---
name: cockpit-performance-jank-diagnosis
description: Use when cockpit systems show jank, lag, dropped frames, slow startup, delayed input, CPU quota or frequency anomalies, high sys, iowait or irq, Yocto cgroup limits, buffer or lock stalls, log storms, or unclear performance-related black screens.
---

# 座舱性能与卡顿诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先确认数值是什么、工具如何计数、平台在哪里，再解释性能。用连续数据把用户现象关联到端到端链上的最早变慢点；单张 CPU 快照、单个高值或单个告警不能直接解释黑屏或卡顿。

## 必读参考

处理每个案件前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含数值语义闸门、CPU 归一化、Android/Yocto 分叉、cgroup、端到端帧链、日志风暴、责任矩阵、最小实验和匿名示例。

## 强制流程

1. **通过语义闸门**：对 `100M/200M` 等值先确认来源、字段、单位和采集命令，区分 `cpu.cfs_quota_us/cpu.max` quota、CPU MHz、top CPU%、RES/PSS 内存及其他单位；未确认时停止数值分析。
2. **确认工具口径**：记录核数、在线 CPU、top/采集工具版本、系统总量是否按 `N×100%` 聚合、采样周期和字段定义。
3. **定义用户现象**：记录卡顿对象、持续时间、输入动作、业务帧/界面帧、目标显示和恢复动作，选共同事件锚点。
4. **连续成对采样**：正常与异常使用同条件、同工具、同窗口采集 `top -H`、per-CPU、freq/thermal、PSI、iostat、sched 和 Perfetto；不依赖单快照。
5. **先分平台**：Android 检查进程/线程、Binder、SurfaceFlinger/HWC；进程属于 Yocto 时转 systemd unit/slice、cgroup v1/v2、CPUQuota/CPUWeight、cpu.max/cfs_quota、cpuset、Cpus_allowed 和 scheduler。
6. **分单点与全局**：仅一个进程受限时查 unit/cgroup/fallback 启动路径；全局所有进程都低时查 thermal、cpufreq、governor 和 power。
7. **逐段定位**：沿 `input → 业务主线程 → Binder/IPC → IO/decoder → GPU → SF/Weston/HWC → display` 对齐同一事务或帧，区分 CPU、IO、锁、调度和帧队列。
8. **拆资源类别**：active CPU busy 与 iowait 分开；高 sys 路由 kernel/driver，高 iow 路由 storage/log/buffer，只有 irq/sirq 持续异常才查中断。
9. **检查日志双向因果**：判断日志风暴/磁盘/压缩写入是否先造成 CPU/IO 压力，或系统故障先引发重复日志。
10. **交叉路由**：按可观察条件并行路由 display、AVM、log-storm、power/stability，保留性能侧最早变慢点。

## 强制证据边界

- `800%` 可以是 8 核聚合总容量，但必须先确认工具口径。user、sys、idle、iow、irq、sirq 都按核数和总容量归一。
- iowait 表示 CPU 等待 IO 的时间，不是正在执行 CPU。分别报告 active busy、iowait 和 idle，不把 iowait 混入执行负载。
- 整机仍有 idle 不排除单核、关键线程或 cpuset 内的 CPU 打满；必须查看 per-CPU、线程与调度延迟。
- 高 sys 只提高 kernel/driver 优先级，高 iow 只提高 storage/log/buffer 优先级；阈值由当前平台基线和用户时延目标定义，不固化案例值。
- Yocto 进程不套用 Android top-app/Activity/cpuset 结论。MCU 不直接给单进程分配 CPU，只可能通过 PowerStatus、DxMode、STR 等状态影响 Yocto power_manager、governor 或 cgroup 策略。
- CPU/内存正常不等于端到端帧链正常；锁、Binder、fence、decoder、GPU、HWC 或 display 仍可卡住。

## 输出契约

依次输出：

1. 结论：数值语义、平台、现象类型、最早变慢点、直接瓶颈、触发假设和置信度。
2. 口径与基线表：单位、工具、核数、总容量、正常/异常窗口和未知项。
3. 端到端时间线与资源表：CPU active、iowait、内存、IO、锁/调度、buffer/fence、GPU/display。
4. 关键证据、反证、排除项和缺失证据。
5. 触发 owner、直接修复 owner、加剧项 owner、验证 owner。
6. 下一步补充日志与最小区分实验。

证据不足时输出“初步责任域 + 待验证假设”，不强行定责。

## 常见错误

- 未确认单位就把 `100M/200M` 写成 CPU quota。
- 把标准 top 的系统 100% 与厂商工具的 `N×100%` 聚合口径混用。
- 用 `总量-idle` 代表正在执行 CPU，遗漏 iowait。
- 用一张快照把黑屏直接归因于 CPU 满载。
- 对 Yocto 进程套用 Android 前后台策略，或声称 MCU 直接分配进程 CPU。
- 把日志风暴只当结果或只当原因，未建立时间先后和传播机制。
- 固化其他平台的 CPU、sys、iow、thermal、FPS 或 timeout 阈值。

## 本周补充判据

涉及跨工具算力口径、共享核、重复汇总或采样自耗时，按需读取 [具体检查表](references/weekly-methods-2026-12-06.md)；案例参数不作为通用常量。

## 启动分段与采集完整性

保留事件原始精度，按同一启动代次的相邻里程碑做差，检验分段和等于首尾差。包含区间单列，重叠路径按最终退出条件估算收益。用本次采集标记排除旧 trace。遇到起录晚、重复或缺失的锚点，保留可证实的局部区间并标出缺口。模拟采集与实机收益分别验收。

## 共享核和稀疏内存观测

明确 CPU 指标相对单核、虚拟核组还是物理整机。共享核按同窗归属核算，不能直接相加两域峰值。按同一进程启动代次比较 RSS、PSI、回收与退出后的回落。无有效 PSS 或 GPU 运行采样时标缺测，禁止以零代替。

对照阅读　[上电 21 秒内 Android 能否就绪？宿主启动图的证据边界](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/host-21s.html) · [MT8668 双域算力与呈现等待的分窗复核](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/cpu-budget.html) · [从诊断快照复核导航和媒体内存变化](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/rss-window.html)

## 区分压力通知与实际回收

以固定业务负载对齐 PSI 窗口、有效 swap、水位和文件页抖动。分别统计压力通知、进入候选、终止、退出及交互恢复。登记阈值、目标分支和候选进程下限，对照参数表的划线行和实际读取值。

[查阅参数与验证步骤](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/pressure.html)
