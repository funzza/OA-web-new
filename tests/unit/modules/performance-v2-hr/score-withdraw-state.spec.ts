/**
 * T-0040 评分撤回页面状态机差分单测
 * 对照旧 ScoreWithdraw.vue script（76d3468 基准）：
 * 冲突家族 →「重新核对」冻结流程（重读候选、不自动重试）、
 * 传输结果未知 → 冻结保留 body+key 同键重放、冻结期拒绝切周期、
 * 原因变化弃预览授权。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useScoreWithdraw } from '@/modules/performance-v2-hr/composables/useScoreWithdraw'

const mocks = vi.hoisted(() => ({
  discover: vi.fn(),
  getTarget: vi.fn(),
  preview: vi.fn(),
  execute: vi.fn(),
  generateKey: vi.fn()
}))

vi.mock('@/api/performance-v2-hr/score-withdraw', () => ({
  discoverScoreWithdrawPeriods: mocks.discover,
  getScoreWithdrawalTarget: mocks.getTarget,
  previewScoreWithdraw: mocks.preview,
  executeScoreWithdraw: mocks.execute,
  generateScoreWithdrawIdempotencyKey: mocks.generateKey
}))

const MONTHLY = { periodType: 'MONTHLY', periodKey: '2026-10' }

const CANDIDATE_DATA = {
  scope: 'ONE_COPY',
  selector: { scoreCopyId: 88 },
  scopeRoot: { id: 88, version: 3 },
  batchState: null,
  assignmentSetVersion: null,
  items: [
    {
      staffId: 9,
      scoreCopyId: 88,
      assignmentNo: 1,
      currentScoreVersion: 3,
      scoreCopyRowVersion: 3,
      status: 'SUBMITTED'
    }
  ]
}

const PREVIEW_DATA = {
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
    period: MONTHLY,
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

const EXECUTE_BODY = {
  period: { periodType: 'MONTHLY', periodKey: '2026-10' },
  scope: 'ONE_COPY',
  selector: { scoreCopyId: 88, expectedScoreCopyVersion: 3 },
  reason: '填写原因',
  previewAuthority: { ref: 'auth-ref-1' }
}

function setup() {
  const notify = { warning: vi.fn(), error: vi.fn(), success: vi.fn(), info: vi.fn() }
  const sw = useScoreWithdraw({
    route: { path: '/performance/scores/withdraw' },
    hasPermission: () => true,
    notify
  })
  return { sw, notify }
}

/** 初始化至「已选合法 HANDLING 周期 + 已加载候选 + 已获可执行预览」 */
async function setupToExecutablePreview() {
  const { sw, notify } = setup()
  mocks.discover.mockResolvedValue({ data: { items: [MONTHLY], serverDefault: MONTHLY } })
  sw.init()
  await vi.waitFor(() => expect(sw.hasValidPeriod.value).toBe(true))
  sw.lookupIdInput.value = '88'
  sw.formReason.value = '填写原因'
  mocks.getTarget.mockResolvedValue(CANDIDATE_DATA)
  await sw.lookupCandidate()
  expect(sw.candidate.value?.scope).toBe('ONE_COPY')
  mocks.preview.mockResolvedValue(PREVIEW_DATA)
  await sw.previewAction()
  expect(sw.preview.value?.executable).toBe(true)
  return { sw, notify }
}

beforeEach(function () {
  vi.clearAllMocks()
  mocks.generateKey.mockReturnValue('idem-key-1')
})

describe('T-0040 冲突家族 → 重新核对冻结流程', () => {
  it('执行遇 PERF_STALE_VERSION：弃预览+清 unknownCommand+冻结+重读候选，不自动重试', async () => {
    const { sw, notify } = await setupToExecutablePreview()
    mocks.execute.mockRejectedValueOnce({
      code: -1,
      message: '撤回目标已被更新',
      data: { reasonCode: 'PERF_STALE_VERSION' }
    })
    mocks.getTarget.mockClear()
    mocks.getTarget.mockResolvedValue(CANDIDATE_DATA)

    sw.executeModal.confirmed = true
    sw.openExecuteModalAction()
    await sw.confirmExecuteAction()
    // 注：冲突后的重读候选 resolve，confirmExecuteAction 整链不 reject

    expect(sw.reviewRequired.value).toBe(true)
    expect(sw.unknownCommand.value).toBeNull()
    expect(sw.preview.value).toBeNull()
    expect(sw.previewRequest.value).toBeNull()
    expect(sw.executeModal.visible).toBe(false)
    expect(notify.warning).toHaveBeenCalledWith(
      '撤回目标或预览已更新，未执行任何撤回；请刷新后重新预览'
    )
    // 重读候选（同周期同选择器），刷新完成后才允许解锁
    expect(mocks.getTarget).toHaveBeenCalledTimes(1)
    expect(sw.reviewConfirmEnabled.value).toBe(true)
    sw.acknowledgeReview()
    expect(sw.reviewRequired.value).toBe(false)
    expect(notify.info).toHaveBeenCalledWith('核对完成，请重新预览后再执行撤回')
    // 冲突后绝不自动重试执行
    expect(mocks.execute).toHaveBeenCalledTimes(1)
  })

  it('刷新失败时保持冻结且不可确认核对', async () => {
    const { sw } = await setupToExecutablePreview()
    mocks.execute.mockRejectedValueOnce({
      code: -1,
      message: 'x',
      data: { reasonCode: 'PERF_PREVIEW_EXPIRED' }
    })
    mocks.getTarget.mockClear()
    mocks.getTarget.mockRejectedValueOnce({
      code: -1,
      message: '查询失败',
      data: { reasonCode: 'PERF_PERIOD_NOT_FOUND' }
    })
    sw.executeModal.confirmed = true
    // 重读候选 reject（与旧行为一致沿链抛出），此处吞掉只断言页面态
    await sw.confirmExecuteAction().catch(() => null)
    expect(sw.reviewRequired.value).toBe(true)
    expect(sw.reviewRefreshFailed.value).toBe(true)
    expect(sw.reviewConfirmEnabled.value).toBe(false)
  })
})

describe('T-0040 传输结果未知 → 同键原 body 重放', () => {
  it('网络中断冻结 unknownCommand（含 body+key），重试复用同键原 body', async () => {
    const { sw, notify } = await setupToExecutablePreview()
    mocks.execute.mockRejectedValueOnce(new Error('网络中断'))

    sw.executeModal.confirmed = true
    await sw.confirmExecuteAction()

    expect(mocks.execute).toHaveBeenCalledTimes(1)
    expect(mocks.execute).toHaveBeenCalledWith(EXECUTE_BODY, 'idem-key-1')
    expect(sw.unknownCommand.value).toEqual({
      action: 'execute',
      method: 'POST',
      path: '/scores/withdraw',
      scope: 'ONE_COPY',
      body: EXECUTE_BODY,
      key: 'idem-key-1'
    })
    expect(sw.executing.value).toBe(false)

    // 冻结期拒绝切周期（beforePeriodChange 否决）
    expect(sw.period.beforePeriodChange()).toBe(false)

    // 重试原命令：打开弹窗并立即同键重放
    mocks.execute.mockResolvedValueOnce({})
    mocks.getTarget.mockClear()
    mocks.getTarget.mockResolvedValue(CANDIDATE_DATA)
    await sw.retryUnknownCommand()
    expect(mocks.execute).toHaveBeenCalledTimes(2)
    expect(mocks.execute).toHaveBeenNthCalledWith(2, EXECUTE_BODY, 'idem-key-1')
    expect(sw.unknownCommand.value).toBeNull()
    expect(notify.success).toHaveBeenCalledWith('评分已撤回，相关待办已重建')
    // 成功后按同周期同选择器重读候选
    expect(mocks.getTarget).toHaveBeenCalledTimes(1)
  })

  it('幂等键在执行前生成一次，未知冻结期间不再换键', async () => {
    const { sw } = await setupToExecutablePreview()
    mocks.execute.mockRejectedValue(new Error('网络中断'))
    sw.executeModal.confirmed = true
    await sw.confirmExecuteAction()
    await sw.retryUnknownCommand()
    await sw.retryUnknownCommand()
    expect(mocks.generateKey).toHaveBeenCalledTimes(1)
    expect(mocks.execute).toHaveBeenCalledTimes(3)
  })
})

describe('T-0040 预览授权绑定与周期守卫', () => {
  it('撤回原因变化即弃预览授权；周期放行时清空撤回上下文', async () => {
    const { sw } = await setupToExecutablePreview()
    expect(sw.preview.value).not.toBeNull()
    sw.onReasonInputChanged()
    expect(sw.preview.value).toBeNull()
    expect(sw.previewRequest.value).toBeNull()

    // 非冻结期切周期：守卫放行并重置撤回上下文
    expect(sw.period.beforePeriodChange()).toBe(true)
    expect(sw.candidate.value).toBeNull()
    expect(sw.formReason.value).toBe('')
  })

  it('查询输入变化仅清错误态，不自动丢弃候选；非法输入查询被拦为本地错误', async () => {
    const { sw } = await setupToExecutablePreview()
    sw.candidateError.value = '旧错误'
    sw.onLookupInputChanged()
    expect(sw.candidateError.value).toBeNull()
    expect(sw.candidate.value).not.toBeNull()

    sw.lookupIdInput.value = '-5'
    await sw.lookupCandidate()
    expect(sw.candidateErrorCode.value).toBe('PERF_WITHDRAW_SELECTOR_INVALID')
    expect(sw.candidateError.value).toBe('请输入正整数的选择器后再查询')
    expect(mocks.getTarget).toHaveBeenCalledTimes(1)
  })
})
