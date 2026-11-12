/**
 * 绩效 V2 考评链路接口统一导出（任务卡 T-0039）
 * 依据 D18 机器门禁：业务页面仅允许从 src/api/ 引入接口函数与 TS 类型。
 *
 * 承接旧 src/api/performanceV2/ 中 9 个考评页面（/performance/my/report、
 * /performance/evaluator/score、/performance/employee/objections、
 * /performance/my/result、/performance/department/{mutual,final,official,
 * history,mutual-withdraw}）实际引用的全部接口 + discoverPeriods；
 * URL/方法/参数/字段名零改动。schemeApi 配置面（schemes/员工/部门配置等）
 * 归属 T-0038/T-0040/T-0041，不在此导出。
 */

export * from './types'
export * from './deptResultTypes'
export { generateIdempotencyKey } from './idempotencyKey'
export { discoverPeriods } from './periodDiscovery'
export type { DiscoverPeriodsQuery } from './periodDiscovery'
export { listMyFormEntries, getSelfForm, saveSelfDraft, submitSelfForm } from './selfForm'
export {
  getScoreAssignments,
  getEvaluatorForm,
  getScore,
  saveScoreDraft,
  rejectScore,
  submitScores
} from './evaluatorScore'
export {
  getMyHandlingItems,
  handleMyObjectionItem,
  appendMyLateResolutionNote
} from './objectionHandle'
export type { HandlingItemsQuery } from './objectionHandle'
export {
  getMyResult,
  getMyResultFormView,
  confirmMyResult,
  getMyObjections,
  submitMyObjection
} from './personalResult'
export type { MyObjectionsQuery } from './personalResult'
export { getMutualEvaluations, saveMutualCardDraft, submitMutualBatch } from './mutualEvaluation'
export type { MutualEvaluationsQuery } from './mutualEvaluation'
export {
  getFinalTargets,
  getAllFinalTargets,
  getFinalDraft,
  saveFinalDraft,
  submitFinalResult
} from './finalRating'
export type { FinalTargetsQuery } from './finalRating'
export {
  getOfficialResults,
  getAllOfficialResults,
  getOfficialDraftReference,
  previewCorrection,
  executeCorrection
} from './officialResult'
export type { OfficialResultsQuery } from './officialResult'
export { periodTypeToPeriodMode, getDepartmentResultHistory } from './departmentHistory'
export type { DepartmentHistoryQuery } from './departmentHistory'
export {
  getWithdrawalTargets,
  getAllWithdrawalTargets,
  previewMutualWithdraw,
  executeMutualWithdraw
} from './mutualWithdraw'
export type { WithdrawalTargetsQuery } from './mutualWithdraw'
