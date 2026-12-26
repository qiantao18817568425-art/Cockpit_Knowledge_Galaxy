---
name: tpm-report-5y-8d
description: Generate TPM reports, 5Y analysis, 8D-style corrective actions, temporary/permanent measures, weekly reports, leadership summaries, and issue closure material for automotive software projects.
---

# TPM Report / 5Y / 8D

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


Use this skill when the user needs a management-facing technical report, 5Y, 8D, weekly report, issue summary, or corrective-action document.

## Report rules

1. Use clear business language, not only engineering jargon.
2. Separate occurrence cause, escape cause, temporary measure, permanent measure, and verification.
3. Avoid blaming teams without evidence.
4. Make measures executable and verifiable.
5. Include owner, deadline, and validation method when possible.

## 最终定位复盘

收到最终定位、根因或修复反馈后，在同一案件中按日期和版本补充复盘。引用实际核对的架构资料，先说明正常链路，再对照原判断标出失效和传播。分开现场确认、原始证据与尚未验证的环节。按触发场景、正常路径、异常恢复与相邻业务记录复测范围。未验证不写已关闭。

## 5Y format

发生原因和逃逸原因分别追问。下列问题按证据选择，缺证时停在最后有依据的一层，说明反证、缺口与最小验证动作。不得预设流程或管理缺陷。

1. Problem description
2. Why 1: direct failure
3. Why 2: immediate technical cause
4. Why 3: design/process cause
5. Why 4: verification/coverage gap
6. Why 5: management/systemic cause
7. Occurrence cause
8. Escape cause
9. Temporary measure
10. Permanent measure
11. Verification and closure criteria

## Weekly report format

1. Overall status
2. New issues
3. Closed issues
4. High-risk issues
5. Blockers
6. Cross-team coordination
7. Next week plan
8. Items needing leadership support

## 每周去重与证据状态迁移

遇到相关情形时读取 [本周案例沉淀](references/weekly-evidence-2026-11-29.md)；只复用方法，案例参数和责任结论不得跨版本套用。

## 报告覆盖与修复状态

周度按案例标识区分新案、同案补证、历史版本和方法专题。为每件报告核对正文、架构关联、相关技能、验证结果和未决项。发布成功、项目确认、修复落地、回归通过分别计数。缺原始证据时列取证动作，不把摘要或其他轮次结果当作本轮闭环。
