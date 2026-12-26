---
name: cockpit-audio-path-diagnosis
description: Use when cockpit audio has no sound, wrong or intermittent sound, pops, stutter, dropouts, focus/route/zone conflicts, TTS leakage into ASR, unintended vehicle control, uncertain AEC or echo-reference behavior, amplifier/A2B/CLD faults, or audio failures around power transitions.
---

# 座舱音频链路诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先确认真实音频架构和本次音源的实际路径，再定位最早断点。Android、DSP 直出与 Yocto 音频路径使用不同的 mixer、reference 和 owner；任一节点打印成功都不能证明端到端有声或回声闭环有效。

## 必读参考

处理每个案件前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含架构分叉、播放与采集链、AEC 证据、后级硬件、DTC、电源边界、责任矩阵、最小实验和匿名示例。

## 强制流程

1. **定义对象**：记录现象、音源、Usage/Stream、zone、route、session、目标扬声器、是否全车或单音源、触发与恢复动作。
2. **确认架构**：用配置、调用链和实际数据流区分 Android `AudioTrack/Policy/Flinger/HAL`、DSP 直出、Yocto `PulseAudio/ALSA` 及混合路径；未知项标为未知。
3. **对齐时间线**：按 request、session、track、frame/PTS、DTC 和共同电源事件对齐 Android、Yocto、DSP、MCU；时钟未校准时不直接比较墙上时间。
4. **定位播放断点**：沿 `App/Focus/Usage/Zone/Route → Mixer/AudioFlinger → HAL → DSP/AFE → codec/A2B/CLD → amp → speaker` 逐点记录输入、输出和状态。
5. **定位采集回灌断点**：分别追踪扬声器到麦克风的声学回路和播放参考抽头到 Echo Reference 的数字路径。在 AEC 汇合处校准格式、时延与前后 PCM，再查识别与业务动作。
6. **按症状分支**：分别处理无声、爆音、卡音、丢音、错误音源、通话/媒体/提示音冲突；区分 route/focus/zone/session 与 buffer/clock/硬件后级。
7. **拆原因链**：分别写触发原因、直接失效点、加剧因素、伴随现象和恢复动作，不以最后报错模块定责。
8. **设计最小实验**：每次只改变一个可观察条件，保存正常/异常及动作前后状态；离线分析只列方案，设备实验须有相应授权。
9. **交叉路由**：当电源态、资源饥饿、跨系统状态错序或崩溃先于音频异常时，并行路由 power、performance、cross-domain 或 stability，保留音频侧最早断点。

## 强制证据边界

- 提示音中断按进程代次、音源、轨道和计数窗口匹配 `AudioTrack: stop` 与 `frames delivered`。核实重置点、预期全长和停止原因。若计数已达全长，不能因 `STATE_ACTIVE` 判定提前停止。实际出声另核后级输出或同窗录音。

- 普通 logcat 没有 `AEC` 字样，只能说明该日志面未观测到 AEC，不能证明 Echo Reference 或 AEC 不存在。
- TTS 播放期间最低闭环是“ASR 已暂停/门控”或“有证据证明 AEC 有效”至少一项。`AudioTrack` 与 `AudioRecord/ASR` 同时运行且没有闭环证据时，先查系统集成设计，不直接定责 ASR 厂商或识别算法。
- 最高价值证据是同一时窗、同一时间基准的 playback、MIC、Echo Reference、AEC 前与 AEC 后 PCM，并与 ASR/NLU/车控事件对齐。
- Android 已闭环到目标 HAL/DSP playback、正确 route 且 mute off 后仍无声，将边界推到 HAL 后的 codec/CLD/A2B、amp 供电、reset、mute、enable、ready 和 speaker。
- 先按当前项目配置分叉 internal amp、external amp/EAMP。确认内置路径后，不再用外置功放握手解释本次无声；配置数值含义以当前项目定义为准。
- 分开记录 DTC 生产者、传输链和 MCU 转报者。状态码只按当前 DTC 表解释；I2C NACK 可能是器件未上电或仍在 reset 的结果。
- Kernel probe 顺序只证明 SoC/Linux 启动后的驱动顺序，不能证明 MCU 拉起 SoC 之前的电源时序。`power_loss` bootreason 不能当作 STR resume 现场。

## 输出契约

依次输出：

1. 结论：现象类型、真实架构、实际路径、最早断点、直接原因、触发假设和置信度。
2. 时间线与对象映射：音源、zone、route、session、输出端、功放类型和未知项。
3. 播放链与采集/回灌链状态表：正常、异常、未知及证据边界。
4. 关键证据、反证、排除项和缺失证据。
5. 触发 owner、直接修复 owner、加剧项 owner、验证 owner。
6. 下一步补充日志与最小区分实验。

证据不足时输出“初步责任域 + 待验证假设”，不强行定责。

## 常见错误

- 默认所有声音都经过 Android AudioTrack，遗漏 DSP 直出或 Yocto 播放。
- 把 Focus gain、Track running、HAL write、DSP playback 或 mute off 单点当作端到端有声。
- 用“无 AEC 日志”替代 Reference/AEC PCM 取证。
- 看到 ASR 误识别就直接归责识别算法，忽略本机播音回灌和安全门控。
- 在 internal amp 配置下继续追外置功放握手。
- 把 MCU 转报 DTC、I2C NACK、probe 顺序或恢复后正常直接写成根因。
- 固化其他项目的 EAMP 数值、DTC 码、GPIO 极性、超时、采样率或拓扑。

## 区分授权、采集与通话回路

对比口令、按键与触屏入口，按用户代次核对授权检查、唤醒回调和首次有效音频。通话双向无声时把蓝牙和投屏分成两轮，分别测麦克风上行、远端收音、下行渲染与实听。媒体正常只覆盖部分播放链，接线调整后的通话恢复也应补做长通话和重连验证。

对照阅读　[语音口令无法唤醒，如何区分隐私门控与采集异常](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/voice-consent.html) · [蓝牙和 CarPlay 电话双向无声，媒体播放正常](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/call-mic.html)
