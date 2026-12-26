---
name: wireless-phone-connectivity-diagnosis
description: Use when automotive Wi-Fi STA, SoftAP/hotspot, HiCar, CarLink, DMSDP, BLE-to-Wi-Fi switching, association, locally generated disconnect, setWifiEnabled, roaming, or connected-but-no-network failures need diagnosis.
---

# 无线与手机互联诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先确认网络角色，再重建连接与断开链。`wlan0`/STA客户端和`ap0`/SoftAP热点是两条独立证据链；只有L2连接仍成立才分析DHCP、IP、路由、DNS和网络探测。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含角色映射、连接里程碑、L2/L3分叉、reason边界、手机互联状态机、责任矩阵、隐私规则、最小实验和匿名案例。

## 强制流程

1. **先分角色**：标出STA接口、SoftAP接口、目标AP/手机、并发模式及目标功能。`ap0`变化不得直接作为`wlan0`断链证据。
2. **先证明曾连接**：依次寻找`scan → authentication → association → WPA/4-way → Supplicant COMPLETED/CTRL-EVENT-CONNECTED → Framework connected`；缺哪个里程碑就停在哪层。
3. **锁定首个断点**：以`CTRL-EVENT-DISCONNECTED`、deauth/disassoc、接口关闭或Framework主动停用为锚点，从该点向前回溯调用方、状态机、用户操作和车辆事件。
4. **分开L2与L3**：Supplicant仍为COMPLETED而NetworkMonitor、DNS或HTTP probe失败，归为“已连接但网络不可用”，不写成Wi-Fi断链。
5. **只看断链前质量**：记录断链前RSSI、TxFail/TxTimeout、BSSID切换、roam与deauth。关闭后的`RSSI=-127`或`UNINITIALIZED`是无有效测量状态，不能倒推弱信号。
6. **限制reason解释**：reason与`locally_generated`仅按当前版本源码/字典解释；裸数字不固化。`locally_generated`、WifiService `setWifiEnabled(false)`及脱敏caller package/uid时序闭环时，可判本机主动关闭。
7. **拆手机互联状态机**：分别证明BLE/蓝牙发现、DMSDP/session、PIN/认证、advertising、Wi-Fi/SoftAP切换、IP数据通道和协议激活。周期任务必须关联同一device/session与用户/车辆上下文。
8. **解释伴随事件**：全局Wi-Fi关闭或并发模式切换可同时改变STA与SoftAP；先证明触发者，再区分根因、执行动作和结果。
9. **解释恢复动作**：reconnect、删除配对、重启服务或整机后恢复，只说明重建覆盖范围，不自动证明根因。
10. **设置L3门槛**：仅在STA关联/Link仍在时检查DHCP、IP、VLAN、route、DNS、validation/probe。
11. **保护隐私**：采集时保留关联ID，输出时脱敏SSID、BSSID/MAC、设备ID、账号、PIN、package和uid，只保留角色与一致的占位符。

## 证据边界

- Monitor到`ap0`或NetworkMonitor日志，不等于STA发生射频断链。
- 周期相邻不等于因果；需要同一状态机产生关闭/切换动作。
- 有线MDIO/PCS/SGMII不进入本专项；跨域车辆状态、休眠恢复或已建链后的调度拥塞分别组合跨域、电源或性能专项。
- 不固化reason数字、接口名、RSSI阈值、超时、周期、国家码或信道。

## 输出契约

依次输出：结论与置信度、角色/接口映射、连接与断链时间线、L2/L3判断、信号和失败计数、reason/调用链、手机互联状态机、证据与排除项、初步责任域、补充日志、最小实验。证据不足时写“待验证假设”。

## 接入场景与下游故障

将连接角色及会话、媒体解码、图像任务、通话音频和客体运行状态分别取证。连接之后出现的超时不等于无线掉线。比较仅连接、开始视频、切入通话和退出重连，分别记录协议断开原因、任务完成及可用画面或声音。

对照阅读　[蓝牙和 CarPlay 电话双向无声，媒体播放正常](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/call-mic.html) · [19 份基带异常包如何区分重复与复发](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/modem-ee.html) · [无线 CarPlay 接入后，显示任务异常如何演变为客体重启](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/carplay-mml.html)
