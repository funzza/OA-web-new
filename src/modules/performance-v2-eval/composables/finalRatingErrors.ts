/**
 * 部门最终评定 —— 请求失败归一化适配（T-0039 / T-0079 接入统一失败守卫）
 *
 * 新 core（preserveResultError）的 rejection 是
 * BusinessError{code:number, message, raw}（src/core/http/types.ts:35-45；
 * instance.ts:183-186 业务失败 raw=原始 Result、instance.ts:211-213 传输/HTTP
 * 失败 raw=response.data??axios 错误）——BusinessError.code 恒为数值，且无
 * .data 属性，不能直接喂 performance-shared 按「顶层数值 code 判已知 / 读
 * .data.reasonCode」的旧谓词（resultReasons.ts:105-110, 201-209）。
 * 故与同模块 selfFormModel.ts / objectionHandleModel.ts / mutualEvaluationModel.ts
 * 的 preservedResultOf 范式一致（鸭子判定，不在本模块 import @/core/http）：
 * - 业务失败：raw 是原始 Result → 解出后 reasonOf / isStaleVersionError /
 *   isConcurrentUpdateError / isPermissionError 分类与旧链路等价；
 * - api 层本地守卫错误（自带数值 code 与 .data）：无 raw 键，原样透传；
 * - 传输/HTTP 失败：raw 为 axios 错误等非数值 code 对象 → 旧谓词判未知 →
 *   冻结 {action, orgId, body, key} 同键重放（旧 FinalRating.vue:786-794）。
 *
 * @backend-debt(BD-002) 后端 HTTP 200 承载业务拒绝码，经 T-0076 extractOaFailedResult 统一识别已知业务失败信封与传输层未知故障。
 * @backend-debt(BD-670) 绩效 V2 考评域统一经 preserveResultError 保留原始失败 Result 供 reasonCode 分类。
 */

import {
  extractOaFailedResult,
  extractOaFailureReason,
  isOaFailedResult,
  type OaFailedResult
} from '@/types/api'

/** 解出保留失败 Result：BusinessError 无条件解 raw，其余原样透传（全模块 7 子域统一复用） */
export function preservedResultOf(error: unknown): unknown {
  const record = error as { raw?: unknown } | null
  if (record && typeof record === 'object' && 'raw' in record && record.raw !== undefined) {
    return record.raw
  }
  return error
}

/**
 * 模块内统一的未知结果判定（旧 resultReasons.js:191-198，接入 T-0076 OaFailedResult 守卫）：
 * - 业务失败（preserveResultError 分支）：raw 为合法非 0 数值 code OaFailedResult 且与外层 code 一致 → false
 * - 本地守卫错误（自带数值 code 与 .data）：无 raw，合法 OaFailedResult → false
 * - 传输/HTTP 失败（raw 非合法失败 Result，或外层 HTTP 状态码与 raw.code 不一致）→ true
 */
export function isUnknownEvalResult(error: unknown): boolean {
  const failed: OaFailedResult | null = extractOaFailedResult(error)
  if (!failed) {
    return true
  }
  if (error && typeof error === 'object' && error !== failed && 'code' in error) {
    const wrapperCode = (error as { code?: unknown }).code
    if (typeof wrapperCode === 'number') {
      return wrapperCode !== failed.code
    }
  }
  return false
}

export const isUnknownFinalResult = isUnknownEvalResult
export { extractOaFailedResult, extractOaFailureReason, isOaFailedResult }
