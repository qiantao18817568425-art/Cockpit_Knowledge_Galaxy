---
name: cockpit-boot-hmi-startup-diagnosis
description: Use when automotive cold boot, STR resume, VM recreation, process/service restart, boot animation, Launcher/HMI readiness, first-frame, display-ready, early-request, missing-retrigger, or startup-delay failures need diagnosis.
---

# 座舱启动与 HMI 诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

沿同一启动generation和request ID证明“准备→请求→渲染→可见→HMI ready”闭环。request成功、service alive、资源加载或pipeline init success都不等于first frame已显示。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含启动类型、里程碑依赖、早到请求语义、世代关联、多屏映射、责任矩阵、最小实验和匿名案例。

## 强制流程

1. **先分启动类型**：用boot ID、uptime、VM generation、PID和suspend/resume marker区分冷启动、STR resume、VM recreate与process/service restart，不用“重启”混称。
2. **重建里程碑依赖**：按实际依赖核对，保留并行和早到请求。示例 `power/reset valid → display link/DRM ready → OS/VM ready → service ready → resource/DB/config ready → 业务request产生 → 接收/仲裁 → pipeline/render init → first frame submit/present → layer visible → HMI ready`。
3. **找最后成功与首个缺失**：每个“success/ready”只覆盖其所在层；无first-frame、present或layer-visible证据时，不宣布画面已显示。
4. **贯穿关联标识**：记录boot/VM/service/display generation、request ID、token和目标内容；旧请求不得跨启动世代冒充当前请求。
5. **分析早到请求**：请求早于power/display/resource ready时，区分reject、drop、defer、queue或stale generation；对拒绝和丢弃核对调用方是否应重发。排队与延迟接收时检查接收方保留、过期、取消和就绪后的处理。
6. **分屏取证**：分别记录physical screen、displayId、connector/CRTC、layer/surface、content与HMI窗口映射；未知映射保持未知。
7. **统一跨域时钟**：用power边沿、VM create、display-ready、request ID或首帧等共同锚点校准Android、Yocto、MCU时钟；wall clock不可直接排序。
8. **区分存活与ready**：进程、Binder或service存活不等于Launcher/HMI、依赖数据、窗口和业务状态机ready；用依赖图定位最后ready与首个未ready。
9. **按当前字典解释电源态**：D1、D2、D3_SA、D3_Sleep、D4的语义与合法转换只引用当前项目定义，不固化通用含义。
10. **解释恢复动作**：重启服务、切页面、唤屏或重建VM后恢复，只说明重建范围，不自动证明根因。
11. **条件交叉路由**：电源、显示、跨域消息、性能、稳定性或AVM证据成立时组合对应专项，同时保留启动链首个缺失里程碑。

### 已有任务再次进入前台

将 `wm_new_intent` 与任务、实例和恢复回调配对。逐次对照场景首次请求、栈顶状态、返回值、`surfaceCreated`、就绪后重发与首次呈现。按接口约定判断谁负责重试。场景值后来可写只证明状态更新，还需目标图层的提交、呈现和实屏证据。

## 证据边界

- 把request accepted、service ready、pipeline initialized、first frame submitted/presented、layer visible和HMI ready写成独立结论。
- 不固化D状态语义、启动时限、首帧阈值、重试次数、displayId、layer名或generation格式。
- 案例时间差只描述当前样本顺序与相对间隔，不上升为平台门槛。

## 输出契约

依次输出：结论与置信度、启动类型/连续性、跨域校准时间线、里程碑依赖、generation/request关联、多屏映射、ready依赖图、直接证据/反证/缺失、初步责任域、补充日志和最小实验。证据不足时写“待验证假设”。

## 跨域启动验收、A/B 成功标记与恢复循环

遇到相关情形时读取 [本周案例沉淀](references/weekly-evidence-2026-11-29.md)；只复用方法，案例参数和责任结论不得跨版本套用。

## 桌面与锁屏并行启动

逐轮对齐 Launcher 首次绘制、WM 启屏、Keyguard 绑定与绘制回调、动画停播、屏上首帧及首次有效输入。区分服务等待所在进程与线程。先找最后满足的退出条件，对照提前启屏但仍迟停播的轮次。保持安全门槛，分别测基线、仅改桌面、仅改 SystemUI 和两者合并。

## 用业务终点验收启动

在同一启动轮次分别采整机触发、Host 内核、VM 创建、两个界面组件可用和首次交互。要求双组件就绪时取较晚者。宿主服务图先核对标签时长与图形跨度，重叠启动单元不相加。心跳或动画停止后仍需检查真实占屏与输入。

对照阅读　[上电 21 秒内 Android 能否就绪？宿主启动图的证据边界](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/host-21s.html) · [串口看见客体心跳，启动画面为何仍待查](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/guest-heartbeat.html) · [MT8678 开机里程碑与双域计时基准](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/mt8678-boot.html)
