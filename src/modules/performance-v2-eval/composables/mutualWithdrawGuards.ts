/**
 * 部门互评撤回守卫与分类纯函数（任务卡 T-0039）
 *
 * 自旧 `src/views/performance/v2/mutualWithdraw/mutualWithdrawModel.js`
 * （只读参照 76d3468 基准）拆分移植（400 行门禁）：失败归一化、撤回过期
 * 六码分类、同目标查找、预览请求绑定校验与部门完成状态展示格式。
 * 行为零改动；共享谓词经 performance-shared/resultReasons 复用。
 */
import { reasonOf } from '@/modules/performance-shared'
import type { WithdrawCommandDraft, WithdrawExecuteBody } from '@/api/performance-v2-eval'
import { buildPreviewBody } from './mutualWithdrawModel'
import type { WithdrawPeriodLike, WithdrawalCandidateRow } from './mutualWithdrawModel'

/* ---------------------------------------------------------------- 失败分类 */

/**
 * 把新 core 请求路径下发的 rejection 归一化为旧语义的保留失败 Result
 * （适配范式与 selfFormModel/mutualEvaluationModel.preservedResultOf 一致，
 * 复核采纳）。
 * 新 core（preserveResultError）业务失败 reject 为
 * BusinessError{code,message,raw=Result}，传输/HTTP 失败 reject 为
 * BusinessError{code:status??-1,raw=response.data??axios错误}
 * （src/core/http/instance.ts:206-211）——BusinessError.code 恒为数值，
 * 不能直接喂「按顶层数值 code 判已知」的旧谓词。故无条件解 raw：
 * - 业务失败：raw 是原始 Result → reasonCode 分类与 messageOf 与旧等价；
 * - 本地守卫错误：无 raw 原样透传（自带数值 code 与 .data）；
 * - 传输/HTTP 失败：raw 为 axios 错误等非 Result 对象 → 旧谓词判未知。
 * 鸭子判定，不在模块层 import @/core/http。
 */
export function preservedResultOf(error: unknown): unknown {
  const record = error as { raw?: unknown } | null
  if (record && typeof record === 'object' && 'raw' in record) {
    return record.raw
  }
  return error
}

/**
 * 本页旧 isUnknownResultError 语义（resultReasons:196-198，经解 raw 适配）：
 * 凡解包后不是「顶层数值 code 的 Result 对象」的 rejection，业务结果未知
 * （传输层失败），必须冻结 {action, body, key} 并以同一 Idempotency-Key
 * 重放。逐分支与旧链路等价：业务失败 raw 为数值 code Result → false；
 * 本地守卫错误自带数值 code → false；传输/HTTP 失败 raw 为 axios 错误等
 * 非数值 code 对象 → true（旧路径 reject 的正是原始 axios 错误，同样判
 * 未知）。注意：新 core 的 BusinessError.code 恒为数值，严禁直接对本层
 * rejection 调 performance-shared 的 isUnknownResultError。
 */
export function isUnknownWithdrawResult(error: unknown): boolean {
  const result = preservedResultOf(error)
  return Boolean(
    !(
      result &&
      typeof result === 'object' &&
      typeof (result as { code?: unknown }).code === 'number'
    )
  )
}

/**
 * 撤回过期/漂移六码集合（旧 mutualWithdrawModel.js:308-317
 * isWithdrawStaleError）。注意与 shared 的 isStaleVersionError 集合刻意
 * 不同：本页 PERF_WITHDRAW_SET_MISMATCH / PERF_SUBMISSION_SET_MISMATCH
 * 不触发刷新重开，故保留本页窄集合谓词。
 */
export function isWithdrawStaleError(result: unknown): boolean {
  const reason = reasonOf(result)
  if (!reason) return false
  return (
    reason === 'PERF_STALE_VERSION' ||
    reason === 'PERF_CONCURRENT_UPDATE' ||
    reason === 'PERF_PREVIEW_STALE' ||
    reason === 'PERF_PREVIEW_EXPIRED' ||
    reason === 'PERF_STAGE_CLOSED' ||
    reason === 'PERF_HARD_LOCKED'
  )
}

/* ---------------------------------------------------------------- 目标查找 */

/** 按 evaluatingOrgId+evaluatorId 在候选列表中找同一目标（旧 :319-324） */
export function findWithdrawalTarget(
  items: unknown,
  evaluatingOrgId: number,
  evaluatorId: number
): WithdrawalCandidateRow | null {
  if (!Array.isArray(items) || evaluatingOrgId == null || evaluatorId == null) return null
  return (
    (items as WithdrawalCandidateRow[]).find(
      (item) => item && item.evaluatingOrgId === evaluatingOrgId && item.evaluatorId === evaluatorId
    ) || null
  )
}

/* ------------------------------------------------------------ 预览绑定校验 */

/** 预览请求绑定上下文（旧 :327-344 buildPreviewRequestContext 返回面） */
export interface WithdrawPreviewRequestContext {
  periodType: string
  periodKey: string
  evaluatingOrgId: number
  evaluatorId: number
  commandDraft: WithdrawCommandDraft
}

/** 未知结果冻结记录（旧 :691-699 unknownCommand 形状；method/path 为诊断冗余照旧保留） */
export interface WithdrawUnknownCommand {
  action: 'execute'
  method: 'POST'
  path: string
  evaluatingOrgId: number
  evaluatorId: number
  body: WithdrawExecuteBody
  key: string
}

/** 周期身份严格判定（与模型文件 isPeriodIdentity 同口径，旧 :29-32） */
function isPeriodIdentityStrict(
  value: unknown
): value is { periodType: string; periodKey: string } {
  const record = value as WithdrawPeriodLike | null
  return Boolean(
    record &&
    typeof record.periodType === 'string' &&
    record.periodType &&
    typeof record.periodKey === 'string' &&
    record.periodKey
  )
}

/** 绑定一次预览请求到周期、目标与命令草稿（旧 :327-344） */
export function buildPreviewRequestContext(
  period: WithdrawPeriodLike | null,
  item: WithdrawalCandidateRow | null,
  commandDraft: WithdrawCommandDraft | null
): WithdrawPreviewRequestContext | null {
  if (!isPeriodIdentityStrict(period) || !item || !commandDraft || !commandDraft.period) return null
  return {
    periodType: period.periodType,
    periodKey: period.periodKey,
    evaluatingOrgId: item.evaluatingOrgId,
    evaluatorId: item.evaluatorId,
    commandDraft: {
      period: {
        periodType: commandDraft.period.periodType,
        periodKey: commandDraft.period.periodKey
      },
      evaluatingOrgId: commandDraft.evaluatingOrgId,
      evaluatorId: commandDraft.evaluatorId,
      reason: commandDraft.reason
    }
  }
}

/**
 * 仅当页面仍展示发起预览时的同一周期、目标与原因时为真（原因经
 * buildPreviewBody 重建比对）（旧 :350-369 previewRequestMatchesPage）。
 */
export function previewRequestMatchesPage(
  requestContext: WithdrawPreviewRequestContext | null,
  period: WithdrawPeriodLike | null,
  item: WithdrawalCandidateRow | null,
  reason: unknown
): boolean {
  if (!requestContext || !isPeriodIdentityStrict(period) || !item) return false
  if (
    period.periodType !== requestContext.periodType ||
    period.periodKey !== requestContext.periodKey
  ) {
    return false
  }
  if (
    item.evaluatingOrgId !== requestContext.evaluatingOrgId ||
    item.evaluatorId !== requestContext.evaluatorId
  ) {
    return false
  }
  let currentDraft: WithdrawCommandDraft
  try {
    currentDraft = buildPreviewBody(
      period,
      item.evaluatingOrgId,
      item.evaluatorId,
      reason
    ).commandDraft
  } catch {
    return false
  }
  return (
    currentDraft.reason === requestContext.commandDraft.reason &&
    currentDraft.period.periodType === requestContext.commandDraft.period.periodType &&
    currentDraft.period.periodKey === requestContext.commandDraft.period.periodKey
  )
}

/* ---------------------------------------------------------------- 展示格式 */

/** 部门完成状态展示：null/undefined→'-'；标量 String()；对象 JSON（旧页面 :430-436） */
export function formatDeptCompletionState(state: unknown): string {
  if (state === null || state === undefined) return '-'
  if (typeof state === 'string' || typeof state === 'number' || typeof state === 'boolean') {
    return String(state)
  }
  return JSON.stringify(state)
}
