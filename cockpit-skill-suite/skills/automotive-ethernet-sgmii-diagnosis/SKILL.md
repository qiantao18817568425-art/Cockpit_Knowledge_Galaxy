---
name: automotive-ethernet-sgmii-diagnosis
description: Use when automotive wired Ethernet has SGMII or 1000Base-X no link, PCS/PHY negotiation faults, carrier mismatch, cold-boot-only failures, MDIO/PHY-ID anomalies, or recovery after interface, PHY, PCS, or AN restart.
---

# 汽车以太网 SGMII 诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先画当前硬件与软件拓扑，再定位最后成功层和首个失败层。始终分开 MDIO 控制面、SoC 到外部器件的 PCS/SerDes 链、铜口链、phylink/carrier 与 L3；只有 Link 已建立才分析 DHCP/IP。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含拓扑模板、模式匹配、PCS/PHY 证据表、冷启动时序、分责矩阵、最小实验和匿名案例。

## 强制流程

1. **画当前拓扑**：按实际项目标出 `SoC MAC → PCS/PMA/SerDes（SGMII/1000Base-X）→ 外部 PHY/Switch host port → 铜口 PHY/MDI/对端 → phylink/carrier → DHCP/IP`；另画 MDIO、reset、refclk、lane 与 Bootloader 配置支路。未知连接保持未知。
2. **锁定最早失败层**：分别回答 PCS/SGMII 是否 Link、铜口 PHY 是否 Link、netdev carrier 是否 Up。不得用“物理层 Link”混称两个串行链路。
3. **设置 L3 门槛**：PCS、铜口与 carrier 未闭环时停止 DHCP/IP/Route/DNS分析；Link 已建立后才进入 L3。
4. **解释 PHY ID**：ID可读只证明该 MDIO 地址有响应，不证明 SGMII、铜口或器件端到端功能正常。ID读不到时先查供电、reset、地址/strap、MDC/MDIO、pinmux与参考时钟。
5. **核对配置与双端模式**：检查 `phy-mode`、`managed`/in-band、`fixed-link`、`phy-handle`、`reset-gpios`、clock/refclk、lane；分清 SGMII 与 1000Base-X、in-band 与 forced，并证明速率、双工和 AN 配置双端一致。
6. **分表取证**：PCS侧记录 PLL、block/code-group lock、control word、ACK、AN complete；PHY侧单独记录 BMCR、BMSR和厂商状态。使用当前芯片手册解释字段。
7. **检查状态同步**：PCS Up 但 `ethtool`/carrier Down 时，单独检查 phylink 状态来源、IRQ/轮询、`mac_link_up` 与 carrier 更新，不回退到 DHCP。
8. **重建启动时序**：对齐 Bootloader lane/clock/reset、PHY/Switch ready、MAC/PCS ready、AN start/restart 和 phylink start。冷启、热启、Linux重绑及完整掉电分别比较。
9. **解释恢复动作**：down/up、PHY soft reset、PCS reset或AN restart后恢复，强支持启动竞态或状态机卡住，但不能单独排除永久模式错误、边缘时钟/信号问题或硬件故障。
10. **用单变量实验收敛**：一次只改变 AN restart、PCS reset、PHY reset、延时、Bootloader handoff或对端，保留异常态与恢复态寄存器快照。

## 证据边界

- 把铜口 Link Up、PCS Link Up、carrier Up 写成三个独立结论。
- 把恢复动作列为“机制证据”，不写成根因。
- 不固化 PHY 地址、寄存器地址、位定义、延时、重试次数或阈值。
- 有线入口不处理 Wi-Fi/蓝牙；休眠供电、跨域交换机控制或已建链后的资源拥塞分别路由电源、跨域消息或性能专项。

## 输出契约

依次输出：结论与置信度、当前拓扑、分层时间线、PCS证据表、PHY证据表、phylink/carrier、关键证据与排除项、初步责任域、补充日志、最小A/B实验。证据不足时写“待验证假设”，不强行定责。

## 分离建链慢与物理断链

先分列网络服务启动、接口配址、路由可用、订阅在线和首个有效业务值。若等待主要发生在配址前，先追服务依赖。只有确认该通道实际经过物理端口且出现链路异常，才沿 PCS、载波和对端逐段复测。虚拟接口不能直接推导 SGMII 故障。

对照阅读　[车设电源状态迟到，等待主要发生在虚拟网口配址前](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/hmi-link.html) · [MT8668 多域日志诊断手册，按现象查到验证点](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/log-pack.html)
