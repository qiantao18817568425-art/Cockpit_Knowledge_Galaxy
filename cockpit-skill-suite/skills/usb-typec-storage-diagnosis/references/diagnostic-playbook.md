# USB Type-C 与存储诊断手册

## 目录

- [1. 固定全链拓扑](#1-固定全链拓扑)
- [2. 第一分叉与直接证据](#2-第一分叉与直接证据)
- [3. 物理Type-C端口映射](#3-物理type-c端口映射)
- [4. USB速率语义](#4-usb速率语义)
- [5. disconnect机制分类](#5-disconnect机制分类)
- [6. USB枚举步骤](#6-usb枚举步骤)
- [7. SCSI、block、partition与filesystem](#7-scsiblockpartition与filesystem)
- [8. vold、StorageManager与App生命周期](#8-voldstoragemanager与app生命周期)
- [9. generation与跨层时间线](#9-generation与跨层时间线)
- [10. 恢复动作](#10-恢复动作)
- [11. 证据账本、排除项与交叉路由](#11-证据账本排除项与交叉路由)
- [12. 责任矩阵](#12-责任矩阵)
- [13. 补充日志与最小实验](#13-补充日志与最小实验)
- [14. 匿名断开案例](#14-匿名断开案例)
- [15. 输出模板与项目常量](#15-输出模板与项目常量)

## 1. 固定全链拓扑

先按当前板卡和软件版本画实际链；不要因用户说“Type-C U盘”就假设所有节点都存在：

```text
Type-C connector
  → CC/TCPC/PD policy
  → orientation/MUX/role/VBUS
  → USB host controller/xHCI root hub/port
  → USB device connect/reset/enumerate
  → USB class driver
  → SCSI device
  → block device
  → partition table
  → filesystem
  → vold disk/volume
  → StorageManager/Framework
  → App/UI
```

若物理连接器是Type-A、板内hub或固定设备，将Type-C节点标为N/A，并画出实际hub、转接器和板内走线。

### 1.1 物理与软件对象映射

| 层 | 必填身份 | generation/生命周期 |
|---|---|---|
| connector | 物理连接器角色、schematic connector | 插拔/方向/role generation |
| Type-C控制 | TCPC/port、CC、PD contract、MUX | attach/role/orientation generation |
| USB host | controller、root hub、sysfs path | host/port/device generation |
| USB device | 脱敏descriptor、speed、configuration | USB address仅当前generation有效 |
| class/SCSI | driver、host/target/lun角色 | SCSI device generation |
| block | 脱敏block node、容量角色 | block add/remove generation |
| partition/fs | partition角色、fs类型/UUID占位符 | mount/fs generation |
| volume | vold disk/volume ID占位符 | volume state generation |
| Framework/App | StorageManager对象、用户功能 | callback/session generation |

USB address、bus号、block node和volume ID都可能重建；跨层关联必须带generation和时间锚点。

## 2. 第一分叉与直接证据

### 2.1 五层分叉

| 分支 | 首个失败证据 | 首查方向 |
|---|---|---|
| 物理/协议disconnect | kernel connect/disconnect、port status、CC/VBUS或link事件 | connector、power、controller、device、线缆 |
| enumeration | reset/address/descriptor/configuration/bind缺失 | host controller、device firmware、描述符、驱动 |
| SCSI/block/fs | SCSI I/O、block remove、partition/fs/mount错误 | storage class、介质、分区、filesystem |
| vold | disk/volume状态、mount/unmount、BAD_REMOVAL | vold、block/fs输入、volume状态机 |
| Framework/App | StorageManager exception、callback/UI错误 | Framework/App健壮性和状态同步 |

### 2.2 kernel `USB disconnect`

它是USB核心在对应逻辑path和generation上移除设备的直接证据。它可以由真实拔插、VBUS掉电、host port关闭、controller/device reset失败、device firmware消失或链路问题产生。

它不单独证明：

- 用户真实拔出；
- Type-C CC发生detach；
- 某根线缆或物理连接器损坏；
- Framework或vold触发了USB移除；
- 文件系统错误是最初原因。

### 2.3 vold `BAD_REMOVAL`

它是卷层观察到未按正常unmount流程消失的直接证据，通常与下层block/USB remove关联。它解释volume生命周期结果，不自动解释USB为何disconnect。

### 2.4 StorageManager exception

默认放入并行软件缺陷或下游通知失败槽。升级为disconnect触发必须证明：

1. exception或其前置调用早于kernel remove；
2. Framework实际请求vold unmount、USB role/port power或host controller动作；
3. 调用传播到下层并产生同一设备generation的disconnect；
4. 排除下层先移除导致Framework处理非法状态。

## 3. 物理Type-C端口映射

### 3.1 不能作为证明的字段

- xHCI port号；
- USB logical bus号；
- root-hub层级或sysfs path单独一项；
- block设备名；
- volume ID；
- 设备商品字符串中的“USB3.0/Type-C”；
- VID/PID或厂商名。

这些字段用于当前软件拓扑关联，但不是物理连接器映射证据。

### 3.2 合格映射链

```text
schematic connector
↔ board routing/hub/retimer/MUX
↔ TCPC/connector device-tree node
↔ orientation/role/MUX state
↔ host-controller root-hub port
↔ sysfs device path
```

至少结合：

- schematic/board design或已审核端口映射表；
- device tree/ACPI当前节点关系；
- TCPC/Type-C class/role-switch/MUX日志；
- 受控单端口插拔实验与sysfs path变化；
- 多端口、hub或转接器的实际拓扑。

没有CC、TCPC、PD、MUX、orientation、role或VBUS证据时，结论只能写“USB逻辑设备断开；物理Type-C原因待证”。

## 4. USB速率语义

USB `high-speed`表示USB 2.0、480 Mb/s。它不是SuperSpeed，也不能证明：

- 设备或线缆不支持更高速率；
- 当前连接器是Type-A还是Type-C；
- SuperSpeed lane、MUX或方向切换已建立；
- 商品名中的“USB3.0”与当前枚举速率一致。

记录当前枚举speed及其来源。若设备预期SuperSpeed但只以high-speed枚举，将其列为“速率降级/SS链待查”，不能仅凭此解释后续disconnect。

速率字符串和能力定义按当前kernel/USB规范解释；不把设备营销名称当协议证据。

## 5. disconnect机制分类

| 机制 | 关键证据 | 与disconnect的边界 |
|---|---|---|
| suspend | device/host进入挂起，仍保持enumerated及resume路径 | suspend本身不等于remove |
| autosuspend | runtime PM状态、usage、remote wake、resume结果 | 需证明resume失败或port/device消失 |
| overcurrent | controller/TCPC/PMIC overcurrent、port power off | 需当前端口映射和电源事件 |
| host reset | xHCI/controller reset、全部或相关port重建 | 区分单设备与controller级影响 |
| device reset | reset device、重新address/enumerate | 成功重枚举不等于真实拔插 |
| device firmware | endpoint timeout、设备无响应、firmware reset/crash | 需device侧或对照实验 |
| power droop | VBUS/rail测量、PMIC/TCPC brownout、同时设备变化 | 不能只凭I/O错误猜掉电 |
| signal/cable | link错误、反复训练/重连、替换与波形证据 | 需要物理测量或单变量对照 |
| real unplug | CC detach或受控插拔与port/device remove闭环 | 无CC时只能写用户操作证据 |

检查影响范围：同controller其他port是否同时重建、同hub其他设备是否消失、仅该device还是全bus。影响范围可区分device、port、hub和controller。

## 6. USB枚举步骤

### 6.1 固定里程碑

```text
connect/port change
→ debounce/reset完成
→ address分配
→ device descriptor
→ configuration descriptor
→ set configuration
→ interface发现
→ driver bind
→ class device创建
```

### 6.2 证据表

| 阶段 | 成功证据 | 常见断点 |
|---|---|---|
| connect/reset | port change、reset结果、speed | 无稳定连接、reset失败、power问题 |
| address | 当前generation的新address | address失败、反复重试 |
| descriptor | device/config/interface descriptor可解析 | timeout、长度/协议错误、device firmware |
| configuration | configuration选择成功 | power/配置拒绝、版本兼容 |
| driver bind | interface匹配并probe | 缺driver、quirk、probe失败 |
| class device | usb-storage/UAS或当前class就绪 | class transport、SCSI scan失败 |

USB address在重新枚举后可变化，不能用address跨generation关联。descriptor输出必须脱敏serial、厂商和设备唯一标识。

## 7. SCSI、block、partition与filesystem

### 7.1 存储链

```text
USB storage/UAS transport
→ SCSI host/device/LUN
→ block device add
→ partition table scan
→ filesystem detect/check
→ mount
```

| 层 | 合格证据 | 典型问题 | 不能直接推出 |
|---|---|---|---|
| SCSI | device发现、command完成、sense/transport状态 | timeout、reset、medium/transport错误 | partition存在 |
| block | block add/remove、I/O完成 | I/O error、device gone、queue freeze | filesystem健康 |
| partition | 分区表识别、partition add | 表损坏、边界/类型不支持 | fs可mount |
| filesystem | superblock、fsck、mount结果 | dirty、corruption、unsupported、read-only | USB物理链正常 |
| mount | 挂载点和访问成功 | policy、权限、busy、namespace | App状态正确 |

### 7.2 dirty filesystem边界

已mount设备突然disconnect后，dirty标记、journal replay、fsck、只读恢复或文件损坏通常是BAD_REMOVAL后果。只有证明filesystem或block层在disconnect前主动触发device reset/remove，才考虑其为上游诱因。

重插后的fsck错误不能倒推“最初就是文件系统坏导致拔出”。保留disconnect前最后成功I/O和首个SCSI/block错误。

## 8. vold、StorageManager与App生命周期

### 8.1 volume状态链

```text
kernel disk/block uevent
→ vold disk create/scan
→ volume create/check/mount
→ mounted notification
→ StorageManager volume state
→ App callback/UI

disconnect/remove
→ block/disk remove
→ vold unmount/BAD_REMOVAL
→ StorageManager state notification
→ App cleanup/error
```

### 8.2 各层责任边界

| 观测 | 最大解释范围 | 不能直接推出 |
|---|---|---|
| vold mount成功 | block/fs当时可用并进入mounted | 后续USB不会断开 |
| vold BAD_REMOVAL | volume非正常消失 | 物理拔插或Type-C故障 |
| StorageManager state callback | Framework收到/处理volume变化 | App已正确消费 |
| StorageManager exception | Framework处理存在健壮性问题 | 它触发了kernel USB disconnect |
| App无设备 | App最终状态或日志缺失 | 下层最早失败层 |

输出时使用`<DISK-A>`、`<VOLUME-A>`、`<DEVICE-A>`、`<MOUNT-A>`等一致占位符。脱敏volume ID、UUID、label、serial、VID/PID、设备名、账号及文件路径中的唯一标识。

## 9. generation与跨层时间线

### 9.1 关联字段

| 层 | generation关联 |
|---|---|
| Type-C | attach/role/orientation/PD contract generation |
| USB | controller、root-hub path、device generation/address |
| SCSI/block | host/device/LUN角色、block add/remove generation |
| volume | disk/volume ID占位符与vold generation |
| Framework | StorageVolume/session/callback generation |

同名设备重插后是新generation。不能把旧mount成功与新device disconnect混在一条因果链。

### 9.2 时间锚点

使用kernel monotonic、uevent sequence、vold disk/volume事件和Framework callback共同对齐。wall clock未校准时保留各域局部顺序，不把Framework异常与kernel disconnect仅凭显示时间强行排序。

时间线按以下四槽记录：

1. disconnect前最后成功I/O/mount；
2. 第一条port/device/block异常；
3. kernel remove与vold结果；
4. Framework/App cleanup或恢复。

## 10. 恢复动作

| 恢复动作 | 能支持 | 不能自动证明 |
|---|---|---|
| replug | attach、枚举和全栈重建有效 | 原因是真实接触不良 |
| reboot | controller、power、driver、vold和Framework全重建 | 任一具体层根因 |
| 重新mount | block/fs仍可用或状态清理有效 | USB链没有问题 |
| 换设备 | device-specific假设变化 | 线缆/port一定正常 |
| 换线缆/转接器 | 介质路径假设变化 | host/device firmware一定正常 |
| 换物理口 | connector/port/controller路径变化 | 必须先证明物理映射 |
| 禁用autosuspend | runtime PM变量变化 | autosuspend就是根因 |

一次只改变一个变量，并记录新generation、枚举speed、descriptor、driver、block/fs和volume结果。

## 11. 证据账本、排除项与交叉路由

### 11.1 证据等级

| 类型 | 示例 |
|---|---|
| 直接证据 | kernel USB disconnect、block remove、vold BAD_REMOVAL |
| 强相关证据 | 同port VBUS droop后立即device remove；受控线缆A/B |
| 反证 | 两次mount均成功，降低持续枚举/文件系统不兼容假设 |
| 背景噪声 | 断开后的Framework exception、dirty fs恢复日志 |
| 缺失证据 | 无CC/TCPC/PD/MUX、无schematic映射、无port power日志 |

### 11.2 必列排除项

- kernel disconnect不等于已证明用户拔出或Type-C故障。
- vold BAD_REMOVAL不等于vold造成下层disconnect。
- StorageManager exception不等于Framework触发USB移除。
- xHCI port/logical bus号不证明物理Type-C端口。
- 商品名“USB3.0”不证明SuperSpeed或连接器类型。
- high-speed不是SuperSpeed；也不证明Type-C/Type-A。
- 无CC/TCPC/PD/MUX/VBUS证据时不定责Type-C线缆或连接器。
- dirty fs和fsck在disconnect后通常是恢复后果。
- replug/reboot/mount恢复不等于根因。

### 11.3 交叉路由

- suspend/autosuspend、D状态、VBUS/rail或唤醒时序：组合 `android-yocto-power-sleep-analysis`。
- I/O queue、延迟、吞吐或CPU/sys/iow已有闭环：组合 `cockpit-performance-jank-diagnosis`。
- USB刷屏导致早期disconnect证据被覆盖：组合 `log-storm-retention-diagnosis`。
- cold boot阶段port power、枚举或volume-ready时序异常：组合 `cockpit-boot-hmi-startup-diagnosis`。

交叉专项解释触发或后果；本专项保留USB到App的最早失败层。

## 12. 责任矩阵

| 最早断点 | 初步责任域 | 必须闭环的证据 | 配合域 |
|---|---|---|---|
| CC attach/detach异常 | Type-C connector/TCPC/PD | CC、TCPC、orientation、role、VBUS、mapping | 硬件、Power |
| MUX/role错误 | Type-C MUX/role-switch/BSP | state、orientation、lane/USB path | TCPC、硬件 |
| port power/overcurrent | Host/TCPC/PMIC/硬件 | overcurrent、power off、rail/VBUS | Power、xHCI |
| controller/root hub重置 | xHCI/Host BSP | controller reset、影响范围、port重建 | Power、硬件 |
| 单device消失/reset失败 | USB device/firmware或port链 | endpoint、reset、re-enumeration、对照设备 | Host、硬件 |
| descriptor/config失败 | USB device/Host枚举/兼容 | descriptor、阶段、返回码 | Driver、device vendor |
| driver bind/class失败 | USB class driver/BSP | interface、probe、quirk、版本 | Device、Kernel |
| SCSI/block失败 | storage class/SCSI/block/介质 | sense、transport、I/O、queue | Device、USB |
| partition/fs失败 | Partition/filesystem owner | table、superblock、fsck、mount | Storage、vold |
| vold状态机失败 | vold | disk/volume generation、mount/unmount | block/fs、Framework |
| Framework exception | StorageManager/Framework健壮性 | stack、参数、volume state；是否有下行调用 | vold、App |
| App状态错误 | App/产品逻辑 | callback、generation、UI状态 | Framework |
| 物理口映射缺失 | Board/Platform integration | schematic、DT、TCPC/MUX、实验 | Hardware、BSP |

直接disconnect owner、Framework防御owner和恢复owner可以不同。最后打印BAD_REMOVAL或exception的模块不自动承担最初原因。

## 13. 补充日志与最小实验

### 13.1 Type-C/Power

- CC attach/detach、TCPC/TCPM、PD contract、orientation、MUX、role switch。
- VBUS/rail、overcurrent、PMIC、port power、suspend/autosuspend/runtime PM。
- schematic/device-tree映射和受控端口实验；不输出敏感板卡标识。

### 13.2 USB Host/Device

- xHCI/root hub/port status、controller reset、影响范围。
- connect/reset/address/descriptor/configuration/driver bind完整枚举链。
- sysfs topology、枚举speed、endpoint/transfer错误、device reset/firmware日志。
- usbmon或等价定向抓包；输出前脱敏descriptor唯一字段。

### 13.3 Storage/Framework

- SCSI command/sense/transport、block add/remove/I/O、queue与错误。
- partition scan、filesystem detect/fsck/mount及disconnect前最后成功I/O。
- vold disk/volume、BAD_REMOVAL、StorageManager stack/callback、App状态。
- boot/device/volume generation与kernel/vold/Framework共同时间锚。

### 13.4 最小单变量实验

1. 固定host、端口和线缆，仅替换USB设备，比较disconnect与枚举链。
2. 固定host、端口和设备，仅替换线缆/转接器。
3. 在已证明物理映射后，固定设备/线缆，仅更换物理端口。
4. 保持硬件不变，仅切换autosuspend策略，记录runtime PM和新generation。
5. 使用受控供电测量VBUS/rail，关联port状态与device remove。
6. 对同一设备分别测试只枚举、block读取、mount和持续I/O，找到首个失败层。
7. 保持下层事件不变，单独修复/隔离StorageManager异常，验证它是并行问题还是有下行传播。

所有实验需获批、可逆，并使用正常样本；重复次数和判定门槛来自项目可靠性目标。

## 14. 匿名断开案例

**现象：** `<DEVICE-A>`先后两次成功枚举并mount。随后kernel在同一设备generation记录`USB disconnect`，vold对`<VOLUME-A>`报告`BAD_REMOVAL`。同窗StorageManager状态通知抛出参数异常。设备商品字符串包含“USB3.0”，实际枚举为`high-speed`；现场没有CC、TCPC、PD、MUX、orientation或VBUS日志。

**判断：**

- 两次mount成功证明此前枚举、SCSI/block、partition/fs和vold链曾闭环。
- 当前直接底层证据是kernel USB device remove；vold BAD_REMOVAL是卷层结果。
- StorageManager exception是并行Framework健壮性问题或下游cleanup失败；没有下行调用链时不能解释kernel disconnect。
- high-speed只证明当前数据路径以USB 2.0、480 Mb/s枚举，不证明SuperSpeed、Type-C连接器或营销字符串真实性。
- 缺CC/TCPC/PD/MUX/VBUS和schematic映射，不能证明真实物理Type-C口，也不能定责Type-C线缆/连接器。
- dirty fs、fsck或下次mount异常若发生在disconnect后，应先列BAD_REMOVAL后果。

**责任边界：** USB Host/Type-C/Power与device owner联合查disconnect上游机制；StorageManager owner独立修复异常处理。vold当前是结果观察者，不因打印BAD_REMOVAL承担首责。

**最小实验：** 先补齐物理端口映射与TCPC/VBUS日志；随后固定两个变量，只替换设备、线缆或已映射端口中的一个。每次记录attach、枚举speed、descriptor、block/fs、mount和disconnect generation，比较最早分歧。

## 15. 输出模板与项目常量

```markdown
## 结论
- 最早失败层：
- 直接移除证据：
- 待验证上游机制：
- 并行软件问题：
- 置信度：

## 实际拓扑与映射
| connector/TCPC/MUX | xHCI/root hub path | USB generation | SCSI/block | volume/App |

## 分层时间线
| 时间 | Type-C/Power | USB枚举/断开 | SCSI/block/fs | vold/Framework/App |

## 责任与下一步
| Owner | 补充日志/单变量实验 | 预期判定 |
```

以下内容必须从当前板卡、kernel、USB设备、文件系统与Framework版本获取：物理端口映射、xHCI/root-hub关系、TCPC/MUX节点、VID/PID、descriptor、autosuspend、overcurrent/VBUS、枚举/reset时限、SCSI状态、fs策略、volume ID和可靠性阈值。历史案例只用于生成假设，不复制端口、标识、阈值或责任结论。
