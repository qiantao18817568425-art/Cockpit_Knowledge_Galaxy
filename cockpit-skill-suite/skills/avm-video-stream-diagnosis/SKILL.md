---
name: avm-video-stream-diagnosis
description: Use when AVM, 360, AroundView, or RVC shows no image, black image, a missing camera view, lag, freeze, low FPS, delayed first frame, video-lock loss, repeated ADCC/J6M reset, ThunderAVM stop, Camera ISP/P1 timeout, or FOG/layer display conflicts.
---

# AVM 视频流诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先判断“系统不再需要显示”还是“系统需要显示但没有帧”，再找最早断点。某处仍有 FPS、video lock、进程存活或 reset 后恢复，都不能单独证明端到端 AVM 正常或直接定责。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含四类入口、四摄独立流表、Camera ISP/P1 分支、告警升级条件、责任矩阵和匿名示例。

## 强制入口

先把案件放入一个主入口，其他现象作为并行缺陷或加剧项：

1. **采集或传输停流**：业务仍要求 AVM active，但指定 camera/source 的帧序号在最早可观测点停止。
2. **ThunderAVM/业务主动隐藏停止**：出现 `hide avm → stopAvm → SDK stop → streams STOPPED → UI hidden` 的同一控制链。
3. **Camera ISP/P1 卡死**：出现 `Camsys No P1 done`、job 长时间 processing、sensor/SENINF/P1/CQ/IRQ 里程碑不闭环。

4. **有源帧但无有效画面**：同一目标流仍有新帧时，关联帧号、时间戳、解码与拼接结果、缓冲、合成和目标屏。

证据不足时保持“待分叉”，不得把任意 camera error 自动归入源端无帧。

## 端到端主链

按实际直连、网络视频或混合路径建立时间线和关联标识。以下为示例，未部署的阶段无需补画。

`request/档位/按键 → ThunderAVM 仲裁 → SDK → camera ID/source → RTSP/decoder → buffer/first-frame → HWC/layer/display`

按本车实际通道逐路记录启动、video lock、首帧、末帧、FPS/序号、故障和恢复。一个通道正常不代表四摄正常。

## 诊断流程

1. 对齐用户动作、车辆信号、request、仲裁状态和退出原因。
2. 标记每个主链节点的输入、输出、状态、时间和关联 ID，定位最早偏离点。
3. 按实际配置填写分通道流表；先确认 camera ID 与物理方向映射，未知则不猜。
4. 按主入口执行 SOP；区分触发、直接失效点、伴随现象和恢复动作。
5. 源帧正常而无画面时，检查 buffer、first-frame、FOG、video plane、HWC、layer、z-order 与屏幕策略。
6. 出现 reset、休眠、性能或系统崩溃证据时按可观察条件并行路由专项 Skill。
7. 用直接证据、反证和缺失证据形成责任边界；证据不足只给初步责任域。

## 输出契约

依次输出：

1. 结论：四类入口、最早断点、直接原因、触发假设、置信度。
2. 时间线与端到端主链状态。
3. 四摄独立流表。
4. 关键证据、反证、排除项和缺失证据。
5. 触发 owner、直接修复 owner、验证 owner。
6. 下一步最小区分实验和补充日志。

## 红线

- RTSP/Camera FPS 仍在且业务明确 stop 时，先判业务主动停止，不判硬件无帧。
- `Send queue is full`、`unknown event id`、`sample without caps`、过旧帧只作加剧项，除非建立到直接失效点的闭环。
- 没有字段字典时，不解释 `-1`、camera ID、event ID、状态码、FPS/reset 阈值等数值。
- `Kernel API Dump` 不等于 kernel panic。
- reset、重启或 hotplug 后恢复只说明故障可恢复，不自动等于根因。

## 首帧计时与有效吞吐

按会话分别跟踪业务请求、上游 Ready、视频锁、帧开始、HAL 结果和可见帧。对比延迟供流与真正断流，检查旧监控定时器是否跨代复位。四路吞吐按各路有效尺寸和帧率求和，处理器口径另核裁剪、降采样与实际步幅。

对照阅读　[环视旁路与前视网络流的接口和带宽核算](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/avm-bypass.html) · [相机首帧未到，何时才应触发恢复](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/camera-ready.html) · [System API Dump 的两组计数，怎样查到 Camera 日志超量](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/journal-limit.html)
