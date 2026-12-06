# 知识来源与覆盖说明

## 来源使用范围

本评审包以《问题分析思路》作为一级分类骨架，以“大黑屋”项目中的历史会话作为案例经验来源，并从 `<本地资料目录>/日志` 中只读取经过筛选的总结材料。历史案例用于补充诊断分叉、证据形态、排除逻辑和责任边界，不作为新问题的直接证据。

### 已纳入

- `<本地资料目录>/问题分析思路.md`：12 个一级技术分类和通用分析方法。
- “大黑屋”项目：建立了 167 个会话标题索引，并对显示、触控、AVM、电源、音频、稳定性、性能、网络、USB、跨域消息、虚拟化、异常包、日志风暴和启动 HMI 等代表性案例做深入提炼。
- `<本地资料目录>/t29_merged_summary.json`：仅使用问题分组和摘要，不搬运原始日志。
- 两份匿名显示恢复链 Markdown 分析报告、最终分类表，以及经人工审阅的 AVM / 稳定性脚本内方法说明。

### 明确排除

- 原始超大日志、压缩包、全量抓取文件和临时 inspect 数据。
- `feishu.env`、`jira_cookies.txt`、Cookie、令牌、密钥及其他认证信息。
- VIN、设备唯一标识、服务站信息、原始对话全文和可识别个人的信息。
- 没有字段字典支持的项目常量解释；例如未知状态值 `-1` 不固化成通用含义。

## 《问题分析思路》分类到 Skill 的映射

| 一级分类 | 主 Skill | 补充拆分或交叉路由 |
|---|---|---|
| 显示异常 | `black-flower-freeze-diagnosis` | AVM、启动 HMI、电源、性能、虚拟化 |
| 触控异常 | `touch-input-chain-diagnosis` | 启动 HMI、电源、性能 |
| AVM / 视频 | `avm-video-stream-diagnosis` | 显示、性能、电源、稳定性 |
| 音频异常 | `cockpit-audio-path-diagnosis` | 电源、跨域消息、性能 |
| 电源 / 休眠 / 唤醒 | `android-yocto-power-sleep-analysis` | 显示、稳定性、启动 HMI |
| 重启 / 死机 / Crash | `cockpit-stability-crash-reset-diagnosis` | 虚拟化、DB/KE 和各前序触发域 |
| 性能 / 卡顿 | `cockpit-performance-jank-diagnosis` | 显示、AVM、日志风暴 |
| 以太网 | `automotive-ethernet-sgmii-diagnosis` | 有线 Link 后的 L3 网络可用性 |
| 无线 / 手机互联 | `wireless-phone-connectivity-diagnosis` | STA、SoftAP、HiCar/CarLink 和 L3 可用性 |
| 跨域消息 / 状态 | `cross-domain-message-state-diagnosis` | 上游 CAN、RPC channel、业务消费者 |
| 启动 / HMI | `cockpit-boot-hmi-startup-diagnosis` | 显示、电源、跨域消息 |
| 日志风暴 / 留存 | `log-storm-retention-diagnosis` | 性能和实际产生日志的业务专项 |

## 从案例知识新增的独立入口

- `cockpit-virtualization-tee-diagnosis`：处理 Guest/Host、virtio、TEE、VM watchdog 和 VM 资源销毁边界。
- `cockpit-db-ke-forensics`：处理异常包读取顺序、PC/LR/backtrace、Hardware Reboot 和“触发责任 / 防御责任”双责任输出。
- `usb-typec-storage-diagnosis`：固定 USB→枚举→块设备→文件系统→vold→Framework 的链路，并避免把 xHCI 端口号直接解释为物理 Type-C 口。

## 证据使用原则

- 先同步跨域时间，再按“直接证据、强相关证据、背景、反证、缺失证据”分级。
- 区分触发因素、直接失效点、加剧因素和恢复动作；恢复成功只提升假设置信度，不自动等于根因。
- 每个专项都应输出排除项、初步责任域、最小验证实验和需要补充的日志。
- 大黑屋历史内容只被抽象成匿名方法和证据签名；本包不复制原会话文本。
