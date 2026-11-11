/**
 * 动态表单渲染层聚合导出（T-0035，D6.4/D13）
 *
 * 绩效与未来流程表单共用；不依赖流程状态（状态机仍归 src/flow/ 既有框架）。
 */

// 渲染层入口组件
export { default as VFormJsonRenderer } from './VFormJsonRenderer.vue'

// 文档适配层纯函数（旧 vformDocumentAdapter 移植，LI-047）
export * from './documentErrors'
export * from './documentAdapter'
export * from './documentModel'
export * from './documentSchemas'

// widget 注册表与转换函数
export * from './widgetRegistry'

// 类型与上下文
export * from './types'
export { VFJ_CONTEXT_KEY, provideVFormContext, useVFormContext } from './context'

// 数据模型与控件登记（composable）
export { createFormDataModel } from './useFormDataModel'
export type { VFormFormDataModelApi } from './useFormDataModel'
export { createWidgetRefs } from './widgetRefs'
export type { VFormWidgetRefs } from './widgetRefs'
export { useFieldCtrl } from './useFieldCtrl'
export type { VFieldCtrlOptions } from './useFieldCtrl'
