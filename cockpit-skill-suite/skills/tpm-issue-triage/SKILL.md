---
name: tpm-issue-triage
description: "Convert vague technical issues into TPM triage output: phenomenon, impact, boundary, suspected domains, owner, next action, deadline, risk, escalation. Use for multi-team automotive cockpit issues with unclear responsibility."
---

# TPM Issue Triage

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


Use this skill when a technical issue is unclear and needs TPM-level organization rather than immediate coding.

## TPM responsibility

TPM should not replace architect/module owner/root-cause owner. TPM must make the issue executable by defining phenomenon, impact, boundary, evidence, suspected owners, next actions, deadline, and escalation path.

## Output format

1. Problem phenomenon
2. Occurrence time / frequency / trigger
3. Impact scope
4. Current evidence
5. Initial boundary and suspected domains
6. Next action owner table
7. Deadline and verification criteria
8. Risk level
9. Escalation decision

## 接口协查

按接口记录预期输入、实际状态、预期输出、对端收到的内容和证据位置。区分首轮牵头、触发方、直接修复方、接口与恢复策略方和验证方。每项行动给出验证判据和所需材料，未知人员及期限写待确认。

## Rules

- Do not assign root cause without evidence.
- Distinguish first-analysis owner from final root-cause owner.
- Use clear action verbs: check, reproduce, provide log, confirm, patch, verify, close.
- Make every next step have an owner and expected output.

## 按最后交付物分责

将升级异常先分为候选缺失、镜像对象为空、索引异常、分段未确认和结果汇总不符。每一段指定输入提供方、输出消费方、应交证据和推翻条件。优先协调能补齐首个缺失接口的团队，不根据最终提示指定根因责任人。

对照阅读　[预约升级已触发，为什么提示缺少 SoC 子包](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/soc-candidate.html) · [两轮立即升级通过校验，却未构造出本机镜像列表](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/image-empty.html) · [同一任务其他 ECU 报成功，座舱却在 ZIP 索引阶段终止](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/zip-index.html) · [预约升级在第 40 块中止，如何解释 MCU 的成功回复](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/cwc-block.html) · [U 盘升级提示失败，SoC 已运行目标版本](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/usb-result.html) · [DoIP 诊断例程收到请求后，业务结果为何仍然失败](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/routine-result.html)

## 内存保护方案的验收证据

按配置记录、提议值、运行生效值和实车对照组织验收。由平台确认分支与名单版本，业务方确认主进程和服务进程，测试方记录同负载的播报中断、切回耗时与保护范围内退出数。

[查阅参数与验证步骤](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/pressure.html)
