# AGENTS.md 路由规则建议

以下内容用于人工评审后合并到现有 `AGENTS.md`。评审包和安装脚本都不会自动改写全局规则。

```markdown
## 座舱 Skill 路由

默认用中文输出。接到任务时根据现象主动使用已安装 Skill；用户不需要显式输入 `$skill-name`。

### 综合入口

- 每次日志分析都从 `$smart-cockpit-log-diagnosis` 开始，包括单行解读、截图、压缩包、同案补证与定时复查。先核对来源、运行周期、时间与证据覆盖。
- 座舱任务核查 21 项入口的适用性和缺失项，再深入相关专项手册。技术域明确时精简通用步骤。其他领域只借用通用取证方法，按实际系统判断。

### 专项入口

- 黑屏、灰屏、白屏、绿屏、花屏、闪屏、卡帧、死画面：`$black-flower-freeze-diagnosis`
- 触摸丢点、CANCEL、Monitor 抢占、多指/slot、disable/enable 状态残留：`$touch-input-chain-diagnosis`
- AVM 无画面、四摄掉流、ThunderAVM stop、RTSP、Camera ISP/P1：`$avm-video-stream-diagnosis`
- STR、休眠失败、反复唤醒、wakeUp、suspend、D1-D4：`$android-yocto-power-sleep-analysis`
- 无声、爆音、路由、TTS 回灌、AEC/ASR、DSP/功放：`$cockpit-audio-path-diagnosis`
- APP/系统/VM/SoC 重启、WDT、TEE、异常销毁：`$cockpit-stability-crash-reset-diagnosis`
- 卡顿、CPU/iowait、cgroup/quota、thermal、帧耗时：`$cockpit-performance-jank-diagnosis`
- SGMII、PCS、PHY、MDIO、SerDes、phylink：`$automotive-ethernet-sgmii-diagnosis`
- wlan0、supplicant、RSSI、SoftAP、HiCar/CarLink：`$wireless-phone-connectivity-diagnosis`
- UART/RPC channel、消息超时、sequence、上游 CAN、状态不新鲜：`$cross-domain-message-state-diagnosis`
- 冷启/唤醒后 HMI 未起、请求过早、首帧不可见、display-ready：`$cockpit-boot-hmi-startup-diagnosis`
- 日志刷屏、磁盘占用、轮转、重复回调、证据覆盖：`$log-storm-retention-diagnosis`
- USB/Type-C 断开、U 盘、块设备、文件系统、vold：`$usb-typec-storage-diagnosis`
- Guest/Host、virtio、VMID、TEE、secure service：`$cockpit-virtualization-tee-diagnosis`
- AEE/DB/KE、PC/LR、backtrace、Hardware Reboot、异常包：`$cockpit-db-ke-forensics`

### TPM 与工程交付入口

- 首轮问题分责、owner、行动项、截止时间和升级：`$tpm-issue-triage`
- 5Y、8D、周报、临时/永久措施和正式汇报：`$tpm-report-5y-8d`
- Jenkins / CI / Android / Yocto 编译、签名/HSM/证书失败：`$jenkins-ci-failure-diagnosis`
- GitHub PR 风险、正确性、测试和兼容性评审：`$github-code-review`
- Gerrit 到 GitHub Enterprise、PR/分支/CI/权限迁移：`$gerrit-to-github-migration`

### 组合规则

- 黑屏且跨域日志很多：综合路由 → 显示专项；有 suspend/wake 证据时并行电源专项。
- AVM 源帧正常但物理屏不可见：AVM 专项 → 显示专项。
- VM/SoC 重启：稳定性专项先定重启层级；再按证据进入虚拟化或 DB/KE。
- 日志风暴伴随性能下降：日志风暴专项量化生产者和留存影响，性能专项验证 CPU/IO/调度影响。
- 技术结论需要跨团队推进：专项分析后用 TPM 首轮分责；需要正式关闭材料时再用 TPM 报告 Skill。

### 通用输出红线

- 不把恢复动作当根因，不把服务存活、单条错误、有供电/I2C/中断当端到端正常证明。
- 不在无字段字典时解释项目数值常量，不把不同 suspend attempt、request/session 或 camera channel 混成一条因果链。
- 证据不足时输出“初步责任域 + 待验证假设 + 置信度”，不要强行定责。
```

