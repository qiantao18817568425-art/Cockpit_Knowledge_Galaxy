---
name: cockpit-db-ke-forensics
description: Use when cockpit exception packages, AEE/DB/KE artifacts, tombstones, panic dumps, watchdog records, Hardware Reboot metadata, fault registers, or matched-build symbols must be analyzed to distinguish JE, NE, ANR, KE, HWT, SWT, driver faults, and reset mechanisms.
---

# Cockpit DB/KE Forensics

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## Purpose

Use an exception package to determine the failure class, first trustworthy fatal event, direct mechanism, evidence boundary, and responsibility split. Treat package forensics as evidence work: labels and trailing business logs are clues, not conclusions.

除非用户另有要求，默认用中文输出。

Before analyzing a case, read [the diagnostic playbook](references/diagnostic-playbook.md) completely. Apply only the current platform's field dictionary and the exact software build represented by the package.

## Non-negotiable rules

- Follow the fixed package order. Do not start from a familiar stack line or the last business log.
- Prefer `PC/LR`, fault instruction, fault address, and status-register evidence over preceding business messages. Use a trace only at its stated unwind confidence.
- Require matched Build ID, version, image, modules, and relocation basis before naming a symbol as causal. Wrong or unverified symbols mean **no symbol-level conclusion**.
- Separate the crash execution context, direct crash/reset mechanism, trigger input or upstream responsibility, and kernel/driver defensive responsibility.
- Treat a kernel worker, process, or thread name only as execution context unless provenance proves business ownership.
- Keep native tombstones separate from kernel dumps. Bind every artifact to its boot ID, VM generation, and time basis before correlating it.
- Never hardcode exception types, reason codes, register meanings, addresses, symbols, or reset semantics across versions. If the current dictionary is unavailable, mark the field `unknown`.
- Report truncation, missing coverage, time discontinuities, corrupted unwind state, and collection failure as evidence limitations.
- Share only sanitized process/module names, address offsets, and evidence summaries. Never expose payloads, keys, or identity data.

## Fixed package workflow

Execute these gates in order:

1. **Manifest, metadata, and integrity** — inventory files; check sizes, hashes when supplied, completeness, truncation, collection status, coverage window, and time bases.
2. **Exception class/type and dump availability** — read class/type as version-scoped metadata; record whether Java, native, kernel, watchdog, reset, and symbol artifacts actually exist.
3. **Boot/VM/process/thread/CPU identity** — bind boot ID, host continuity, VMID and generation, uptime, process, thread, CPU, and package creation time.
4. **PC/LR/SP/fault address/status** — preserve raw values privately; report only sanitized offsets and current-architecture interpretations.
5. **Matched-build symbols/backtrace/call trace** — verify build identity first, then symbolize and grade unwind confidence.
6. **First fatal** — find the earliest event that proves the failing mechanism in the same boot or VM generation.
7. **Preceding context** — inspect inputs, timeouts, resource pressure, and subsystem warnings only after the fatal anchor is known.
8. **Reset/reboot corroboration** — cross-check watchdog, reset reason, bootloader, MCU/PMIC, host/VMM, and recovery evidence.

Stop at any failed gate that makes later interpretation unsafe. State what remains provable and what becomes hypothesis.

## Classify, then reason

Route JE, NE, ANR, KE, HWT, SWT, and Hardware Reboot using the branch table in the playbook. A type label does not override artifact content.

In particular, `Hardware Reboot + HW_WDT + no process info + no panic/Oops/Call trace` routes first to stability/watchdog analysis, not automatically to a typical KE. No stack may mean the watchdog reset occurred before persistence, or that collection failed; preserve both hypotheses.

If current-dictionary-confirmed invalid input came from HAL/userspace and a driver failed to reject it before panicking, assign **upstream trigger responsibility** and a **driver defensive defect**. Do not collapse that chain into one-sided blame.

## Cross-route when required

- Route reset scope, watchdog ownership, and reboot continuity to the stability domain.
- Route VM kill/destroy/recreate, guest-host continuity, and virtual interrupt/queue evidence to virtualization.
- Route ACC/IGN, suspend, backup-power, PMIC, or power-state transitions to power analysis.
- Route proven trigger inputs to the corresponding functional domain such as camera, display, audio, network, or storage.

Cross-routing adds owners; it does not erase the direct mechanism established by the package.

## Output contract

Return these sections in order:

1. **Conclusion and confidence** — failure class, direct mechanism, and confidence.
2. **Package integrity and identity** — coverage, time basis, boot/VM generation, build and symbol match.
3. **Fixed-order evidence table** — every workflow gate, result, source, and limitation.
4. **First fatal and timeline** — preceding context, fatal anchor, reset corroboration, and post-reset cleanup separated.
5. **Register/symbol/unwind assessment** — sanitized offsets and high/medium/low/invalid confidence.
6. **Responsibility matrix** — execution context, direct mechanism owner, upstream trigger, defensive defect, and cross-route owners.
7. **Exclusions and unresolved hypotheses** — explicitly state what the evidence does not prove.
8. **Missing materials and minimum validation** — owner, action, expected discriminator, and suggested deadline.

Never force a root cause when integrity, build matching, or causal continuity is insufficient.

## 首个故障、诊断重入和内存内容的证明边界

遇到相关情形时读取 [本周案例沉淀](references/weekly-evidence-2026-11-29.md)；只复用方法，案例参数和责任结论不得跨版本套用。

## AEE 批量判重

多份异常包、Modem ASSERT、串口反复 Oops 或连续复位时，在上述取证顺序基础上按[样本、签名与生命周期](references/aee-recurrence.md)分别计数。只有串口片段时，标出缺失的异常包、符号和上下文，逐轮比较可核实的故障位置。

## 区分故障簇与首发位置

先对清单去重，再按构建、运行代次、内核相对时间和首发栈建立事件表。共同等待超时与各分支的首次非法访问分别编码。将异常处理期间的重复 Oops、上轮缓冲和新实例超时列入后续链。跨报告共用一条首发时只计一次。

对照阅读　[19 份基带异常包如何区分重复与复发](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/modem-ee.html) · [MT8668 宿主反复内核异常，三轮指向到期定时器](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/host-timer.html) · [MT8668 看门狗复位，CPU0 的喂狗缺口从何而来](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/watchdog.html) · [无线 CarPlay 接入后，显示任务异常如何演变为客体重启](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/carplay-mml.html) · [登录切页后，图像处理错误回调发生非法读取](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/login-mml.html) · [个人中心退出现场的两轮内核对照与重建证据](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/login-mml-review.html) · [四起客体内核异常的共同等待点与 SCP 合入复盘](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/scp-integration.html)
