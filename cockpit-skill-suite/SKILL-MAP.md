# 座舱问题诊断 Skill 路由图

本评审包共规划 21 个 Skill：5 个 TPM / 工程交付 Skill 保留，1 个综合路由 Skill，15 个技术专项 Skill。综合路由只负责统一时间、证据等级、责任置信度和专项分流；具体诊断规则由专项 Skill 负责。

## 入口选择

所有日志研判先用 `smart-cockpit-log-diagnosis` 确认材料范围、对时和证据边界。下表“首选 Skill”表示完成通用检查后应深入的专项，补证和复查也沿用这一顺序。

| 用户问题或日志特征 | 首选 Skill | 必要时组合 |
|---|---|---|
| 日志量大、跨 Android / Yocto / Kernel / MCU，暂不清楚技术域 | `smart-cockpit-log-diagnosis` | 路由到下列专项之一或多个 |
| 黑屏、灰屏、白屏、绿屏、花屏、闪屏、卡帧、死画面 | `black-flower-freeze-diagnosis` | 电源、AVM、性能、稳定性 |
| 触摸丢点、CANCEL、Monitor 抢占、多指异常、disable/enable 后状态残留 | `touch-input-chain-diagnosis` | 启动 HMI、电源、性能 |
| AVM 无画面、四摄掉流、主动停流、RTSP、P1/ISP watchdog | `avm-video-stream-diagnosis` | 显示、电源、性能、稳定性 |
| STR、休眠失败、反复唤醒、wakeUp、suspend、D1-D4 | `android-yocto-power-sleep-analysis` | 显示、触摸、音频、稳定性 |
| 无声、爆音、TTS 回灌、AEC、ASR 误触发、DSP/功放链 | `cockpit-audio-path-diagnosis` | 电源、性能、跨域消息 |
| APP/系统/VM/SoC 重启、WDT、TEE、异常包、资源销毁 | `cockpit-stability-crash-reset-diagnosis` | 虚拟化、DB/KE、对应前序专项 |
| 卡顿、CPU、iowait、cgroup、quota、thermal、帧耗时 | `cockpit-performance-jank-diagnosis` | 显示、AVM、日志风暴 |
| SGMII、PCS、PHY、MDIO、SerDes、phylink、有线 Link | `automotive-ethernet-sgmii-diagnosis` | 仅 Link 后的 L3 可与通用网络分析组合 |
| wlan0、supplicant、RSSI、SoftAP、HiCar/CarLink、手机互联 | `wireless-phone-connectivity-diagnosis` | Link 后的 DHCP/IP/DNS 分支 |
| UART/RPC channel、消息超时、sequence、上游 CAN、状态不新鲜 | `cross-domain-message-state-diagnosis` | 启动、电源、音频或业务专项 |
| 冷启/唤醒后 HMI 未起、请求过早、首帧不可见、display-ready | `cockpit-boot-hmi-startup-diagnosis` | 显示、电源、跨域消息 |
| 日志刷屏、磁盘占满、轮转失效、重复状态回调、证据被覆盖 | `log-storm-retention-diagnosis` | 性能、触发该风暴的业务专项 |
| USB/Type-C 断开、U 盘异常、块设备、文件系统、vold | `usb-typec-storage-diagnosis` | 电源、启动、性能 |
| Guest/Host、virtio、VMID、TEE、secure service、VM watchdog | `cockpit-virtualization-tee-diagnosis` | 稳定性、显示、DB/KE |
| AEE/DB/KE、PC/LR、backtrace、Hardware Reboot、异常包取证 | `cockpit-db-ke-forensics` | 稳定性和触发域专项 |

## 保留的 TPM / 工程交付 Skill

| 目标 | Skill |
|---|---|
| 首轮问题分责、owner、行动项、截止时间和升级判断 | `tpm-issue-triage` |
| 5Y、8D、周报、临时/永久措施、领导或客户汇报 | `tpm-report-5y-8d` |
| Jenkins、CI、Android/Yocto 编译、签名/HSM/证书失败 | `jenkins-ci-failure-diagnosis` |
| GitHub PR 风险、正确性、测试和兼容性评审 | `github-code-review` |
| Gerrit 到 GitHub Enterprise、PR/分支/CI/权限迁移 | `gerrit-to-github-migration` |

## 推荐组合顺序

1. 先用 `smart-cockpit-log-diagnosis` 建共同时间轴、证据等级和主路由；问题技术域已经明确时可直接进入专项。
2. 专项 Skill 只判断自己的直接失效链，同时把交叉证据路由给相邻专项，避免一个 Skill 重复承载所有领域知识。
3. 技术结论需要跨团队推进时再用 `tpm-issue-triage`；需要正式关闭材料时再用 `tpm-report-5y-8d`。
4. 证据不足时只给“初步责任域、待验证假设、置信度”，不因恢复动作、服务存活或单条报错强行定责。

