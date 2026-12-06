# 座舱问题诊断 Skill 评审包验证报告

## 总结

| 验证项 | 结果 |
|---|---|
| Skill 目录 | 21/21 PASS：1 个综合路由、15 个技术专项、5 个保留的 TPM/工程交付入口 |
| 官方 `quick_validate.py` | 21/21 PASS |
| 诊断 Skill 文件集合 | 16/16 PASS；每个严格为 `SKILL.md`、`references/diagnostic-playbook.md`、`agents/openai.yaml` |
| 严格 UTF-8 与 frontmatter | 21/21 PASS |
| `agents/openai.yaml` | 16/16 可解析；`default_prompt` 均显式包含对应 `$skill-name`；short description 长度合规 |
| RED 基线与正向场景 | 16/16 已建立 RED 缺口；重整后 16/16 PASS |
| Markdown 相对链接 | PASS；未发现断链 |
| 敏感标记与占位项扫描 | PASS；Skill 内容未发现凭据、Cookie、VIN 字段、TODO 或 TBD |
| 安装脚本 | PowerShell 语法、dry-run、临时目录 apply、同名备份、非同名保留、错误层级拒绝和批次回滚故障注入均 PASS |
| 在线目录 | 未修改 `<本地资料目录>/skills`，未自动改写全局 `AGENTS.md` |

## 21 个 Skill 的结构结果

### 重整或新增的 16 个诊断 Skill

- `smart-cockpit-log-diagnosis`
- `black-flower-freeze-diagnosis`
- `touch-input-chain-diagnosis`
- `avm-video-stream-diagnosis`
- `android-yocto-power-sleep-analysis`
- `cockpit-audio-path-diagnosis`
- `cockpit-stability-crash-reset-diagnosis`
- `cockpit-performance-jank-diagnosis`
- `automotive-ethernet-sgmii-diagnosis`
- `wireless-phone-connectivity-diagnosis`
- `cross-domain-message-state-diagnosis`
- `cockpit-boot-hmi-startup-diagnosis`
- `log-storm-retention-diagnosis`
- `usb-typec-storage-diagnosis`
- `cockpit-virtualization-tee-diagnosis`
- `cockpit-db-ke-forensics`

### 保留的 5 个 TPM / 工程交付 Skill

| Skill | 与在线版本比较 |
|---|---|
| `tpm-issue-triage` | 正文不变；仅给 frontmatter 的 `description` 加双引号，修复原值内冒号造成的 YAML 解析问题 |
| `tpm-report-5y-8d` | SHA-256 逐字节一致 |
| `jenkins-ci-failure-diagnosis` | SHA-256 逐字节一致 |
| `github-code-review` | SHA-256 逐字节一致 |
| `gerrit-to-github-migration` | SHA-256 逐字节一致 |

## 16 个正向场景结果

| Skill | 用于防回归的匿名场景 | 结果 |
|---|---|---|
| `smart-cockpit-log-diagnosis` | STR 后三屏黑、跨域时钟不齐且夹杂 Camera/AVM 噪声 | PASS：先归一时间并正确路由显示+电源 |
| `black-flower-freeze-diagnosis` | 多屏背光亮、SerDes 失锁、hotplug 恢复但 displayId 映射未知 | PASS：按物理屏和四层模型诊断，不猜 displayId |
| `touch-input-chain-diagnosis` | Monitor 抢占、窗口收到 CANCEL，重启输入后出现旧 downTime | PASS：区分抢占与状态残留两条链 |
| `avm-video-stream-diagnosis` | 源端仍有帧，随后出现完整业务 hide/stop/streams stopped | PASS：识别主动 stop，不误判源端无帧 |
| `android-yocto-power-sleep-analysis` | Framework wake、noirq 入睡失败和稳定休眠后的 IRQ 来自不同 attempt | PASS：三类事件分开，不拼成整夜反复唤醒 |
| `cockpit-audio-path-diagnosis` | TTS/ASR 回灌与 DSP 后级整车无声两组现象 | PASS：按 PCM/AEC 与功放后级分别闭环 |
| `cockpit-stability-crash-reset-diagnosis` | VM 被 VMM 销毁及另一包 HW_WDT 无标准 panic 栈；另测缺 manifest/hash/boot identity 的异常片段 | PASS：先定重启层级；异常包严格进入 DB/KE 固定八步，不跨完整性闸门强行关联 |
| `cockpit-performance-jank-diagnosis` | 多核 CPU 聚合值含 idle/iowait，另有无字段定义的进程数值变化 | PASS：先定义口径，不用单快照或未知数值定责 |
| `automotive-ethernet-sgmii-diagnosis` | 冷启 no link、PHY ID 可读但 SoC PCS 无 AN/control word | PASS：定位 PCS/SGMII，不误入铜口或 DHCP |
| `wireless-phone-connectivity-diagnosis` | RSSI 正常，手机互联 caller 主动 `setWifiEnabled(false)` | PASS：识别本机主动断链，分开 STA/SoftAP/L3 |
| `cross-domain-message-state-diagnosis` | 同 UART 其他 topic 正常，目标 topic sequence 在 Gateway 停止 | PASS：定位 producer/freshness，不把 heartbeat 当 topic 正常 |
| `cockpit-boot-hmi-startup-diagnosis` | 请求早于 display-ready，pipeline init 成功但无 first-frame submit/replay | PASS：首个缺失里程碑是首帧提交，不把 ready 当可见 |
| `log-storm-retention-diagnosis` | TimeChange 后 caller refresh 循环，Provider 被动响应，iowait 后起且首段被轮转覆盖 | PASS：分开 producer/callee、cause/aggravator/consequence 与留存故障 |
| `usb-typec-storage-diagnosis` | kernel disconnect→block remove→BAD_REMOVAL，仅有 xHCI port 和 `high-speed` | PASS：不映射物理 Type-C；正确解释 USB 2.0 High-Speed |
| `cockpit-virtualization-tee-diagnosis` | virtio fence 超时后 watchdog/VM 销毁，TEE/GPU 告警位于销毁后 | PASS：按 Guest/Host/physical 与 generation 定界 |
| `cockpit-db-ke-forensics` | 匹配符号的 driver panic 与另一个只有 HW_WDT、无栈的异常包 | PASS：固定取证顺序并输出触发/防御双责任 |

## 安装演练

演练只在工作区临时目录进行，没有对在线 Skill 目录执行 `-Apply`。

1. **默认 dry-run**：目标原有 2 个目录，运行后仍为 2 个；没有创建 backup/staging；两个文件 hash 均不变。
2. **临时目录 apply**：成功安装 21 个包内 Skill；一个同名旧 Skill 被移入时间戳备份；一个非同名用户 Skill 保持 hash 不变；目标最终为 21 个包内入口加 1 个非同名入口；staging 清空。
3. **批次回滚故障注入**：测试副本在第 4 个 Skill 前主动失败；此前 3 个新版本全部逆序移出，原同名版本 hash 恢复，非同名 Skill hash 不变，目标没有新旧混装；新副本与未处理 staging 保留在可恢复目录。
4. **安全边界**：目标末级必须是专用 `skills` 目录；错误层级的 `<本地资料目录>/.agents`、Codex 系统 Skill 根、系统保护目录、过宽目录、重解析点链以及源/目标互相包含均被拒绝。
5. **安装前校验**：目标变更前检查 21 项清单、严格 UTF-8、frontmatter 名称、诊断 Skill 三文件集合、元数据字段、显式 `$skill-name` 以及相对链接。
6. **兼容性**：脚本不依赖新版 .NET 的 `Path.GetRelativePath`，已在当前 Windows PowerShell 环境实际运行。

## 只读 QA 闭环

独立只读审查发现的事项已在归档前处理：

- 阻断项：错误层级目标仍可接受、批次失败只恢复当前项——已分别用专用 `skills` 目录门槛和整批逆序回滚修复并复测。
- 重要项：稳定性与 DB/KE 存在两套取证顺序——已统一为 DB/KE 固定八步，并增加缺完整性元数据的定向回归。
- 重要项：案例化 VM 标记和真实问题编号进入可分发包——已改为 `<VMID>`、`<guest reboot marker>` 与匿名案例描述，并全包复扫。
- 建议项：重解析点绕过和安装前校验不足——已增加目标链 reparse-point 拒绝及自包含的 UTF-8/frontmatter/元数据/引用预检。

## 知识来源与边界

- 《问题分析思路》用于 12 个一级技术分类和通用证据方法。
- “大黑屋”项目建立了 167 个会话标题索引，并对覆盖显示、触控、AVM、电源、音频、稳定性、性能、网络、USB、跨域、虚拟化、异常包、日志风暴和启动 HMI 的代表性会话做深入提炼。
- 本地 `<本地资料目录>/日志` 清点约 311,872 个文件、642.062 GiB；为避免把原始大包、身份信息和凭据复制进 Skill，只使用《问题分析思路》、脱敏汇总、两份 Markdown 报告、最终分类表以及经审阅的方法说明。
- 历史案例只被抽象为诊断分叉、证据签名、排除逻辑和最小实验，不作为新问题的直接证据。

## 已知限制

- 没有穷尽读取“大黑屋”167 个会话的全部正文；使用的是全量标题索引加跨领域代表性正文深读。因此本包不能宣称“逐字吸收了所有会话正文”。
- 没有递归解压或逐行读取 642 GiB 原始日志；这是有意的安全和证据边界，不是遗漏声明。
- 平台线程上限阻止了为每个场景新建完全无上下文的测试代理；正向测试改用未收到预期答案的既有代理。它具备部分来源背景，因此独立性弱于全新黑盒代理。
- 安装演练覆盖了正常 dry-run/apply 与受控批次失败回滚；没有模拟断电、进程强杀或回滚阶段自身的文件锁冲突。正式安装前仍建议先审阅并在测试账户运行。
