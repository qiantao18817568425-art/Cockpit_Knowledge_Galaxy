---
name: cockpit-stability-crash-reset-diagnosis
description: Use when cockpit software crashes, hangs, restarts, rebuilds an Android VM, resets AP/SoC/MCU, reports JE, NE, ANR, OOM, kernel panic, watchdog or Hardware Reboot, or loses services or displays around virtualization, TEE, power, AVM, or display events.
---

# 座舱崩溃与复位诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先确认“什么对象失效、哪一层重新开始”，再分析原因。进程重启、Framework 重建、Android guest 重启、VM 销毁、宿主重启和 SoC/MCU/PMIC 复位是不同层级；最后出现的告警不自动等于触发原因。

## 必读参考

处理每个案件前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含层级模型、连续性判定、三槽证据、VM/TEE、Hardware WDT、电源路由、责任矩阵、最小实验和匿名示例。

## 强制流程

1. **定义影响对象**：记录失效进程、服务、Android guest、VMID、Host/Yocto/SOS、SoC/AP、MCU、PMIC 和用户现象。
2. **判定失效层级**：按 `App process（JE/NE/ANR/OOM）→ Framework/system_server → Android guest/kernel → VM/hypervisor → Host/Yocto/SOS → SoC/MCU/PMIC` 逐层找直接证据。
3. **检查连续性**：用 boot ID、uptime/boottime、PID/服务实例、VM create/destroy marker、bootloader 与 boot/reset reason 区分进程重启、VM 重建、AP/SoC reset、冷启动和 STR resume。
4. **建立三槽账本**：分别记录“直接 kill/reset 证据”“kill/reset 前诱因”“销毁/重启后 cleanup”，不跨槽倒推因果。
5. **统一时间线**：用 VMID、boot ID、process/session、watchdog、ACC/IGN、电源事件等共同锚点对齐 Android、Host、TEE、MCU；时钟未校准时保留各域局部顺序。
6. **区分触发与机制**：写明触发假设、直接失效机制、伴随现象、恢复动作和缺失证据；只有传播链闭环后才升级前序疑点。
7. **按当前字典解释**：boot/reset reason、WDT status、寄存器、VMID、异常类型和阈值全部引用当前项目定义，不沿用案例数值。
8. **交叉路由**：按可观察条件并行路由 virtualization-TEE、DB/KE、power、display/AVM，同时保留稳定性侧的真实复位层级。只要存在 DB/KE、异常包、tombstone、panic dump 或 watchdog 包，先调用 `cockpit-db-ke-forensics` 并严格执行其固定八步取证顺序；本 Skill 只消费该结果判定复位层级，不维护另一套简化读取顺序。
9. **执行最小实验**：在隔离环境分别采集进程重启、VM 重建、受控电源切换等基准签名；每次只改变一个条件。

## 强制证据边界

多轮串口记录按手册第 2 节逐轮核对本轮异常、后续转储、下一轮启动原因及真正的重启范围。


- `KillAndWait → <VMID> terminated → <VMID> Destroyed → <guest reboot marker>/<VMID> → <VM create/guest boot>` 是同一 VM generation 生命周期结束与重建的直接证据，不是 App kill；具体 marker 和 VMID 按当前项目字典取值。
- `unexpected answer from TEE` 紧邻 kill，且重复出现 `Create → TEE 异常 → Destroy` 时，提高 TEE/虚拟化优先级；没有 service UUID、command、caller 和调用链时不写最终根因。
- VM Destroy 后出现的 CMDQ、Mali、GPU、Display warning 默认放入 cleanup/资源释放槽，不能倒推 GPU 触发此前 VM 销毁。
- 异常包标记 `Hardware Reboot`，同时存在 TFA `watch dog timeout`、RGU/HW_WDT、无 process info，并且无 panic/Oops/Call trace、mrdump none 或 exp_type 无 dump 时，优先判硬件 WDT 直接复位，不按 JE/NE 或典型 KE 定性。
- ACC/IGN、Low2、backupBat、VM stop 与 WDT 同窗时，优先路由 Host Power/备电/WDT；Camera、Sensor、SerDes、I2C、ESD 只有时间相关性时列前序疑点。
- `Kernel API Dump` 或其他状态 dump 只证明执行了转储；服务/PID 重启只证明该对象重建。两者分别不等于 kernel panic 和系统重启。

## 输出契约

依次输出：

1. 结论：失效层级、直接 kill/reset 机制、触发假设、影响范围和置信度。
2. 连续性表：各域 boot ID、uptime、PID/服务、VM marker、boot/reset reason 及未知项。
3. 时间线与三槽证据表：直接证据、前序诱因、后续 cleanup。
4. 关键证据、反证、排除项和缺失证据。
5. 触发 owner、直接修复 owner、cleanup owner、验证 owner。
6. 下一步补充日志与最小区分实验。

证据不足时输出“初步责任域 + 待验证假设”，不强行定责。

## 常见错误

- 把应用、SystemUI 或服务重启写成整机重启。
- 只看 reboot reason，不核对 boot ID、uptime、VM 与 bootloader 连续性。
- 把 kill 前背景错误或 VM Destroy 后 GPU/Display cleanup 当作根因。
- 看到 TEE、Camera、I2C 或 ESD 告警就直接定责，缺少传播机制。
- 把 `Kernel API Dump` 当 panic，把 dump 缺失当作没有底层复位。
- 固化其他项目的 VMID、WDT 位、寄存器、reason code 或阈值。

## 启动时类或方法解析异常

出现 `NoSuchMethodError`、`NoClassDefFoundError`、`IllegalAccessError` 或同包多应用崩溃时，按[启动异常的关联与反证](references/app-linkage.md)检查最早拒绝和首次初始化失败。

## 重启请求与数据清除分轮

用 MasterClear、rebootWipeUserData 和 --wipe_data 定位清除请求与参数，分开记录 setup-bcb、请求进入 Recovery、恢复环境实际执行及重启后数据状态。历史 Data wipe complete 必须核对对应启动轮次。用同版动作定义、调用身份与隔离模拟接收端核验普通重启不会请求清除，不在真实用户数据上试擦。

## 从服务崩溃追到系统等待

应用创建阶段沿最内层异常核对首次赋值与读取。服务反复崩溃时另查系统在同步回调中持有哪些锁，按事务定位 Watchdog 前最后一次进展。用接口匹配版本、关闭外部观察者的对照和恢复后重新订阅分别验证，不能把崩溃次数换算为复位次数。

对照阅读　[Android 无法进入桌面，恢复标记与四次客体重启](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/recovery-loop.html) · [个人中心反复闪退，如何追到控件构造阶段](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/view-init.html) · [SOA 服务连续崩溃为何扩大到两次 Framework 重建](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/service-watchdog.html) · [四起客体内核异常的共同等待点与 SCP 合入复盘](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/scp-integration.html)

## 后台进程退出的归因

按运行周期关联完整进程名、PID、进程启动、退出记录与 lmkd 受害者事件。记录终止时的 oom_score_adj、命中分支、前台是否中断以及返回时是否冷启动。单独的 SIGKILL 或死亡记录不足以确定终止来源。

[查阅参数与验证步骤](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/pressure.html)
