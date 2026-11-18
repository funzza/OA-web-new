/**
 * T-0040 评分撤回纯函数模型差分单测
 * 对照旧 scoreWithdrawModel.js 行为面（76d3468 基准）：
 * buildPreviewBody 判别式选择器、buildExecuteBody 三范围乐观锁字段、
 * isWithdrawStaleError 冲突家族、候选/预览信封严格解析。
 */
import { describe, expect, it } from 'vitest'
import {
  SCORE_WITHDRAW_SCOPES,
  isWithdrawStaleError,
  parsePreviewEnvelope,
  parseWithdrawalTargetEnvelope,
  withdrawStatusLabel
} from '@/modules/performance-v2-hr/composables/scoreWithdrawModel'
import type { ParsedScoreWithdrawPreview } from '@/modules/performance-v2-hr/composables/scoreWithdrawModel'
import {
  buildExecuteBody,
  buildPreviewBody,
  canExecuteNow,
  previewRequestMatchesPage
} from '@/modules/performance-v2-hr/composables/scoreWithdrawCommand'
import type { PreviewRequestContext } from '@/modules/performance-v2-hr/composables/scoreWithdrawCommand'
import type { ScoreWithdrawPreviewData } from '@/api/performance-v2-hr/score-withdraw'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-10' }

interface PreviewOverrideFixture {
  executable?: unknown
  scope?: unknown
  selectorWithVersions?: unknown
  scopeRoot?: unknown
  assignmentSetVersion?: unknown
  affectedSetHash?: unknown
  items?: unknown
  previewAuthority?: unknown
  safePostStateSummary?: unknown
}

function makePreview(overrides: PreviewOverrideFixture = {}): ParsedScoreWithdrawPreview {
  return parsePreviewEnvelope({
    executable: true,
    scope: 'ONE_COPY',
    selectorWithVersions: { scoreCopyId: 88, expectedScoreCopyVersion: 3 },
    scopeRoot: { id: 88, version: 3 },
    affectedSetHash: null,
    items: [],
    previewAuthority: {
      ref: 'auth-ref-1',
      action: 'SCORE_WITHDRAW',
      enterpriseId: 10,
      actorUserId: 2001,
      period: PERIOD,
      expiresAt: '2026-10-15T12:00:00Z'
    },
    safePostStateSummary: {
      scope: 'ONE_COPY',
      withdrawnCopyCount: 1,
      withdrawnCopyStateAfter: 'WITHDRAWN',
      formStateAfter: 'WAITING_EVALUATORS',
      submissionBatchStateAfter: 'PARTIALLY_WITHDRAWN',
      invalidatedResultCount: 0,
      obligationGenerationAction: 'REPLACE'
    },
    ...overrides
  })
}

function reasonError(reasonCode: string): {
  code: number
  message: string
  data: { reasonCode: string }
} {
  return { code: -1, message: 'failed', data: { reasonCode } }
}

describe('T-0040 buildPreviewBody：判别式选择器', () => {
  it('ONE_COPY → selector 恰 { scoreCopyId }，请求体恰 { commandDraft }', () => {
    const body = buildPreviewBody(
      PERIOD,
      SCORE_WITHDRAW_SCOPES.ONE_COPY,
      { scoreCopyId: 88 },
      ' 填写原因 '
    )
    expect(body).toEqual({
      commandDraft: {
        period: { periodType: 'MONTHLY', periodKey: '2026-10' },
        scope: 'ONE_COPY',
        selector: { scoreCopyId: 88 },
        reason: '填写原因'
      }
    })
    expect(Object.keys(body)).toEqual(['commandDraft'])
  })

  it('WHOLE_EMPLOYEE 必须用 formId（scopeRoot.id），绝不接受 staffId/evaluatorId', () => {
    const body = buildPreviewBody(
      PERIOD,
      SCORE_WITHDRAW_SCOPES.WHOLE_EMPLOYEE,
      { formId: 501 },
      '原因'
    )
    expect(body.commandDraft.selector).toEqual({ formId: 501 })
    expect(() =>
      buildPreviewBody(
        PERIOD,
        SCORE_WITHDRAW_SCOPES.WHOLE_EMPLOYEE,
        { formId: 501, staffId: 9 },
        '原因'
      )
    ).toThrowError(/不应包含 staffId 或 evaluatorId/)
    expect(() =>
      buildPreviewBody(PERIOD, SCORE_WITHDRAW_SCOPES.WHOLE_EMPLOYEE, { staffId: 9 }, '原因')
    ).toThrowError(/WHOLE_EMPLOYEE 预览需要正整数的 formId/)
  })

  it('原因缺失 / 非法范围 / 非正整数 id 客户端拒绝', () => {
    expect(() =>
      buildPreviewBody(PERIOD, SCORE_WITHDRAW_SCOPES.ONE_COPY, { scoreCopyId: 88 }, '   ')
    ).toThrowError(/请填写撤回原因/)
    expect(() =>
      buildPreviewBody(null, SCORE_WITHDRAW_SCOPES.ONE_COPY, { scoreCopyId: 88 }, '原因')
    ).toThrowError(/显式考核周期/)
    expect(() => buildPreviewBody(PERIOD, 'NOPE', { scoreCopyId: 88 }, '原因')).toThrowError(
      /撤回范围无效/
    )
    expect(() => buildPreviewBody(PERIOD, SCORE_WITHDRAW_SCOPES.ONE_COPY, 0, '原因')).toThrowError(
      /不得发送 0 或负值/
    )
  })
})

describe('T-0040 buildExecuteBody：三范围乐观锁字段', () => {
  it('ONE_COPY：selector 带 expectedScoreCopyVersion + previewAuthority.ref', () => {
    const body = buildExecuteBody(
      PERIOD,
      SCORE_WITHDRAW_SCOPES.ONE_COPY,
      { scoreCopyId: 88 },
      '原因',
      makePreview()
    )
    expect(body.selector).toEqual({ scoreCopyId: 88, expectedScoreCopyVersion: 3 })
    expect(body.previewAuthority).toEqual({ ref: 'auth-ref-1' })
    expect(body.period).toEqual(PERIOD)
    expect(body.scope).toBe('ONE_COPY')
    expect(body.reason).toBe('原因')
  })

  it('BATCH_BY_EVALUATOR：submissionBatchId + 批次版本 + 集合版本 + 集合哈希', () => {
    const preview = makePreview({
      scope: 'BATCH_BY_EVALUATOR',
      selectorWithVersions: {
        submissionBatchId: 66,
        expectedBatchVersion: 7,
        expectedAssignmentSetVersion: 'asv-1',
        expectedAffectedSetHash: 'hash-1'
      },
      affectedSetHash: 'hash-1'
    })
    const body = buildExecuteBody(
      PERIOD,
      SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR,
      { submissionBatchId: 66 },
      '原因',
      preview
    )
    expect(body.selector).toEqual({
      submissionBatchId: 66,
      expectedBatchVersion: 7,
      expectedAssignmentSetVersion: 'asv-1',
      expectedAffectedSetHash: 'hash-1'
    })
  })

  it('BATCH：selectorWithVersions 与顶层 affectedSetHash 交叉核对不一致 → 拒绝', () => {
    const preview = makePreview({
      scope: 'BATCH_BY_EVALUATOR',
      selectorWithVersions: {
        submissionBatchId: 66,
        expectedBatchVersion: 7,
        expectedAssignmentSetVersion: 'asv-1',
        expectedAffectedSetHash: 'hash-1'
      },
      affectedSetHash: 'hash-other'
    })
    expect(() =>
      buildExecuteBody(
        PERIOD,
        SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR,
        { submissionBatchId: 66 },
        '原因',
        preview
      )
    ).toThrowError(/affectedSetHash 不一致/)
  })

  it('WHOLE_EMPLOYEE：formId + expectedFormVersion + expectedAffectedSetHash（0 版本合法）', () => {
    const preview = makePreview({
      scope: 'WHOLE_EMPLOYEE',
      selectorWithVersions: {
        formId: 501,
        expectedFormVersion: 0,
        expectedAffectedSetHash: 'hash-w'
      },
      affectedSetHash: 'hash-w'
    })
    const body = buildExecuteBody(
      PERIOD,
      SCORE_WITHDRAW_SCOPES.WHOLE_EMPLOYEE,
      { formId: 501 },
      '原因',
      preview
    )
    expect(body.selector).toEqual({
      formId: 501,
      expectedFormVersion: 0,
      expectedAffectedSetHash: 'hash-w'
    })
  })

  it('预览不可执行 / 缺授权 ref / 缺版本信息 → 客户端拒绝', () => {
    const notExecutable = makePreview({ executable: false })
    expect(() =>
      buildExecuteBody(
        PERIOD,
        SCORE_WITHDRAW_SCOPES.ONE_COPY,
        { scoreCopyId: 88 },
        '原因',
        notExecutable
      )
    ).toThrowError(/预览不可执行/)
    const noRef = makePreview({ previewAuthority: { ref: null, action: '' } })
    expect(() =>
      buildExecuteBody(PERIOD, SCORE_WITHDRAW_SCOPES.ONE_COPY, { scoreCopyId: 88 }, '原因', noRef)
    ).toThrowError(/缺少可用的预览授权/)
  })
})

describe('T-0040 isWithdrawStaleError：冲突家族谓词', () => {
  it('六个冲突 reason 判定 true；其余/无 reason 判定 false', () => {
    const staleReasons = [
      'PERF_STALE_VERSION',
      'PERF_CONCURRENT_UPDATE',
      'PERF_PREVIEW_STALE',
      'PERF_PREVIEW_EXPIRED',
      'PERF_HARD_LOCKED',
      'PERF_WITHDRAW_SET_MISMATCH'
    ]
    staleReasons.forEach((reason) => {
      expect(isWithdrawStaleError(reasonError(reason))).toBe(true)
    })
    expect(isWithdrawStaleError(reasonError('PERF_WITHDRAW_REASON_REQUIRED'))).toBe(false)
    expect(isWithdrawStaleError(reasonError('PERF_SUBMISSION_SET_MISMATCH'))).toBe(false)
    expect(isWithdrawStaleError(new Error('网络中断'))).toBe(false)
    expect(isWithdrawStaleError(null)).toBe(false)
  })
})

describe('T-0040 信封解析与门禁', () => {
  it('parseWithdrawalTargetEnvelope 逐字段校验并裁剪安全投影', () => {
    const parsed = parseWithdrawalTargetEnvelope({
      scope: 'WHOLE_EMPLOYEE',
      selector: { staffId: 9 },
      scopeRoot: { id: 501, version: 2 },
      items: [
        {
          staffId: 9,
          scoreCopyId: 88,
          assignmentNo: 1,
          currentScoreVersion: 3,
          scoreCopyRowVersion: 4,
          status: 'SUBMITTED',
          extra: '裁剪'
        }
      ]
    })
    expect(parsed.scope).toBe('WHOLE_EMPLOYEE')
    expect(parsed.scopeRoot).toEqual({ id: 501, version: 2 })
    expect(parsed.items[0]).toEqual({
      staffId: 9,
      scoreCopyId: 88,
      assignmentNo: 1,
      currentScoreVersion: 3,
      scoreCopyRowVersion: 4,
      status: 'SUBMITTED'
    })
    expect(() => parseWithdrawalTargetEnvelope({ scope: 'NOPE' })).toThrowError(
      /缺少有效的撤回范围/
    )
    expect(() =>
      parseWithdrawalTargetEnvelope({
        scope: 'ONE_COPY',
        selector: {},
        scopeRoot: { id: 1, version: 0 },
        items: []
      })
    ).toThrowError(/缺少有效的 scoreCopyId/)
  })

  it('parsePreviewEnvelope：executable 缺失即拒；canExecuteNow 拒不可执行预览', () => {
    expect(() => parsePreviewEnvelope({ scope: 'ONE_COPY' })).toThrowError(/缺少 executable 标志/)
    const candidate = parseWithdrawalTargetEnvelope({
      scope: 'ONE_COPY',
      selector: { scoreCopyId: 88 },
      scopeRoot: { id: 88, version: 3 },
      items: []
    })
    expect(
      canExecuteNow(candidate, true, PERIOD, false, '原因', makePreview({ executable: false }))
    ).toBe(false)
    expect(canExecuteNow(candidate, true, PERIOD, false, '原因', makePreview())).toBe(true)
  })

  it('previewRequestMatchesPage：原因变化即不匹配（弃预览授权）', () => {
    const candidate = parseWithdrawalTargetEnvelope({
      scope: 'ONE_COPY',
      selector: { scoreCopyId: 88 },
      scopeRoot: { id: 88, version: 3 },
      items: []
    })
    const built = buildPreviewBody(PERIOD, 'ONE_COPY', { scoreCopyId: 88 }, '原因A')
    const requestContext: PreviewRequestContext = {
      periodType: 'MONTHLY',
      periodKey: '2026-10',
      scope: 'ONE_COPY',
      selectorId: 88,
      commandDraft: built.commandDraft
    }
    expect(previewRequestMatchesPage(requestContext, PERIOD, candidate, '原因A')).toBe(true)
    expect(previewRequestMatchesPage(requestContext, PERIOD, candidate, '原因B')).toBe(false)
    expect(
      previewRequestMatchesPage(
        requestContext,
        { periodType: 'MONTHLY', periodKey: '2026-09' },
        candidate,
        '原因A'
      )
    ).toBe(false)
  })

  it('withdrawStatusLabel：五态文案与未知兜底', () => {
    expect(withdrawStatusLabel('NOT_STARTED')).toBe('未开始')
    expect(withdrawStatusLabel('DRAFT')).toBe('评分中')
    expect(withdrawStatusLabel('SUBMITTED')).toBe('已报送')
    expect(withdrawStatusLabel('WITHDRAWN')).toBe('已撤回')
    expect(withdrawStatusLabel('INVALIDATED')).toBe('已失效')
    expect(withdrawStatusLabel('WEIRD')).toBe('WEIRD')
    expect(withdrawStatusLabel(undefined)).toBe('未知状态')
  })

  it('Jackson2Object 空串防御：batchState/assignmentSetVersion/affectedSetHash/scopeRoot/actorUserId 空串归一为 null', () => {
    const batchTarget = parseWithdrawalTargetEnvelope({
      scope: 'BATCH_BY_EVALUATOR',
      selector: { submissionBatchId: 66 },
      scopeRoot: { id: 66, version: 3 },
      batchState: '',
      assignmentSetVersion: '',
      items: []
    })
    expect(batchTarget.batchState).toBeNull()
    expect(batchTarget.assignmentSetVersion).toBeNull()

    const preview = makePreview({
      affectedSetHash: '',
      scopeRoot: '',
      previewAuthority: {
        ref: 'auth-ref-empty',
        action: 'SCORE_WITHDRAW',
        actorUserId: ''
      }
    })
    expect(preview.affectedSetHash).toBeNull()
    expect(preview.scopeRoot).toBeNull()
    expect(preview.previewAuthority.actorUserId).toBeNull()

    const stringAuthorityPreview = makePreview({ previewAuthority: 'auth-ref-raw' })
    expect(stringAuthorityPreview.previewAuthority.ref).toBe('auth-ref-raw')
    expect(stringAuthorityPreview.previewAuthority.actorUserId).toBeNull()

    const nullAuthorityPreview = makePreview({ previewAuthority: null })
    expect(nullAuthorityPreview.previewAuthority.ref).toBeNull()
    expect(nullAuthorityPreview.previewAuthority.actorUserId).toBeNull()
  })

  it('parsePreviewEnvelope：ONE_COPY / BATCH_BY_EVALUATOR / WHOLE_EMPLOYEE 真实 safePostStateSummary 与 actorUserId 解析', () => {
    const oneCopyWire: ScoreWithdrawPreviewData = {
      executable: true,
      scope: 'ONE_COPY',
      selectorWithVersions: { scoreCopyId: 88, expectedScoreCopyVersion: 3 },
      scopeRoot: { id: 88, version: 3 },
      affectedSetHash: null,
      items: [],
      previewAuthority: {
        ref: 'auth-one-1',
        action: 'SCORE_WITHDRAW',
        enterpriseId: 10,
        actorUserId: 2001,
        period: PERIOD,
        expiresAt: '2026-10-15T12:00:00Z'
      },
      safePostStateSummary: {
        scope: 'ONE_COPY',
        withdrawnCopyCount: 1,
        withdrawnCopyStateAfter: 'WITHDRAWN',
        formStateAfter: 'WAITING_EVALUATORS',
        submissionBatchStateAfter: 'PARTIALLY_WITHDRAWN',
        invalidatedResultCount: 0,
        obligationGenerationAction: 'REPLACE'
      }
    }
    const parsedOne = parsePreviewEnvelope(oneCopyWire)
    expect(parsedOne.previewAuthority.action).toBe('SCORE_WITHDRAW')
    expect(parsedOne.previewAuthority.actorUserId).toBe(2001)
    expect(parsedOne.safePostStateSummary).toEqual({
      scope: 'ONE_COPY',
      withdrawnCopyCount: 1,
      withdrawnCopyStateAfter: 'WITHDRAWN',
      formStateAfter: 'WAITING_EVALUATORS',
      submissionBatchStateAfter: 'PARTIALLY_WITHDRAWN',
      invalidatedResultCount: 0,
      obligationGenerationAction: 'REPLACE'
    })

    const batchWire: ScoreWithdrawPreviewData = {
      executable: true,
      scope: 'BATCH_BY_EVALUATOR',
      selectorWithVersions: {
        submissionBatchId: 66,
        expectedBatchVersion: 7,
        expectedAssignmentSetVersion: 'asv-batch-1',
        expectedAffectedSetHash: 'hash-batch-1'
      },
      scopeRoot: { id: 66, version: 7 },
      assignmentSetVersion: 'asv-batch-1',
      affectedSetHash: 'hash-batch-1',
      items: [],
      previewAuthority: {
        ref: 'auth-batch-1',
        action: 'SCORE_WITHDRAW',
        enterpriseId: 10,
        actorUserId: '2002',
        period: PERIOD,
        expiresAt: '2026-10-15T12:00:00Z'
      },
      safePostStateSummary: {
        scope: 'BATCH_BY_EVALUATOR',
        withdrawnCopyCount: 3,
        batchStateAfter: 'WITHDRAWN',
        formStateAfter: 'WAITING_EVALUATORS',
        invalidatedResultCount: 1,
        obligationGenerationAction: 'REPLACE'
      }
    }
    const parsedBatch = parsePreviewEnvelope(batchWire)
    expect(parsedBatch.previewAuthority.actorUserId).toBe('2002')
    expect(parsedBatch.selectorWithVersions?.expectedAssignmentSetVersion).toBe('asv-batch-1')
    expect(parsedBatch.safePostStateSummary).toEqual({
      scope: 'BATCH_BY_EVALUATOR',
      withdrawnCopyCount: 3,
      batchStateAfter: 'WITHDRAWN',
      formStateAfter: 'WAITING_EVALUATORS',
      invalidatedResultCount: 1,
      obligationGenerationAction: 'REPLACE'
    })
    const batchTarget = parseWithdrawalTargetEnvelope({
      scope: 'BATCH_BY_EVALUATOR',
      selector: { submissionBatchId: 66 },
      scopeRoot: { id: 66, version: 7 },
      batchState: 'SUBMITTED',
      assignmentSetVersion: 'asv-batch-1',
      items: []
    })
    expect(batchTarget.assignmentSetVersion).toBe('asv-batch-1')

    const wholeWire: ScoreWithdrawPreviewData = {
      executable: true,
      scope: 'WHOLE_EMPLOYEE',
      selectorWithVersions: {
        formId: 501,
        expectedFormVersion: 2,
        expectedAffectedSetHash: 'hash-whole-1'
      },
      scopeRoot: { id: 501, version: 2 },
      affectedSetHash: 'hash-whole-1',
      items: [],
      previewAuthority: {
        ref: 'auth-whole-1',
        action: 'SCORE_WITHDRAW',
        enterpriseId: 10,
        actorUserId: 2003,
        period: PERIOD,
        expiresAt: '2026-10-15T12:00:00Z'
      },
      safePostStateSummary: {
        scope: 'WHOLE_EMPLOYEE',
        withdrawnCopyCount: 4,
        allCopyStateAfter: 'WITHDRAWN',
        formStateAfter: 'DRAFT',
        affectedBatchStatesAfter: [
          { submissionBatchId: 66, state: 'WITHDRAWN' },
          { submissionBatchId: 67, state: 'PARTIALLY_WITHDRAWN' }
        ],
        invalidatedResultCount: 2,
        obligationGenerationAction: 'REPLACE'
      }
    }
    const parsedWhole = parsePreviewEnvelope(wholeWire)
    expect(parsedWhole.previewAuthority.actorUserId).toBe(2003)
    expect(parsedWhole.safePostStateSummary).toEqual({
      scope: 'WHOLE_EMPLOYEE',
      withdrawnCopyCount: 4,
      allCopyStateAfter: 'WITHDRAWN',
      formStateAfter: 'DRAFT',
      affectedBatchStatesAfter: [
        { submissionBatchId: 66, state: 'WITHDRAWN' },
        { submissionBatchId: 67, state: 'PARTIALLY_WITHDRAWN' }
      ],
      invalidatedResultCount: 2,
      obligationGenerationAction: 'REPLACE'
    })
  })
})
