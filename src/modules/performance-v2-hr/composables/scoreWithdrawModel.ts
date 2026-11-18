/**
 * 绩效 V2 HR 评分撤回纯函数模型：解析/谓词/展示（T-0040）
 *
 * 移植自旧 `src/views/performance/v2/scoreWithdraw/scoreWithdrawModel.js`
 * （只读参照 76d3468 基准，556 行）的解析与展示子集；预览/执行体构建与
 * 预览绑定见同目录 scoreWithdrawCommand.ts（400 行门禁拆分）。
 *
 * 版本来源（backend#52 / M2-BE-SCORE-WITHDRAWAL + #70）：
 * - 候选 GET /scores/withdrawal-targets 是 scope / selector / scopeRoot / items
 *   的唯一来源；items 按 scoreCopyId 排序、仅含稳定顺序的安全标识，分数、
 *   评语、KPI 备注、哈希与 previewAuthority 绝不从候选 GET 投影；
 * - WHOLE_EMPLOYEE 查询用 staffId，预览/执行用服务端返回的 scopeRoot.id 作
 *   formId，绝不以 staffId 臆造 formId；
 * - BATCH_BY_EVALUATOR 选择器是精确 submissionBatchId，绝不是 evaluatorId。
 *
 * 适配差异：旧 httpCall 返回完整信封、模型读取 envelope.data；新 api 层
 * （@/api/performance-v2-hr/score-withdraw）已解包 Result.data，本模型直接
 * 消费 data 载荷。旧 findCandidateBySelector 恒返回 null 的死代码与
 * buildExecuteBody 空 if 死块不复刻（核对表九-4/九-5）。
 */

import { reasonOf } from '@/modules/performance-shared/resultReasons'
import type {
  PreviewAuthorityWire,
  ScoreWithdrawPreviewData,
  ScoreWithdrawPreviewItemWire,
  ScoreWithdrawSafePostStateSummaryWire,
  ScoreWithdrawScope,
  ScoreWithdrawSelectorWithVersionsWire,
  WithdrawalTargetDataWire
} from '@/api/performance-v2-hr/score-withdraw'

/** 撤回范围枚举（旧 scoreWithdrawModel.js:22-26） */
export const SCORE_WITHDRAW_SCOPES = {
  ONE_COPY: 'ONE_COPY',
  BATCH_BY_EVALUATOR: 'BATCH_BY_EVALUATOR',
  WHOLE_EMPLOYEE: 'WHOLE_EMPLOYEE'
} as const

/** 候选信封条目（安全标识的冻结投影） */
export interface ParsedWithdrawalItem {
  staffId: number
  scoreCopyId: number
  assignmentNo: number
  currentScoreVersion: number
  scoreCopyRowVersion: number
  status: string
}

/** 候选信封（旧 :77-165 逐字段校验产出） */
export interface ParsedWithdrawalTarget {
  scope: ScoreWithdrawScope
  selector: { scoreCopyId: number | null; submissionBatchId: number | null; staffId: number | null }
  scopeRoot: { id: number; version: number }
  batchState: string | null
  assignmentSetVersion: string | null
  items: ParsedWithdrawalItem[]
}

/** 预览授权（不透明 ref + 服务端投影元数据，旧 :209-223） */
export interface ParsedPreviewAuthority {
  ref: string | null
  action: string
  enterpriseId: number | string | null
  actorUserId: number | string | null
  actorStaffId: number | string | null
  period: unknown
  requestHash: string | null
  versions: unknown
  affectedSetHash: string | null
  expiresAt: string | null
}

/** 预览信封（旧 :184-238 逐字段校验产出） */
export interface ParsedScoreWithdrawPreview {
  executable: boolean
  reasonCode: string | null
  scope: ScoreWithdrawScope | null
  selectorWithVersions: ScoreWithdrawSelectorWithVersionsWire | null
  scopeRoot: { id?: number; version?: number } | null
  affectedSetHash: string | null
  items: ScoreWithdrawPreviewItemWire[]
  previewAuthority: ParsedPreviewAuthority
  safePostStateSummary: ScoreWithdrawSafePostStateSummaryWire | null
}

/** 模型侧结构化失败（旧 codedError/invalidWithdrawResponse：字符串 code，无 data） */
export interface ScoreWithdrawModelError extends Error {
  code: string
}

function codedError(code: string, message: string): ScoreWithdrawModelError {
  const error = new Error(message) as ScoreWithdrawModelError
  error.code = code
  return error
}

function invalidWithdrawResponse(message: string): ScoreWithdrawModelError {
  const error = codedError('PERF_INTERNAL_ERROR', message)
  error.name = 'ScoreWithdrawResponseError'
  return error
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

export function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function trimNonblank(value: unknown): string {
  if (value == null) return ''
  return String(value).trim()
}

export function isPeriodIdentity(
  value: unknown
): value is { periodType: string; periodKey: string } {
  return (
    Boolean(value) &&
    typeof (value as { periodType?: unknown }).periodType === 'string' &&
    Boolean((value as { periodType: string }).periodType) &&
    typeof (value as { periodKey?: unknown }).periodKey === 'string' &&
    Boolean((value as { periodKey: string }).periodKey)
  )
}

export function isValidScope(value: unknown): value is ScoreWithdrawScope {
  return (
    value === SCORE_WITHDRAW_SCOPES.ONE_COPY ||
    value === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR ||
    value === SCORE_WITHDRAW_SCOPES.WHOLE_EMPLOYEE
  )
}

/**
 * 解析 GET /scores/withdrawal-targets 的 data 载荷（旧 :77-165）。
 * 仅渲染冻结 B 类面：scope / selector / scopeRoot / 可选 batchState /
 * assignmentSetVersion 与 items。
 */
export function parseWithdrawalTargetEnvelope(data: unknown): ParsedWithdrawalTarget {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidWithdrawResponse('撤回候选响应无效，请稍后重试')
  }
  const candidate = data as { data?: unknown; scope?: unknown }
  const rawPayload = !('scope' in candidate) && 'data' in candidate ? candidate.data : candidate
  const payload = rawPayload as WithdrawalTargetDataWire | null
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw invalidWithdrawResponse('撤回候选响应无效，请稍后重试')
  }
  const scope = payload.scope
  const selector = payload.selector
  const scopeRoot = payload.scopeRoot
  if (!isValidScope(scope)) {
    throw invalidWithdrawResponse('撤回候选缺少有效的撤回范围')
  }
  if (!selector || typeof selector !== 'object') {
    throw invalidWithdrawResponse('撤回候选缺少有效的选择器')
  }
  // 校验选择器恰含一个与范围匹配的标识
  if (scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) {
    if (!isPositiveInteger(selector.scoreCopyId)) {
      throw invalidWithdrawResponse('ONE_COPY 撤回候选缺少有效的 scoreCopyId')
    }
  } else if (scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
    if (!isPositiveInteger(selector.submissionBatchId)) {
      throw invalidWithdrawResponse('BATCH_BY_EVALUATOR 撤回候选缺少有效的 submissionBatchId')
    }
  } else if (!isPositiveInteger(selector.staffId)) {
    throw invalidWithdrawResponse('WHOLE_EMPLOYEE 撤回候选缺少有效的 staffId')
  }
  if (
    !scopeRoot ||
    typeof scopeRoot !== 'object' ||
    !isPositiveInteger(scopeRoot.id) ||
    !isNonNegativeInteger(scopeRoot.version)
  ) {
    throw invalidWithdrawResponse('撤回候选缺少有效的 scopeRoot')
  }
  if (!Array.isArray(payload.items)) {
    throw invalidWithdrawResponse('撤回候选列表无效，请稍后重试')
  }
  const items = payload.items.map(function (item): ParsedWithdrawalItem {
    if (!item || typeof item !== 'object') {
      throw invalidWithdrawResponse('撤回候选缺少条目信息')
    }
    if (!isPositiveInteger(item.staffId)) {
      throw invalidWithdrawResponse('撤回候选条目缺少有效的 staffId')
    }
    if (!isPositiveInteger(item.scoreCopyId)) {
      throw invalidWithdrawResponse('撤回候选条目缺少有效的 scoreCopyId')
    }
    if (!isNonNegativeInteger(item.assignmentNo)) {
      throw invalidWithdrawResponse('撤回候选条目缺少有效的 assignmentNo')
    }
    if (!isNonNegativeInteger(item.currentScoreVersion)) {
      throw invalidWithdrawResponse('撤回候选条目缺少有效的 currentScoreVersion')
    }
    if (!isNonNegativeInteger(item.scoreCopyRowVersion)) {
      throw invalidWithdrawResponse('撤回候选条目缺少有效的 scoreCopyRowVersion')
    }
    if (!isNonblankString(item.status)) {
      throw invalidWithdrawResponse('撤回候选条目缺少有效的状态')
    }
    return {
      staffId: item.staffId,
      scoreCopyId: item.scoreCopyId,
      assignmentNo: item.assignmentNo,
      currentScoreVersion: item.currentScoreVersion,
      scoreCopyRowVersion: item.scoreCopyRowVersion,
      status: item.status
    }
  })
  return {
    scope,
    selector: {
      scoreCopyId: selector.scoreCopyId || null,
      submissionBatchId: selector.submissionBatchId || null,
      staffId: selector.staffId || null
    },
    scopeRoot: { id: scopeRoot.id, version: scopeRoot.version },
    batchState:
      typeof payload.batchState === 'string' && payload.batchState !== ''
        ? payload.batchState
        : null,
    assignmentSetVersion:
      typeof payload.assignmentSetVersion === 'string' && payload.assignmentSetVersion !== ''
        ? payload.assignmentSetVersion
        : null,
    items
  }
}

/** 读取预览授权的不透明 ref（字符串或对象两种下发形态，旧 :167-176） */
export function extractPreviewAuthorityRef(
  preview: ParsedScoreWithdrawPreview | null
): string | null {
  if (!preview) return null
  // 旧下发形态允许授权为字符串或对象（行为兼容保留）；断言展开联合以便字面量收窄
  const auth = preview.previewAuthority as PreviewAuthorityWire | string | null | undefined
  if (typeof auth === 'string' && auth.trim()) return auth.trim()
  if (auth && typeof auth === 'object' && typeof auth.ref === 'string' && auth.ref.trim()) {
    return auth.ref.trim()
  }
  return null
}

/**
 * 解析 POST /scores/withdraw/preview 的 data 载荷（旧 :184-238）。
 * executable 缺失即拒；executable=false 时 scope 允许缺省。
 */
export function parsePreviewEnvelope(data: unknown): ParsedScoreWithdrawPreview {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidWithdrawResponse('撤回预览响应无效，请稍后重试')
  }
  const candidate = data as { data?: unknown; executable?: unknown }
  const rawPayload =
    !('executable' in candidate) && 'data' in candidate ? candidate.data : candidate
  const payload = rawPayload as ScoreWithdrawPreviewData | null
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw invalidWithdrawResponse('撤回预览响应无效，请稍后重试')
  }
  if (payload.executable !== true && payload.executable !== false) {
    throw invalidWithdrawResponse('撤回预览响应缺少 executable 标志')
  }
  if (!isValidScope(payload.scope)) {
    // executable=true 时 scope 必须有效；不可执行时允许 null
    if (payload.executable === true) {
      throw invalidWithdrawResponse('撤回预览缺少有效的 scope')
    }
  }
  const rawAuthority = payload.previewAuthority
  let previewAuthority: ParsedPreviewAuthority
  if (rawAuthority && typeof rawAuthority === 'object') {
    previewAuthority = {
      ref: rawAuthority.ref || null,
      action: rawAuthority.action || '',
      enterpriseId: rawAuthority.enterpriseId || null,
      actorUserId:
        rawAuthority.actorUserId != null && rawAuthority.actorUserId !== ''
          ? rawAuthority.actorUserId
          : null,
      actorStaffId: rawAuthority.actorStaffId || null,
      period: rawAuthority.period || null,
      requestHash: rawAuthority.requestHash || null,
      versions: rawAuthority.versions || null,
      affectedSetHash: rawAuthority.affectedSetHash || null,
      expiresAt: rawAuthority.expiresAt || null
    }
  } else if (typeof rawAuthority === 'string') {
    previewAuthority = {
      ref: rawAuthority || null,
      action: '',
      enterpriseId: null,
      actorUserId: null,
      actorStaffId: null,
      period: null,
      requestHash: null,
      versions: null,
      affectedSetHash: null,
      expiresAt: null
    }
  } else {
    previewAuthority = {
      ref: null,
      action: '',
      enterpriseId: null,
      actorUserId: null,
      actorStaffId: null,
      period: null,
      requestHash: null,
      versions: null,
      affectedSetHash: null,
      expiresAt: null
    }
  }
  return {
    executable: payload.executable === true,
    reasonCode:
      typeof payload.reasonCode === 'string' && payload.reasonCode !== ''
        ? payload.reasonCode
        : null,
    scope: isValidScope(payload.scope) ? payload.scope : null,
    selectorWithVersions:
      payload.selectorWithVersions && typeof payload.selectorWithVersions === 'object'
        ? Object.assign({}, payload.selectorWithVersions)
        : null,
    scopeRoot:
      payload.scopeRoot && typeof payload.scopeRoot === 'object'
        ? {
            id: isPositiveInteger(payload.scopeRoot.id) ? payload.scopeRoot.id : undefined,
            version: isNonNegativeInteger(payload.scopeRoot.version)
              ? payload.scopeRoot.version
              : undefined
          }
        : null,
    affectedSetHash:
      typeof payload.affectedSetHash === 'string' && payload.affectedSetHash !== ''
        ? payload.affectedSetHash
        : null,
    items: Array.isArray(payload.items) ? payload.items.slice() : [],
    previewAuthority,
    safePostStateSummary:
      payload.safePostStateSummary && typeof payload.safePostStateSummary === 'object'
        ? Object.assign({}, payload.safePostStateSummary)
        : null
  }
}

/** 撤回原因 trim 后非空（旧 :240-242） */
export function isWithdrawReasonPresent(reason: unknown): boolean {
  return trimNonblank(reason).length > 0
}

/**
 * 触发「重新核对」冻结流程的冲突家族（旧 :449-458）：
 * 陈旧版本/并发更新/预览过期/硬锁定/撤回集合漂移；不自动重试。
 */
export function isWithdrawStaleError(error: unknown): boolean {
  const reason = reasonOf(error)
  if (!reason) return false
  return (
    reason === 'PERF_STALE_VERSION' ||
    reason === 'PERF_CONCURRENT_UPDATE' ||
    reason === 'PERF_PREVIEW_STALE' ||
    reason === 'PERF_PREVIEW_EXPIRED' ||
    reason === 'PERF_HARD_LOCKED' ||
    reason === 'PERF_WITHDRAW_SET_MISMATCH'
  )
}

/** 候选/预览条目状态文案（旧 ScoreWithdraw.vue:426-435） */
export const WITHDRAW_STATUS_LABELS: Record<string, string> = {
  NOT_STARTED: '未开始',
  DRAFT: '评分中',
  SUBMITTED: '已报送',
  WITHDRAWN: '已撤回',
  INVALIDATED: '已失效'
}

export function withdrawStatusLabel(status: unknown): string {
  const key = String(status ?? '')
  return WITHDRAW_STATUS_LABELS[key] || key || '未知状态'
}

/** 撤回范围文案（旧 ScoreWithdraw.vue:420-425） */
export function scopeLabel(scope: unknown): string {
  if (scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) return '单条评分记录'
  if (scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) return '按考核人批次'
  if (scope === SCORE_WITHDRAW_SCOPES.WHOLE_EMPLOYEE) return '按员工整表'
  return String(scope || '-')
}

/** 目标选择器展示文案（旧 ScoreWithdraw.vue:436-445） */
export function formatSelectorText(candidate: ParsedWithdrawalTarget | null): string {
  if (!candidate || !candidate.selector) return '-'
  if (candidate.scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) {
    return '评分记录编号 ' + candidate.selector.scoreCopyId
  }
  if (candidate.scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
    return '考核人批次编号 ' + candidate.selector.submissionBatchId
  }
  return '员工编号 ' + candidate.selector.staffId
}

/** 撤回后状态摘要展示（JSON 序列化兜底 String，旧 ScoreWithdraw.vue:446-453） */
export function formatSafePostState(summary: unknown): string {
  if (!summary) return '-'
  try {
    return JSON.stringify(summary)
  } catch {
    return String(summary)
  }
}

/**
 * 自有流程失败 → 准确中文引导的错误文案表（旧 ScoreWithdraw.vue:318-332 逐条承接）。
 * 未映射 reason/英文后端 message/传输失败落到页面兜底（见共享 pageErrorText）。
 */
export const SCORE_WITHDRAW_ERROR_TEXTS: Record<string, string> = {
  PERF_STALE_VERSION: '撤回目标已被更新，请刷新后重新预览',
  PERF_CONCURRENT_UPDATE: '撤回目标已被更新，请刷新后重新预览',
  PERF_PREVIEW_STALE: '预览已过期，请重新预览后再撤回',
  PERF_PREVIEW_EXPIRED: '预览已过期，请重新预览后再撤回',
  PERF_WITHDRAW_SET_MISMATCH: '撤回范围已变化，请重新查询后再撤回',
  PERF_WITHDRAW_REASON_REQUIRED: '请填写撤回原因',
  PERF_WITHDRAW_SELECTOR_INVALID: '撤回目标编号无效，请核对后重试',
  PERF_HARD_LOCKED: '本期考核已锁定，不能撤回',
  PERF_PERIOD_REQUIRED: '请选择考核周期后重试',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_FORBIDDEN: '您没有执行评分撤回的权限',
  PERF_DATA_SCOPE_DENIED: '您没有执行评分撤回的权限'
}
