---
name: cockpit-virtualization-tee-diagnosis
description: Use when cockpit Android guests or VMs hang, restart, or are destroyed; virtio queues, GPU fences, VMM backends, shared devices, or TEE services time out; or logs show KillAndWait, unexpected TEE replies, secure-service errors, VM recreate loops, or post-destroy GPU or display warnings.
---

# 座舱虚拟化与 TEE 诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先由稳定性证据确认失效层级，再沿虚拟设备与安全服务的真实事务链定位最早断点。VM kill/restart 是直接终止或恢复策略，不自动等于最初触发；Guest、transport、Host backend 和物理设备必须逐段闭环。

## 必读参考

处理每个案件前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含专项边界、强制关联表、virtqueue/物理设备链、TEE 分类、cleanup、共享设备、安全约束、责任矩阵、最小实验和匿名示例。

## 强制流程

1. **确认专项入口**：先引用稳定性结论，说明是 App、Guest、VM、Host 还是 SoC 层级；本专项只深入 Guest frontend、virtqueue/transport、Host backend/VMM、physical device/driver 和 TEE/secure service。
2. **填写关联表**：记录 VMID/instance generation、Guest/Host boot ID 与 uptime、vCPU/thread、virtio device/queue、request/descriptor/fence ID、TEE service UUID/command/caller 和统一时间锚；未知项保持未知。
3. **闭环虚拟事务**：沿 `Guest submit → avail ring/kick → Host dequeue → physical job/fence → backend complete/used ring → interrupt → Guest callback` 找最后成功与首个缺失里程碑。
4. **拆 VM 生命周期**：区分 Guest 先 panic/WDT 后 VMM 响应，还是 Host/VMM 先 kill；记录 kill caller、reason、策略和 destroy/create generation。
5. **分类 TEE 异常**：分别判断 transport、timeout、protocol/version、service error 或 cleanup，使用当前项目字典解释结果码。
6. **建立三槽证据**：分别记录 kill/destroy 直接证据、此前触发候选、destroy 后 cleanup，不跨槽倒推因果。
7. **比较共享设备**：检查同一 physical device 的 Host 与其他 VM 是否同步异常，区分全局设备、backend、queue、context 或单 Guest 问题。
8. **记录证据缺口**：secure log 缺失、取证服务失败、dump/register capture failed 只列缺失证据，不写根因。
9. **保护敏感信息**：不复制 secure payload、key、token；只记录脱敏 UUID/command/caller、事务关联 ID 和当前字典定义的结果码。
10. **交叉路由**：按可观察条件并行路由 stability、DB/KE、display/AVM、power/performance，同时保留虚拟化最早断点。

## 强制证据边界

- `virtio_gpu fence timeout → watchdog/abort → VMM KillAndWait → VM destroy/recreate` 可构成用户故障链；未定位 queue、backend 或 physical job 前，不笼统定责物理 GPU。
- VM kill/restart 证明直接终止和恢复动作。只有找到 kill 前停止前进的事务或策略输入，才能写最初触发。
- `unexpected answer from TEE` 重复出现在 `Create → TEE 异常 → Destroy` 中可提高 TEE/虚拟化优先级；缺 service UUID、command、caller、response/结果码时不下最终结论。
- VM Destroy 后的 GPU、CMDQ、Display、context missing 默认进入 cleanup 槽，不能倒推它们触发此前 destroy。
- Host/其他 VM 同时异常提高共享 physical device 或公共 backend 优先级；其他消费者正常只降低全局设备故障置信度，不能排除单 context/partition 问题。
- 取证失败解释“为什么没有证据”，不解释“为什么事务失败”。

## 输出契约

依次输出：

1. 结论：稳定性层级、最早虚拟化/TEE 断点、直接终止机制、触发假设和置信度。
2. 强制关联表：VM、boot、vCPU/thread、device/queue、request/descriptor/fence、TEE 和时间锚。
3. Guest→transport→backend→physical device 事务时间线及 VM 生命周期时间线。
4. kill/destroy 直接证据、前序触发候选、后续 cleanup、反证和缺失证据。
5. 触发 owner、直接修复 owner、恢复策略 owner、cleanup owner、验证 owner。
6. 下一步补充日志与最小区分实验。

证据不足时输出“初步责任域 + 待验证假设”，不强行定责。

## 常见错误

- 跳过稳定性层级判定，看到 VM 日志就把 App 问题升级为虚拟化问题。
- 只看 Guest submit 或 Host complete 单点，不核对 ring、kick、interrupt 和 callback。
- 把 watchdog/abort、KillAndWait 或 VM restart 直接写成最初触发。
- 把 fence timeout 笼统归责物理 GPU，未区分 frontend、transport、backend 和 context。
- 把 Destroy 后 GPU/Display 告警倒推为 kill 原因。
- 把 secure log、dump 或寄存器采集失败写成根因，或在报告中复制敏感 payload。
- 固化其他项目的 VMID、UUID、command、result code、queue size、timeout 或寄存器。

## 跨域启动时间校准

先把历史分片归入原始批次与宿主、客体各自的启动代次，保留客户图轮次映射。使用多对同事件锚点复算 Host、Guest 和偏移量，检查漂移或重建断点。用原精度求差后再舍入，跨重启重新校准。宿主服务就绪时间与客体首个有效输入各自验收。

## 虚拟块设备与恢复循环

对照宿主物理存储所有权、后端映射、客体块设备可达性和挂载结果。按切槽前后及每次 VM 实例分别核对启动成功标记、密钥服务状态和用户初始化标志。已有失败标志不能定位第一次写入原因，复测保留原有数据保护。

对照阅读　[切换到目标槽后为何又回到原槽](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/slot-success.html) · [升级包校验通过，打开 ZIP 中央目录时映射失败](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/zip-map.html) · [不受支持的工程源版本进入 U 盘升级后，SoC 单独回退](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/remount-data.html) · [Android 无法进入桌面，恢复标记与四次客体重启](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/recovery-loop.html)
