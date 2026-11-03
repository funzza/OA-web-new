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
