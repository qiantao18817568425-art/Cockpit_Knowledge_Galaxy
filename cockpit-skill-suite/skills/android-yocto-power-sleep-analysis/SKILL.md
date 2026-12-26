---
name: android-yocto-power-sleep-analysis
description: Use when Android, Yocto/Linux, or MCU shows STR/suspend entry failure, repeated wake, unexpected PowerManager.wakeUp, suspend_noirq/clkchk abort, wake IRQ, post-resume black screen, or KL15, ACC, D-state, CarPower, and DisplayPower inconsistencies.
---

# Android / Yocto 休眠唤醒诊断

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先证明系统是否真正进入稳定休眠，再讨论谁把它唤醒。`PowerManager.wakeUp`、suspend abort 和睡后 IRQ 是三类不同事件；不得跨 suspend attempt 拼接因果链。

## 必读参考

处理每个问题前，完整读取 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。其中包含 attempt 台账、稳定睡眠区间、clkchk/runtime-PM、IRQ 映射、CarPower/Display 竞态和匿名示例。

## 三类事件强制分叉

1. **Framework 主动请求**：应用或系统服务调用 `PowerManager.wakeUp`；记录 caller 和调用理由。它是软件请求，不自动证明系统从 STR 恢复。
2. **休眠进入失败**：在 freezer、device、late、`suspend_noirq`、`clkchk` 或 platform enter 前后 abort；该 attempt 根本没有形成稳定睡眠。
3. **睡后真实唤醒**：该 attempt 已完成 suspend 并存在稳定睡眠区间，随后由已映射 wake source/IRQ 触发 resume。

## 强制流程

1. 为每次 `suspend entry` 分配 `A001...` attempt ID，记录前置状态、各阶段、结果、稳定区间、wake/exit；不同 attempt 不合并。
2. 先区分冷启动、重启和同一 boot 内的 STR resume；用 boot ID、boottime 连续性、reset/boot reason 与 PM 回调证明。
3. 从当前项目状态表解释 KL15/ACC、D1/D2/D3_SA/D3_Sleep/D4；没有定义时原样记录，不硬编码休眠深度。
4. 对 Framework wake 记录 PID/TID、UID、进程、调用栈、reason/tag、eventTime、调用前后 wakefulness/interactive 状态。
5. 对进入失败找最早 blocker；将 `clkchk` 的 CRTC/PLL/SMI 活跃追到 display、clock consumer、runtime-PM 与回调顺序。
6. 对真实唤醒用当前 boot 的 `/proc/interrupts`、`wakeup_sources`、irqchip/设备树/驱动映射 IRQ，并检查 pending、trigger、wakeup enable 和计数变化。
7. 对齐 CarPower、DisplayPowerController、PowerManager、屏幕/背光请求，判断是否存在 sleep/display request 竞态。
8. 将 fallback、retry、强制关钟、reset、重启和业务恢复与触发/直接根因分开。
9. 用户声称“整夜反复拉起”时，统计多个完整睡眠—唤醒周期、间隔、稳定睡眠时长和 wake 分布；单次 abort 或 wake 不足以定性。

## 输出契约

依次输出：

1. 结论：事件类型、attempt ID、是否真正睡着、直接原因、置信度。
2. attempt 台账与稳定睡眠区间。
3. 冷启动/重启/resume 判定和项目电源状态映射。
4. wake caller、blocker 或 IRQ 映射证据。
5. CarPower/DisplayPower 竞态、反证、排除项和缺失证据。
6. 触发 owner、直接修复 owner、验证 owner。
7. 最小实验和补充日志。

## 红线

- 不把 `PowerManager.wakeUp` 调用直接等同于硬件唤醒。
- 不把 `PM: suspend entry`、screen off 或 D 状态直接等同于成功 STR。
- 不把 noirq abort 描述成“睡后被唤醒”。
- 不固化裸 IRQ 号、电源状态数值、时延或阈值。
- 不把 fallback/retry/reset 后恢复直接写成根因。
- 证据不足时只给“初步责任域 + 待验证假设”。

## 解锁时的电源裁决

分轮记录唤醒源、点火、特殊模式、MCU 模式仲裁、Host 接收和屏幕使能。标出同包值、后续增量和缓存读值各自时效。若重新握手仍保留原模式，检查业务退出后哪项输入先变、仲裁多久切换。用同条件下单独改变该输入的实验核验优先级和退出延时。

## 供电窗口与恢复竞争

将唤醒原因、通信开始、背光使能、恢复耗时和掉电仲裁画到同一轮时序。采集边界短于报文周期时，首帧和末帧不能当作真实起停。用受控台架覆盖冷起、再次唤醒、恢复中断与稳定就绪，核实 MCU 监控窗口。

对照阅读　[NVdata 挂载失败时的两级恢复和 MCU 超时约束](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/mount-recovery-flow.html) · [组合键重启后仪表恢复，中控亮度到了却没有下发](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/reboot-backlight.html) · [CAN 唤醒候选帧一直出现，能确定起发和停发吗](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/can-wake-window.html)
