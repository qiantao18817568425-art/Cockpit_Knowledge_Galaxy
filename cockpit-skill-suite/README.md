# 座舱问题诊断 Skill 评审包

这是一个独立评审包，不会自动修改 `<本地资料目录>/skills` 或全局 `AGENTS.md`。包内目标结构为 21 个 Skill：5 个保留的 TPM / 工程交付 Skill、1 个综合路由 Skill、15 个技术专项 Skill。

## 建议评审顺序

1. 阅读 [KNOWLEDGE-COVERAGE.md](KNOWLEDGE-COVERAGE.md)，确认《问题分析思路》、“大黑屋”代表性案例和本地白名单材料的使用范围。
2. 阅读 [MIGRATION.md](MIGRATION.md)，确认原 9 个 Skill 如何兼容并拆成 21 个入口。
3. 阅读 [SKILL-MAP.md](SKILL-MAP.md)，确认 21 个入口的边界及组合关系。
4. 重点评审 `skills/smart-cockpit-log-diagnosis` 的通用时间线、证据等级和路由契约。
5. 按业务域评审各专项目录中的 `SKILL.md` 和 `references/diagnostic-playbook.md`。
6. 需要更新全局路由时，人工合并 [AGENTS.routing-snippet.md](AGENTS.routing-snippet.md)；本包不会自动改写现有规则。
7. 查看 `VALIDATION-REPORT.md` 中的结构校验、场景复测、安装演练及已知限制。
8. 使用 `SHA256SUMS.txt` 校验评审和传递过程中 清单列出的当前包文件是否发生变化。

## 目录结构

```text
cockpit-skill-suite/
├── README.md
├── SKILL-MAP.md
├── MIGRATION.md
├── KNOWLEDGE-COVERAGE.md
├── AGENTS.routing-snippet.md
├── VALIDATION-REPORT.md
├── SHA256SUMS.txt
├── install.ps1
└── skills/
    ├── smart-cockpit-log-diagnosis/
    ├── ... 15 个技术专项入口 ...
    └── ... 5 个 TPM / 工程交付入口 ...
```

每个重整或新增的诊断 Skill 包含：

- `SKILL.md`：触发条件、强制流程、边界与输出契约；
- `references/diagnostic-playbook.md`：详细诊断链、证据签名、排除项、owner 和最小实验；
- `agents/openai.yaml`：显示名称、简述和默认调用提示。

## 安装脚本

默认仅预览，不会写入目标目录：

```powershell
.\install.ps1
```

人工评审并确认后，显式应用：

```powershell
.\install.ps1 -Apply
```

也可指定测试或自定义目录：

```powershell
.\install.ps1 -TargetRoot '<本地资料目录>/skills'
.\install.ps1 -TargetRoot '<本地资料目录>/skills' -Apply
```

应用模式会先将目标中同名 Skill 移到带时间戳的 `skills-backup-*` 目录，再安装新版本；不删除不在本包中的其他 Skill。若批次中途失败，脚本会逆序移出本轮新版本并恢复全部已备份目录，避免新旧混装。目标末级必须是专用 `skills` 目录；脚本拒绝盘符根、错误层级、Codex 系统 Skill 根、系统保护目录、重解析点链以及与包内源目录互相包含的目标。

## 使用原则

- 历史案例是匿名方法与假设来源，不是新问题的证明材料。
- 项目状态值、IRQ、DTC、camera ID、displayId、GPIO、超时和阈值必须从当前版本字典、配置、代码或运行数据确认。
- 恢复动作只用于区分假设，不自动等于根因。
- 证据不足时输出“初步责任域 + 待验证假设 + 置信度”，不强行定责。


## T12T 统一报告交付（2026-12-06）

21个入口均已加入本地 `references/t12t-report-delivery.md` 与 `assets/ant-report.css`，各技能单独复制时仍可读取完整报告规范。版本为 `T12T-Report-Ant-20261206`：HTML默认使用用户已确认的Ant Design风格，首页和聊天直接解释原因与定位边界，保留专业方法、脱敏与原生输出格式。生成或改版最终HTML时配合sn-md-to-html-report。此次不改写全局AGENTS或自动安装其他位置。

安装器现支持新增报告引用/样式，以及现有三项诊断技能的周复盘引用；其他路径保护、备份和回退行为保留。当前完整性以SHA256SUMS.txt为准；旧VALIDATION-REPORT.md属于历史测试，不代表本轮执行。
