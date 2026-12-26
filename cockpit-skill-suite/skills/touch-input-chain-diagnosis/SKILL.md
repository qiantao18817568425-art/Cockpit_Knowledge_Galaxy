---
name: touch-input-chain-diagnosis
description: Use when cockpit touch input is missing, stuck, duplicated, canceled, misrouted, offset, multi-touch incorrect, or unresponsive, including ACTION_CANCEL, stealing touch, pilferPointers, stale downTime, ghost contacts, post-enable, window, gesture-monitor, display-switch, or suspend/resume cases.
---

# 座舱触摸输入链诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

沿同一触点逐层证明：触控器/驱动 evdev → InputReader → InputDispatcher → InputTransport/窗口 → App。把 Gesture Monitor 作为独立观察与夺取路径；某层“看到事件”不等于下一层或业务已收到。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含多指/slot 解码、窗口生命周期、Gesture Monitor、状态清理、坐标映射、性能门槛、责任矩阵和匿名示例。

## 强制流程

1. **定义对象与现象**：记录物理屏、displayId、输入设备、目标窗口、触点数、触发动作和恢复方式；未知映射明确标注未知。
2. **重建 evdev 帧**：按 `SYN_REPORT` 分帧，逐 slot 解析 `ABS_MT_SLOT`、`ABS_MT_TRACKING_ID`、坐标与 `BTN_TOUCH`，确认接触开始、更新和释放是否闭环。
3. **重建 MotionEvent**：记录 `actionMasked`、`actionIndex`、`pointerCount`，并对每个 index 记录 `pointerId/X/Y`、`downTime/eventTime/displayId`；不得只看 pointer 0。
4. **逐层对齐**：分别证明 InputReader 已读、InputDispatcher 已选目标、InputTransport 已投递、窗口仍有效、App 已接收/消费；给出最早断点。
5. **独立检查 Monitor**：识别 Gesture Monitor 的 owner、观察范围和是否调用 `pilferPointers`；将 `stealing touch`、原窗口 `ACTION_CANCEL` 与后续路由串成因果链。
6. **检查生命周期与状态清理**：关联窗口隐藏、Surface/输入窗口销毁、焦点变化、设备 disable/enable；验证 slot、tracking ID、pressed state 与新手势 `downTime` 是否重置。
7. **检查坐标与显示映射**：核对设备到 displayId、旋转、viewport、缩放和窗口 touchable region，区分无事件与投到错误屏/区域。
8. **设置性能门槛并跨域路由**：只有出现 backlog、投递/完成延迟、input timeout 或 ANR 才升级性能；显示开关或电源状态先于异常时并行路由显示/电源诊断。

## 输出契约

依次输出：

1. 结论：最早断点、直接原因、待验证触发、置信度。
2. 输入设备—displayId—窗口—App 映射。
3. 时间线与 DOWN/POINTER/MOVE/UP/CANCEL 序列。
4. 分层证据表：直接证据、相关证据、反证、缺失。
5. 多指、slot、窗口/Monitor、坐标和性能判断。
6. 排除项及边界。
7. 初步责任矩阵与下一步最小区分实验。

证据不足时输出“初步责任域 + 待验证假设”。不得仅凭 `ACTION_CANCEL`、业务无日志或单次 `BTN_TOUCH REPEAT` 判定硬件丢点。

## 常见错误

- 把 `ACTION_CANCEL` 当作正常 `UP`、漏报 `UP` 或硬件丢点的直接证据。
- 只记录 `getX()/getY()` 的 pointer 0，遗漏 actionIndex 对应的变化指针。
- 因 InputReader 或 Gesture Monitor 有事件就断言 App 已收到。
- 把窗口焦点变化、Surface 销毁或单条 REPEAT 脱离完整生命周期单独定责。
- 把 MOVE 频率高直接解释为性能故障。
- 固化 event 节点、displayId、坐标范围、旋转、上报率、超时或手势 Monitor owner。

## 遮挡拒绝与共享 Dim 交接

遇到相关情形时读取 [本周案例沉淀](references/weekly-evidence-2026-11-29.md)；只复用方法，案例参数和责任结论不得跨版本套用。

## 控件置灰与点击提示

对照录像、输入路由、目标窗口、控件实例及业务回调。按同一页面实例追踪 enabled、selected、遮罩与点击拦截的最后写入者。重建后新实例的启用状态只能证明重建结果。核对提示申请到实际显示的资源与时序，异版回调仅作行为对照。

## 选窗、拒投和被冻结的可见窗口

先定位同一手势的候选窗口，再核对遮挡策略、通道发送、应用冻结与完成回执。对比提示出现前、退出后和同一遮罩被复用的场景。系统观察通道活跃不能证明普通应用收到事件。复测应同时保留合法触摸和真实遮挡的保护行为。

对照阅读　[车设被命中后，触摸为何仍被拒绝](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/dim-drop.html) · [屏幕清洁遮罩仍可见，长按为何无法退出](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/clean-freeze.html)
