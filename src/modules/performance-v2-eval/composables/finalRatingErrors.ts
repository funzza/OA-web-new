/**
 * 部门最终评定 —— 请求失败归一化适配（T-0039）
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
 */

/** 解出保留失败 Result：BusinessError 无条件解 raw，其余原样透传（全模块 7 子域统一复用） */
export function preservedResultOf(error: unknown): unknown {
  const record = error as { raw?: unknown } | null
  if (record && typeof record === 'object' && 'raw' in record && record.raw !== undefined) {
    return record.raw
  }
  return error
}

/**
 * 模块内统一的未知结果判定（旧 resultReasons.js:191-198，经解 raw 适配）：
 * - 业务失败（preserveResultError 分支）：raw 为数值 code Result 且与外层 code 一致 → false
 * - 本地守卫错误（自带数值 code 与 .data）：无 raw，数值 code → false
 * - 传输/HTTP 失败（raw 非数值 code 对象，或 HTTP 状态码与 raw.code 不一致）→ true
 */
export function isUnknownEvalResult(error: unknown): boolean {
  const result = preservedResultOf(error)
  if (
    result &&
    typeof result === 'object' &&
    typeof (result as { code?: unknown }).code === 'number'
  ) {
    const wrapper = error as { code?: unknown } | null
    if (wrapper && wrapper !== result && typeof wrapper.code === 'number') {
      return wrapper.code !== (result as { code: number }).code
    }
    return false
  }
  return true
}

export const isUnknownFinalResult = isUnknownEvalResult
