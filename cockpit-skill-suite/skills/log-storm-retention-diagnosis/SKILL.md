---
name: log-storm-retention-diagnosis
description: Use when automotive logs flood, repeat, rotate too quickly, lose the first failure window, overwhelm storage, or show callback/retry/query loops where the true caller and passive provider are unclear.
---

# 日志风暴与留存诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先量化，再读内容；先找首个producer和最早偏离，再解释最大刷屏。日志打印者、被反复调用的provider/callee和触发循环的caller可能是三个不同对象。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含量化字段、fingerprint归一、producer追踪、因果/放大/后果分槽、留存审计、责任矩阵、安全实验和匿名案例。

## 强制流程

1. **先快照和量化**：记录总行数、总字节、有效时长、lines/s、bytes/s，以及类别、模块、PID/TID、tag和fingerprint占比与峰值窗；阈值来自正常基线或项目预算。
2. **归一动态字段**：在保留原始代表样本的前提下，归一时间戳、ID、地址、计数等动态字段，再做fingerprint聚类；不得把语义状态码或关键字段误抹平。
3. **对照正常与异常窗**：使用同一采集配置和触发锚点，找最早分歧；最大刷屏只能说明后期主导者，不能自动说明最初原因。
4. **区分callee与producer**：provider被高频query时先追caller、request/transaction ID、PID/TID、调用栈或audit。三层打印同一read/status不等于三层都主动发起。
5. **建立循环链**：按 `trigger/state change → 首个状态不一致 → callback/refresh/retry → caller重复请求 → callee响应 → 多层日志放大` 写因果链。
6. **分开cause/aggravator/consequence**：循环producer是cause候选；无debounce/backoff、重复打印或过度日志是aggravator；CPU、sys/iow、storage、queue和drop是consequence，必须另证传播。
7. **审计留存链**：检查rotation、quota、分区余量/inode、压缩、上传、drop counter、最早文件是否被覆盖以及跨文件时间/boot连续性。
8. **安全采集**：生产现场先快照、再定向filter和采样；不得全局关闭证据。实验室只做可逆、单变量A/B并保留控制样本。
9. **检查循环防护**：验证callback/retry的re-entrancy、idempotency、debounce、backoff、circuit breaker和状态变更条件；修复循环而不是只静音日志。
10. **条件交叉路由**：只有证明性能、存储、启动、跨域或稳定性传播链时，才组合对应专项或owner。

## 证据边界

- 把“谁打印”“谁被调用”“谁发起请求”“谁维持反馈循环”写成独立结论。
- 不硬编码lines/s、bytes/s、占比、峰值、rotation、quota、磁盘余量、重试或延迟阈值。
- 日志量大不等于已证明性能故障；日志被覆盖不等于最初事件不存在。

## 输出契约

依次输出：结论与置信度、量化概览、fingerprint Top分布与代表样本、正常/异常首个分歧、producer/callee调用链、cause/aggravator/consequence、性能传播、留存审计、排除项、初步责任域、补充日志和最小实验。证据不足时写“待验证假设”。

## 检测窗、留存窗与分母

将触发器的滑窗计数与导出集合分开，生产者占比只在自己的集合内计算。扣除重复卷、校时跳变与采集中断后再算有效写入速度。按各独立配额计算可留时长，选择最短业务必需流进行滚动覆盖验证。

对照阅读　[System API Dump 的两组计数，怎样查到 Camera 日志超量](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/journal-limit.html) · [3 GiB 日志预算能保存多久，按七个采集段复算](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/log-capacity-first.html) · [日志运行时长复核，如何把宿主覆盖与 Android 客体分开](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/log-capacity.html)
