---
name: github-code-review
description: Review GitHub pull requests or local code changes for correctness, risk, tests, backwards compatibility, maintainability, and automotive cockpit integration impact.
---

# GitHub Code Review

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


Use this skill for PR/code review, especially when the project involves automotive cockpit, Android, Yocto, BSP/FW/HMI, CI, scripts, or platform integration.

## Review principles

1. Focus on correctness, regression risk, concurrency/timing, resource leak, error handling, logs, and tests.
2. Do not nitpick style unless it affects maintainability.
3. Distinguish blocking issues from suggestions.
4. Check whether tests or verification evidence are included.
5. For vehicle/cockpit changes, call out power state, display, AVM, input, and cross-domain side effects.

## Output format

- Summary
- Blocking issues
- Non-blocking suggestions
- Missing tests/verification
- Risk assessment
- Suggested review comment text
