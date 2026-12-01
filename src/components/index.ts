/**
 * 通用业务组件库聚合导出
 * 依据 T-0006 统一具名导出通用组件与 composables
 */

export { default as BrandMark } from './BrandMark.vue'
export { default as OaSearchBar } from './search-bar/OaSearchBar.vue'
export { default as OaTable } from './table/OaTable.vue'
export { default as OaDialog } from './dialog/OaDialog.vue'
export { default as OaDictSelect } from './dict/OaDictSelect.vue'
export * from './dict/useDict'
export { default as OaOrgTree } from './org/OaOrgTree.vue'
export { default as OaOrgSelectDialog } from './org/OaOrgSelectDialog.vue'
export { default as OaStaffPickerDialog } from './staff/OaStaffPickerDialog.vue'
export { default as OaAttachmentUpload } from './attachment/OaAttachmentUpload.vue'

// ECharts 图表封装与预设（T-0035）
export { default as OaChart } from './charts/OaChart.vue'
export * from './charts/chartPalette'
export * from './charts/chartPresets'

// Quill ↔ wangEditor 双向适配纯函数（T-0020 落地，T-0035 经 Owner 拍板移入公共层）
export * from './rich-text/quillCompat'

// 双模式问题报错 / 优化建议弹窗（T-0074）
export { default as FeedbackDialog } from './FeedbackDialog/FeedbackDialog.vue'
export * from './FeedbackDialog/useFeedbackForm'

// 方向 ① 澄空视觉底座新增组件（Wave 1）
export { default as BrandBridgeArt } from './brand/BrandBridgeArt.vue'
export { default as OaCheckCardGroup } from './form/OaCheckCardGroup.vue'
export * from './form/sealShape'

// 通用错误与缺参引导态组件（T-0102 / P0-8）
export { default as OaErrorState } from './error-state/OaErrorState.vue'
export type { OaErrorStateVariant, OaOpenFeedbackEventDetail } from './error-state/OaErrorState.vue'
