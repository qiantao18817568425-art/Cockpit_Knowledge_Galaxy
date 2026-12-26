---
name: cross-domain-message-state-diagnosis
description: Use when automotive UART, SPI, Ethernet, CAN, RPC, channel, session, topic, heartbeat, timeout, stale-data, routing, serialization, or cross-domain state-synchronization failures need diagnosis.
---

# 跨域消息与状态诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

分别画业务消息链和物理byte链，沿同一消息ID/sequence找到最后成功里程碑与首个缺失里程碑。channel存活、heartbeat正常或同链其他topic持续，不等于目标topic新鲜。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含双链模板、分层证据、时钟归一、request-response/pub-sub分支、freshness、责任矩阵、最小实验和匿名案例。

## 强制流程

若升级已在本地输入映射、索引或子包识别阶段中止，先列本地调用和结果链。尚未进入的物理传输环节标明未涉及，是否提交仍不清楚时标为待核实。只有进入传输阶段才展开对应物理链。

1. **画业务消息链**：按当前项目标出 `source/上游CAN或传感器 → producer/cache → 序列化 → RPC/channel/session/topic → framing/transport → 接收/反序列化 → router/subscriber → consumer cache/freshness → 业务状态机`。
2. **另画物理byte链**：分别标出UART、SPI、Ethernet或CAN的controller、FIFO/DMA、driver、收发计数、线/总线、对端与错误计数；不得用业务timeout替代物理证据。
3. **强制分层**：分别回答物理byte、frame/CRC/parity/overrun、RPC channel/session、消息分发/topic、上游CAN/source、consumer freshness和状态机是否闭环。
4. **统一时钟**：用共同事件、sequence、request ID或状态边沿校准wall clock、monotonic、boottime与MCU tick；未校准的wall clock不得直接排序。
5. **限制物理层定性**：同一物理链其他channel持续收发，且没有framing/parity/overrun/CRC或掉线证据时，降低整条UART故障优先级；仍保留单帧、流控、局部队列或payload相关问题。
6. **检查目标topic新鲜度**：记录last-good、first-stale、sequence、source timestamp、arrival timestamp、generation和source age。heartbeat/liveness只能证明通道活着。
7. **区分通信模型**：request-response逐段证明请求发出、producer响应和response匹配；pub-sub逐段证明source更新、publish、route、subscriber callback和consumer更新。
8. **按sequence分责**：先核对更新条件、有效位、过滤、回绕与重连。按同一信号依次比对源端、网关接收、缓存和发布。源端在更新而发布停止时查网关与发布策略。发布正常而下游缺失时查传输与分发。
9. **限制错误升级**：timeout、unknown event、queue full只有与目标topic/sequence的丢失或延迟闭环时，才作为直接原因。
10. **按当前字典解释**：状态枚举、未知值、负值和错误码必须引用当前IDL/DBC/protocol/version；不解释裸`-1`或未知码值。
11. **解释恢复动作**：restart、rebind、reconnect或清cache后恢复，只说明重建范围，不自动证明根因。
12. **按业务交叉路由**：电源、启动HMI、音频、AVM、网络或性能证据成立时组合对应专项，同时保留跨域消息的最早断点。

## 证据边界

- CAN 离线回放没有波形时，按手册第 3 节先核对源帧、解码、缓存和绘图。不要从空白窗口判定车辆断报。

- 状态发布按信号和时间窗匹配，命令按会话、方向和序号匹配。协议应答、总线活动、执行器反馈与应用消费分列。同窗的另一条应答不能替代本次结果。

- 把“物理链活着”“channel活着”“目标topic新鲜”“consumer状态更新”写成四个独立结论。
- 不固化channel、session、topic ID、状态值、timeout、队列门槛、序列回绕或时间偏移。
- 其他topic继续是整链中断的反证，不是目标topic正常的证明。

### 周期报文的观测边界

确认 ASC 文件头的进制、时基和通道。分别解析经典 CAN 与 CAN FD 行，按标识符字段筛选，排除载荷误命中。按通道、帧格式、方向和标识符计算相邻间隔，记录首帧前、末帧后的有效覆盖。用全量采集边界判断是否等到了下一周期。只有筛选片段时，不用片段末尾替代总线采集结束时刻。

同源 ASC 和 CSV 逐帧核对后只计一次。相同数据在不同时刻出现仍是独立接收。判断停发还需同版规定周期、容差和采集完整性。判断唤醒还需网络管理位定义、接收策略和同轮电源记录。

## 输出契约

依次输出：结论与置信度、双链拓扑、校准时间线、逐层证据、request-response/pub-sub类型、freshness与sequence、直接证据/反证/缺失、初步责任域、补充日志和最小实验。证据不足时写“待验证假设”。

## 升级与诊断事务

涉及升级分段提交、分层确认或适配输入为空时，按需读取 [具体检查表](references/weekly-methods-2026-12-06.md)；案例参数不作为通用常量。

镜像非空但解包失败、回滚提示与实际动作不符，或 DoIP 例程等待时，读取[升级包识别与例程时序](references/package-and-routine.md)。

## 状态值到控件刷新

为每层记录状态来源、采样时间、有效位、缓存年龄和订阅代次。区分 getter 的实际返回、默认参数与重复描述行。把服务更新对齐到同一存活视图的观察者、条件计算与 setter。用屏幕留驻和重建两组实验核查漏通知、过期缓存及启用条件。

## 确认、分段与迟到回调

按任务、组件、块号和尝试轮次串联同步受理、后端提交、控制器应答和最终结果。空候选集合、空镜像列表及归档索引异常分开记录。超时后先隔离旧回执，再用已知正常包、失败包和迟到回调对照确认重试不会误报成功。

对照阅读　[预约升级已触发，为什么提示缺少 SoC 子包](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/soc-candidate.html) · [两轮立即升级通过校验，却未构造出本机镜像列表](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/image-empty.html) · [同一任务其他 ECU 报成功，座舱却在 ZIP 索引阶段终止](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/zip-index.html) · [预约升级在第 40 块中止，如何解释 MCU 的成功回复](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/cwc-block.html) · [U 盘升级提示失败，SoC 已运行目标版本](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/usb-result.html) · [DoIP 诊断例程收到请求后，业务结果为何仍然失败](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/routine-result.html)

## 离线解码与总线边界

先验证记录流与编码表版本，检查参数数量、时间长度和端序，用已知事件回验。相对计时无对齐点时禁止套入墙钟。对周期报文分别核对头尾静默窗、过滤器和收发端。诊断超时须区分转发、内部返回与业务结果。

对照阅读　[预约升级在第 40 块中止，如何解释 MCU 的成功回复](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/cwc-block.html) · [MCU 离线日志字典能否重现旧解析结果](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/mcu-decode.html) · [CAN 唤醒候选帧一直出现，能确定起发和停发吗](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/can-wake-window.html) · [DoIP 诊断例程收到请求后，业务结果为何仍然失败](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/routine-result.html)
