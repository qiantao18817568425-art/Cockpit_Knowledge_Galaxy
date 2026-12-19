---
name: black-flower-freeze-diagnosis
description: Use when cockpit displays show black, gray, white, green, corrupted, flashing, frozen, stuck, split, rolled, or intermittently blank images, including single-screen, multi-screen, backlight-on, post-suspend, post-hotplug, Android, Weston, SerDes, or video-source cases.
---

# 黑花死卡显示诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

把“物理屏、逻辑 displayId、输出接口、内容源”先映射，再诊断像素在哪一层停止。服务存活、供电正常、I2C 可读、控制器已初始化或某处仍有 FPS，都只证明一个节点，不能证明整条显示链正常。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含四层模型、屏幕映射、分型、差异实验、跨域路由、证据契约和责任矩阵。

## 强制流程

1. **统一对象**：记录物理屏位置、displayId/Weston output、SoC 接口、SerDes 支路、内容源和对应证据；未知项明确标注未知。
2. **定现象边界**：区分黑、灰、白、绿、花、闪、冻；记录背光、持续时间、触发场景、单屏/多屏、是否自恢复。
3. **建立时间线**：按共同事件锚点对齐 Android、Weston/Yocto、kernel、MCU；墙上时间未同步时不得直接比较先后。
4. **逐层判定**：分别给出背光与显示控制器、物理链路、合成内容、视频源四层的正向证据、反证和缺失证据。
5. **执行差异实验**：优先比较 Android/Weston 截图、SoC pattern、hotplug、link retrain、单支路复位及故障前后寄存器。先声明实验注入点和实际动作范围。串行器独立出图按手册第 4 节核对图案和时钟来源。
6. **收敛边界**：多屏先找公共点，单屏先找独立支路；同时检查首次 init 与 resume/hotplug/recovery 是否执行了同等必要配置。若监控回调触发入队告警，按手册第 6 节追查工作项代次。
7. **拆原因链**：分别写“触发原因、直接失效点、伴随现象”。恢复动作只提高假设置信度，不自动等于根因。
8. **路由交叉域**：按参考中的可观察条件并行路由电源、AVM、性能或启动诊断，保留显示侧直接失效点。

## 输出契约

依次输出：

1. 结论：现象类型、直接失效层、触发假设、置信度。
2. 物理屏映射与影响范围。
3. 时间线与最早偏离点。
4. 四层证据表：直接证据、相关证据、背景、反证、缺失。
5. 排除项及排除边界。
6. 初步责任矩阵：触发 owner、直接修复 owner、验证 owner。
7. 下一步补充日志和最小区分实验。

证据不足时给“初步责任域 + 待验证假设”，不得强行定责。

## 常见错误

- 把 displayId 固定解释为某块物理屏。
- 把背光亮、进程存活、lock 单值或截图正常解释为端到端正常。
- 把 hotplug、retrain、重启后的恢复直接写成根因。
- 把最早出现的背景错误当触发，或把伴随的 lock 丢失当唯一原因。
- 把某案例的电源枚举、GPIO 极性、寄存器默认值、帧率阈值或接口拓扑当通用常量。
