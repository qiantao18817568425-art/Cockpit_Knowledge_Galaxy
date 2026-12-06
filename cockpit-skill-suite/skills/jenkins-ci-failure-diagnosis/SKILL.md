---
name: jenkins-ci-failure-diagnosis
description: Diagnose Jenkins or CI build failures, Android/AOSP release logs, signing failures, HSM, cert/key, image packaging, DPM/firmware build, compiler/test failures.
---

# Jenkins CI Failure Diagnosis

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


Use this skill for Jenkins, CI, build, signing, image packaging, release pipeline, and Android/AOSP build failures.

## Analysis flow

1. Find the first real error, not the last cascading error.
2. Identify the failed stage, command, target image/module, and workspace path.
3. Separate warnings that can be ignored from fatal errors.
4. Check cert/key/HSM/signing/image packaging details when present.
5. Identify owner: build system, security/signing, module owner, infra, dependency.
6. Provide exact next commands or files to inspect.

## Output format

1. Conclusion
2. First fatal error
3. Failed stage/module/image
4. Why it failed
5. Warnings that can be ignored
6. Owner and next action
7. Suggested Jenkins/log grep commands
