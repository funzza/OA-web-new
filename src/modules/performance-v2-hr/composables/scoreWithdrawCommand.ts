/**
 * 绩效 V2 HR 评分撤回命令构建与预览绑定（T-0040）
 *
 * 移植自旧 `src/views/performance/v2/scoreWithdraw/scoreWithdrawModel.js`
 * （只读参照 76d3468 基准）的构建/门禁/绑定子集（400 行门禁自
 * scoreWithdrawModel.ts 拆分；解析与展示见彼文件）。
 *
 * - 预览 POST /scores/withdraw/preview：A 类 {commandDraft}，判别式 selector，
 *   无 Idempotency-Key；
 * - 执行 POST /scores/withdraw：复制预览的 selectorWithVersions /
 *   scopeRoot.version / affectedSetHash 与不透明 previewAuthority.ref；
 * - 乐观锁按范围：ONE_COPY→expectedScoreCopyVersion；BATCH→
 *   expectedBatchVersion+expectedAssignmentSetVersion+expectedAffectedSetHash；
 *   WHOLE→expectedFormVersion+expectedAffectedSetHash。
 *
 * 行为兼容保留（核对表九-3 已登记，不改）：ONE_COPY 的
 * expectedScoreCopyVersion 与 WHOLE 的 expectedFormVersion 负数版本值
 * 穿透客户端校验（正常后端不下发负值）；旧 :349-351 空 if 死块不复刻。
 */

import type {
  ScoreWithdrawCommandDraft,
  ScoreWithdrawPeriod,
  ScoreWithdrawPreviewBody,
  ScoreWithdrawScope
} from '@/api/performance-v2-hr/score-withdraw'
import {
  SCORE_WITHDRAW_SCOPES,
  extractPreviewAuthorityRef,
  isNonNegativeInteger,
  isPeriodIdentity,
  isPositiveInteger,
  isWithdrawReasonPresent,
  isValidScope,
  trimNonblank
} from './scoreWithdrawModel'
import type {
  ParsedScoreWithdrawPreview,
  ParsedWithdrawalTarget,
  ScoreWithdrawModelError
} from './scoreWithdrawModel'

/** 预览/执行 selector 入参：正整数 id、判别式对象或 null（staffId/evaluatorId 显式拒绝） */
export type WithdrawSelectorInput =
  | number
  | {
      scoreCopyId?: number
      submissionBatchId?: number
      formId?: number
      staffId?: number
      evaluatorId?: number
    }
  | null

function codedError(code: string, message: string): ScoreWithdrawModelError {
  const error = new Error(message) as ScoreWithdrawModelError
  error.code = code
  return error
}

/** 预览绑定上下文（周期 + 候选 + commandDraft 的冻结快照） */
export interface PreviewRequestContext {
  periodType: string
  periodKey: string
  scope: ScoreWithdrawScope
  selectorId: number | null
  commandDraft: ScoreWithdrawCommandDraft
}

/** 周期身份宽松入参（共享 selectedPeriod 状态可直接传入） */
export type PeriodLike = { periodType?: string | null; periodKey?: string | null } | null

/**
 * 构建 POST /scores/withdraw/preview 请求体（旧 :258-317）。
 * 恰 {commandDraft:{period,scope,selector,reason}}；selector 判别式：
 * ONE_COPY→{scoreCopyId}、BATCH_BY_EVALUATOR→{submissionBatchId}、
 * WHOLE_EMPLOYEE→{formId}——formId 只能来自服务端 scopeRoot.id，绝不是 staffId。
 */
export function buildPreviewBody(
  period: unknown,
  scope: unknown,
  selectorOrId: WithdrawSelectorInput,
  reason: unknown
): ScoreWithdrawPreviewBody {
  const rsn = trimNonblank(reason)
  const selector: ScoreWithdrawCommandDraft['selector'] = {}
  if (!isPeriodIdentity(period)) {
    throw codedError('PERF_PERIOD_REQUIRED', '撤回预览需要显式考核周期 (periodType, periodKey)')
  }
  if (!isValidScope(scope)) {
    throw codedError(
      'PERF_WITHDRAW_SELECTOR_INVALID',
      '撤回范围无效：必须是 ONE_COPY、BATCH_BY_EVALUATOR 或 WHOLE_EMPLOYEE'
    )
  }
  if (!rsn) {
    throw codedError('PERF_WITHDRAW_REASON_REQUIRED', '请填写撤回原因')
  }
  if (selectorOrId == null) {
    throw codedError(
      'PERF_WITHDRAW_SELECTOR_INVALID',
      '撤回选择器无效，请先通过撤回候选查询获得合法标识'
    )
  }
  if (typeof selectorOrId === 'number') {
    if (!isPositiveInteger(selectorOrId)) {
      throw codedError(
        'PERF_WITHDRAW_SELECTOR_INVALID',
        '撤回选择器必须是正整数标识，不得发送 0 或负值'
      )
    }
    if (scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) selector.scoreCopyId = selectorOrId
    else if (scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
      selector.submissionBatchId = selectorOrId
    } else selector.formId = selectorOrId
  } else if (typeof selectorOrId === 'object') {
    if (scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) {
      if (!isPositiveInteger(selectorOrId.scoreCopyId)) {
        throw codedError('PERF_WITHDRAW_SELECTOR_INVALID', 'ONE_COPY 预览需要正整数的 scoreCopyId')
      }
      selector.scoreCopyId = selectorOrId.scoreCopyId
    } else if (scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
      if (!isPositiveInteger(selectorOrId.submissionBatchId)) {
        throw codedError(
          'PERF_WITHDRAW_SELECTOR_INVALID',
          'BATCH_BY_EVALUATOR 预览需要正整数的 submissionBatchId'
        )
      }
      selector.submissionBatchId = selectorOrId.submissionBatchId
    } else {
      if (!isPositiveInteger(selectorOrId.formId)) {
        throw codedError(
          'PERF_WITHDRAW_SELECTOR_INVALID',
          'WHOLE_EMPLOYEE 预览需要正整数的 formId（请先通过 staffId 查询获取 scopeRoot）'
        )
      }
      selector.formId = selectorOrId.formId
    }
    // 禁止混入 staffId/evaluatorId（预览判别式只认冻结标识）
    if (selectorOrId.staffId != null || selectorOrId.evaluatorId != null) {
      throw codedError(
        'PERF_WITHDRAW_SELECTOR_INVALID',
        '预览选择器不应包含 staffId 或 evaluatorId；WHOLE_EMPLOYEE 请使用 scopeRoot 的 formId'
      )
    }
  } else {
    throw codedError('PERF_WITHDRAW_SELECTOR_INVALID', '撤回选择器无效')
  }
  return {
    commandDraft: {
      period: {
        periodType: period.periodType,
        periodKey: period.periodKey
      },
      scope,
      selector,
      reason: rsn
    }
  }
}

/** 候选当前范围的预览 selector id（WHOLE 取 scopeRoot.id 作 formId，旧 :460-472） */
export function getPreviewSelectorId(
  candidate: ParsedWithdrawalTarget | null
): number | null | undefined {
  if (!candidate || !candidate.scope) return null
  if (candidate.scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) {
    return candidate.selector && candidate.selector.scoreCopyId
  }
  if (candidate.scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
    return candidate.selector && candidate.selector.submissionBatchId
  }
  if (candidate.scope === SCORE_WITHDRAW_SCOPES.WHOLE_EMPLOYEE) {
    return candidate.scopeRoot && candidate.scopeRoot.id
  }
  return null
}

/** 候选当前范围的判别式预览 selector 对象（旧 :474-486） */
export function getPreviewSelectorForCandidate(
  candidate: ParsedWithdrawalTarget | null
): WithdrawSelectorInput {
  if (!candidate || !candidate.scope) return null
  if (candidate.scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) {
    return { scoreCopyId: candidate.selector.scoreCopyId as number }
  }
  if (candidate.scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
    return { submissionBatchId: candidate.selector.submissionBatchId as number }
  }
  if (candidate.scope === SCORE_WITHDRAW_SCOPES.WHOLE_EMPLOYEE) {
    return { formId: candidate.scopeRoot.id }
  }
  return null
}

/**
 * 构建 POST /scores/withdraw 请求体（旧 :330-413）。
 * 冻结执行载荷 + 按范围复制的预览版本/哈希 + previewAuthority:{ref}。
 */
export function buildExecuteBody(
  period: unknown,
  scope: unknown,
  selectorOrId: WithdrawSelectorInput,
  reason: unknown,
  preview: ParsedScoreWithdrawPreview | null
): {
  period: ScoreWithdrawPeriod
  scope: ScoreWithdrawScope
  selector: Record<string, number | string>
  reason: string
  previewAuthority: { ref: string }
} {
  const previewBody = buildPreviewBody(period, scope, selectorOrId, reason)
  const draft = previewBody.commandDraft
  const selector: Record<string, number | string> = {}
  let expected: unknown
  if (!preview || preview.executable !== true) {
    throw codedError('PERF_CONFIG_STATE_INVALID', '预览不可执行，不能提交撤回')
  }
  if (preview.scope && preview.scope !== scope) {
    throw codedError('PERF_WITHDRAW_SELECTOR_INVALID', '执行范围与预览范围不一致')
  }
  const ref = extractPreviewAuthorityRef(preview)
  if (!ref) {
    throw codedError('PERF_PREVIEW_STALE', '缺少可用的预览授权')
  }
  if (!preview.selectorWithVersions || typeof preview.selectorWithVersions !== 'object') {
    throw codedError('PERF_EXPECTED_VERSION_REQUIRED', '缺少预览返回的版本信息')
  }
  if (scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) {
    expected = preview.selectorWithVersions.expectedScoreCopyVersion
    if (!isPositiveInteger(expected) && !isNonNegativeInteger(expected)) {
      // 版本应为整数（可为 0）；负数穿透为旧客户端行为（核对表九-3，原样承接）
      if (expected == null || typeof expected !== 'number') {
        throw codedError(
          'PERF_EXPECTED_VERSION_REQUIRED',
          '缺少预览返回的 scoreCopy 版本 (expectedScoreCopyVersion)'
        )
      }
    }
    selector.scoreCopyId = draft.selector.scoreCopyId as number
    selector.expectedScoreCopyVersion = expected as number
  } else if (scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
    if (!isPositiveInteger(preview.selectorWithVersions.expectedBatchVersion)) {
      throw codedError(
        'PERF_EXPECTED_VERSION_REQUIRED',
        '缺少预览返回的批次版本 (expectedBatchVersion)'
      )
    }
    if (
      typeof preview.selectorWithVersions.expectedAssignmentSetVersion !== 'string' ||
      !preview.selectorWithVersions.expectedAssignmentSetVersion
    ) {
      throw codedError('PERF_WITHDRAW_SET_MISMATCH', '缺少预览返回的 assignmentSetVersion')
    }
    if (
      typeof preview.selectorWithVersions.expectedAffectedSetHash !== 'string' ||
      !preview.selectorWithVersions.expectedAffectedSetHash
    ) {
      throw codedError('PERF_WITHDRAW_SET_MISMATCH', '缺少预览返回的 affectedSetHash')
    }
    // 与顶层 affectedSetHash 交叉核对
    if (
      preview.affectedSetHash &&
      preview.selectorWithVersions.expectedAffectedSetHash !== preview.affectedSetHash
    ) {
      throw codedError('PERF_WITHDRAW_SET_MISMATCH', '预览返回的 affectedSetHash 不一致')
    }
    selector.submissionBatchId = draft.selector.submissionBatchId as number
    selector.expectedBatchVersion = preview.selectorWithVersions.expectedBatchVersion as number
    selector.expectedAssignmentSetVersion = preview.selectorWithVersions
      .expectedAssignmentSetVersion as string
    selector.expectedAffectedSetHash = preview.selectorWithVersions
      .expectedAffectedSetHash as string
  } else {
    // WHOLE_EMPLOYEE
    const formVersion = preview.selectorWithVersions.expectedFormVersion
    if (formVersion !== 0 && !isPositiveInteger(formVersion)) {
      // 0 显式合法；负数穿透为旧客户端行为（核对表九-3，原样承接）
      if (formVersion == null) {
        throw codedError(
          'PERF_EXPECTED_VERSION_REQUIRED',
          '缺少预览返回的表单版本 (expectedFormVersion)'
        )
      }
    }
    if (
      typeof preview.selectorWithVersions.expectedAffectedSetHash !== 'string' ||
      !preview.selectorWithVersions.expectedAffectedSetHash
    ) {
      throw codedError('PERF_WITHDRAW_SET_MISMATCH', '缺少预览返回的 affectedSetHash')
    }
    if (
      preview.affectedSetHash &&
      preview.selectorWithVersions.expectedAffectedSetHash !== preview.affectedSetHash
    ) {
      throw codedError('PERF_WITHDRAW_SET_MISMATCH', '预览返回的 affectedSetHash 不一致')
    }
    selector.formId = draft.selector.formId as number
    selector.expectedFormVersion = formVersion as number
    selector.expectedAffectedSetHash = preview.selectorWithVersions
      .expectedAffectedSetHash as string
  }
  return {
    period: {
      periodType: draft.period.periodType,
      periodKey: draft.period.periodKey
    },
    scope: scope as ScoreWithdrawScope,
    selector,
    reason: draft.reason,
    previewAuthority: { ref }
  }
}

/** 预览按钮门禁（旧 :415-421） */
export function canPreviewNow(
  candidate: ParsedWithdrawalTarget | null,
  canWithdraw: boolean,
  period: PeriodLike,
  busy: boolean,
  reason: unknown
): boolean {
  if (!canWithdraw || busy || !candidate) return false
  if (!isValidScope(candidate.scope)) return false
  if (!candidate.scopeRoot || !isPositiveInteger(candidate.scopeRoot.id)) return false
  if (!period || !period.periodType || !period.periodKey) return false
  return isWithdrawReasonPresent(reason)
}

/** 执行按钮门禁：预览可执行 + 授权 ref + 版本齐全 + 身份与候选一致（旧 :423-447） */
export function canExecuteNow(
  candidate: ParsedWithdrawalTarget | null,
  canWithdraw: boolean,
  period: PeriodLike,
  busy: boolean,
  reason: unknown,
  preview: ParsedScoreWithdrawPreview | null
): boolean {
  if (!canPreviewNow(candidate, canWithdraw, period, busy, reason)) return false
  // canPreviewNow 已拒绝 null 候选（此处仅为类型收窄，运行行为不变）
  if (!candidate) return false
  if (!preview || preview.executable !== true) return false
  if (!extractPreviewAuthorityRef(preview)) return false
  if (!preview.selectorWithVersions) return false
  if (preview.scope && preview.scope !== candidate.scope) return false
  // 校验预览 selector 身份与查询到的候选一致
  if (candidate.scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) {
    if (
      preview.selectorWithVersions.scoreCopyId != null &&
      preview.selectorWithVersions.scoreCopyId !== candidate.selector.scoreCopyId
    ) {
      return false
    }
    if (preview.selectorWithVersions.expectedScoreCopyVersion == null) return false
  } else if (candidate.scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
    if (
      preview.selectorWithVersions.submissionBatchId != null &&
      preview.selectorWithVersions.submissionBatchId !== candidate.selector.submissionBatchId
    ) {
      return false
    }
    if (!isPositiveInteger(preview.selectorWithVersions.expectedBatchVersion)) return false
    if (!preview.selectorWithVersions.expectedAssignmentSetVersion) return false
    if (!preview.selectorWithVersions.expectedAffectedSetHash) return false
  } else if (candidate.scope === SCORE_WITHDRAW_SCOPES.WHOLE_EMPLOYEE) {
    if (
      preview.selectorWithVersions.formId != null &&
      preview.selectorWithVersions.formId !== candidate.scopeRoot.id
    ) {
      return false
    }
    if (preview.selectorWithVersions.expectedFormVersion == null) return false
    if (!preview.selectorWithVersions.expectedAffectedSetHash) return false
  }
  return true
}

/** 绑定预览请求到周期、候选与 commandDraft 的冻结快照（旧 :495-512） */
export function buildPreviewRequestContext(
  period: unknown,
  candidate: ParsedWithdrawalTarget | null,
  commandDraft: ScoreWithdrawCommandDraft | null
): PreviewRequestContext | null {
  if (!isPeriodIdentity(period) || !candidate || !commandDraft || !commandDraft.period) return null
  return {
    periodType: period.periodType,
    periodKey: period.periodKey,
    scope: candidate.scope,
    selectorId: getPreviewSelectorId(candidate) ?? null,
    commandDraft: {
      period: {
        periodType: commandDraft.period.periodType,
        periodKey: commandDraft.period.periodKey
      },
      scope: commandDraft.scope,
      selector: Object.assign({}, commandDraft.selector),
      reason: commandDraft.reason
    }
  }
}

/**
 * 页面仍展示发起预览时的同一周期、候选与原因时才为 true（旧 :518-538）。
 */
export function previewRequestMatchesPage(
  requestContext: PreviewRequestContext | null,
  period: PeriodLike,
  candidate: ParsedWithdrawalTarget | null,
  reason: unknown
): boolean {
  if (!requestContext || !isPeriodIdentity(period) || !candidate) return false
  if (
    period.periodType !== requestContext.periodType ||
    period.periodKey !== requestContext.periodKey
  ) {
    return false
  }
  if (candidate.scope !== requestContext.scope) return false
  if (getPreviewSelectorId(candidate) !== requestContext.selectorId) return false
  let currentDraft: ScoreWithdrawCommandDraft
  try {
    currentDraft = buildPreviewBody(
      period,
      candidate.scope,
      getPreviewSelectorForCandidate(candidate),
      reason
    ).commandDraft
  } catch {
    return false
  }
  const currentKeys = Object.keys(currentDraft.selector)
  const contextKeys = Object.keys(requestContext.commandDraft.selector)
  // selector 恰含一枚判别式标识键（键名集合冻结），按序取首个键比对
  const currentSelector = currentDraft.selector as Record<string, number | undefined>
  const contextSelector = requestContext.commandDraft.selector as Record<string, number | undefined>
  return (
    currentDraft.reason === requestContext.commandDraft.reason &&
    currentDraft.scope === requestContext.commandDraft.scope &&
    currentSelector[currentKeys[0]] === contextSelector[contextKeys[0]] &&
    currentDraft.period.periodType === requestContext.commandDraft.period.periodType &&
    currentDraft.period.periodKey === requestContext.commandDraft.period.periodKey
  )
}
