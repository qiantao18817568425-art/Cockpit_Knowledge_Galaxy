---
name: gerrit-to-github-migration
description: Plan migration from Gerrit linear commit workflow to GitHub Enterprise, including PR process, branch strategy, code review, CI, large AOSP repos, permissions, Copilot pilot, and governance.
---

# Gerrit to GitHub Migration

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


Use this skill when planning or evaluating a migration from Gerrit to GitHub Enterprise or introducing PR-based workflows.

## Analysis areas

1. Current workflow: Gerrit change review, linear commits, repo size, CI hooks, permissions.
2. Target workflow: PR review, protected branches, CODEOWNERS, Actions/Jenkins integration, release branches.
3. Risk: AOSP huge repos, history size, storage, access control, traceability, audit, network.
4. Pilot: select 1-2 repositories, 5-10 Copilot/GitHub users, define success metrics.
5. Rollout: migration phases, training, governance, fallback.

## Output format

1. Migration conclusion
2. Current vs target workflow table
3. Pilot plan
4. Technical risks and mitigations
5. Process changes
6. Cost/infra questions
7. Decision checklist
