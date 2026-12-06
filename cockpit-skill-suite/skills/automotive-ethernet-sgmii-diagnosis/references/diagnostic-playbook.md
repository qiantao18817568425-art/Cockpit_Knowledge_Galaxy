# 汽车以太网 SGMII 诊断手册

## 目录

- [1. 先画当前拓扑](#1-先画当前拓扑)
- [2. 强制分层与 L3 门槛](#2-强制分层与-l3-门槛)
- [3. MDIO 与 PHY ID 的证据边界](#3-mdio-与-phy-id-的证据边界)
- [4. DTS 与启动配置](#4-dts-与启动配置)
- [5. SGMII、1000Base-X、in-band 与 forced](#5-sgmii1000base-xin-band-与-forced)
- [6. PCS 与 PHY 分表取证](#6-pcs-与-phy-分表取证)
- [7. phylink、carrier 与 ethtool 分支](#7-phylinkcarrier-与-ethtool-分支)
- [8. 冷启动时序与 Bootloader handoff](#8-冷启动时序与-bootloader-handoff)
- [9. 恢复动作与单变量 A/B](#9-恢复动作与单变量-ab)
- [10. 证据账本、排除项与交叉路由](#10-证据账本排除项与交叉路由)
- [11. 责任矩阵](#11-责任矩阵)
- [12. 补充日志与最小实验](#12-补充日志与最小实验)
- [13. 匿名冷启动恢复例](#13-匿名冷启动恢复例)
- [14. 输出模板与项目常量](#14-输出模板与项目常量)

## 1. 先画当前拓扑

不要从“网卡 down”直接猜 PHY、MAC 或 DHCP。先按当前 ECU、板卡和端口画图：

```text
                         ┌──────── MDIO/MDC 控制面 ────────┐
                         │                                  ▼
SoC MAC → PCS/PMA/SerDes lane → 外部 PHY 或 Switch host port
                                      ↓（若为 Switch）
                                  Switch fabric
                                      ↓
                           铜口 PHY → MDI/线束 → 对端 PHY
                                      ↓
                    phylink/PHY state → netdev carrier
                                      ↓
                          DHCP → IP → Route/DNS → App

Bootloader/FW ── lane mux、clock/refclk、reset、模式配置 ──┘
Power/PMIC/MCU ── rail、reset、standby/wakeup ────────────┘
```

每次案件记录：

| 对象 | 必填信息 |
|---|---|
| SoC | MAC实例、PCS来源、SerDes lane、驱动与Bootloader是否配置过 |
| 外部器件 | PHY或Switch、host port、user port、MDIO总线与地址映射 |
| 链路模式 | SGMII或1000Base-X、in-band或forced、速率/双工/AN角色 |
| 铜口 | 对端、介质、线束、端口、铜侧AN及Link状态 |
| Linux | netdev、phylink/PHY/fixed-link来源、carrier与`ethtool`状态 |
| 供电时序 | rail、reset、refclk、lane mux、Bootloader与Kernel接管点 |

未知项目写“未知”，不要套用其他车型的端口号、PHY地址或寄存器。

## 2. 强制分层与 L3 门槛

### 2.1 三个 Link 必须分开

| 层 | 问题 | 典型证据 | 下一方向 |
|---|---|---|---|
| SoC↔外部器件 | PCS/SGMII/1000Base-X是否Link | PCS lock、control word、AN complete、host-port状态 | MAC/PCS/SerDes、双端模式、refclk |
| 外部器件↔对端 | 铜口PHY是否Link | BMSR/vendor copper status、对端Link、线缆诊断 | 铜PHY、MDI、线束、对端、铜侧AN |
| Linux状态 | phylink/carrier是否Up | phylink state、carrier、`ethtool`、回调 | 状态同步、IRQ/轮询、driver callback |

“铜口 Link Up 但 SGMII no link”是完全可能的：它把断点收窄到SoC PCS/SerDes与外部器件host port之间，不代表整条以太网已建立。

### 2.2 快速分支

| PCS/SGMII | 铜口PHY | carrier | 结论边界 |
|---|---|---|---|
| Down | Up | Down | 首查host-side SGMII/PCS、模式、时钟和AN状态 |
| Up | Down | Down | 首查铜口PHY、线束、对端与铜侧AN |
| Up | Up | Down | 单独进入phylink/carrier状态同步分支 |
| Up | Up | Up | L1/L2建立；此后才查DHCP/IP/Route/DNS |
| Down | Down | Down | 查共同供电/reset/refclk/配置，并分别证明两个链路状态 |

收到 DHCP timeout、无 IP 或业务离线时，先确认上述三层。Link未建立时，L3错误通常只是结果。

## 3. MDIO 与 PHY ID 的证据边界

### 3.1 ID 可读最多证明什么

读取到预期 PHY ID 只证明：

- MDC/MDIO在该时刻完成了一次可解释事务；
- 该地址有器件响应；
- 被读取的管理寄存器可访问。

它不证明：

- SGMII/1000Base-X SerDes收发、PLL或PCS已锁定；
- 铜口PHY、MDI、线束或对端已Link；
- PHY/Switch内部所有模块、时钟和固件功能正常；
- phylink/carrier或数据收发正常。

“ID可读，所以硬件正常”必须列入排除项中的错误推断。

### 3.2 ID 读不到的第一检查序列

1. 确认器件rail、电压稳定和电源域未隔离。
2. 确认reset-gpios极性、assert/deassert顺序和器件ready条件。
3. 核对strap、MDIO地址、地址冲突、bus mux与目标器件身份。
4. 核对MDC/MDIO pinmux、波形、pull-up、时序与驱动控制器。
5. 核对器件所需refclk/晶振及Bootloader是否提前改变clock/lane。
6. 用示波器或逻辑分析仪区分“无请求、无响应、响应损坏”。

不要在ID不可读时先跳到SGMII AN或DHCP。

## 4. DTS 与启动配置

同时核对DTS、Bootloader、固件默认值和运行时寄存器；任一层都可能覆盖前一层。

| 配置项 | 要证明的事实 | 常见失配 |
|---|---|---|
| `phy-mode` | 实际lane协议与驱动模式 | 一端SGMII、另一端1000Base-X |
| `managed`/in-band | Link状态由in-band还是外部PHY/fixed提供 | 一端等待in-band，另一端forced |
| `fixed-link` | 固定速率/双工及Link来源 | 同时又绑定PHY或参数与对端不一致 |
| `phy-handle` | netdev实际关联哪个PHY/端口 | 绑定铜口而host port状态未纳入，或反之 |
| `reset-gpios` | 极性、时序、共享关系 | 过早释放、二次复位、与其他设备共用 |
| clock/refclk | 频率来源、父时钟、启停与稳定 | Bootloader与Kernel切换造成瞬断或错误父时钟 |
| lane/mux | SerDes lane归属、协议选择、极性 | lane被其他功能占用或handoff后被重配 |

同时检查：

- 驱动probe与phylink创建顺序；
- PHY/Switch固件或patch何时加载；
- Bootloader是否已使能PCS、PLL、lane或解除reset；
- Kernel是否假设“冷态”而实际继承了Bootloader状态，或反过来；
- suspend/resume、warm reboot与cold boot是否走不同初始化路径。

## 5. SGMII、1000Base-X、in-band 与 forced

SGMII与1000Base-X可能共用SerDes硬件和相近编码，但配置字语义、AN角色和状态来源不同，不能只凭“PCS有信号”互换名称。

| 维度 | SGMII核对 | 1000Base-X核对 |
|---|---|---|
| 协议 | host-side SGMII及其in-band状态 | 1000Base-X/Clause 37类协商语义 |
| 状态字 | Link、速率、双工等in-band control word | 能力、ACK、remote fault等对应状态 |
| 速率 | 双端支持并一致解释速率 | 通常固定线路速率，按当前PCS定义确认 |
| forced | 双端均forced且速率/双工一致 | 双端forced或按当前实现一致 |
| AN | 双端均启用兼容AN并完成ACK | 双端AN角色和能力一致 |

必须回答：

1. 两端到底运行SGMII还是1000Base-X？
2. 两端是否都启用in-band/AN，还是都forced？
3. 速率、双工、Link来源和AN enable/restart是否一致？
4. 外部Switch host port是否由其固件、strap或管理接口再次覆盖？

模式永久失配可能表现为稳定no link，也可能因不同初始化路径暂时恢复；一次restart成功不能自动排除它。

## 6. PCS 与 PHY 分表取证

### 6.1 PCS/PMA/SerDes证据表

| 证据组 | 记录项 | 能支持什么 | 不能单独推出 |
|---|---|---|---|
| reset/clock | PCS reset、lane clock、TX/RX clock、refclk | 模块是否具备运行前提 | 对端模式正确 |
| PLL/SerDes | PLL lock、signal detect、lane ready | 模拟/时钟链是否初步建立 | control word已交换 |
| 锁定 | block lock或code-group sync、解码错误 | 接收编码是否同步 | AN完成或carrier更新 |
| control word | RX/TX配置字、Link/速率/双工字段 | in-band状态是否到达且可解释 | PHY铜口必然Link |
| AN | enable、restart、ACK、complete、remote fault | 状态机是否闭环 | 数据流无错误 |
| 数据面 | PCS RX/TX计数、错误计数 | Link后是否有帧通过 | L3配置正确 |

“block lock”名称依PCS实现而异；使用当前芯片手册中的实际lock/sync字段，不把其他IP的位定义套入本项目。

### 6.2 PHY/Switch证据表

| 证据组 | 记录项 | 诊断目的 |
|---|---|---|
| 身份/管理 | PHY ID、MDIO读写结果、器件/端口身份 | 证明控制面和目标地址 |
| BMCR | reset、AN enable/restart、速率、双工、power-down | 核对标准控制状态 |
| BMSR | Link、AN能力、AN complete、remote fault | 核对标准状态；按数据手册处理latched语义 |
| vendor host-side | SGMII/SerDes lock、host-port mode、in-band状态 | 证明外部器件面向SoC的一侧 |
| vendor copper-side | 铜口Link、速率/双工、master/slave、能量检测 | 证明面向线束/对端的一侧 |
| 质量/错误 | symbol、CRC、idle、link-drop、线缆诊断 | 判断边缘时钟、信号或介质问题 |

每张表保留异常态、恢复前、恢复后和正常对照快照。只写符号字段；寄存器地址和位定义引用当前器件手册。

## 7. phylink、carrier 与 ethtool 分支

PCS与铜口均Up而`ethtool`或carrier仍Down时，不要跳到DHCP，也不要重复复位PHY。检查：

1. phylink的Link来源是PCS、外部PHY还是fixed-link。
2. `pcs_get_state`或等价状态是否返回正确Link、speed、duplex、pause。
3. Link-change IRQ是否到达，轮询是否运行，状态寄存器是否清除或锁存。
4. phylink resolve是否发生，MAC的link-up配置回调是否执行。
5. netdev carrier是否被正确置位，后续是否被旧状态再次覆盖。
6. `ethtool`读取的是哪个设备/端口，是否与实际拓扑一致。

典型分层：

```text
PCS Up + PHY Up + phylink Down → 状态采集/同步问题
phylink Up + carrier Down       → netdev/driver回调问题
carrier Up + RX/TX不增长       → 数据面、MAC/DMA、VLAN或Switch转发问题
carrier Up + 无IP              → DHCP/IP入口
```

## 8. 冷启动时序与 Bootloader handoff

冷启动场景必须按真实先后记录：

```text
rail稳定 → refclk稳定 → reset释放 → lane/mux配置 → PLL/PCS ready
→ PHY/Switch host port ready → 双端模式配置 → AN enable/restart
→ control word接收/ACK/状态同步 → phylink resolve → carrier Up
```

正确的竞态表述是：

> MAC/PCS尚未ready时，可能未完成control word接收、ACK或状态同步；如果后续没有有效AN restart或状态机重新收敛，链路可能停留在no link。

不要简化为“PHY先启动，所以永远错过一次协商”。AN通常是状态机过程；应证明哪个ready条件、配置字、ACK或重启动作缺失。

Bootloader专项核对：

- 是否提前配置lane、refclk、PCS mode和reset；
- Kernel接管时是否无意关闭/改父时钟或重新复位；
- cold boot、warm reboot、Linux-only rebind是否继承不同状态；
- 外部PHY/Switch是否保持供电，而SoC侧重启造成两端状态不对称；
- 失败态是否在驱动probe前已形成。

## 9. 恢复动作与单变量 A/B

### 9.1 恢复动作的最大解释范围

| 恢复动作 | 强支持 | 仍不能排除 |
|---|---|---|
| interface down/up | phylink/MAC/PCS重新配置后可收敛 | 固定配置错误、共享资源、硬件边缘问题 |
| AN restart | AN或control-word状态机曾卡住 | 双端模式永久失配、refclk抖动 |
| PCS reset | PCS/SerDes本地状态可被重建 | 外部host port或信号完整性问题 |
| PHY soft reset | PHY配置/状态重新加载有效 | 铜口、host-side、固件patch或硬件问题 |
| 完整掉电后恢复 | 电源/reset/strap/状态残留相关 | 软件时序与硬件时序仍均可能 |

恢复动作是机制证据，不是根因。每次记录恢复前后寄存器差异和是否发生物理插拔。

### 9.2 单变量 A/B 矩阵

| 实验 | 唯一变量 | 判定目标 |
|---|---|---|
| cold boot vs warm reboot | Bootloader/rail初态 | 是否为冷启或handoff专属 |
| cold boot vs Linux-only rebind | 仅重建驱动/PCS | 问题是否位于Linux初始化覆盖范围 |
| 仅AN restart | 不复位PCS/PHY | 是否为AN状态机停滞 |
| 仅PCS reset | 保持外部PHY状态 | 是否为SoC PCS本地状态 |
| 仅PHY reset | 保持MAC/PCS状态 | 是否为外部器件配置/状态 |
| 调整一个ready条件 | 只改变一个时序点 | 定位缺失的ready/ACK窗口 |
| 固定已知对端/线束 | 只替换介质或对端 | 区分本端与铜侧兼容性 |
| 正常与异常Bootloader配置 | 只改变lane/clock/reset handoff | 验证早期配置影响 |

重复足够轮次以估计概率，但轮次和通过门槛由项目可靠性目标定义，不写成通用常量。

## 10. 证据账本、排除项与交叉路由

### 10.1 证据等级

| 类型 | 示例 |
|---|---|
| 直接证据 | PCS AN未完成、铜口BMSR Link Down、carrier状态转换 |
| 强相关证据 | 冷启失败而AN restart稳定恢复、RX clock异常与no link同窗 |
| 反证 | 铜口与对端均Link，降低线束断路假设；其他lane正常，降低全局refclk故障 |
| 背景噪声 | Link未建立时的DHCP timeout、历史CRC告警 |
| 缺失证据 | 无异常态寄存器、无双端配置、无Bootloader时序 |

### 10.2 必列排除项

- PHY ID可读不等于端到端硬件正常。
- 铜口Link Up不等于SGMII/PCS Link Up。
- PCS Up不等于phylink/carrier已同步。
- down/up或reset恢复不等于根因已经证明。
- Link未建立时的DHCP/IP失败不构成L3根因。
- 单次冷启或单次恢复不能证明稳定性概率。

### 10.3 交叉路由

- 有线SGMII/PCS/PHY问题保留在本专项；Wi-Fi、蓝牙、热点或手机互联进入 `wireless-phone-connectivity-diagnosis`，证据链不混用。
- STR、D状态、rail/reset或唤醒后Link异常先组合 `android-yocto-power-sleep-analysis`。
- MCU控制Switch、跨域RPC/CAN状态不同步时组合 `cross-domain-message-state-diagnosis`。
- Link持续Up且存在队列积压、IRQ/线程延迟或吞吐退化证据时，才组合 `cockpit-performance-jank-diagnosis`。
- Link建立后的DHCP/IP/Route/DNS可进入共享L3检查；不得反向覆盖L1/L2结论。

## 11. 责任矩阵

| 最早断点 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| PHY ID不可读 | 板级供电/reset/MDIO或BSP | rail、reset、地址、MDC/MDIO、refclk | 硬件、Bootloader |
| PCS PLL/lock失败 | MAC/PCS/SerDes BSP或硬件 | lane/refclk/PLL、正常对照、波形 | SoC、板级硬件 |
| 铜口Up、PCS AN/control word失败 | 双端host-port配置与驱动 | SGMII模式、双端control word/ACK、AN状态 | 外部PHY/Switch团队 |
| PCS Up、铜口Down | 铜PHY/线束/对端 | BMSR/vendor、线缆、对端状态 | 硬件、对端 |
| PCS与铜口Up、carrier Down | phylink/MAC驱动 | state source、IRQ/轮询、link callback | PHY/PCS驱动 |
| cold boot失败、restart恢复 | 初始化/handoff首责候选 | Bootloader/Kernel时序、异常态快照、单变量A/B | 硬件验证refclk/reset/SI |
| carrier Up、无IP | 网络服务/L3 | DHCP、地址、VLAN、路由、DNS | Switch配置、应用 |
| RX/TX停止但carrier Up | MAC/DMA/Switch数据面 | counters、ring、IRQ、VLAN/forwarding | 性能、Switch |

责任落到最早有输入但无预期输出的最小域。触发owner、直接修复owner和验证owner可以不同。

## 12. 补充日志与最小实验

### 12.1 统一采集

- 用monotonic时间记录Bootloader、Kernel、PHY/Switch与对端事件。
- 保存cold boot失败、恢复前、恢复后、正常cold boot四组样本。
- 记录板卡、端口、lane、VM/OS实例和软件版本，输出时脱敏唯一标识。

### 12.2 Bootloader与Kernel

- rail/reset/refclk/lane mux/PLL配置及ready时间。
- MAC/PCS probe、phylink创建/start、PHY attach、AN enable/restart顺序。
- PCS/PMA/SerDes状态表的完整快照与变化。
- phylink state、carrier、`ethtool`、MAC RX/TX与错误计数。

### 12.3 PHY/Switch与对端

- PHY ID、BMCR、BMSR、host-side与copper-side vendor status。
- Switch host port与user port模式、Link、AN和转发/VLAN状态。
- 对端Link、协商结果、错误计数与端口日志。
- 必要时抓取MDC/MDIO、reset、refclk及SerDes/MDI物理测量。

### 12.4 最小实验顺序

1. 异常态先只读寄存器，不先复位破坏现场。
2. 只做AN restart并复读两端状态。
3. 新样本中只做PCS reset，再在另一新样本中只做PHY reset。
4. 对比cold boot、warm reboot、Linux-only rebind和完整掉电。
5. 固定对端与线束，单独改变Bootloader handoff或一个ready条件。
6. 用正常样本验证相同日志点和状态字段是否可信。

## 13. 匿名冷启动恢复例

**现象：** 冷启动后netdev no link；MDIO可读到预期PHY ID，铜口侧与对端显示Link，但SoC PCS侧未完成AN，缺少可闭环的control word/ACK。无物理插拔，interface down/up或AN restart后恢复。

**分层判断：**

- MDIO控制面：成功。
- 铜口链：已有Link证据。
- SGMII/PCS链：首个失败层。
- phylink/carrier：PCS失败的下游结果。
- DHCP/IP：尚未到分析入口。

**首要假设：** MAC/PCS未ready时没有完成control word接收、ACK或状态同步，后续又未有效restart，导致冷启状态机停留在no link。一个脱敏历史样本还出现过铜口Link仍在而host-side RX clock/SGMII异常，驱动更新后改善；该经验只能提升时钟与初始化路径优先级，不能替代当前项目取证。

**责任边界：** 先由MAC/PCS/phylink与外部PHY/Switch host-port驱动共同给出双端配置和异常态寄存器；硬件团队并行验证refclk、reset与信号质量。仅凭ID可读不能关闭硬件验证，仅凭restart恢复也不能关闭模式配置验证。

**最小实验：** 保留失败快照后只做AN restart；若恢复，比较control word、ACK和AN complete。再用独立样本分别做PCS reset、PHY reset及Bootloader handoff A/B，定位最小恢复范围。

## 14. 输出模板与项目常量

```markdown
## 结论
- 最早失败层：
- 直接失效点：
- 待验证触发：
- 置信度：

## 当前拓扑
- MAC/PCS/lane：
- 外部PHY/Switch host port：
- 铜口/对端：
- phylink/carrier来源：

## 分层状态
| 时间 | PCS/SGMII | 铜口PHY | phylink/carrier | L3 | 含义 |

## PCS证据
| reset/clock | PLL/lock | control word/ACK | AN complete | counters |

## PHY证据
| PHY ID | BMCR | BMSR | host-side vendor | copper-side vendor |

## 责任与下一步
| Owner | 补充日志/单变量实验 | 预期判定 |
```

以下项目必须从当前芯片手册、DTS、源码、板卡和实测获取：PHY地址、寄存器地址、位定义、lane编号、clock频率、reset延时、AN超时、重试次数、成功率门槛、接口名与对端端口。历史案例只用于生成假设，不得把其常量或责任结论复制到当前案件。
