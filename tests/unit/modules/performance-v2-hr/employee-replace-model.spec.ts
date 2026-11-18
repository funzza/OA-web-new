/**
 * T-0040 员工考评人替换 model 纯函数 + api 层差分单测
 * 覆盖：commandDraft 组装与 reason 非空校验、乐观锁字段映射
 * （formVersion/assignmentVersion）、stale 5 reason 判定、
 * api 层 Idempotency-Key 注入与新旧 HTTP 层 Result 形状适配。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

// mock 统一 http 层：仅验证 api 层契约（路径/请求头/body/Result 形状适配）
vi.mock('@/core/http', () => {
  class BusinessError extends Error {
    constructor(
      public readonly code: number,
      message: string,
      public readonly raw: unknown
    ) {
      super(message)
      this.name = 'BusinessError'
    }
  }
  return { http: { request: vi.fn() }, BusinessError }
})
import {
  buildExecuteBody,
  buildPreviewBody,
  canExecuteNow,
  isReplaceStaleError,
  parsePreviewEnvelope,
  parseSnapshotEnvelope,
  previewRequestMatchesPage
} from '@/modules/performance-v2-hr/composables/employeeReplaceModel'
import {
  executeEmployeeReplace,
  previewEmployeeReplace
} from '@/api/performance-v2-hr/employee-replace'
import { http, BusinessError } from '@/core/http'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

/** 可执行预览（含双版本与授权） */
const EXECUTABLE_PREVIEW = {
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

describe('T-0040 buildPreviewBody：commandDraft 组装与校验', () => {
  it('恰为 {commandDraft:{period,fromEvaluatorId,toEvaluatorId,reason}}，reason 去两端空白', () => {
    const body = buildPreviewBody(PERIOD, 201, 202, '  组织调整  ')
    expect(body).toEqual({
      commandDraft: {
        period: { periodType: 'MONTHLY', periodKey: '2026-09' },
        fromEvaluatorId: 201,
        toEvaluatorId: 202,
        reason: '组织调整'
      }
    })
    expect(Object.keys(body)).toEqual(['commandDraft'])
  })

  it('reason 空/全空白 → PERF_REASON_REQUIRED（前端非空校验原样承接）', () => {
    for (const reason of ['', '   ', null, undefined]) {
      try {
        buildPreviewBody(PERIOD, 201, 202, reason)
        expect.unreachable('reason=' + String(reason) + ' 应被拒绝')
      } catch (error) {
        expect((error as { code: string }).code).toBe('PERF_REASON_REQUIRED')
        expect((error as Error).message).toBe('请填写替换原因')
      }
    }
  })

  it('from==to → PERF_CONFIG_CONFLICT；周期缺失 → PERF_PERIOD_REQUIRED', () => {
    try {
      buildPreviewBody(PERIOD, 201, 201, '原因')
      expect.unreachable('from==to 应被拒绝')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_CONFIG_CONFLICT')
    }
    try {
      buildPreviewBody(null, 201, 202, '原因')
      expect.unreachable('缺周期应被拒绝')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_PERIOD_REQUIRED')
    }
  })

  it('from/to 非正整数 → PERF_EVALUATOR_PERMISSION_INVALID', () => {
    for (const id of [0, -1, 1.5, null, undefined]) {
      try {
        buildPreviewBody(PERIOD, id, 202, '原因')
        expect.unreachable('fromEvaluatorId=' + String(id) + ' 应被拒绝')
      } catch (error) {
        expect((error as { code: string }).code).toBe('PERF_EVALUATOR_PERMISSION_INVALID')
      }
    }
    try {
      buildPreviewBody(PERIOD, 201, 0, '原因')
      expect.unreachable('toEvaluatorId=0 应被拒绝')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_EVALUATOR_PERMISSION_INVALID')
    }
  })
})

describe('T-0040 buildExecuteBody：乐观锁字段映射', () => {
  it('expectedVersion=formVersion、expectedAssignmentVersion=assignmentVersion、附 previewAuthority.ref', () => {
    const body = buildExecuteBody(PERIOD, 201, 202, '组织调整', EXECUTABLE_PREVIEW)
    expect(body.expectedVersion).toBe(3)
    expect(body.expectedAssignmentVersion).toBe(7)
    expect(body.previewAuthority).toEqual({ ref: 'auth-ref-1' })
    expect(body.fromEvaluatorId).toBe(201)
    expect(body.toEvaluatorId).toBe(202)
    expect(body.reason).toBe('组织调整')
    expect(body.period).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
  })

  it('预览不可执行 → PERF_CONFIG_STATE_INVALID', () => {
    try {
      buildExecuteBody(PERIOD, 201, 202, '原因', { ...EXECUTABLE_PREVIEW, executable: false })
      expect.unreachable('不可执行预览应被拒绝')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_CONFIG_STATE_INVALID')
    }
  })

  it('缺预览授权 → PERF_PREVIEW_STALE；缺版本 → PERF_EXPECTED_VERSION_REQUIRED', () => {
    try {
      buildExecuteBody(PERIOD, 201, 202, '原因', { ...EXECUTABLE_PREVIEW, previewAuthority: null })
      expect.unreachable('缺授权应被拒绝')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_PREVIEW_STALE')
    }
    try {
      buildExecuteBody(PERIOD, 201, 202, '原因', {
        ...EXECUTABLE_PREVIEW,
        sourceVersions: { formVersion: -1, assignmentVersion: 7 }
      })
      expect.unreachable('负 formVersion 应被拒绝')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_EXPECTED_VERSION_REQUIRED')
    }
  })

  it('canExecuteNow 要求 executable+授权+双版本齐备', () => {
    const snapshot = { evaluators: [{ evaluatorId: 201 }] }
    expect(canExecuteNow(snapshot, true, PERIOD, false, 201, 202, '原因', EXECUTABLE_PREVIEW)).toBe(
      true
    )
    expect(
      canExecuteNow(snapshot, true, PERIOD, false, 201, 202, '原因', {
        ...EXECUTABLE_PREVIEW,
        executable: false
      })
    ).toBe(false)
    expect(canExecuteNow(snapshot, true, PERIOD, false, 201, 202, '原因', null)).toBe(false)
  })
})

describe('T-0040 isReplaceStaleError：恰 5 项 reason 触发冻结', () => {
  const STALE_REASONS = [
    'PERF_STALE_VERSION',
    'PERF_CONCURRENT_UPDATE',
    'PERF_PREVIEW_STALE',
    'PERF_PREVIEW_EXPIRED',
    'PERF_HARD_LOCKED'
  ]
  it.each(STALE_REASONS)('%s → true', (reason) => {
    const error = Object.assign(new Error('失败'), {
      code: -1,
      data: { reasonCode: reason, details: [] }
    })
    expect(isReplaceStaleError(error)).toBe(true)
  })

  it('非 stale reason（含部门替换特有的 PERF_FINAL_STAGE_REQUIRED）、无 reason、传输失败 → false', () => {
    const make = (reasonCode?: string) =>
      reasonCode == null
        ? new Error('网络异常')
        : Object.assign(new Error('失败'), { code: -1, data: { reasonCode, details: [] } })
    expect(isReplaceStaleError(make('PERF_FINAL_STAGE_REQUIRED'))).toBe(false)
    expect(isReplaceStaleError(make('PERF_PERIOD_FROZEN'))).toBe(false)
    expect(isReplaceStaleError(make())).toBe(false)
    expect(isReplaceStaleError(null)).toBe(false)
  })
})

describe('T-0040 解析与绑定', () => {
  it('parsePreviewEnvelope：executable=true 强校验 sourceVersions 与 previewAuthority', () => {
    const parsed = parsePreviewEnvelope({ data: { ...EXECUTABLE_PREVIEW } })
    expect(parsed.executable).toBe(true)
    expect(parsed.sourceVersions).toEqual({ formVersion: 3, assignmentVersion: 7 })
    try {
      parsePreviewEnvelope({ data: { executable: true, sourceVersions: null } })
      expect.unreachable('缺 sourceVersions 应被拒绝')
    } catch (error) {
      expect((error as Error).message).toBe('替换预览缺少有效的 sourceVersions')
    }
  })

  it('parseSnapshotEnvelope：staffId/form/evaluators 齐全才通过', () => {
    const snapshot = parseSnapshotEnvelope({
      data: {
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
    })
    expect(snapshot.evaluators[0]).toEqual({
      evaluatorId: 201,
      evaluatorName: '李考评',
      assignmentNo: 1,
      weight: 60,
      scoreCopyId: 9001,
      status: 'DRAFT',
      operable: true
    })
    try {
      parseSnapshotEnvelope({ data: { staffId: 0, form: {}, evaluators: [] } })
      expect.unreachable('非法 staffId 应被拒绝')
    } catch (error) {
      expect((error as Error).message).toBe('员工考评人信息缺少有效的 staffId')
    }

    const withEmptyStrings = parseSnapshotEnvelope({
      data: {
        staffId: 101,
        form: { id: '', version: '', state: '' },
        evaluators: [
          {
            evaluatorId: 201,
            evaluatorName: '',
            assignmentNo: 1,
            weight: '',
            scoreCopyId: 9001,
            status: '',
            operable: false
          }
        ]
      }
    })
    expect(withEmptyStrings.form).toEqual({ id: null, version: null, state: null })
    expect(withEmptyStrings.evaluators[0].weight).toBeNull()
    expect(withEmptyStrings.evaluators[0].status).toBeNull()
    expect(withEmptyStrings.evaluators[0].assignmentNo).toBe(1)

    const previewWithEmptyStrings = parsePreviewEnvelope({
      data: {
        ...EXECUTABLE_PREVIEW,
        inheritWeight: '',
        affectedCount: ''
      }
    })
    expect(previewWithEmptyStrings.inheritWeight).toBeNull()
    expect(previewWithEmptyStrings.affectedCount).toBeNull()
  })

  it('previewRequestMatchesPage：period/staffId/from/to/reason 任一变化即过期', () => {
    const body = buildPreviewBody(PERIOD, 201, 202, '组织调整')
    const ctx = {
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      staffId: 101,
      fromEvaluatorId: 201,
      toEvaluatorId: 202,
      commandDraft: body.commandDraft
    }
    expect(previewRequestMatchesPage(ctx, PERIOD, 101, 201, 202, '组织调整')).toBe(true)
    expect(previewRequestMatchesPage(ctx, PERIOD, 101, 201, 202, '换了原因')).toBe(false)
    expect(previewRequestMatchesPage(ctx, PERIOD, 999, 201, 202, '组织调整')).toBe(false)
    expect(
      previewRequestMatchesPage(
        ctx,
        { periodType: 'QUARTERLY', periodKey: '2026-Q3' },
        101,
        201,
        202,
        '组织调整'
      )
    ).toBe(false)
  })
})

describe('T-0040 api 层：Idempotency-Key 注入与 Result 形状适配', () => {
  const requestMock = vi.mocked(http.request)

  beforeEach(() => {
    requestMock.mockReset()
  })

  it('executeEmployeeReplace 以请求头携带调用方的 Idempotency-Key', async () => {
    requestMock.mockResolvedValue({ committed: true })
    await executeEmployeeReplace(
      101,
      buildExecuteBody(PERIOD, 201, 202, '原因', EXECUTABLE_PREVIEW),
      'key-abc'
    )
    expect(requestMock).toHaveBeenCalledTimes(1)
    const config = requestMock.mock.calls[0][0]
    expect(config.method).toBe('POST')
    expect(config.url).toBe('/performance/appraisal/v2/employee-configs/101/evaluators/replace')
    expect(config.headers).toEqual({ 'Idempotency-Key': 'key-abc' })
    expect(config.showError).toBe(false)
    expect(config.preserveResultError).toBe(true)
  })

  it('previewEmployeeReplace 不携带 Idempotency-Key，body 恰 {commandDraft}', async () => {
    requestMock.mockResolvedValue({})
    await previewEmployeeReplace(101, buildPreviewBody(PERIOD, 201, 202, '原因').commandDraft)
    const config = requestMock.mock.calls[0][0]
    expect(config.url).toBe(
      '/performance/appraisal/v2/employee-configs/101/evaluators/replace/preview'
    )
    expect(config.headers).toBeUndefined()
    expect(config.data).toEqual({
      commandDraft: {
        period: { periodType: 'MONTHLY', periodKey: '2026-09' },
        fromEvaluatorId: 201,
        toEvaluatorId: 202,
        reason: '原因'
      }
    })
  })

  it('成功 resolve {data} 信封（旧 resolve 完整 Result 的 data 通道）', async () => {
    requestMock.mockResolvedValue({ items: [], serverDefault: null })
    const envelope = await previewEmployeeReplace(
      101,
      buildPreviewBody(PERIOD, 201, 202, '原因').commandDraft
    )
    expect(envelope).toEqual({ data: { items: [], serverDefault: null } })
  })

  it('业务失败 Result 还原为可读 code/data 形状；传输失败还原为未知结果 Error', async () => {
    const failedResult = {
      code: -1,
      message: '版本已过期',
      data: { reasonCode: 'PERF_PREVIEW_STALE', details: [] }
    }
    requestMock.mockRejectedValue(new BusinessError(-1, '版本已过期', failedResult))
    const rejection = await executeEmployeeReplace(
      101,
      buildExecuteBody(PERIOD, 201, 202, '原因', EXECUTABLE_PREVIEW),
      'key-abc'
    ).catch((error: unknown) => error)
    expect((rejection as { code: unknown }).code).toBe(-1)
    expect((rejection as { data?: { reasonCode?: string } }).data?.reasonCode).toBe(
      'PERF_PREVIEW_STALE'
    )
    expect((rejection as Error).message).toBe('版本已过期')
    expect(isReplaceStaleError(rejection)).toBe(true)

    requestMock.mockRejectedValue(new BusinessError(-1, '网络请求异常！', new Error('network')))
    const transportRejection = await executeEmployeeReplace(
      101,
      buildExecuteBody(PERIOD, 201, 202, '原因', EXECUTABLE_PREVIEW),
      'key-abc'
    ).catch((error: unknown) => error)
    expect(typeof (transportRejection as { code?: unknown }).code).toBe('undefined')
    expect((transportRejection as Error).message).toBe('网络请求异常！')
    // 无数值 code → 结果未知（页面冻结原命令同键重试）
  })
})
