/**
 * 流程公共框架核心导出
 * 包含 6 状态机、多态表单外壳、动作栏、单份定义渲染器、流程日志、审批公共弹窗及只读流程图
 */

// 类型定义导出
export * from './types'

// Composables 状态机与动作编排导出
export * from './composables/useFlowState'
export * from './composables/resolveFlowActions'
export * from './composables/useFlowActionController'
export * from './composables/useFlowFeedbackContext'
export * from './composables/useFlowScrollspy'
export * from './composables/useFlowLogs'
export * from './composables/useFlowViewMode'

// 公共纯函数工具导出（T-0104 / T-0112）
export * from './utils/flowProgress'
export * from './utils/fieldDisplayPure'
export * from './utils/flowLogPure'
export * from './utils/flowShellPure'
export * from './utils/locateNextRequired'

// 流程图模型、纯函数转换与画布导出（T-0008）
export * from './diagram/types'
export * from './diagram/convert'

// 动态表单渲染层（T-0035，D6.4/D13：绩效与流程表单共用，不依赖流程状态）
export * from './dynamic-form'

// 公共组件导出
export { default as FlowShell } from './components/FlowShell.vue'
export { default as FlowMetaStrip } from './components/FlowMetaStrip.vue'
export { default as FlowSection } from './components/FlowSection.vue'
export { default as FlowFieldGrid } from './components/FlowFieldGrid.vue'
export { default as FlowActionBar } from './components/FlowActionBar.vue'
export { default as FlowNavRail } from './components/FlowNavRail.vue'
export { default as FlowRailLogCard } from './components/FlowRailLogCard.vue'
export { default as FlowPrintLogSection } from './components/FlowPrintLogSection.vue'
export { default as FlowInstructions } from './components/FlowInstructions.vue'
export { default as FlowLogPanel } from './components/FlowLogPanel.vue'
export { default as TaskLogDialog } from './components/TaskLogDialog.vue'
export { default as BackDirectDialog } from './components/BackDirectDialog.vue'
export { default as SelDealManDialog } from './components/SelDealManDialog.vue'
export { default as RelaProcDialog } from './components/RelaProcDialog.vue'
export { default as FlowDiagramCanvas } from './components/FlowDiagramCanvas.vue'
export { default as WfInstShow } from './components/WfInstShow.vue'
export { default as WfModShow } from './components/WfModShow.vue'
