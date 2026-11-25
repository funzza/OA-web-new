/**
 * 绩效共享基础聚合导出（T-0035）
 *
 * 供 T-0037~T-0041 只读复用的纯函数 / composable / 小部件集合；
 * 本目录无路由、无页面。vformDocumentAdapter 归 src/flow/dynamic-form/
 * （任务卡 §3.3），不在本目录重复放置。
 *
 * T-0043 起 `resultEnvelope`（信封/reason 横切适配单一来源）经本聚合导出：
 * `preservedResultOf` / `normalizeWriteError` / `asEnvelope` /
 * `failedResultRecordOf` / `carriesResultBody`。
 */

// 跨层公共值守卫与幂等键重导出（物理实现位于 src/core/utils/，避免 src/api 反向依赖）
export {
  isEmptyScalar,
  isNonNegativeInteger,
  isNonblankString,
  isPeriodIdentity,
  isPositiveInteger,
  trimToEmpty,
  trimToNull
} from '@/core/utils/valueGuards'
export type { PeriodIdentityLike } from '@/core/utils/valueGuards'
export { generateIdempotencyKey } from '@/core/utils/idempotencyKey'

// 旧 performance/shared（V1）
export * from './performanceStatus'
export * from './assessmentRule'
export * from './scoreDisplayHelper'

// 旧 performance/v2/shared（V2）
export * from './resultEnvelope'
export * from './resultReasons'
export * from './periodDiscoveryTypes'
export * from './periodDiscovery'
export * from './periodDiscoveryEntryClass'
export * from './periodDiscoveryState'
export * from './usePeriodDiscovery'
export type { UsePeriodDiscoveryOptions, UsePeriodDiscoveryReturn } from './usePeriodDiscovery'
export * from './useHandlingTypeSwitch'
export * from './scorePreview'
export * from './scoreFormValidation'
export * from './validation'
export * from './orgCascaderTree'
export * from './protocolHelpers'
export * from './previewAuthority'
export * from './snapshotDocument'
export * from './usePreviewExecuteCommand'

// 小部件
export { default as PerformanceEmptyState } from './components/PerformanceEmptyState.vue'
export { default as PerformanceStatusTag } from './components/PerformanceStatusTag.vue'
export { default as HandlingPeriodTypeSwitch } from './components/HandlingPeriodTypeSwitch.vue'
