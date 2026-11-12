/**
 * 员工考评人替换纯函数 model（T-0040 移植）
 * 对照旧前端：src/views/performance/v2/employeeReplace/employeeReplaceModel.js
 * （只读参照，533 行，行为零改动；展示类函数拆至 employeeReplacePreviewView.ts）
 *
 * 契约注释（旧 :1-21 原样承接）：
 * - GET /employee-configs/{staffId}/evaluators 是考评人/权重/版本/可操作性的
 *   唯一 exact-selector B-class 来源；快照按服务端投影原样渲染，空或被拒为
 *   诚实表征。绝不以 GET /employee-configs、/progress、/results、/summaries、
 *   /results/me 充当查找器。
 * - 预览 POST .../replace/preview 为 A-class，commandDraft 恰
 *   {period,fromEvaluatorId,toEvaluatorId,reason}，无 Idempotency-Key，
 *   reason 非空；fromEvaluatorId 来自快照，toEvaluatorId 来自选人联想；
 *   权重由服务端投影为 inheritWeight，客户端绝不发送权重。
 * - 执行 POST .../replace 携带预览 sourceVersions.formVersion 作
 *   expectedVersion、sourceVersions.assignmentVersion 作
 *   expectedAssignmentVersion、previewAuthority.ref 与新 Idempotency-Key；
 *   严禁把 assignmentVersion 当 expectedVersion 发送。
 */

import { reasonOf } from '@/modules/performance-shared/resultReasons'
import type {
  ReplaceCommandDraft,
  ReplaceExecuteBody
} from '@/api/performance-v2-hr/employee-replace'

/** 快照考评人行（旧 :109-119 投影） */
export interface SnapshotEvaluatorRow {
  evaluatorId: number
  evaluatorName: string
  assignmentNo: number
  weight: number | null
  scoreCopyId: number
  status: string | null
  operable: boolean
}

/** 员工考评人快照（旧 :102-120） */
export interface EmployeeEvaluatorSnapshot {
  staffId: number
  form: { id: number | string | null; version: number | string | null; state: string | null }
  evaluators: SnapshotEvaluatorRow[]
}

/** 预览 sourceVersions（executable 时强校验，旧 :150-160） */
export interface ReplaceSourceVersions {
  formVersion: number
  assignmentVersion: number
}

/** 解析后的替换预览（旧 :168-179） */
export interface ReplacePreview {
  executable: boolean
  reasonCode: string | null
  scope: unknown
  sourceVersions: ReplaceSourceVersions | null
  inheritWeight: number | null
  affectedCount: number | null
  affectedSetHash: string | null
  affectedOpenItems: Record<string, unknown>[] | null
  previewAuthority: { ref: string } | null
  safePostStateSummary: unknown
}

/** 预览请求绑定上下文（旧 :306-324） */
export interface PreviewRequestContext {
  periodType: string
  periodKey: string
  staffId: number | null
  fromEvaluatorId: number | null
  toEvaluatorId: number | null
  commandDraft: ReplaceCommandDraft
}

/** 带稳定域 reason 的 model 拒绝错误（旧 codedError/invalidResponse 形状） */
export interface CodedModelError extends Error {
  code: string
}

function invalidResponse(message: string): CodedModelError {
  const error = new Error(message) as CodedModelError
  error.name = 'EmployeeReplaceResponseError'
  error.code = 'PERF_INTERNAL_ERROR'
  return error
}

function codedError(code: string, message: string): CodedModelError {
  const error = new Error(message) as CodedModelError
  error.code = code
  return error
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

export function isPeriodIdentity(
  value: unknown
): value is { periodType: string; periodKey: string } {
  return Boolean(
    value &&
    typeof (value as { periodType?: unknown }).periodType === 'string' &&
    (value as { periodType: string }).periodType &&
    typeof (value as { periodKey?: unknown }).periodKey === 'string' &&
    (value as { periodKey: string }).periodKey
  )
}

function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function trimNonblank(value: unknown): string {
  if (value == null) return ''
  return String(value).trim()
}

/**
 * 解析 GET /employee-configs/{staffId}/evaluators 信封（旧 :68-121）：
 * 冻结 B-class 投影原样渲染 staffId、form、evaluators（权重/scoreCopyId/
 * status/operable），服务端多余字段丢弃。
 */
export function parseSnapshotEnvelope(envelope: unknown): EmployeeEvaluatorSnapshot {
  const data = (envelope as { data?: unknown } | null)?.data as {
    staffId?: unknown
    form?: { id?: unknown; version?: unknown; state?: unknown } | null
    evaluators?: unknown
  } | null
  if (!data || typeof data !== 'object') {
    throw invalidResponse('员工考评人信息响应无效，请稍后重试')
  }
  if (!isPositiveInteger(data.staffId)) {
    throw invalidResponse('员工考评人信息缺少有效的 staffId')
  }
  if (!data.form || typeof data.form !== 'object') {
    throw invalidResponse('员工考评人信息缺少表单信息')
  }
  if (!Array.isArray(data.evaluators)) {
    throw invalidResponse('员工考评人信息缺少有效的考评人列表')
  }
  const rows = data.evaluators as Record<string, unknown>[]
  rows.forEach(function (row) {
    if (!row || typeof row !== 'object') {
      throw invalidResponse('员工考评人信息包含无效的考评人条目')
    }
    if (!isPositiveInteger(row.evaluatorId)) {
      throw invalidResponse('员工考评人信息中的考评人缺少有效的 evaluatorId')
    }
    if (!isNonNegativeInteger(row.assignmentNo)) {
      throw invalidResponse('员工考评人信息中的考评人缺少有效的 assignmentNo')
    }
    if (!isPositiveInteger(row.scoreCopyId)) {
      throw invalidResponse('员工考评人信息中的考评人缺少有效的 scoreCopyId')
    }
    // weight 为 int 1..100；服务端投影 null 视为合法缺省（旧 :95-100）
    if (row.weight != null && !isPositiveInteger(row.weight)) {
      throw invalidResponse('员工考评人信息中的考评人权重无效')
    }
  })
  return {
    staffId: data.staffId,
    form: {
      id: (data.form.id ?? null) as number | string | null,
      version: (data.form.version ?? null) as number | string | null,
      state: (typeof data.form.state === 'string' ? data.form.state : null) as string | null
    },
    evaluators: rows.map(function (row) {
      return {
        evaluatorId: row.evaluatorId as number,
        evaluatorName: typeof row.evaluatorName === 'string' ? row.evaluatorName : '',
        assignmentNo: row.assignmentNo as number,
        weight: row.weight != null ? (row.weight as number) : null,
        scoreCopyId: row.scoreCopyId as number,
        status: typeof row.status === 'string' ? row.status : null,
        operable: row.operable === true
      }
    })
  }
}

/** 读取预览授权 ref（字符串或 {ref} 两种投影，旧 :123-132） */
export function extractPreviewAuthorityRef(preview: unknown): string | null {
  const record = preview as { previewAuthority?: unknown } | null
  if (!record) return null
  const auth = record.previewAuthority
  if (typeof auth === 'string' && auth.trim()) return auth.trim()
  if (
    auth &&
    typeof auth === 'object' &&
    typeof (auth as { ref?: unknown }).ref === 'string' &&
    (auth as { ref: string }).ref.trim()
  ) {
    return (auth as { ref: string }).ref.trim()
  }
  return null
}

/**
 * 解析 POST .../replace/preview 信封（旧 :140-180）：
 * executable=true 时强校验 sourceVersions.formVersion/assignmentVersion
 * （非负整数）与 previewAuthority.ref。
 */
export function parsePreviewEnvelope(envelope: unknown): ReplacePreview {
  const data = (envelope as { data?: unknown } | null)?.data as Record<string, unknown> | null
  if (!data || typeof data !== 'object') {
    throw invalidResponse('替换预览响应无效，请稍后重试')
  }
  if (data.executable !== true && data.executable !== false) {
    throw invalidResponse('替换预览响应缺少 executable 标志')
  }
  const sourceVersions = data.sourceVersions as Record<string, unknown> | null
  if (data.executable === true) {
    if (!sourceVersions || typeof sourceVersions !== 'object') {
      throw invalidResponse('替换预览缺少有效的 sourceVersions')
    }
    if (!isNonNegativeInteger(sourceVersions.formVersion)) {
      throw invalidResponse('替换预览缺少有效的 formVersion')
    }
    if (!isNonNegativeInteger(sourceVersions.assignmentVersion)) {
      throw invalidResponse('替换预览缺少有效的 assignmentVersion')
    }
  }
  const authority = data.previewAuthority as { ref?: unknown } | null
  if (data.executable === true) {
    if (!authority || typeof authority !== 'object' || !isNonblankString(authority.ref)) {
      throw invalidResponse('替换预览缺少有效的预览授权')
    }
  }
  return {
    executable: data.executable === true,
    reasonCode: typeof data.reasonCode === 'string' ? data.reasonCode : null,
    scope: data.scope ?? null,
    sourceVersions: sourceVersions
      ? {
          formVersion: sourceVersions.formVersion as number,
          assignmentVersion: sourceVersions.assignmentVersion as number
        }
      : null,
    inheritWeight: data.inheritWeight != null ? (data.inheritWeight as number) : null,
    affectedCount: data.affectedCount != null ? (data.affectedCount as number) : null,
    affectedSetHash: typeof data.affectedSetHash === 'string' ? data.affectedSetHash : null,
    affectedOpenItems: Array.isArray(data.affectedOpenItems)
      ? (data.affectedOpenItems as Record<string, unknown>[]).slice()
      : null,
    previewAuthority: authority ? ({ ...(authority as { ref: string }) } as { ref: string }) : null,
    safePostStateSummary: data.safePostStateSummary ?? null
  }
}

/** reason 非空判定（trim 后非空，旧 :182-184） */
export function isReplaceReasonPresent(reason: unknown): boolean {
  return trimNonblank(reason).length > 0
}

/**
 * 组装预览 body（旧 :196-224）：恰
 * {commandDraft:{period,fromEvaluatorId,toEvaluatorId,reason}}；
 * period 缺失 → PERF_PERIOD_REQUIRED；from/to 非正整数 →
 * PERF_EVALUATOR_PERMISSION_INVALID；from==to → PERF_CONFIG_CONFLICT；
 * reason 空 → PERF_REASON_REQUIRED。
 */
export function buildPreviewBody(
  period: unknown,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown
): { commandDraft: ReplaceCommandDraft } {
  const rsn = trimNonblank(reason)
  if (!isPeriodIdentity(period)) {
    throw codedError('PERF_PERIOD_REQUIRED', '替换预览需要显式考核周期 (periodType, periodKey)')
  }
  if (!isPositiveInteger(fromEvaluatorId)) {
    throw codedError('PERF_EVALUATOR_PERMISSION_INVALID', '请选择当前员工的被替换考评人')
  }
  if (!isPositiveInteger(toEvaluatorId)) {
    throw codedError('PERF_EVALUATOR_PERMISSION_INVALID', '请选择新的考评人')
  }
  if (fromEvaluatorId === toEvaluatorId) {
    throw codedError('PERF_CONFIG_CONFLICT', '替换前后不能是同一考评人')
  }
  if (!rsn) {
    throw codedError('PERF_REASON_REQUIRED', '请填写替换原因')
  }
  return {
    commandDraft: {
      period: {
        periodType: period.periodType,
        periodKey: period.periodKey
      },
      fromEvaluatorId: fromEvaluatorId,
      toEvaluatorId: toEvaluatorId,
      reason: rsn
    }
  }
}

/**
 * 组装执行 body（旧 :239-275）：expectedVersion = 预览 sourceVersions.formVersion，
 * expectedAssignmentVersion = 预览 sourceVersions.assignmentVersion，
 * 附 previewAuthority:{ref}。严禁把 assignmentVersion 当 expectedVersion 发送。
 */
export function buildExecuteBody(
  period: unknown,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown,
  preview: unknown
): ReplaceExecuteBody {
  const previewBody = buildPreviewBody(period, fromEvaluatorId, toEvaluatorId, reason)
  const draft = previewBody.commandDraft
  const previewRecord = preview as { executable?: unknown; sourceVersions?: unknown } | null
  if (!previewRecord || previewRecord.executable !== true) {
    throw codedError('PERF_CONFIG_STATE_INVALID', '预览不可执行，不能提交替换')
  }
  const ref = extractPreviewAuthorityRef(previewRecord)
  if (!ref) {
    throw codedError('PERF_PREVIEW_STALE', '缺少可用的预览授权')
  }
  const sourceVersions = previewRecord.sourceVersions as Record<string, unknown> | null
  if (!sourceVersions || typeof sourceVersions !== 'object') {
    throw codedError('PERF_EXPECTED_VERSION_REQUIRED', '缺少预览返回的版本信息')
  }
  const expectedVersion = sourceVersions.formVersion
  const expectedAssignmentVersion = sourceVersions.assignmentVersion
  if (!isNonNegativeInteger(expectedVersion)) {
    throw codedError('PERF_EXPECTED_VERSION_REQUIRED', '缺少预览返回的表单版本 (expectedVersion)')
  }
  if (!isNonNegativeInteger(expectedAssignmentVersion)) {
    throw codedError(
      'PERF_EXPECTED_VERSION_REQUIRED',
      '缺少预览返回的 assignment 版本 (expectedAssignmentVersion)'
    )
  }
  return {
    period: {
      periodType: draft.period.periodType,
      periodKey: draft.period.periodKey
    },
    fromEvaluatorId: draft.fromEvaluatorId,
    toEvaluatorId: draft.toEvaluatorId,
    reason: draft.reason,
    expectedVersion: expectedVersion,
    expectedAssignmentVersion: expectedAssignmentVersion,
    previewAuthority: { ref: ref }
  }
}

/** 预览按钮可用判定（旧 :277-284） */
export function canPreviewNow(
  snapshot: unknown,
  canReplace: boolean,
  period: unknown,
  busy: boolean,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown
): boolean {
  const snapshotRecord = snapshot as { evaluators?: unknown } | null
  if (!canReplace || busy || !snapshotRecord) return false
  if (!Array.isArray(snapshotRecord.evaluators) || snapshotRecord.evaluators.length === 0) {
    return false
  }
  if (!isPeriodIdentity(period)) return false
  if (!isPositiveInteger(fromEvaluatorId)) return false
  if (!isPositiveInteger(toEvaluatorId)) return false
  return isReplaceReasonPresent(reason)
}

/** 执行按钮可用判定（旧 :286-294）：预览 executable 且授权/双版本齐备 */
export function canExecuteNow(
  snapshot: unknown,
  canReplace: boolean,
  period: unknown,
  busy: boolean,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown,
  preview: unknown
): boolean {
  if (!canPreviewNow(snapshot, canReplace, period, busy, fromEvaluatorId, toEvaluatorId, reason)) {
    return false
  }
  const previewRecord = preview as { executable?: unknown; sourceVersions?: unknown } | null
  if (!previewRecord || previewRecord.executable !== true) return false
  if (!extractPreviewAuthorityRef(previewRecord)) return false
  const sourceVersions = previewRecord.sourceVersions as Record<string, unknown> | null
  if (!sourceVersions) return false
  if (!isNonNegativeInteger(sourceVersions.formVersion)) return false
  if (!isNonNegativeInteger(sourceVersions.assignmentVersion)) return false
  return true
}

/**
 * 版本冲突判定（旧 :296-304）：恰 5 项 reason 触发冻结重核对
 * （部门替换特有的 PERF_FINAL_STAGE_REQUIRED 不在本页集合内）。
 */
export function isReplaceStaleError(error: unknown): boolean {
  const r = reasonOf(error)
  if (!r) return false
  return (
    r === 'PERF_STALE_VERSION' ||
    r === 'PERF_CONCURRENT_UPDATE' ||
    r === 'PERF_PREVIEW_STALE' ||
    r === 'PERF_PREVIEW_EXPIRED' ||
    r === 'PERF_HARD_LOCKED'
  )
}

/** 预览请求绑定上下文（旧 :306-324）：period/staffId/from/to + commandDraft 快照 */
export function buildPreviewRequestContext(
  period: unknown,
  staffId: unknown,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  commandDraft: unknown
): PreviewRequestContext | null {
  const draft = commandDraft as ReplaceCommandDraft | null
  if (!isPeriodIdentity(period) || !draft || !draft.period) return null
  return {
    periodType: period.periodType,
    periodKey: period.periodKey,
    staffId: (staffId as number | null) ?? null,
    fromEvaluatorId: (fromEvaluatorId as number | null) ?? null,
    toEvaluatorId: (toEvaluatorId as number | null) ?? null,
    commandDraft: {
      period: {
        periodType: draft.period.periodType,
        periodKey: draft.period.periodKey
      },
      fromEvaluatorId: draft.fromEvaluatorId,
      toEvaluatorId: draft.toEvaluatorId,
      reason: draft.reason
    }
  }
}

/**
 * 预览是否仍绑定当前页面输入（旧 :491-511）：period+staffId+from+to+reason
 * 任一变化即视为过期（页面随后 abandonPreviewRequest）。
 */
export function previewRequestMatchesPage(
  requestContext: unknown,
  period: unknown,
  staffId: unknown,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown
): boolean {
  const ctx = requestContext as PreviewRequestContext | null
  if (!ctx || !isPeriodIdentity(period)) return false
  if (period.periodType !== ctx.periodType || period.periodKey !== ctx.periodKey) {
    return false
  }
  if (staffId !== ctx.staffId) return false
  if (fromEvaluatorId !== ctx.fromEvaluatorId) return false
  if (toEvaluatorId !== ctx.toEvaluatorId) return false
  let currentDraft: ReplaceCommandDraft
  try {
    currentDraft = buildPreviewBody(period, fromEvaluatorId, toEvaluatorId, reason).commandDraft
  } catch {
    return false
  }
  return (
    currentDraft.reason === ctx.commandDraft.reason &&
    currentDraft.fromEvaluatorId === ctx.commandDraft.fromEvaluatorId &&
    currentDraft.toEvaluatorId === ctx.commandDraft.toEvaluatorId &&
    currentDraft.period.periodType === ctx.commandDraft.period.periodType &&
    currentDraft.period.periodKey === ctx.commandDraft.period.periodKey
  )
}
