/**
 * 部门正式结果更正命令与守卫（T-0039 移植）
 *
 * 自旧 `officialResultModel.js`（只读参照 76d3468 基准）的命令半区等价改写：
 * 预览/执行命令体构建、按钮可见性与可点性、预览请求上下文绑定与页面一致性
 * 校验、版本陈旧错误分类。解析半区见 officialResultModel.ts。
 *
 * 版本来源铁律（旧 officialResultModel.js:4-9）：
 * - expectedVersion 唯一来源 = preview.sourceVersions.deptPeriodVersion；
 * - 路径 resultVersionId 唯一来源 = 正式列表行 deptResultVersion；
 * - streakVersion 与受影响员工版本仅经 previewAuthority 绑定，绝不当 expectedVersion。
 * 客户端永不发明系数/连续月/平均分/受影响集合哈希（DERIVED_FIELDS 黑名单防御）。
 */
import { reasonOf } from '@/modules/performance-shared'
import type { CorrectionExecuteBody } from '@/api/performance-v2-eval'
import {
  codedError,
  extractPreviewAuthorityRef,
  isPeriodIdentity,
  isPositiveInteger,
  trimNonblank,
  type OfficialItemRow,
  type ParsedPreview
} from './officialResultModel'

/**
 * 冻结的未知结果执行命令（旧 OfficialResult.vue:826-837）。传输层失败业务
 * 结果未知时页面整体冻结，仅允许以同一 body + 同一 Idempotency-Key 重放。
 */
export interface UnknownCorrectionCommand {
  action: 'execute'
  method: 'POST'
  path: string
  orgId: number
  resultVersionId: number
  body: CorrectionExecuteBody
  key: string
}

/** 客户端推导字段黑名单（旧 DERIVED_FIELDS，officialResultModel.js:21-37） */
const DERIVED_FIELDS: Record<string, boolean> = {
  coefficient: true,
  category: true,
  streak: true,
  streakCount: true,
  rawCoefficient: true,
  affectedStaffIds: true,
  affectedSetHash: true,
  finalEvaluatorId: true,
  enterpriseId: true,
  staffId: true,
  evaluatorId: true,
  averages: true,
  suggestedLevel: true,
  scores: true,
  totalScore: true
}

/** 三输入 trim 后全非空（旧 isCorrectionInputComplete，officialResultModel.js:297-301） */
export function isCorrectionInputComplete(
  newLevelCode: unknown,
  newComment: unknown,
  reason: unknown
): boolean {
  return (
    trimNonblank(newLevelCode).length > 0 &&
    trimNonblank(newComment).length > 0 &&
    trimNonblank(reason).length > 0
  )
}

/** 页面侧周期输入（HISTORY 页 selectedPeriod 的 periodType/periodKey 可为 null） */
type PeriodInput = { periodType: string | null; periodKey: string | null } | null

/**
 * 构建 POST .../correction/preview body。恰为
 * {commandDraft:{period,newLevelCode,newComment,reason}}
 * （旧 buildPreviewBody，officialResultModel.js:303-333）。
 */
export function buildPreviewBody(
  period: PeriodInput,
  newLevelCode: unknown,
  newComment: unknown,
  reason: unknown
): {
  commandDraft: {
    period: { periodType: string; periodKey: string }
    newLevelCode: string
    newComment: string
    reason: string
  }
} {
  const level = trimNonblank(newLevelCode)
  const comment = trimNonblank(newComment)
  const rsn = trimNonblank(reason)
  if (!isPeriodIdentity(period)) {
    throw codedError('PERF_PERIOD_REQUIRED', '更正预览需要显式考核周期 (periodType, periodKey)')
  }
  if (!level) {
    throw codedError('PERF_LEVEL_INVALID', '请选择新的评定等级')
  }
  if (!comment) {
    throw codedError('PERF_COMMENT_REQUIRED', '请填写新的评定评语')
  }
  if (!rsn) {
    throw codedError('PERF_REASON_REQUIRED', '请填写更正原因')
  }
  return {
    commandDraft: {
      period: {
        periodType: period.periodType,
        periodKey: period.periodKey
      },
      newLevelCode: level,
      newComment: comment,
      reason: rsn
    }
  }
}

/**
 * 构建 POST .../correction body。
 * expectedVersion = preview.sourceVersions.deptPeriodVersion；previewAuthority = {ref}
 * （旧 buildExecuteBody，officialResultModel.js:335-367）。
 */
export function buildExecuteBody(
  period: PeriodInput,
  newLevelCode: unknown,
  newComment: unknown,
  reason: unknown,
  preview: ParsedPreview | null
): {
  period: { periodType: string; periodKey: string }
  newLevelCode: string
  newComment: string
  reason: string
  expectedVersion: number
  previewAuthority: { ref: string | null }
} {
  const previewBody = buildPreviewBody(period, newLevelCode, newComment, reason)
  const draft = previewBody.commandDraft
  if (!preview || preview.executable !== true) {
    throw codedError('PERF_CONFIG_STATE_INVALID', '预览不可执行，不能提交更正')
  }
  const expectedVersion = preview.sourceVersions && preview.sourceVersions.deptPeriodVersion
  if (!isPositiveInteger(expectedVersion)) {
    throw codedError(
      'PERF_EXPECTED_VERSION_REQUIRED',
      '缺少预览返回的部门周期版本 (deptPeriodVersion)'
    )
  }
  const ref = extractPreviewAuthorityRef(preview)
  if (!ref) {
    throw codedError('PERF_PREVIEW_STALE', '缺少可用的预览授权')
  }
  return {
    period: {
      periodType: draft.period.periodType,
      periodKey: draft.period.periodKey
    },
    newLevelCode: draft.newLevelCode,
    newComment: draft.newComment,
    reason: draft.reason,
    expectedVersion: expectedVersion,
    previewAuthority: { ref: ref }
  }
}

/** 预览体黑名单防御（旧 previewBodyHasDerivedField，officialResultModel.js:369-376） */
export function previewBodyHasDerivedField(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false
  if (
    Object.keys(body as Record<string, unknown>).some(function (key) {
      return DERIVED_FIELDS[key] === true
    })
  ) {
    return true
  }
  const draft = (body as { commandDraft?: unknown }).commandDraft
  if (!draft || typeof draft !== 'object') return false
  return Object.keys(draft as Record<string, unknown>).some(function (key) {
    return DERIVED_FIELDS[key] === true
  })
}

/** 执行体黑名单防御（旧 executeBodyHasDerivedField，officialResultModel.js:378-381） */
export function executeBodyHasDerivedField(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false
  return Object.keys(body as Record<string, unknown>).some(function (key) {
    return DERIVED_FIELDS[key] === true
  })
}

/** 路径 resultVersionId 与预览 sourceResultVersion 一致性（旧 :383-386） */
export function pathResultVersionMatchesPreview(
  item: OfficialItemRow | null,
  preview: ParsedPreview | null
): boolean {
  if (!item || !preview || !preview.sourceVersions) return false
  return item.deptResultVersion === preview.sourceVersions.sourceResultVersion
}

/**
 * 预览按钮可见性 + 可点性（旧 canPreviewNow，officialResultModel.js:388-393）：
 * 有更正权限、非忙碌、条目与周期身份完整且三输入 trim 后全非空。
 */
export function canPreviewNow(
  item: OfficialItemRow | null,
  canCorrect: boolean,
  period: { periodType: string | null; periodKey: string | null } | null,
  busy: boolean,
  newLevelCode: unknown,
  newComment: unknown,
  reason: unknown
): boolean {
  if (!canCorrect || busy || !item) return false
  if (!isPositiveInteger(item.orgId) || !isPositiveInteger(item.deptResultVersion)) return false
  if (!period || !period.periodType || !period.periodKey) return false
  return isCorrectionInputComplete(newLevelCode, newComment, reason)
}

/**
 * 执行按钮可见性 + 可点性（旧 canExecuteNow，officialResultModel.js:395-401）：
 * 预览可点全部成立，且 preview.executable===true、授权 ref 非空、
 * deptPeriodVersion 为正整数、路径版本与预览 sourceResultVersion 一致。
 */
export function canExecuteNow(
  item: OfficialItemRow | null,
  canCorrect: boolean,
  period: { periodType: string | null; periodKey: string | null } | null,
  busy: boolean,
  newLevelCode: unknown,
  newComment: unknown,
  reason: unknown,
  preview: ParsedPreview | null
): boolean {
  if (!canPreviewNow(item, canCorrect, period, busy, newLevelCode, newComment, reason)) return false
  if (!preview || preview.executable !== true) return false
  if (!extractPreviewAuthorityRef(preview)) return false
  if (!preview.sourceVersions || !isPositiveInteger(preview.sourceVersions.deptPeriodVersion)) {
    return false
  }
  return pathResultVersionMatchesPreview(item, preview)
}

/**
 * 把新 core 请求路径下发的 rejection 归一化为旧语义的保留失败 Result
 * （适配范式与 mutualEvaluationModel.preservedResultOf 一致，鸭子判定，
 * 不在模块层 import @/core/http）。新 core（preserveResultError）业务失败
 * reject 为 BusinessError{code,message,raw=Result}（src/core/http/
 * instance.ts:164-167），传输/HTTP 失败 reject 为
 * BusinessError{code:status??-1,raw=response.data??axios错误}
 * （instance.ts:205-211）——BusinessError.code 恒为数值，不能直接喂
 * performance-shared 中「按顶层数值 code 判已知/读 data.reasonCode」的旧
 * 谓词。故无条件解 raw：
 * - 业务失败：raw 是原始 Result → reasonOf/isPermissionError/陈旧族分类与旧等价；
 * - 本地守卫错误：无 raw 原样透传（自带数值 code 与 .data）；
 * - 传输/HTTP 失败：raw 为 axios 错误等非 Result 对象 → 判业务结果未知。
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
 * （传输层失败），必须冻结 {action,method,path,orgId,resultVersionId,body,key}
 * 并以同一 Idempotency-Key 重放。注意：新 core 的 BusinessError.code 恒为
 * 数值，严禁直接对本层 rejection 调 performance-shared 的 isUnknownResultError。
 */
export function isUnknownOfficialResult(error: unknown): boolean {
  const result = preservedResultOf(error)
  return Boolean(
    !(
      result &&
      typeof result === 'object' &&
      typeof (result as { code?: unknown }).code === 'number'
    )
  )
}

/** 版本陈旧族错误分类（旧 isCorrectionStaleError，officialResultModel.js:403-410，经解 raw 适配） */
export function isCorrectionStaleError(error: unknown): boolean {
  const r = reasonOf(preservedResultOf(error))
  if (!r) return false
  return (
    r === 'PERF_STALE_VERSION' ||
    r === 'PERF_CONCURRENT_UPDATE' ||
    r === 'PERF_PREVIEW_STALE' ||
    r === 'PERF_PREVIEW_EXPIRED'
  )
}

/** 预览请求上下文：绑定周期 + 正式条目 + 命令草稿（旧 buildPreviewRequestContext，:419-437） */
export interface PreviewRequestContext {
  periodType: string
  periodKey: string
  orgId: number
  deptResultVersion: number
  commandDraft: {
    period: { periodType: string; periodKey: string }
    newLevelCode: string
    newComment: string
    reason: string
  }
}

export function buildPreviewRequestContext(
  period: PeriodInput,
  item: OfficialItemRow | null,
  commandDraft: PreviewRequestContext['commandDraft'] | null
): PreviewRequestContext | null {
  if (!isPeriodIdentity(period) || !item || !commandDraft || !commandDraft.period) return null
  return {
    periodType: period.periodType,
    periodKey: period.periodKey,
    orgId: item.orgId,
    deptResultVersion: item.deptResultVersion,
    commandDraft: {
      period: {
        periodType: commandDraft.period.periodType,
        periodKey: commandDraft.period.periodKey
      },
      newLevelCode: commandDraft.newLevelCode,
      newComment: commandDraft.newComment,
      reason: commandDraft.reason
    }
  }
}

/**
 * 仅当页面仍显示发起预览的同一周期、正式条目版本与命令草稿时为真
 * （旧 previewRequestMatchesPage，officialResultModel.js:439-464）。
 */
export function previewRequestMatchesPage(
  requestContext: PreviewRequestContext | null,
  period: { periodType: string | null; periodKey: string | null } | null,
  item: OfficialItemRow | null,
  newLevelCode: unknown,
  newComment: unknown,
  reason: unknown
): boolean {
  let currentDraft: PreviewRequestContext['commandDraft']
  if (!requestContext || !isPeriodIdentity(period) || !item) return false
  if (
    (period as { periodType: string }).periodType !== requestContext.periodType ||
    (period as { periodKey: string }).periodKey !== requestContext.periodKey
  ) {
    return false
  }
  if (
    item.orgId !== requestContext.orgId ||
    item.deptResultVersion !== requestContext.deptResultVersion
  ) {
    return false
  }
  try {
    currentDraft = buildPreviewBody(period, newLevelCode, newComment, reason).commandDraft
  } catch {
    return false
  }
  return (
    currentDraft.newLevelCode === requestContext.commandDraft.newLevelCode &&
    currentDraft.newComment === requestContext.commandDraft.newComment &&
    currentDraft.reason === requestContext.commandDraft.reason &&
    currentDraft.period.periodType === requestContext.commandDraft.period.periodType &&
    currentDraft.period.periodKey === requestContext.commandDraft.period.periodKey
  )
}
