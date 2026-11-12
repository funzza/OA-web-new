/**
 * T-0040 员工考评人替换幂等键保留重试语义差分单测
 * 覆盖：执行前生成幂等键、结果未知冻结保留 {staffId,from,to,body,key}
 * 原样同键重试、stale 冻结 reviewRequired + 重读快照、冻结期拒绝切周期、
 * 输入变化弃预览（旧 EmployeeReplace.vue :752-905 行为面）。
 */
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useEmployeeReplace } from '@/modules/performance-v2-hr/composables/useEmployeeReplace'
import type { EmployeeReplaceContext } from '@/modules/performance-v2-hr/composables/useEmployeeReplace'
import type {
  EmployeeEvaluatorSnapshot,
  ReplacePreview
} from '@/modules/performance-v2-hr/composables/employeeReplaceModel'

const apiMocks = vi.hoisted(() => ({
  executeEmployeeReplace: vi.fn(),
  getEmployeeEvaluators: vi.fn(),
  previewEmployeeReplace: vi.fn(),
  generateEmployeeReplaceIdempotencyKey: vi.fn()
}))

const messageMocks = vi.hoisted(() => ({
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  info: vi.fn()
}))

vi.mock('@/api/performance-v2-hr/employee-replace', () => apiMocks)
vi.mock('element-plus', () => ({ ElMessage: messageMocks }))

const SNAPSHOT: EmployeeEvaluatorSnapshot = {
  staffId: 101,
  form: { id: 1, version: 3, state: 'DRAFT' },
  evaluators: [
    {
      evaluatorId: 201,
      evaluatorName: '李考评',
      assignmentNo: 1,
      weight: 60,
      scoreCopyId: 9001,
      status: 'DRAFT',
      operable: true
    }
  ]
}

const PREVIEW: ReplacePreview = {
  executable: true,
  reasonCode: null,
  scope: null,
  sourceVersions: { formVersion: 3, assignmentVersion: 7 },
  inheritWeight: 60,
  affectedCount: 1,
  affectedSetHash: 'hash-1',
  affectedOpenItems: null,
  previewAuthority: { ref: 'auth-ref-1' },
  safePostStateSummary: null
}

const VALID_SNAPSHOT_ENVELOPE = {
  data: {
    staffId: 101,
    form: { id: 1, version: 4, state: 'DRAFT' },
    evaluators: SNAPSHOT.evaluators
  }
}

function setup(): EmployeeReplaceContext {
  const context = useEmployeeReplace({
    canReplace: true,
    hasValidPeriod: () => true,
    selectedPeriod: () => ({ periodType: 'MONTHLY', periodKey: '2026-09' })
  })
  context.selectedStaffId.value = 101
  context.selectedStaffName.value = '张三'
  context.snapshot.value = SNAPSHOT
  context.fromEvaluatorId.value = 201
  context.toEvaluatorId.value = 202
  context.toEvaluatorName.value = '王新'
  context.formReason.value = '组织调整'
  context.preview.value = PREVIEW
  context.executeModal.visible = true
  context.executeModal.confirmed = true
  return context
}

beforeEach(function () {
  vi.clearAllMocks()
  apiMocks.generateEmployeeReplaceIdempotencyKey.mockReturnValue('key-uuid-1')
})

describe('T-0040 幂等键保留重试语义', () => {
  it('执行前生成幂等键；结果未知冻结保留 body+key；重试原命令同键原样重放', async () => {
    // 传输失败（普通 Error，无数值 code）→ 结果未知
    apiMocks.executeEmployeeReplace.mockRejectedValueOnce(new Error('网络中断'))
    const context = setup()
    await context.confirmExecuteAction()

    expect(apiMocks.executeEmployeeReplace).toHaveBeenCalledTimes(1)
    expect(apiMocks.generateEmployeeReplaceIdempotencyKey).toHaveBeenCalledTimes(1)
    const firstCall = apiMocks.executeEmployeeReplace.mock.calls[0]
    expect(firstCall[0]).toBe(101)
    expect(firstCall[2]).toBe('key-uuid-1')
    expect(firstCall[1]).toMatchObject({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      fromEvaluatorId: 201,
      toEvaluatorId: 202,
      reason: '组织调整',
      expectedVersion: 3,
      expectedAssignmentVersion: 7,
      previewAuthority: { ref: 'auth-ref-1' }
    })

    // 冻结：unknownCommand 保留 {staffId,from,to,body,key}，模态不关闭；
    // body 经 ref 深层 reactive 代理读取，用深比较证明内容原样保留
    const frozen = context.unknownCommand.value
    expect(frozen).not.toBeNull()
    expect(frozen?.action).toBe('execute')
    expect(frozen?.staffId).toBe(101)
    expect(frozen?.fromEvaluatorId).toBe(201)
    expect(frozen?.toEvaluatorId).toBe(202)
    expect(frozen?.body).toStrictEqual(firstCall[1])
    expect(frozen?.key).toBe('key-uuid-1')
    expect(context.executeModal.visible).toBe(true)
    // 结果未知冻结期拒绝切周期（旧 beforePeriodChange :515-519）
    expect(context.beforePeriodChangeGuard()).toBe(false)

    // 重试原命令：同 staffId、同 body 内容、同 key，不再生成新键
    apiMocks.executeEmployeeReplace.mockResolvedValueOnce({ data: { committed: true } })
    apiMocks.getEmployeeEvaluators.mockResolvedValueOnce(VALID_SNAPSHOT_ENVELOPE)
    await context.retryUnknownCommand()

    expect(apiMocks.executeEmployeeReplace).toHaveBeenCalledTimes(2)
    const retryCall = apiMocks.executeEmployeeReplace.mock.calls[1]
    expect(retryCall[0]).toBe(101)
    expect(retryCall[1]).toStrictEqual(firstCall[1])
    expect(retryCall[2]).toBe('key-uuid-1')
    expect(apiMocks.generateEmployeeReplaceIdempotencyKey).toHaveBeenCalledTimes(1)
    expect(context.unknownCommand.value).toBeNull()
    expect(context.executeModal.visible).toBe(false)
    expect(messageMocks.success).toHaveBeenCalledWith('考评人已替换，新待办已生成')
  })

  it('stale（PERF_PREVIEW_EXPIRED）预览失败 → 冻结 reviewRequired、弃预览、重读快照', async () => {
    apiMocks.previewEmployeeReplace.mockRejectedValueOnce(
      Object.assign(new Error('预览已过期'), {
        code: -1,
        data: { reasonCode: 'PERF_PREVIEW_EXPIRED', details: [] }
      })
    )
    apiMocks.getEmployeeEvaluators.mockResolvedValueOnce(VALID_SNAPSHOT_ENVELOPE)
    const context = setup()
    context.preview.value = null
    await context.previewAction()

    expect(context.reviewRequired.value).toBe(true)
    expect(context.unknownCommand.value).toBeNull()
    expect(context.preview.value).toBeNull()
    expect(context.previewing.value).toBe(false)
    expect(apiMocks.getEmployeeEvaluators).toHaveBeenCalledTimes(1)
    expect(messageMocks.warning).toHaveBeenCalled()
    // 旧 :515-519：reviewRequired 本身不否决切周期（仅 unknownCommand/executing
    // 否决；切周期会 resetSnapshotAndReplace 解除核对冻结）——原语义承接。
    // 核对完成解冻：弃预览授权并要求重新预览
    context.acknowledgeReview()
    expect(context.reviewRequired.value).toBe(false)
    expect(context.preview.value).toBeNull()
    expect(messageMocks.info).toHaveBeenCalledWith('核对完成，请重新预览后再执行替换')
  })

  it('执行中冻结切周期；输入变化即弃预览授权', async () => {
    const context = setup()
    context.executing.value = true
    expect(context.beforePeriodChangeGuard()).toBe(false)
    context.executing.value = false

    context.onReasonInputChanged()
    expect(context.preview.value).toBeNull()
    context.preview.value = PREVIEW
    context.onFromChanged()
    expect(context.preview.value).toBeNull()
  })

  it('员工改名自动清快照与替换上下文（旧 watch :454-479）', async () => {
    const context = setup()
    context.staffQuery.value = '别的名字'
    await nextTick()
    expect(context.selectedStaffId.value).toBeNull()
    expect(context.selectedStaffName.value).toBe('')
    expect(context.snapshot.value).toBeNull()
    expect(context.fromEvaluatorId.value).toBeNull()
    expect(context.toEvaluatorId.value).toBeNull()
    expect(context.preview.value).toBeNull()
  })
})
