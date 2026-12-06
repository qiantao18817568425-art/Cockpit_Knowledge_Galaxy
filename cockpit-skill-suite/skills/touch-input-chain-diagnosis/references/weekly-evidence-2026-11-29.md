# 遮挡拒绝与共享 Dim 交接

出现 [TOUCHED]、目标App无响应而系统手势可用时，先展开同一事件前后遮挡诊断。命中窗口不等于成功投递；核对 drop reason、目标 channel 的 publish/send 与 App receive/finish。缺 deliverInputEvent 字符串须检查构建日志能力，不能以其缺席证明无调用。

若记录 Dropping untrusted touch，关联实际窗口的 mode、alpha、owner UID、frame、touchableRegion、inputConfig 和层级；alpha=0、NO_INPUT_CHANNEL 或空touchableRegion不能脱离本版本判定逻辑直接排除遮挡。Monitor的接收/消费是独立分支，不证明被遮挡App收到。

显示级共享Dim按创建、请求者交接、属性更新、退出/移除逐段追踪。最初同窗出现的弹窗、紧邻层、当前相对位置只能提供候选；取匹配版本WMS/SF事务、窗口token及DIM_BEHIND请求链，区分创建者、持续请求者、策略执行者和清理责任。不要把正常执行安全拒绝策略的Dispatcher当根因。

最小验证：同一业务负载下只移除候选窗口的Dim请求，观察Drop是否消失、目标App是否收/完成同一手势，并保留系统手势正常的对照。未执行则明确待验证。

## 来源与适用限制

提炼自2026-11-23至2026-11-29的本地复盘。以下是已有报告及原始证据索引，非本周已完成修复的声明。

- 来源文件：MT8668_车设触摸无响应_分析报告.html（车设触摸无响应、系统手势仍可工作；具体证据编号、行号和局限见原报告）。
