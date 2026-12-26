# 座舱知识银河

本仓库是独立的 **Obsidian 式 3D 座舱架构知识银河**。首页以“智能座舱”为唯一入口，围绕 17 个架构维度和 45 条三级知识链组织内容。Day／Week、21 个 T12T 分析技能、299 份去重原始资料、脱敏案件和链路内 TPM 闭环信息映射到对应三级或四级节点。

## 从现场问题读架构

[问题分析报告库](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/index.html) · [报告归档规范](REPORTS.md)

可按主题、运行域、资料类型和证据状态筛选。尝试搜索“仪表 黑屏”“MasterClear”或“Keyguard”。报告正文保留可公开的证据和验证方法，历史版本、补充材料与同案当前稿一起显示。仅有导读的条目单独标出。

[仪表有背光为何仍黑屏](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/mt8668-cluster-video.html) · [对照四个架构环节](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/architecture-cases.html#cluster-video)

[按链路查阅 42 个案例与方法](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/architecture-cases.html)。54 条来源记录对应 52 个不同的内容指纹，同一内容的多种用途保留各自引用。可搜索“仪表上电黑屏”“解锁黑屏”“ICC升级”“Keyguard”等词进入对应链路，再从案例回到架构章节。案例保留来源指纹和验证边界，原始内部稿与日志留在本地，脱敏正文以报告库登记为准。

## 在线阅读入口

| 内容 | 在线地址 | 主要用途 |
| --- | --- | --- |
| **1、座舱知识银河** | [打开 3D 关系图](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/) | 搜索主题、切换中心节点、查看关联和课程顺序。 |
| **2、座舱架构实践** | [打开架构章节](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/index.html) | 阅读平台、运行域、模块职责与业务链路。 |
| **3、座舱架构学习** | [打开每日与每周课程](https://qiantao18817568425-art.github.io/Architecture_Learning-/) | 按 Day / Week 学习与复盘。 |
| **4、原始资料** | [打开分类目录](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/raw-sources.html) | 按 15 个类别检索 299 份去重资料及其图谱关系；299 份原件均可下载。 |
| **5、知识覆盖报告** | [打开覆盖报告](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/knowledge-coverage.html) | 查看 299 份资料的处理状态、平台、分类、压缩包成员与视觉核对队列。 |

## 座舱 DDR 带宽计算与优化

四章按计算、拆解、选型和验证的顺序阅读。也可以在银河搜索 `DDR 带宽`，或在“资源预算与共享资源竞争”的“导航关系与内容归类”中选择章节。这组架构实践独立于 Day／Week 课程。

| 章节 | 读完可以回答的问题 |
| --- | --- |
| [25 DDR带宽计算基础](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/25.html) | 已知 MT/s 和总数据位宽，怎样算出理论峰值？ |
| [26 多摄像头与多屏带宽计算](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/26.html) | 从采集、拼接到多屏扫描，每一帧发生几次读写？ |
| [27 整机并发预算与平台选型](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/27.html) | 多个业务同时运行时，候选平台还剩多少带宽余量？ |
| [28 DDR带宽优化与实测闭环](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/28.html) | 如何用计数器和帧时延验证优化效果，排除丢帧造成的流量下降？ |

## 三张架构原图

点击图片查看原尺寸，也可[进入架构实践对照原图与重绘图](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/index.html#originals)。

| 系统通讯架构 | 系统整体架构 | 安卓架构 |
| --- | --- | --- |
| [![系统通讯架构](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/assets/03.jpg)](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/assets/03.jpg) | [![系统整体架构](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/assets/02.jpg)](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/assets/02.jpg) | [![安卓架构](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/assets/01.jpg)](https://qiantao18817568425-art.github.io/Architecture_Learning-/architecture/assets/01.jpg) |

图谱和原站均公开发布，无需 GitHub 登录即可阅读。GitHub Pages 使用本仓库 `main` 分支的 `docs/` 目录。

报告更新、架构归类及尚待关闭的证据项见 [2026-11-07 分类与闭环复核](docs/knowledge-audit-2026-11-07.md)。

## 1、图谱里有什么

- **17 个架构维度**：系统概念介绍、MTK 平台介绍、MCU 与 SOC 分工、Android／HMI 与显示、应用与 Framework、HAL／驱动／硬件抽象、Camera／环视与舱内感知、音频架构、TBox、CAN 与以太网、SOA 架构、虚拟化通讯、电源管理、升级与信息安全、时间同步、性能与资源、诊断与证据。
- **三级星群和四级下钻**：首次进入显示智能座舱、17 个二级中心、全部三级星点及其连线。三级文字在空闲时隐藏，悬停、搜索、选中或进入当前链路时出现；点击三级节点后继续展开四级知识点。
- **一份知识，多处归属**：每个三级节点只有一个实体和一条主要层级路径；跨域能力通过次要归属线同时连接多个二级维度。当前共有 42 个多归属三级节点，页面不会复制同名知识点。
- **学习映射**：课程、复盘、21 个 T12T 技能和 299 份资料分别映射到实际知识链。原始资料保留独立检索入口。
- **知识金字塔**：所有公开节点保留唯一主父级，并以智能座舱 → 架构维度 → 知识链 → 知识点 → 机制／状态 → 观测／证据逐层下钻。控制、数据、电源、状态和诊断关系作为横向技术网络显示。
- **链路内案件与 TPM**：脱敏日志案例按症状组映射到适用链路；触发方、首轮牵头、直接失效责任、修复方、验证方和关闭判据放在具体知识链中，不单列成脱离架构的 TPM 分支。
- **电源细分链路**：车辆输入与策略、MCU 握手、真实供电、Guest／Host／Hypervisor 准备、Suspend、唤醒源、TBox／RTC、业务恢复和静态电流证据保持为可继续下钻的具体知识点。
- **架构章节和课程正文**：连接原站的中文版架构文章、Day 课程和 Week 复盘。
- **语义知识层**：包含平台、域、组件、接口、状态、流程、观测点和失效模式。已整理的节点提供职责、机制与证据边界，待复核节点保留对应状态。
- **MT8668 / MT8676 平台关系**：共享模块同时挂接两个平台，平台专属模块保留单平台范围；两个平台通过带双份资料证据的共同族关系直接相连。
- **完整导航桥接**：座舱知识入口经主题连接知识域，知识域连接实体，平台连接适用实体，299 份来源连接其 `knowledgeIds`，避免出现无归属节点。
- **控制、数据、电源、状态和诊断路径**：五类连线分色显示，可单独筛选。每条技术关系说明为什么有关、输入、交接点、输出和验证方法。
- **证据层**：默认隐藏；选中知识点后点击“展开所选节点证据”，只显示相关页码证据和原始资料，避免 299 个来源节点淹没主图。

车型、SoC、软硬件版本与真实接口仍须结合相应架构资料和本次项目证据核验；课程发布也不代表学习者已完成或掌握。

## 2、如何使用

1. 首页默认展示“Android、HMI 与显示”星座。点击其他星座或名称卡，右侧会切换到相应的架构维度。
2. 右侧按照三级知识链分组显示真实四级知识点；点击知识名称可以继续下钻，较深分支可展开或收起。
3. 点击知识项旁的“专题详情”，可查看专题总结、架构职责、课程、分析方法、历史案例、技术关系、资料证据及 TPM 责任与验证。关闭详情后返回原来的下钻位置。
4. 点击顶部“搜索与筛选”，可搜索知识，并按 MT8668/MT8676、架构层级或控制、数据、电源、状态和诊断关系筛选。搜索结果按节点身份定位；无架构归属的资料可直接打开详情。
5. 引用资料可在页面内加载或打开原文；支持下载的资料提供下载入口，也可以下载专题总结。
6. 星座和银河背景提供轻微动态效果；移动设备或系统启用“减少动态效果”时会降低动态。遇到浏览器兼容问题可在地址后添加 `?renderer=canvas` 使用兼容模式。
7. 资料的车型、平台、软件版本、页码与证据状态仍须按当前项目核验；资料索引不等于已完成页级技术验证。

## 3、与原仓库的联动

数据源是原仓库公开发布的 `docs/index.html`、`docs/architecture/`、`docs/lessons/` 和 `content/learning-progress.json`。本仓库的 [GitHub Actions 更新流程](.github/workflows/update-graph.yml)会在北京时间 **20:45** 和次日 **09:35** 检查原仓库，重建并验证 `docs/graph.json`；索引有变化才提交，随后由 GitHub Pages 发布。也可在 Actions 页面手动运行该流程。定时任务可能受 GitHub 排队影响，因此更新不是实时的。

同步只读取这些公开页面和学习进度文件。原始资料目录由人工维护；自动更新不会覆盖它。本仓库不采集或上传私有日志、异常包、账号信息和内部项目证据。

知识实体和证据位于 [`content/domain-packs`](content/domain-packs)，299 份资料的公开处理登记位于 [`content/source-register.json`](content/source-register.json)。原始资料分类由 [`content/raw-taxonomy.json`](content/raw-taxonomy.json)维护；4 份大文件位于 [GitHub Release](https://github.com/qiantao18817568425-art/Cockpit_Knowledge_Galaxy/releases/tag/raw-sources-2026-10-16)。状态名、供电策略、跨域握手和唤醒线路是否适用于某辆车，仍须按车型、硬件、软件版本及实车证据确认。

本地重建与检查只需 Node.js。链接测试默认读取 `upstream` 或 `../Architecture_Learning-`。若课程仓库放在其他位置，请将环境变量 `ARCHITECTURE_SOURCE` 设为与 `--source` 相同的路径。

```text
node scripts/build-graph.mjs --source <Architecture_Learning- 的本地路径>
node --check docs/app.js
node --check docs/graph-model.js
node --check docs/space-scene.js
node --test tests/*.test.mjs
node scripts/serve.mjs
```

本地网站默认地址为 `http://127.0.0.1:4173/`。当前节点、连线、层级和资料处理数量以 [构建产物的元数据](docs/graph.json) 为准。资料映射中的 `indexed` 或 `needs_review` 表示已归类或待复核；页级技术依据须明确页码和版本范围。


## 每周问题复盘与本地技能同步

- [最新问题与技能更新记录](updates/latest.md)列出本周问题、证据和待验证项。
- [原21项T12T技能完整套件](cockpit-skill-suite/README.md) · [技能目录](cockpit-skill-suite/skills/)。
- [完整分析与HTML交付提示词](prompts/t12t-analysis-full.txt) · [可复制简版](prompts/t12t-analysis-quick.txt)。
- [安全同步脚本](tools/sync_skills.py)：固定提交、清单/引用核验、备份及本地修改冲突保护；默认只核验，显式 --apply 才写本地。
- [最新分发清单](release-manifest.json)。公开报告不含原始日志包、车辆或账号身份信息。

