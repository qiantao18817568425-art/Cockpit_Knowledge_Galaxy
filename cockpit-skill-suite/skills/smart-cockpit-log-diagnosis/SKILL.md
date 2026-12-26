---
name: smart-cockpit-log-diagnosis
description: "日志分析统一入口。适用于单条日志、截图、归档包、补充证据和多域复查。先核对来源、时间和首个异常，再分流到适用的座舱专项。"
---

# 座舱综合日志诊断

单条报错、单文件、归档包与同案续查均从此处开始。座舱任务按当前清单检查 21 项入口的适用性，记录已读、缺失及深入使用的手册。非座舱日志只使用通用取证步骤，依实际系统选用术语、专项和交付格式。

## T12T 统一报告与原因交付约定

执行 T12T 分析、报告修正或正式报告交付时，先完整读取本技能随附的 [统一报告与交付规范](references/t12t-report-delivery.md)。该规范补充默认 Ant Design 风格、首页原因/主线图、证据、响应式、离线/A4、实际核验与聊天说明；本技能的专业流程、参考资料、输出内容、证据边界和脱敏要求仍须完整执行。

生成或改版最终 HTML 时同时应用 sn-md-to-html-report，先完成计划再实现；调查及责任判断仍用本技能。用户当次指定其他风格或交付格式时优先遵从，不为代码评审、CI、迁移或 TPM 强制额外生成 HTML，也不重复询问已确认的默认风格。聊天交付应直接说明已知原因/判断、来源定位与待验证边界，不能只给报告链接。


## 核心原则

先统一事实，再路由专项。综合入口负责证据盘点、时间归一、跨域时间线、置信度和输出契约；不要在这里重复专项根因流程。

入口页重入时出现局部暗闪或三维物体跳变，联合启动与显示专项核对任务复用和首帧交接。周期报文疑似维持唤醒时，先由跨域消息专项确认接收窗口，再由电源专项核对网络管理请求和驻留记录。

## 执行流程

1. 锁定现象、触发条件、影响范围、复现次数和目标时窗。
2. 清点 Android、Yocto/Linux、Kernel、MCU、QNX、异常包与归档文件；记录来源与可读范围。先按大小筛选，用 SHA-256 确认副本，按归档成员与轮转窗口复核重叠。保留真实重试。
3. 用共同事件锚点统一 wall clock、monotonic、boottime、epoch、时区和重启前后时间。按运行代次分段校时。误差区间相接或重叠时只记同窗，无法校准时保留各域原顺序。
4. 将每条证据标成：直接证据、强相关证据、背景噪声、反证或缺失证据。
5. 标明最后有效输入与首个可证实的异常输出。只有状态允许、按约定应输出、等待窗已满且观测完整时，才判定未输出。区分直接失效、此前触发、加剧因素与后续清理。
6. 按下表加载一个主专项；跨域时只组合必要专项。

| 主线 | 专项 Skill |
|---|---|
| 黑屏、花屏、白/绿屏、冻帧、闪屏、串行器独立测试图（PATGEN） | `black-flower-freeze-diagnosis` |
| 触摸、多指、CANCEL、InputReader/InputDispatcher | `touch-input-chain-diagnosis` |
| AVM、摄像头无流、主动 stop、ISP/P1、有帧无画面 | `avm-video-stream-diagnosis` |
| STR、suspend、wakeUp、noirq、IRQ 唤醒 | `android-yocto-power-sleep-analysis` |
| 无声、音频路由、AEC、ASR、功放/A2B | `cockpit-audio-path-diagnosis` |
| 多应用启动崩溃、类加载或访问拒绝、Crash、WDT、复位、VM 被销毁 | `cockpit-stability-crash-reset-diagnosis` |
| CPU、内存、I/O、卡顿、调度、降频 | `cockpit-performance-jank-diagnosis` |
| SGMII、PCS、MDIO、PHY、SerDes 以太网 | `automotive-ethernet-sgmii-diagnosis` |
| Wi-Fi、蓝牙、热点、CarPlay、HiCar | `wireless-phone-connectivity-diagnosis` |
| OTA 提交成功后异步失败、整包与子包识别、DoIP 例程等待 | `cross-domain-message-state-diagnosis` |
| UART/IIC/CAN/RPC、跨域状态不同步、CAN 回放波形缺失 | `cross-domain-message-state-diagnosis` |
| 开机动画、HMI/Launcher、首帧、启动慢 | `cockpit-boot-hmi-startup-diagnosis` |
| 日志刷屏、重复调用、轮转、留存不足 | `log-storm-retention-diagnosis` |
| USB 断开、Type-C、U盘、vold、挂载 | `usb-typec-storage-diagnosis` |
| VMID、Hypervisor、virtio、TEE、安全域 | `cockpit-virtualization-tee-diagnosis` |
| DB/KE/NE/HWT/SWT、串口反复 Oops、Modem EE、异常包判重、PC/LR/栈 | `cockpit-db-ke-forensics` |

一份串口日志跨多轮启动时，先标出刷写或主动复位边界。按启动轮次保留原文件行号和本轮时钟，再由取证专项核对故障指令，稳定性专项核对转储与重启。看到显示监控任务告警时，交给显示专项核对同一工作项的来源和退出过程。

同一采集包可包含多条故障链。先按应用、进程世代、目标与尝试分行，保留来源重叠关系。只有同一输入、对应调用与结果能相互关联时，才合并为共同原因。异常包由取证专项判读，重启范围由稳定性专项确认。

7. 需要项目推进时再组合 `tpm-issue-triage`；需要正式材料时再组合 `tpm-report-5y-8d`。

## 输出契约

按以下顺序输出：结论、时间线、关键证据、排除项、初步责任域与置信度、下一步 owner、补充日志或验证动作。证据不足时写“待验证假设”，不要强行定责。

完整的时间归一、证据等级、归档安全、路由边界和案例使用规则见 [references/diagnostic-playbook.md](references/diagnostic-playbook.md)。

## 常见错误

- 用不同系统的墙上时间直接排序。
- 把服务存活、供电/I2C 正常或单条 error 当成功能链闭环。
- 用恢复动作替代根因，用同窗背景错误替代因果链。
- 递归解压或全文扫描巨量日志，忽略目标时窗和敏感信息。

## 日志关键词释义

分析时逐项记录新识别、补充和纠正的日志关键词，包括用户确认的解释。保留可搜索的原词、取值、版本与运行域、出处、含义和证据边界。同名异义分别说明，缺失的枚举定义标为待查。日志分析 HTML 在目录和正文单列“日志关键词释义”，逐条可复制并链接证据。暂缓 HTML 时先记入本案记录。

## 重启与数据清除请求

区分页面提示、真实输入、服务调用、系统重置请求、启动控制块写入、恢复环境执行和后续数据状态。入站事务的调用身份须关联进程代次和实际动作，异步执行线程不能单独证明原始调用方。检查 MasterClear、rebootWipeUserData、setup-bcb 与 Data wipe complete 时，先区分恢复记录所属的启动轮次。缺少同轮结果时，只记录已确认的最远阶段。优先采用历史记录和隔离模拟验证，避免在真实用户数据上复现擦除。

## 公开报告的证据核对

以案例和版本登记证据，保留选取依据、匿名日志卷、行号或相对时刻、检索词、计数分母和反证。逐项核查原稿的图表、证据卡、锚点及后续勘误在公开版中的去向。对照截图、波形、代码或测试时保留来源差异。仅有摘要、归并记录或外链不能视为完整报告。复查正文、隐藏内容、链接、内嵌资源及元数据的脱敏结果。

## 相似主诉的分流

从用户说的“闪退”同时查应用致命异常、系统服务看门狗与客体内核首发。用同一操作前后的进程、服务和 VM 代次筛选，先记录最小发生变化的层级。对照新的可交互页面、服务重连和宿主心跳，分别验证应用恢复与跨域恢复。

对照阅读　[个人中心反复闪退，如何追到控件构造阶段](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/view-init.html) · [登录切页后，图像处理错误回调发生非法读取](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/login-mml.html) · [个人中心退出现场的两轮内核对照与重建证据](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/login-mml-review.html) · [SOA 服务连续崩溃为何扩大到两次 Framework 重建](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/service-watchdog.html) · [四起客体内核异常的共同等待点与 SCP 合入复盘](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/scp-integration.html)

## 复扫、修订与证据定位

对每一版保留容器清单、解析器纳入规则、计时分母和对应选行。重叠段以来源及行号判重，同一批复扫按版本对照。遇到脚本生成的表格，离线只读提取内嵌数据，核对条目总数和缺测值。不要把静态正文为空判作数据缺失，也不要执行原稿脚本。

对照阅读　[MT8668 多域日志诊断手册，按现象查到验证点](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/log-pack.html) · [多域日志包如何归并并保留原始来源](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/log-export-design.html) · [MT8668 与 MT8678 日志归档对照，哪些材料可以合并](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/log-interop.html) · [3 GiB 日志预算能保存多久，按七个采集段复算](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/log-capacity-first.html) · [日志运行时长复核，如何把宿主覆盖与 Android 客体分开](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/log-capacity.html) · [从 25 类日志建立可追溯的分域时间轴](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/rtc-correction.html) · [两次设时成功，哪一次真正改变了日期](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/rtc-correction-index.html)

## 从多域材料恢复业务拓扑

先列物理端口与运行域，再标注复用通道、虚拟设备、订阅者和实际消费终点。宿主、客体和 MCU 分别记录数据、控制和电源路径。每条跨域边至少找一组同轮发送与接收证据，通用拓扑未核实时保留为候选。

对照阅读　[NVdata 挂载失败时的两级恢复和 MCU 超时约束](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/mount-recovery-flow.html) · [车设电源状态迟到，等待主要发生在虚拟网口配址前](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/hmi-link.html) · [MT8678 开机里程碑与双域计时基准](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/mt8678-boot.html) · [环视旁路与前视网络流的接口和带宽核算](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/avm-bypass.html) · [相机首帧未到，何时才应触发恢复](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/camera-ready.html) · [MT8668 与 MT8678 日志归档对照，哪些材料可以合并](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/log-interop.html)
