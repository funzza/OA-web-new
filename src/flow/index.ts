/**
 * 流程公共框架核心导出
 * 包含 6 状态机、多态表单外壳、动作栏、单份定义渲染器、流程日志及审批公共弹窗
 */

// 类型定义导出
export * from './types'

// Composables 状态机与动作编排导出
export * from './composables/useFlowState'
export * from './composables/resolveFlowActions'
export * from './composables/useFlowActionController'

// 公共组件导出
export { default as FlowShell } from './components/FlowShell.vue'
export { default as FlowSection } from './components/FlowSection.vue'
export { default as FlowFieldGrid } from './components/FlowFieldGrid.vue'
export { default as FlowActionBar } from './components/FlowActionBar.vue'
export { default as FlowNavRail } from './components/FlowNavRail.vue'
export { default as FlowInstructions } from './components/FlowInstructions.vue'
export { default as FlowLogPanel } from './components/FlowLogPanel.vue'
export { default as TaskLogDialog } from './components/TaskLogDialog.vue'
export { default as BackDirectDialog } from './components/BackDirectDialog.vue'
export { default as SelDealManDialog } from './components/SelDealManDialog.vue'
export { default as RelaProcDialog } from './components/RelaProcDialog.vue'
