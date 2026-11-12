/**
 * 部门互评撤回模型纯函数（任务卡 T-0039）
 *
 * 移植自旧 `src/views/performance/v2/mutualWithdraw/mutualWithdrawModel.js`
 * （只读参照 76d3468 基准，385 行，行为零改动）。
 *
 * 版本来源红线（backend#64 / M3#59 冻结面，逐字承接旧文件头注）：
 * - 可撤回候选列表是 evaluatingOrgId / evaluatorId / batchId 的唯一来源，
 *   绝不调用 GET /progress；
 * - preview.sourceVersions.batchVersion 是唯一的 expectedVersion；
 * - deptPeriodVersion、memberSetHash、affectedSetHash 经预览授权绑定，
 *   绝不作为 expectedVersion 发送、绝不展示。
 * 候选列表绝不投影评语、成绩、系数、卡片正文、哈希与 previewAuthority。
 *
 * 接口适配差异（不改线上契约，见 api/performance-v2-eval/types.ts 头注）：
 * 旧 parse* 系列吃完整 Result 外壳读 envelope.data.X；新 api 层成功路径已
 * 解包 Result.data，本文件各 parse* 直接收 data 负载，校验与缺省口径不变。
 * 失败分类入口统一先经 preservedResultOf 把新 core 的 BusinessError
 * （raw=Result）归一化为旧语义的保留失败 Result，再喂 shared/resultReasons。
 */
import type {
  PreviewBody,
  WithdrawCommandDraft,
  WithdrawExecuteBody,
  WithdrawPreviewData,
  WithdrawalTargetsData
} from '@/api/performance-v2-eval'

/* ---------------------------------------------------------------- 错误工厂 */

/** 响应装配失败错误（旧 :16-21 invalidWithdrawResponse，code 为字符串照旧） */
function invalidWithdrawResponse(message: string): Error & { code: string } {
  const error = new Error(message) as Error & { code: string }
  error.name = 'MutualWithdrawResponseError'
  error.code = 'PERF_INTERNAL_ERROR'
  return error
}

/** 本地校验失败错误（旧 :23-27 codedError，带稳定域原因码） */
function codedError(code: string, message: string): Error & { code: string } {
  const error = new Error(message) as Error & { code: string }
  error.code = code
  return error
}

/* ---------------------------------------------------------------- 基础判定 */

/** 周期身份宽松入参（页面 selectedPeriod 的字段均可为 null） */
export interface WithdrawPeriodLike {
  periodType?: string | null
  periodKey?: string | null
}

/** 周期身份判定（旧 :29-32 isPeriodIdentity） */
function isPeriodIdentity(value: unknown): value is { periodType: string; periodKey: string } {
  const record = value as WithdrawPeriodLike | null
  return Boolean(
    record &&
    typeof record.periodType === 'string' &&
    record.periodType &&
    typeof record.periodKey === 'string' &&
    record.periodKey
  )
}

/** 正整数判定（旧 :34-36） */
function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

/** 非负整数判定（旧 :38-40） */
function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

/** 服务端投影展示字段必须存在且非空白；值原样保留（旧 :42-45） */
function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/** trim 非空（旧 :47-50 trimNonblank） */
function trimNonblank(value: unknown): string {
  if (value == null) return ''
  return String(value).trim()
}

/* ---------------------------------------------------------------- 候选装配 */

/** 撤回候选行：服务端投影原样展示，不做客户端兜底命名（旧 :112-126 组装面） */
export interface WithdrawalCandidateRow {
  evaluatingOrgId: number
  evaluatingOrgName: string
  evaluatorId: number
  evaluatorName: string
  batchId: number
  batchState: string
  batchVersion: number
  deptPeriod: { id: number; version: number }
  stageState: string
  memberCount: number
}

/** 解析后的候选聚合负载（旧 :129-135 返回面） */
export interface WithdrawalCandidatesParsed {
  items: WithdrawalCandidateRow[]
  total: number
  page: number
  pageSize: number
  hasNext: boolean
}

/**
 * 解析 GET /mutual/withdrawal-targets 的 data 负载。空 items 是诚实的
 * 「无可撤回批次」状态。只渲染冻结候选面：evaluatingOrgId/Name、
 * evaluatorId/Name、batchId、batchState、batchVersion、deptPeriod
 * id/version、stageState、memberCount；评语、成绩、系数、卡片正文、哈希与
 * previewAuthority 绝不投影（旧 :64-136 parseWithdrawalTargetsEnvelope）。
 */
export function parseWithdrawalTargetsData(
  data: WithdrawalTargetsData | null | undefined
): WithdrawalCandidatesParsed {
  if (!data || typeof data !== 'object') {
    throw invalidWithdrawResponse('互评撤回候选响应无效，请稍后重试')
  }
  if (!Array.isArray(data.items)) {
    throw invalidWithdrawResponse('互评撤回候选列表无效，请稍后重试')
  }

  const items = data.items.map((item): WithdrawalCandidateRow => {
    if (!item || typeof item !== 'object') {
      throw invalidWithdrawResponse('互评撤回候选缺少批次信息')
    }
    if (!isPositiveInteger(item.evaluatingOrgId)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的评价部门标识')
    }
    if (!isNonblankString(item.evaluatingOrgName)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的评价部门名称')
    }
    if (!isPositiveInteger(item.evaluatorId)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的考评人标识')
    }
    if (!isNonblankString(item.evaluatorName)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的考评人名称')
    }
    if (!isPositiveInteger(item.batchId)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的批次标识')
    }
    if (!isNonblankString(item.batchState)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的批次状态')
    }
    if (!isPositiveInteger(item.batchVersion)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的批次版本')
    }
    if (!item.deptPeriod || !isPositiveInteger(item.deptPeriod.id)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的部门周期标识')
    }
    if (!item.deptPeriod || !isPositiveInteger(item.deptPeriod.version)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的部门周期版本')
    }
    if (!isNonblankString(item.stageState)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的阶段状态')
    }
    if (!isNonNegativeInteger(item.memberCount)) {
      throw invalidWithdrawResponse('互评撤回候选缺少有效的成员数量')
    }
    // 服务端投影原样保留：不派生客户端兜底名称或状态
    return {
      evaluatingOrgId: item.evaluatingOrgId,
      evaluatingOrgName: item.evaluatingOrgName,
      evaluatorId: item.evaluatorId,
      evaluatorName: item.evaluatorName,
      batchId: item.batchId,
      batchState: item.batchState,
      batchVersion: item.batchVersion,
      deptPeriod: {
        id: item.deptPeriod.id,
        version: item.deptPeriod.version
      },
      stageState: item.stageState,
      memberCount: item.memberCount
    }
  })

  return {
    items,
    total: typeof data.total === 'number' ? data.total : items.length,
    page: typeof data.page === 'number' ? data.page : 1,
    pageSize: typeof data.pageSize === 'number' ? data.pageSize : 20,
    hasNext: Boolean(data.hasNext)
  }
}

/* ---------------------------------------------------------------- 预览解析 */

/** 规范化后的预览投影（旧 :202-219 返回面） */
export interface WithdrawPreviewNormalized {
  executable: boolean
  reasonCode: string | null
  scope: { evaluatingOrgId: number | null; evaluatorId: number | null }
  sourceVersions: {
    deptPeriodVersion: number | null
    batchVersion: number | null
    currentItemVersions: unknown[]
  }
  affectedCount: number
  deptCompletionStateBefore: unknown
  previewAuthority: { ref: string | null; action: string; expiresAt: string | null }
  safePostStateSummary: {
    batchStateAfter: string
    deptCompletionStateAfter: unknown
    withdrawnItemCount: number
    obligationGenerationAction: string
  }
}

/** 从预览授权提取执行凭据 ref；对象/字符串两形态（旧 :138-147） */
export function extractPreviewAuthorityRef(
  preview: { previewAuthority: unknown } | null
): string | null {
  if (!preview) return null
  const auth = preview.previewAuthority
  if (typeof auth === 'string' && auth.trim()) return auth.trim()
  const record = auth as { ref?: unknown } | null
  if (record && typeof record === 'object' && typeof record.ref === 'string' && record.ref.trim()) {
    return record.ref.trim()
  }
  return null
}

/**
 * 解析 POST /mutual/withdraw/preview 的 data 负载，服务端投影原样展示
 * （旧 :155-220 parsePreviewEnvelope）。
 */
export function parsePreviewData(
  data: WithdrawPreviewData | null | undefined
): WithdrawPreviewNormalized {
  if (!data || typeof data !== 'object') {
    throw invalidWithdrawResponse('互评撤回预览响应无效，请稍后重试')
  }

  const sourceVersions =
    data.sourceVersions && typeof data.sourceVersions === 'object'
      ? {
          deptPeriodVersion:
            data.sourceVersions.deptPeriodVersion != null
              ? data.sourceVersions.deptPeriodVersion
              : null,
          batchVersion:
            data.sourceVersions.batchVersion != null ? data.sourceVersions.batchVersion : null,
          currentItemVersions: Array.isArray(data.sourceVersions.currentItemVersions)
            ? data.sourceVersions.currentItemVersions.slice()
            : []
        }
      : {
          deptPeriodVersion: null,
          batchVersion: null,
          currentItemVersions: []
        }

  const scope =
    data.scope && typeof data.scope === 'object'
      ? {
          evaluatingOrgId: data.scope.evaluatingOrgId != null ? data.scope.evaluatingOrgId : null,
          evaluatorId: data.scope.evaluatorId != null ? data.scope.evaluatorId : null
        }
      : {
          evaluatingOrgId: null,
          evaluatorId: null
        }

  const summary =
    data.safePostStateSummary && typeof data.safePostStateSummary === 'object'
      ? {
          batchStateAfter: data.safePostStateSummary.batchStateAfter || '',
          deptCompletionStateAfter: data.safePostStateSummary.deptCompletionStateAfter,
          withdrawnItemCount:
            data.safePostStateSummary.withdrawnItemCount != null
              ? data.safePostStateSummary.withdrawnItemCount
              : 0,
          obligationGenerationAction: data.safePostStateSummary.obligationGenerationAction || ''
        }
      : {
          batchStateAfter: '',
          deptCompletionStateAfter: null,
          withdrawnItemCount: 0,
          obligationGenerationAction: ''
        }

  return {
    executable: data.executable === true,
    reasonCode: data.reasonCode || null,
    scope,
    sourceVersions,
    affectedCount: data.affectedCount != null ? data.affectedCount : 0,
    deptCompletionStateBefore: data.deptCompletionStateBefore || null,
    previewAuthority:
      data.previewAuthority && typeof data.previewAuthority === 'object'
        ? {
            ref: data.previewAuthority.ref || null,
            action: data.previewAuthority.action || '',
            expiresAt: data.previewAuthority.expiresAt || null
          }
        : typeof data.previewAuthority === 'string'
          ? { ref: data.previewAuthority, action: '', expiresAt: null }
          : {
              ref: null,
              action: '',
              expiresAt: null
            },
    safePostStateSummary: summary
  }
}

/* ---------------------------------------------------------------- 命令装配 */

/** 撤回原因已填（trim 后非空，旧 :222-224） */
export function isWithdrawReasonPresent(reason: unknown): boolean {
  return trimNonblank(reason).length > 0
}

/**
 * 构造 POST /mutual/withdraw/preview 请求体：恰为
 * {commandDraft:{period,evaluatingOrgId,evaluatorId,reason}}。原因必填且
 * 非空白；标识必须为正整数（旧 :231-253 buildPreviewBody）。
 */
export function buildPreviewBody(
  period: WithdrawPeriodLike | null,
  evaluatingOrgId: unknown,
  evaluatorId: unknown,
  reason: unknown
): PreviewBody<WithdrawCommandDraft> {
  const trimmedReason = trimNonblank(reason)
  if (!isPeriodIdentity(period)) {
    throw codedError('PERF_PERIOD_REQUIRED', '互评撤回预览需要显式考核周期 (periodType, periodKey)')
  }
  if (!isPositiveInteger(evaluatingOrgId) || !isPositiveInteger(evaluatorId)) {
    throw codedError(
      'PERF_WITHDRAW_SELECTOR_INVALID',
      '互评撤回目标无效：需要正整数的评价部门与考评人标识，且必须来自撤回候选列表'
    )
  }
  if (!trimmedReason) {
    throw codedError('PERF_WITHDRAW_REASON_REQUIRED', '请填写互评撤回原因')
  }
  return {
    commandDraft: {
      period: {
        periodType: period.periodType,
        periodKey: period.periodKey
      },
      evaluatingOrgId: evaluatingOrgId,
      evaluatorId: evaluatorId,
      reason: trimmedReason
    }
  }
}

/**
 * 构造 POST /mutual/withdraw 请求体。
 * expectedVersion = preview.sourceVersions.batchVersion（绝不用
 * deptPeriodVersion）；previewAuthority = {ref}（deptPeriodVersion、
 * memberSetHash、affectedSetHash 经预览授权绑定，不发不展示）
 * （旧 :260-287 buildExecuteBody）。
 */
export function buildExecuteBody(
  period: WithdrawPeriodLike | null,
  evaluatingOrgId: unknown,
  evaluatorId: unknown,
  reason: unknown,
  preview: WithdrawPreviewNormalized | null
): WithdrawExecuteBody {
  const previewBody = buildPreviewBody(period, evaluatingOrgId, evaluatorId, reason)
  const draft = previewBody.commandDraft
  if (!preview || preview.executable !== true) {
    throw codedError('PERF_CONFIG_STATE_INVALID', '预览不可执行，不能提交互评撤回')
  }
  // 版本唯一合法来源：预览返回的批次版本，绝不改用 deptPeriodVersion 或转数字
  const expectedVersion = preview.sourceVersions && preview.sourceVersions.batchVersion
  if (!isPositiveInteger(expectedVersion)) {
    throw codedError('PERF_EXPECTED_VERSION_REQUIRED', '缺少预览返回的批次版本 (batchVersion)')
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
    evaluatingOrgId: draft.evaluatingOrgId,
    evaluatorId: draft.evaluatorId,
    reason: draft.reason,
    expectedVersion: expectedVersion,
    previewAuthority: { ref: ref }
  }
}

/* ---------------------------------------------------------------- 按钮门 */

/** 「预览撤回」可用判定（旧 :289-294 canPreviewNow） */
export function canPreviewNow(
  item: WithdrawalCandidateRow | null,
  canWithdraw: boolean,
  period: WithdrawPeriodLike | null,
  busy: boolean,
  reason: unknown
): boolean {
  if (!canWithdraw || busy || !item) return false
  if (!isPositiveInteger(item.evaluatingOrgId) || !isPositiveInteger(item.evaluatorId)) return false
  if (!period || !period.periodType || !period.periodKey) return false
  return isWithdrawReasonPresent(reason)
}

/**
 * 「确认执行」可用判定：在预览门之上追加预览可执行、授权 ref 可提取、
 * 批次版本为正整数，且预览 scope 与当前目标逐项一致（scope 字段非 null
 * 才比对）（旧 :296-306 canExecuteNow）。
 */
export function canExecuteNow(
  item: WithdrawalCandidateRow | null,
  canWithdraw: boolean,
  period: WithdrawPeriodLike | null,
  busy: boolean,
  reason: unknown,
  preview: WithdrawPreviewNormalized | null
): boolean {
  if (!canPreviewNow(item, canWithdraw, period, busy, reason)) return false
  if (!preview || preview.executable !== true) return false
  if (!extractPreviewAuthorityRef(preview)) return false
  if (!preview.sourceVersions || !isPositiveInteger(preview.sourceVersions.batchVersion))
    return false
  if (!item) return false
  if (preview.scope) {
    if (
      preview.scope.evaluatingOrgId != null &&
      preview.scope.evaluatingOrgId !== item.evaluatingOrgId
    ) {
      return false
    }
    if (preview.scope.evaluatorId != null && preview.scope.evaluatorId !== item.evaluatorId) {
      return false
    }
  }
  return true
}

/* ---------------------------------------------------------------- 失败分类 */
/* 失败归一化 preservedResultOf、撤回过期六码 isWithdrawStaleError、同目标
 * 查找 findWithdrawalTarget、预览请求绑定校验（buildPreviewRequestContext /
 * previewRequestMatchesPage）与展示格式 formatDeptCompletionState 已随 400
 * 行门禁拆至 ./mutualWithdrawGuards.ts，行为零改动。 */
