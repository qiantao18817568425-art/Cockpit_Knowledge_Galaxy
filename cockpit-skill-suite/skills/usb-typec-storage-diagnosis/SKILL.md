---
name: usb-typec-storage-diagnosis
description: Use when automotive USB, Type-C, flash-drive, xHCI, enumeration, SCSI/block, partition/filesystem, vold, BAD_REMOVAL, StorageManager, mount, disconnect, reset, or autosuspend failures need diagnosis.
---

# USB Type-C 与存储诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

沿实际设备generation找到最早移除或缺失层。USB逻辑端口、块设备、卷和App状态是不同对象；kernel disconnect、vold BAD_REMOVAL与Framework exception分别解释各自层级。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含全链拓扑、Type-C映射、枚举、SCSI/文件系统、volume生命周期、责任矩阵、最小实验和匿名案例。

## 强制流程

1. **画完整链路**：按当前板卡标出 `Type-C connector/CC/TCPC/PD/MUX/orientation → xHCI/root hub/USB device enumerate → SCSI/block device → partition/filesystem → vold/StorageManager/Framework/App`；不存在的Type-C组件明确标N/A。
2. **做第一分叉**：分别回答物理/协议disconnect、enumeration、SCSI/block/filesystem、vold/Framework哪一层先失败，不用“U盘掉了”跨层定责。
3. **解释直接证据**：kernel `USB disconnect`证明USB核心移除该generation；vold `BAD_REMOVAL`证明卷层异常移除。两者都不单独证明真实拔插或Type-C连接器故障。
4. **隔离Framework异常**：StorageManager exception默认列并行缺陷或下游后果；只有证明它主动调用unmount、port power、role switch或disconnect链，才升级为触发。
5. **证明物理端口映射**：xHCI port、root-hub路径或logical bus号不是物理Type-C口证明；使用schematic、TCPC、MUX、connector/device-tree映射和单端口实验闭环。
6. **正确解释速率**：USB `high-speed`表示USB 2.0、480 Mb/s，不是SuperSpeed，也不能证明连接器类型、线缆能力或实际物理口。
7. **限制Type-C结论**：没有CC/TCPC/PD/MUX、orientation、VBUS或role证据时，不定责Type-C线缆、连接器或方向切换。
8. **分类断开机制**：分别核查suspend/autosuspend、overcurrent、host/device reset、device firmware、VBUS/power droop、信号/线缆及真实拔插。
9. **重建枚举**：依次证明connect/reset、address、descriptor、configuration、interface/driver bind和class设备创建。
10. **分开存储层**：SCSI/block、partition、filesystem和mount各自取证；断开后的dirty fs、fsck或恢复是后果，不能倒推最初disconnect。
11. **追volume生命周期**：关联disk/volume generation、vold状态、StorageManager通知和App事件，输出时脱敏volume ID、label、serial、设备信息和挂载点。
12. **解释恢复动作**：replug、reboot、重新mount、换设备/线缆/端口只用于单变量区分假设，不自动证明根因。
13. **条件交叉路由**：power、performance、log-storm或boot证据成立时组合对应专项，同时保留本链最早断点。

## 证据边界

- 不用设备商品名中的“USB3.0”、VID/PID、bus号或xHCI port号证明SuperSpeed或物理Type-C口。
- 不硬编码端口映射、VID/PID、设备代号、reset/枚举时限、autosuspend、overcurrent或电压阈值。
- 把直接disconnect、上游触发、vold结果、Framework健壮性和恢复结果分开输出。

## 输出契约

依次输出：结论与置信度、实际拓扑/物理端口证据、generation时间线、第一失败层、枚举表、SCSI/block/fs表、vold/Framework生命周期、直接证据/反证/缺失、初步责任域、补充日志和最小实验。证据不足时写“待验证假设”。

## 本周补充判据

涉及共享文件映射能力或升级后加密卷失败时，按需读取 [具体检查表](references/weekly-methods-2026-12-06.md)；案例参数不作为通用常量。

## 从可读文件到整包验收

U 盘枚举和文件可读只覆盖入口。逐层比较源版本准入、文件对象、共享目录映射、组件清单、安装返回、活动槽与重启后的目标版本。用同一材料在受控存储路径上交叉复测，保持包和版本组合一致。主系统已启动不能替代整包状态。

对照阅读　[升级包校验通过，打开 ZIP 中央目录时映射失败](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/zip-map.html) · [不受支持的工程源版本进入 U 盘升级后，SoC 单独回退](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/remount-data.html) · [U 盘升级提示失败，SoC 已运行目标版本](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/usb-result.html)
