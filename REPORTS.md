# 公开报告的分类、更新与验收

[报告库](https://qiantao18817568425-art.github.io/Cockpit_Knowledge_Galaxy/case-reports/index.html)按案件组织。每个案件可有一份当前报告及历史、补充材料。架构导读用来串联课程，机制专题用来解释原理。三者分别统计。技术结论的状态与报告是否上线分开维护。

## 怎样找报告

- 用空格组合检索词，如“仪表 黑屏”“恢复出厂设置 Binder”。也可以组合主主题、运行域、资料类型与证据状态。
- 同一问题从不同章节进入时，用稳定的案例编号确认是否为同一事件。点击条目标题可保存带编号的地址。
- 打开正文后，沿证据编号检查原始观察、推断、反证和验证条件。恢复、复位等跨轮现象另查启动标记和代次。一次读数不能替代业务验收。

## 每周逐份核对新增、修订和历史漏收报告

1. 先核对两库最新版本与归档记录。比对报告正文、历史稿的独有证据、图表、日志选取范围和版本。重复引用不新增事件。保留历史入口，修订时记下改变结论的新证据。
2. 从受控原件制作脱敏副本，按章节核对图表、证据卡、方法、锚点及演进。可使用匿名卷名、相对时间和选行定位。检查正文和隐藏内容、媒体、属性、脚本、下载、文件元数据。不得在公开提交或历史中放入未脱敏稿、内部链接、敏感标识、原始日志或私有清单。
3. 将独立报告放在 `docs/case-reports/`。以稳定 ID 更新 `content/case-register.json` 的 reportVersions、证据、状态和关联知识链。登记一份 current 正文，历史用 superseded，补充用 supplement。没有可用正文时如实标为仅有导读。独立机制专题从 `content/domain-packs/report-mechanisms.json` 登记。
4. 在 `content/field-readings.json` 写入正常路径、接口问题、证据上限、验证、课程章节及 publicReport。按实际链路更新 `content/architecture-taxonomy.json`。在 `content/report-catalog.json` 给每个条目指定一个主主题、运行域和可检索的关键词。无导读的专题或报告需显式给出 chapters。保留正文的 main 元素，构建会补齐缺少的返回链接。
5. 在配套学习仓库维护 `content/field-cases.json` 和 `content/field-reports.json`。按架构章节说明正常条件、实际偏差和可复用的验证方法，保留原有课程入口。项目特定指标要标注适用边界。
6. 对每案逐一核查诊断技能，按用途同步相关公开版技能及发布清单。将证据约束、检索步骤、区分实验和回归条件写到对应专项中。未受影响的技能无需重复追加。

## 构建和回读

在学习库先构建章节，再在银河根目录执行以下命令。将路径换成对应的实际检出位置。非默认检出目录还需在测试前将环境变量 ARCHITECTURE_SOURCE 设为学习库的绝对路径。

```sh
node scripts/build-graph.mjs --source ../Architecture_Learning-
npm run build:cases
npm test
```

在学习库运行 `npm test` 及 `node scripts/verify-field-reports.mjs ../Cockpit_Knowledge_Galaxy`。复建核对一致性，检查变更清单、页面与图表、附件、锚点、分类、真实检索词和正反向入口。先核验报告已上线，再核验学习库的对应版本。需从两站实际回读，待核的环节保留到下次继续。

## 脱敏正文与证据定位

本批公开正文以 `content/report-editions.json` 为可编辑来源，使用 `npm run build:cases` 生成独立页面。只录入已人工脱敏的材料。每条核查记录都有对应的原稿位置、核查词、观察和判断边界。图表按可公开的信息重建。正文、导读、图谱和学习库共享案例编号，补充页独立保留版本标题与归档入口。同一材料不同统计口径应分开呈现并注明重叠。新增条目还需完成分类、技能与页面回读检查。
