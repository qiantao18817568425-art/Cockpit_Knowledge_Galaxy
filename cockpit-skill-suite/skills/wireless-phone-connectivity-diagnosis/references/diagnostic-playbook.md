# 无线与手机互联诊断手册

## 目录

- [1. 角色、对象与隐私映射](#1-角色对象与隐私映射)
- [2. 先证明连接链](#2-先证明连接链)
- [3. L2断链与L3不可用](#3-l2断链与l3不可用)
- [4. 从断链点反向取证](#4-从断链点反向取证)
- [5. reason与locally_generated边界](#5-reason与locally_generated边界)
- [6. STA、SoftAP与并发模式](#6-stasoftap与并发模式)
- [7. HiCar、CarLink与DMSDP状态机](#7-hicarcarlink与dmsdp状态机)
- [8. 恢复动作与周期任务](#8-恢复动作与周期任务)
- [9. 证据账本、排除项与交叉路由](#9-证据账本排除项与交叉路由)
- [10. 责任矩阵](#10-责任矩阵)
- [11. 补充日志与最小实验](#11-补充日志与最小实验)
- [12. 匿名本机主动关闭案例](#12-匿名本机主动关闭案例)
- [13. 输出模板与项目常量](#13-输出模板与项目常量)

## 1. 角色、对象与隐私映射

第一步不是搜索“Wi-Fi error”，而是回答谁以什么角色连接谁：

```text
STA链：车机 STA/wlan0 → 外部 AP/手机热点 → DHCP/IP/Internet

SoftAP链：车机 SoftAP/ap0 → 手机客户端 → DHCP/NAT/互联数据通道

手机互联链：BLE/蓝牙发现 → DMSDP/session/PIN → Wi-Fi角色切换
           → STA或SoftAP链 → IP通道 → HiCar/CarLink协议激活
```

接口名仅作常见示例，实际名称从当前系统获取。填写映射表：

| 对象 | 必填信息 | 输出脱敏形式 |
|---|---|---|
| STA | 接口、radio/chip、目标AP角色 | `<STA>`、`<AP-A>` |
| SoftAP | 接口、并发模式、客户端角色 | `<SOFTAP>`、`<PHONE-A>` |
| 网络身份 | SSID、BSSID/MAC、network ID | 一致哈希或`<SSID-A>/<BSSID-A>` |
| 手机互联 | 协议、device/session、阶段 | `<DEVICE-A>/<SESSION-A>` |
| 调用方 | package、uid/pid、服务角色 | `<PHONE-CONNECT-APP>/<CALLER-UID>` |
| 用户/车辆 | 用户动作、ACC/电源、驾驶状态 | 事件角色，不输出个人或车辆唯一标识 |

不得输出原始SSID、BSSID/MAC、设备ID、账号、PIN、Cookie、token、VIN或可还原身份的package。内部关联可使用脱敏后仍稳定的一致占位符。

## 2. 先证明连接链

### 2.1 STA连接里程碑

按当前安全类型取证；不适用的阶段标为N/A：

| 阶段 | 合格证据 | 首个缺失时的方向 |
|---|---|---|
| scan | 目标网络被扫描、频段/信道/能力可见 | radio、国家码、扫描策略、AP广播 |
| authentication | auth请求与结果 | 安全类型、凭据、AP拒绝、兼容性 |
| association | assoc请求/响应及目标BSSID | AP容量、驱动、roam、参数 |
| WPA/4-way | EAPOL/密钥协商完成或当前协议等价证据 | 凭据、安全套件、重放/超时；不得输出密钥 |
| Supplicant connected | `COMPLETED`、`CTRL-EVENT-CONNECTED`或当前版本等价状态 | Supplicant/driver事件闭环 |
| Framework connected | Client mode、NetworkAgent/Connectivity连接状态 | Framework状态同步 |
| Internet validation | DHCP/IP/route/DNS/probe | 仅在L2仍连接后进入L3 |

“Framework connected”与“Internet validated”是两个里程碑：前者证明网络对象建立，后者证明网络可用性。

### 2.2 手机互联连接里程碑

```text
发现设备 → 建立device/session → PIN/认证 → advertising/角色协商
→ 请求STA或SoftAP切换 → L2连接 → DHCP/IP通道 → 协议握手/激活
```

每阶段保留输入、输出、返回码和同一device/session关联。仅“蓝牙已连”不能证明Wi-Fi数据通道或HiCar激活成功。

## 3. L2断链与L3不可用

### 3.1 判定表

| Supplicant/L2 | Framework网络 | NetworkMonitor/DNS/HTTP | 定性 |
|---|---|---|---|
| DISCONNECTED/deauth/disassoc | Lost/Disconnected | 后续失败 | L2断链，probe通常是结果 |
| COMPLETED/关联保持 | Connected | probe/DNS失败 | 已连接但L3/Internet不可用 |
| COMPLETED | Framework Lost | 不确定 | Framework状态同步或NetworkAgent生命周期待查 |
| 接口被关闭 | Mode manager shutdown | 后续全部失败 | 本机关闭/模式切换，不先查RF |

NetworkMonitor probe失败、DNS timeout或HTTP不可达，不会自动证明Wi-Fi断开。只有Supplicant/driver或接口状态给出L2断点，才写“STA断链”。

### 3.2 L3入口

在关联仍保持时依次检查：

1. DHCP discover/request/offer/ack或静态地址配置。
2. 地址、掩码、网关、VLAN及route。
3. ARP/邻居可达、DNS配置与解析。
4. captive portal、validation、HTTP/HTTPS probe。
5. 多网络选择、默认网络和VPN/防火墙策略。

L2已断时，停止用DHCP/DNS解释最初断链。

## 4. 从断链点反向取证

### 4.1 先锁定真实断点

优先使用当前版本的：

- `CTRL-EVENT-DISCONNECTED`或等价Supplicant事件；
- driver/firmware deauth、disassoc、link loss；
- WifiService或mode manager主动关闭接口；
- roam开始、失败与目标BSSID切换；
- 接口remove/down、radio reset或firmware recovery。

以断点为T0，先向前回溯调用者和状态变化，再查看T0后的清理日志。不要从最后一条NetworkMonitor错误倒序猜根因。

### 4.2 断链前质量表

| 指标 | 只使用哪个窗口 | 能支持什么 | 常见误用 |
|---|---|---|---|
| RSSI | 断链前仍在关联时 | 信号趋势与突降 | 用关闭后的sentinel值倒推弱信号 |
| TxFail/TxTimeout | 断链前增量 | 上行失败、队列或空口异常 | 只看累计值或无时间基准 |
| BSSID | 断链前后角色化标识 | roam、AP切换或目标变化 | 输出原始BSSID |
| deauth/disassoc | 原始方向、发起方与状态 | 本机、AP或驱动动作候选 | 裸reason数字直接定责 |
| roam | scan、候选、切换、结果 | 漫游失败链 | 把任何BSSID变化都称异常 |

`RSSI=-127`、`UNINITIALIZED`或当前平台的无效测量值，若发生在Wi-Fi关闭/接口销毁后，只表示没有有效关联测量。阈值和sentinel必须由当前版本定义，不写成通用常量。

### 4.3 调用链回溯

检查顺序：

```text
用户/车辆/周期事件 → 手机互联状态机 → App/API调用
→ WifiService caller审计 → WifiController/ActiveModeWarden
→ ClientModeManager/SoftAP manager → Supplicant/driver事件
→ Framework网络丢失 → NetworkMonitor后续结果
```

记录调用时间、caller角色、请求值、返回值和状态机前后状态。若调用先于断链且执行链闭环，优先于同窗RF或probe噪声。

## 5. reason与locally_generated边界

reason数字、枚举文本和`locally_generated`语义必须引用当前项目的wpa_supplicant、Framework、vendor driver源码或字典。不得把其他Android版本、芯片或历史案例的裸数字解释复制过来。

### 5.1 最大解释范围

| 观测 | 可以支持 | 不能单独推出 |
|---|---|---|
| reason数字 | 记录当前事件字段 | 固定含义、发起方、根因 |
| `locally_generated` | 本地栈生成/上报的断开候选 | 必然是用户、某App或Framework bug |
| WifiService `setWifiEnabled(false)` | Framework收到关闭请求 | 请求一定执行、一定由目标App业务逻辑错误触发 |
| caller package/uid | 调用身份关联 | package名称本身就是责任结论 |
| mode managers shutdown | 关闭请求进入执行链 | 最初触发者是谁 |

### 5.2 本机主动关闭闭环

以下同一时窗、同一实例的组合可形成高置信闭环：

1. WifiService记录`setWifiEnabled(false)`或当前版本等价关闭API。
2. caller package/uid映射到脱敏后的业务角色。
3. WifiController/ActiveModeWarden/ClientModeManager执行关闭。
4. 随后出现`locally_generated`断开或接口shutdown。
5. 断链前RF质量和失败计数无异常趋势，且无更早远端deauth证据。

此时直接原因是本机主动关闭；根本触发仍需回到caller状态机、用户动作或车辆事件。

## 6. STA、SoftAP与并发模式

### 6.1 第一分叉

- `wlan0`/STA：车机作为客户端连接外部AP或手机热点。
- `ap0`/SoftAP：车机作为热点供手机接入。

常见接口名不保证当前项目一致，必须用接口类型、mode manager和hostapd/supplicant角色确认。

### 6.2 不得混用的证据

| 事件 | 归属 | 对STA断链的意义 |
|---|---|---|
| hostapd/SoftAP start-stop | 热点链 | 仅在并发策略或全局关闭传播链成立时相关 |
| ap0客户端加入/离开 | 热点客户端 | 不能证明STA连接外部AP变化 |
| wlan0 Supplicant disconnect | STA链 | STA L2直接证据 |
| 全局Wi-Fi disable | 共同控制面 | 可同时拆除STA和SoftAP，需追触发者 |
| concurrency mode switch | 共同资源策略 | 需证明它先于并导致目标接口变化 |

STA断开后同窗`ap0`变化通常是全局关闭或并发重配置的伴随结果；不能反过来把热点状态当作STA根因。

## 7. HiCar、CarLink与DMSDP状态机

### 7.1 分阶段取证

| 阶段 | 关键上下文 | 失败方向 |
|---|---|---|
| BLE/蓝牙发现 | device角色、session、发现来源 | 扫描、权限、对端兼容 |
| DMSDP/session | create/bind、状态、generation | stale session、重入、跨进程状态 |
| PIN/认证 | 用户输入、请求/应答、超时 | 无输入、错误session、认证失败 |
| advertising | 谁启动、目标设备、停止条件 | 无设备仍启动、周期任务误入 |
| Wi-Fi角色切换 | STA/SoftAP目标、API caller、并发模式 | 主动关闭、模式冲突、切换失败 |
| IP数据通道 | DHCP、地址、socket/session | L3或通道建立失败 |
| 协议激活 | HiCar/CarLink状态与返回码 | 上层协议、兼容性、恢复策略 |

### 7.2 上下文门槛

任何“周期任务触发互联动作”的结论必须同时具备：

- 当前device/session有效且与目标手机一致；
- 是否有用户输入、PIN或车辆事件；
- 周期任务进入前后的状态和防重入条件；
- 任务确实调用关闭/切换API，并传播到STA/SoftAP；
- 正常周期样本为何不产生同样用户可见结果。

仅看到固定间隔或同窗advertising/PIN日志，只能列相关性，不能定根因。

## 8. 恢复动作与周期任务

### 8.1 恢复动作边界

| 动作 | 能支持 | 不能自动证明 |
|---|---|---|
| reconnect | 连接状态可重新建立 | 原因是RF、AP或Framework |
| 删除配对/网络记录 | 持久化状态参与恢复范围 | 原记录损坏或用户配置错误 |
| 重启手机互联服务 | App/session状态被重建 | 底层Wi-Fi没有问题 |
| 重启Wi-Fi | Framework/driver/firmware状态被重建 | 根因位于哪一层 |
| 整机重启 | 全链路被重建 | 任何具体模块责任 |

恢复前先保存断点、caller、session、Supplicant和mode manager状态，避免恢复动作销毁现场。

### 8.2 周期性判断

至少覆盖多个完整周期，并比较：

- 每轮是否进入同一状态和同一调用路径；
- Wi-Fi已关闭时任务是否仍执行但不产生新断链；
- 重新连接后是否在下一个周期再次触发关闭；
- 禁用该任务或修正session门槛后故障是否消失。

周期吻合提升假设优先级；只有动作与结果重复闭环才构成因果证据。

## 9. 证据账本、排除项与交叉路由

### 9.1 证据等级

| 类型 | 示例 |
|---|---|
| 直接证据 | STA disconnect、接口shutdown、WifiService关闭请求及执行链 |
| 强相关证据 | 断链前RSSI稳定且TxFail不增长；caller状态机紧邻关闭 |
| 反证 | Supplicant持续COMPLETED，反对L2断链；无用户输入，降低手动关闭假设 |
| 背景噪声 | STA断开后的NetworkMonitor失败、无关ap0客户端变化 |
| 缺失证据 | 无reason字典、无caller uid、无device/session、无断链前RF窗口 |

### 9.2 必列排除项

- `ap0`变化不等于`wlan0`断链。
- NetworkMonitor/DNS/HTTP失败且Supplicant仍COMPLETED，不等于L2断链。
- 关闭后的`RSSI=-127`/`UNINITIALIZED`不证明断链前弱信号。
- 裸reason数字不构成发起方或根因。
- `locally_generated`单独不等于用户或App主动关闭。
- 周期同窗不等于周期任务导致断链。
- reconnect、删配对或重启恢复不等于根因。

### 9.3 交叉路由

- MDIO、PCS、SGMII、铜口PHY属于 `automotive-ethernet-sgmii-diagnosis`，与无线L1/L2证据链完全分开。
- MCU/车辆事件通过RPC/CAN触发互联状态变化时，组合 `cross-domain-message-state-diagnosis`。
- STR、D状态、radio供电或唤醒后接口异常时，组合 `android-yocto-power-sleep-analysis`。
- Link保持且有队列增长、事件延迟、线程阻塞或timeout证据时，才组合 `cockpit-performance-jank-diagnosis`。
- 有线与无线仅在Link建立后的DHCP/IP/route/DNS层共享检查方法。

## 10. 责任矩阵

| 最早断点 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| scan不可见 | Wi-Fi driver/firmware、RF或扫描策略 | radio、scan结果、国家码、AP广播 | 硬件、AP |
| auth/assoc/4-way失败 | Supplicant、安全配置或对端兼容 | 完整阶段、当前字典、对端结果 | AP/手机、Framework |
| 断链前RF/Tx恶化 | 空口、天线、driver/firmware或AP | RSSI趋势、TxFail增量、deauth方向 | 硬件、对端 |
| caller关闭Wi-Fi并闭环 | 调用App/手机互联状态机 | package/uid、调用栈、业务条件、执行链 | WifiService、产品策略 |
| Framework无caller误关闭 | Wi-Fi Framework/策略 | mode state、调用来源、状态转换 | SystemUI、App |
| STA正常而SoftAP失败 | SoftAP/hostapd、并发或国家码策略 | ap0/hostapd、channel、client、mode manager | Driver、手机 |
| Supplicant保持连接但无网络 | DHCP/IP/route/DNS/validation | L2连续、地址和probe链 | AP、网络服务 |
| HiCar/CarLink某阶段缺输出 | 对应互联协议阶段owner | device/session、输入输出、返回码 | 蓝牙、Wi-Fi、App |
| power/cross-domain先触发 | 电源或跨域接口owner | 状态消息、ACK、radio生命周期 | Wi-Fi、手机互联 |

责任落到“最后有输入、首个无预期输出”的最小域。WifiService执行调用不等于Framework是触发责任方。

## 11. 补充日志与最小实验

### 11.1 统一采集

- 同步记录用户动作、车辆状态、STA/SoftAP角色、device/session与monotonic时间。
- 覆盖连接前、连接、断点前、断点、清理和恢复；周期问题覆盖多个完整周期。
- 采集侧可保留关联字段，报告前统一脱敏并检查截图、文件名和命令输出。

### 11.2 Wi-Fi主链

- wpa_supplicant连接、状态、roam、disconnect及当前reason字典。
- WifiService caller审计、WifiController/ActiveModeWarden、ClientModeManager。
- wificond、driver/firmware scan/auth/assoc/deauth与radio reset。
- 断链前RSSI、TxFail/TxTimeout、link speed、BSSID角色和roam状态。
- `dumpsys wifi`或当前平台等价状态，确保脱敏网络身份。

### 11.3 SoftAP与手机互联

- SoftAP manager、hostapd、ap0生命周期、channel和并发模式。
- HiCar/CarLink/DMSDP的device/session、PIN/认证、advertising、角色切换和API调用栈。
- 用户输入、蓝牙/BLE状态、车辆事件及周期任务generation。

### 11.4 L3与性能

- 仅在L2保持时采集DHCP、地址、route、DNS、validation/probe。
- 有延迟假设时补队列、线程、binder、event loop和调度证据；高日志量本身不等于性能根因。

### 11.5 最小实验

1. 固定AP/手机和物理位置，复现并保存断链前质量及调用链。
2. 在获批环境阻止目标caller执行关闭API，其他条件不变，观察STA是否保持。
3. 禁用目标周期任务或修正device/session门槛，比较下一个完整周期。
4. 分别运行STA-only与STA+SoftAP并发，验证ap0变化是触发还是结果。
5. 保持L2连接，独立替换DHCP/DNS/probe条件，验证L3分支。
6. reconnect前后对比状态，但不把恢复成功写成原因。

## 12. 匿名本机主动关闭案例

**现象：** `<STA>`已连接`<AP-A>`，断链前RSSI稳定、TxFail无增长。WifiService记录`<PHONE-CONNECT-APP>`调用`setWifiEnabled(false)`，随后mode manager关闭客户端接口并出现`locally_generated`断开。同窗还有`<SOFTAP>`状态变化和NetworkMonitor probe失败；当前未提供reason数字字典。

**判断：**

- 已连接链：Supplicant和Framework连接证据成立。
- 最早直接动作：脱敏手机互联App请求本机关闭Wi-Fi。
- L2结果：STA由本地关闭链拆除。
- SoftAP变化：全局Wi-Fi状态或并发模式重配置的伴随结果，不是STA根因。
- NetworkMonitor失败：L2拆除后的下游结果，不是最初断点。
- reason：缺当前字典，不解释裸数字；现有调用与执行链已足以判断主动关闭机制。
- RF：断链前质量正常，降低弱信号和空口失败假设。

**责任边界：** 手机互联状态机owner解释为何在该device/session和用户/车辆上下文调用关闭；WifiService/Framework负责证明caller审计和执行链正确。AP、RF与SoftAP仅做反证或协查。

**最小实验：** 保持相同AP、手机和状态机条件，单独阻止该caller关闭Wi-Fi；若断链消失，再恢复调用并验证故障随同一session条件重现。另采正常周期样本，确认周期任务本身与实际关闭动作的差异。

## 13. 输出模板与项目常量

```markdown
## 结论
- 最早断点：
- 直接原因：
- 待验证触发：
- 置信度：

## 角色映射
| 角色 | 脱敏接口/设备/session | 目标功能 |

## 时间线
| 时间 | STA | SoftAP | Framework/调用方 | L3/互联 | 证据等级 |

## L2/L3与信号
| Supplicant状态 | RSSI趋势 | TxFail/TxTimeout | reason字典 | NetworkMonitor |

## 责任与下一步
| Owner | 补充日志/单变量实验 | 预期判定 |
```

以下内容必须从当前版本、芯片、法规域和项目字典获取：接口名、reason数字与语义、`locally_generated`实现、RSSI sentinel/阈值、Tx统计口径、超时、周期、国家码、信道、并发能力、package/uid映射及手机互联状态枚举。历史案例只用于生成可验证假设，不复制其标识、常量或责任结论。
