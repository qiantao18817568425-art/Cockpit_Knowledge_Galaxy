# 从原 9 个 Skill 到 21 个 Skill

## 兼容性策略

原 9 个 Skill 的目录名全部保留，因此现有显式调用不会因改名失效。变化集中在职责收敛和新增专项入口：综合日志 Skill 从“大而全分析器”调整为路由器，显示、电源、AVM 三个专项补齐案例分叉，其余分类拆成 12 个新 Skill。

| 原 Skill | 本包处理 | 兼容性说明 |
|---|---|---|
| `smart-cockpit-log-diagnosis` | 重写为统一时间、证据等级、责任置信度和专项路由器 | 名称保留；详细领域 SOP 下沉到专项 |
| `black-flower-freeze-diagnosis` | 重整为显示异常专项 | 名称保留；补物理屏/接口/内容源和四层显示模型 |
| `android-yocto-power-sleep-analysis` | 重整为电源休眠专项 | 名称保留；补主动 wake、入睡失败、睡后 IRQ 三分 |
| `avm-video-stream-diagnosis` | 重整为 AVM 专项 | 名称保留；补源端无帧、业务主动 stop、ISP/P1 三叉 |
| `tpm-issue-triage` | 保留正文 | 只对 description 做 YAML 引号兼容修复，正文不变 |
| `tpm-report-5y-8d` | 原样保留 | 无功能变更 |
| `jenkins-ci-failure-diagnosis` | 原样保留 | 无功能变更 |
| `github-code-review` | 原样保留 | 无功能变更 |
| `gerrit-to-github-migration` | 原样保留 | 无功能变更 |

## 新增的 12 个专项

| 新 Skill | 从原综合范围中拆出的职责 |
|---|---|
| `touch-input-chain-diagnosis` | evdev、InputReader、InputDispatcher、Monitor、窗口和 App 触控链 |
| `cockpit-audio-path-diagnosis` | 播放、采集、AEC/ASR、DSP/功放、爆音卡音和无声链 |
| `cockpit-stability-crash-reset-diagnosis` | App、Android、VM、Host、SoC/MCU 的崩溃/复位层级 |
| `cockpit-performance-jank-diagnosis` | CPU/IO/cgroup/thermal、线程调度和端到端卡顿 |
| `automotive-ethernet-sgmii-diagnosis` | MAC/PCS/SGMII、PHY/MDIO、DTS、SerDes 与有线 Link |
| `wireless-phone-connectivity-diagnosis` | wlan0 STA、SoftAP、supplicant、HiCar/CarLink 和手机互联 |
| `cross-domain-message-state-diagnosis` | 物理字节链、RPC channel、消息分发、上游 CAN 与状态新鲜度 |
| `cockpit-boot-hmi-startup-diagnosis` | power/display/service/request/first-frame/HMI-ready 启动里程碑 |
| `log-storm-retention-diagnosis` | 日志量化、生产者、首个偏离点、轮转和证据留存 |
| `usb-typec-storage-diagnosis` | USB 断开、枚举、块设备、文件系统、vold 和 Framework |
| `cockpit-virtualization-tee-diagnosis` | Guest/Host、virtio、VMID、TEE 和 secure service |
| `cockpit-db-ke-forensics` | AEE/DB/KE 异常包、PC/LR/backtrace 和触发/防御责任 |

## 推荐迁移步骤

1. 先评审综合路由和 15 个技术专项的职责边界。
2. 用安装脚本的默认 dry-run 检查 21 个目标动作。
3. 在临时目录或测试账户运行 `-Apply`，确认 Skill 发现、中文元数据和显式 `$skill-name` 调用。
4. 人工合并 `AGENTS.routing-snippet.md`，避免自动覆盖现有自定义规则。
5. 观察一轮真实问题后，再决定是否在生产账户安装。

