/**
 * T-0039 考核人异议处理写命令幂等状态机单测
 * 对照旧 ObjectionHandle.vue submitItemWrite/submitLateWrite/handleWriteRetry
 * （76d3468 基准，VUE:733-933，行为零改动）：未知结果保留同键重放、
 * OBJECTION_HANDLE_REFRESH 家族清命令刷新、其余失败清命令仅报错、
 * 保留期间严格同键同内容、序号守卫丢弃过期完成。
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import * as perfApi from '@/api/performance-v2-eval'
import {
  createObjectionWriteMachine,
  type ObjectionWritePageState
} from '@/modules/performance-v2-eval/composables/objectionHandleWrites'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

function preservedFailure(
  reasonCode: string
): Error & { code: number; data: { reasonCode: string } } {
  const error = new Error('业务失败：' + reasonCode) as Error & {
    code: number
    data: { reasonCode: string }
  }
  error.code = -1
  error.data = { reasonCode }
  return error
}

/**
 * 新 core 传输失败的真实 rejection 形状（instance.ts:206-211）：
 * BusinessError{code:status??-1, raw=response.data??axios 错误}——code 恒为
 * 数值、无 data 字段，reasonCode 只可能在 raw 上；网络断开时 raw 即 axios
 * 错误对象（无数值 code）→ 经 preservedResultOf 解包后判「未知结果」。
 */
function businessTransportFailure(reason: string): Error & { code: number; raw: unknown } {
  const error = new Error(reason) as Error & { code: number; raw: unknown }
  error.code = -1
  error.raw = new Error('timeout of 60000ms exceeded')
  return error
}

/** 新 core 业务失败的真实 rejection 形状（instance.ts:166）：raw=原始 Result。 */
function businessResultFailure(
  reasonCode: string,
  message: string
): Error & {
  code: number
  raw: unknown
} {
  const error = new Error(message) as Error & { code: number; raw: unknown }
  error.code = -1
  error.raw = { code: -1, message, data: { reasonCode, details: [] } }
  return error
}

function setupPage(): ObjectionWritePageState {
  return reactive({
    writeSubmitting: false,
    writeRequestSeq: 0,
    pendingWrite: null,
    outcome: null,
    itemsError: null,
    itemsDenied: false
  })
}

function setup(selected = PERIOD) {
  const page = setupPage()
  const refresh = vi.fn(() => Promise.resolve())
  const machine = createObjectionWriteMachine({
    page,
    refresh,
    selectedPeriod: () => ({ ...selected })
  })
  return { page, refresh, machine }
}

const HANDLE_ARGS = [3, 77, 11, PERIOD, 'MAINTAIN', '结论说明', null, 4] as const

beforeEach(() => {
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(perfApi, 'generateIdempotencyKey').mockReturnValue('KEY-1')
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('submitItemWrite：成功落定', () => {
  it('生成新键、清 pendingWrite、outcome 透传服务端事实并显式按捕获周期刷新', async () => {
    const { page, refresh, machine } = setup()
    const handleSpy = vi.spyOn(perfApi, 'handleMyObjectionItem').mockResolvedValue({
      itemId: 11,
      objectionId: 3,
      state: 'MAINTAINED',
      correction: { previous: { totalScore: 90 }, corrected: { totalScore: 90 } },
      waitingForOtherItems: false,
      finalConclusion: { objectionState: 'OBJECTION_MAINTAINED' }
    })
    const result = await machine.submitItemWrite(...HANDLE_ARGS)
    expect(result).toBe(true)
    expect(handleSpy).toHaveBeenCalledWith(3, 77, PERIOD, 'MAINTAIN', '结论说明', null, 4, 'KEY-1')
    expect(page.pendingWrite).toBeNull()
    expect(page.writeSubmitting).toBe(false)
    expect(page.outcome).toMatchObject({
      kind: 'handle',
      itemId: 11,
      title: '处理项已维持',
      detail: '全部维持：不生成新结果版本，重新开启员工确认窗口'
    })
    expect(refresh).toHaveBeenCalledWith(PERIOD)
  })

  it('waitingForOtherItems=true 时详情为「等待其他处理项」；刷新读到错误态时提示手动刷新', async () => {
    const { page, refresh, machine } = setup()
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockResolvedValue({
      itemId: 11,
      waitingForOtherItems: true,
      state: 'CORRECTED',
      finalConclusion: null
    })
    refresh.mockImplementation(() => {
      page.itemsError = '读取失败'
      return Promise.resolve()
    })
    await machine.submitItemWrite(3, 77, 11, PERIOD, 'CORRECT', '结论说明', null, 4)
    expect(page.outcome && page.outcome.detail).toBe('等待其他处理项')
    expect(page.outcome && page.outcome.title).toBe('处理项已更正')
    expect(ElMessage.warning).toHaveBeenCalledWith('异议处理项已提交，但刷新失败，请手动刷新查看')
  })

  it('刷新本身失败：writeSubmitting 复位并提示手动刷新，绝不宣称刷新成功', async () => {
    const { page, refresh, machine } = setup()
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockResolvedValue({
      itemId: 11,
      state: 'MAINTAINED'
    })
    refresh.mockRejectedValue(new Error('刷新网络错误'))
    await machine.submitItemWrite(...HANDLE_ARGS)
    expect(page.writeSubmitting).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('异议处理项已提交，但刷新失败，请手动刷新查看')
  })
})

describe('submitItemWrite：未知结果保留与同键重放', () => {
  it('unknown 传输失败保留命令与键、仅告警、不刷新', async () => {
    const { page, refresh, machine } = setup()
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValue(new Error('网络中断'))
    const result = await machine.submitItemWrite(...HANDLE_ARGS)
    expect(result).toBe(false)
    expect(page.pendingWrite).toMatchObject({ kind: 'handle', idempotencyKey: 'KEY-1', itemId: 11 })
    expect(page.writeSubmitting).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('请求结果未知，请使用相同请求重试')
    expect(refresh).not.toHaveBeenCalled()
  })

  it('保留期间仅接受完全同键同内容的重放；任何字段不一致直接拒绝', async () => {
    const { machine } = setup()
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValue(new Error('网络中断'))
    await machine.submitItemWrite(...HANDLE_ARGS)
    const handleSpy = vi
      .spyOn(perfApi, 'handleMyObjectionItem')
      .mockResolvedValue({ itemId: 11, state: 'MAINTAINED' })
    // 新键重放被拒绝（必须逐字复用原键）
    expect(
      await machine.submitItemWrite(3, 77, 11, PERIOD, 'MAINTAIN', '结论说明', null, 4, 'KEY-2')
    ).toBe(false)
    // 内容漂移被拒绝
    expect(
      await machine.submitItemWrite(3, 77, 11, PERIOD, 'MAINTAIN', '改了说明', null, 4, 'KEY-1')
    ).toBe(false)
    expect(
      await machine.submitItemWrite(3, 77, 11, PERIOD, 'CORRECT', '结论说明', null, 4, 'KEY-1')
    ).toBe(false)
    expect(
      await machine.submitItemWrite(
        3,
        77,
        11,
        { ...PERIOD, periodKey: '2026-10' },
        'MAINTAIN',
        '结论说明',
        null,
        4,
        'KEY-1'
      )
    ).toBe(false)
    expect(
      await machine.submitItemWrite(
        3,
        77,
        11,
        PERIOD,
        'MAINTAIN',
        '结论说明',
        { kpiItems: [{ key: 'a', score: 1 }], bonus: 0, deduction: 0, remark: null },
        4,
        'KEY-1'
      )
    ).toBe(false)
    expect(handleSpy).not.toHaveBeenCalled()
    // 完全一致的同键重放被接受，且仍用原键
    const replay = await machine.submitItemWrite(...HANDLE_ARGS, 'KEY-1')
    expect(replay).toBe(true)
    expect(handleSpy).toHaveBeenCalledWith(3, 77, PERIOD, 'MAINTAIN', '结论说明', null, 4, 'KEY-1')
  })

  it('更正内容的一致性按 sameCorrection 严格比较：键序不同即拒绝', async () => {
    const { machine } = setup()
    const correction = { kpiItems: [{ key: 'a', score: 5 }], bonus: 1, deduction: 0, remark: null }
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValueOnce(new Error('网络中断'))
    await machine.submitItemWrite(3, 77, 11, PERIOD, 'CORRECT', '结论说明', correction, 4)
    const handleSpy = vi.spyOn(perfApi, 'handleMyObjectionItem').mockResolvedValue({ itemId: 11 })
    // 键序不同的「同值」对象在逐字比较下不一致 → 拒绝重放且不发请求
    const reordered = { bonus: 1, deduction: 0, remark: null, kpiItems: [{ key: 'a', score: 5 }] }
    expect(
      await machine.submitItemWrite(3, 77, 11, PERIOD, 'CORRECT', '结论说明', reordered, 4, 'KEY-1')
    ).toBe(false)
    expect(handleSpy).not.toHaveBeenCalled()
    // 完全逐字一致（同键序同值）的同键重放被接受
    expect(
      await machine.submitItemWrite(
        3,
        77,
        11,
        PERIOD,
        'CORRECT',
        '结论说明',
        { kpiItems: [{ key: 'a', score: 5 }], bonus: 1, deduction: 0, remark: null },
        4,
        'KEY-1'
      )
    ).toBe(true)
    expect(handleSpy).toHaveBeenCalledTimes(1)
  })
})

describe('submitItemWrite：确定性失败分类', () => {
  it('OBJECTION_HANDLE_REFRESH 家族（如 PERF_STALE_VERSION）：清命令并按原周期刷新', async () => {
    const { page, refresh, machine } = setup()
    const handleSpy = vi
      .spyOn(perfApi, 'handleMyObjectionItem')
      .mockRejectedValue(preservedFailure('PERF_STALE_VERSION'))
    await machine.submitItemWrite(...HANDLE_ARGS)
    expect(page.pendingWrite).toBeNull()
    expect(page.writeSubmitting).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('业务失败：PERF_STALE_VERSION')
    expect(handleSpy).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledWith(PERIOD)
  })

  it('家族失败为 BusinessError{raw=Result}（新 core 真实形状）同样清命令并刷新', async () => {
    const { page, refresh, machine } = setup()
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValue(
      businessResultFailure('PERF_STALE_VERSION', '处理项版本已过期，请刷新后重试')
    )
    await machine.submitItemWrite(...HANDLE_ARGS)
    expect(page.pendingWrite).toBeNull()
    expect(page.writeSubmitting).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('处理项版本已过期，请刷新后重试')
    expect(refresh).toHaveBeenCalledWith(PERIOD)
  })

  it('传输失败为 BusinessError{raw=axios 错误}（无数值 code）判未知：保留 pendingWrite 可同键重放', async () => {
    const { page, refresh, machine } = setup()
    const handleSpy = vi
      .spyOn(perfApi, 'handleMyObjectionItem')
      .mockRejectedValue(businessTransportFailure('Network Error'))
    await machine.submitItemWrite(...HANDLE_ARGS)
    expect(page.writeSubmitting).toBe(false)
    expect(page.pendingWrite).toMatchObject({ idempotencyKey: 'KEY-1', itemId: 11 })
    expect(ElMessage.warning).toHaveBeenCalledWith('请求结果未知，请使用相同请求重试')
    expect(refresh).not.toHaveBeenCalled()
    // 未知结果场景兜底「按原请求重试」路径：同键重放成功（同一 spy 引用改写
    // 行为，避免二次 spyOn 重置调用计数）
    handleSpy.mockResolvedValue({ itemId: 11, state: 'MAINTAINED' })
    expect(await machine.handleWriteRetry()).toBe(true)
    expect(handleSpy).toHaveBeenCalledTimes(2)
  })

  it('成功应答 fail-closed 解析抛错：判未知结果，writeSubmitting 复位并保留同键重放（不卡死）', async () => {
    const { page, refresh, machine } = setup()
    // api 成功 resolve 但载荷畸形 → parseHandleResponseEnvelope 抛
    // code='PERF_INTERNAL_ERROR'（字符串）→ 旧 VUE:773-817 的 catch 链判定未知
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockResolvedValue(null as never)
    const result = await machine.submitItemWrite(...HANDLE_ARGS)
    expect(result).toBe(false)
    expect(page.writeSubmitting).toBe(false)
    expect(page.pendingWrite).toMatchObject({ idempotencyKey: 'KEY-1' })
    expect(ElMessage.warning).toHaveBeenCalledWith('请求结果未知，请使用相同请求重试')
    expect(refresh).not.toHaveBeenCalled()
    // 同键重放（载荷恢复正常）成功落定
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockResolvedValue({
      itemId: 11,
      state: 'MAINTAINED'
    })
    expect(await machine.submitItemWrite(...HANDLE_ARGS, 'KEY-1')).toBe(true)
  })

  it('家族覆盖 PERF_HARD_LOCKED 与 PERF_RESOLUTION_NOTE_REQUIRED', async () => {
    const { page, refresh, machine } = setup()
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValue(
      preservedFailure('PERF_HARD_LOCKED')
    )
    await machine.submitItemWrite(...HANDLE_ARGS)
    expect(page.pendingWrite).toBeNull()
    expect(refresh).toHaveBeenCalledTimes(1)
    vi.mocked(refresh).mockClear()
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValue(
      preservedFailure('PERF_RESOLUTION_NOTE_REQUIRED')
    )
    await machine.submitItemWrite(...HANDLE_ARGS)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('非家族业务失败：清命令仅报错、绝不刷新', async () => {
    const { page, refresh, machine } = setup()
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValue(
      preservedFailure('PERF_PUBLICATION_PAUSED')
    )
    await machine.submitItemWrite(...HANDLE_ARGS)
    expect(page.pendingWrite).toBeNull()
    expect(page.writeSubmitting).toBe(false)
    expect(ElMessage.error).toHaveBeenCalledWith('业务失败：PERF_PUBLICATION_PAUSED')
    expect(refresh).not.toHaveBeenCalled()
  })

  it('序号守卫：提交期间序号推进后，过期完成不触碰当前状态', async () => {
    const { page, refresh, machine } = setup()
    let resolveApi: (value: { itemId?: number; state?: string } | null) => void = () => {}
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveApi = resolve as (value: { itemId?: number; state?: string } | null) => void
        })
    )
    const settling = machine.submitItemWrite(...HANDLE_ARGS)
    expect(page.writeSubmitting).toBe(true)
    // 模拟一次周期切换把序号推走
    page.writeRequestSeq++
    resolveApi({ itemId: 11, state: 'MAINTAINED' })
    await settling
    expect(page.writeSubmitting).toBe(true)
    expect(page.outcome).toBeNull()
    expect(page.pendingWrite).not.toBeNull()
    expect(refresh).not.toHaveBeenCalled()
  })
})

describe('submitLateWrite：补录单键结算', () => {
  const LATE_ARGS = [3, PERIOD, 11, '线下处理说明', 4] as const

  it('成功：outcome 为 late 形态并显式按捕获周期刷新', async () => {
    const { page, refresh, machine } = setup()
    const lateSpy = vi.spyOn(perfApi, 'appendMyLateResolutionNote').mockResolvedValue({
      itemId: 11,
      objectionId: 3,
      itemVersion: 5,
      lateNoteByStaffId: 77,
      lateNotedAt: '2026-01-01'
    })
    const result = await machine.submitLateWrite(...LATE_ARGS)
    expect(result).toBe(true)
    expect(lateSpy).toHaveBeenCalledWith(3, PERIOD, 11, '线下处理说明', 4, 'KEY-1')
    expect(page.pendingWrite).toBeNull()
    expect(page.outcome).toMatchObject({
      kind: 'late',
      title: '线下处理说明已登记（不可变更）'
    })
    expect(refresh).toHaveBeenCalledWith(PERIOD)
  })

  it('unknown 失败保留命令；handle 形态的保留命令拒绝 late 重放', async () => {
    const { page, machine } = setup()
    vi.spyOn(perfApi, 'appendMyLateResolutionNote').mockRejectedValue(new Error('网络中断'))
    await machine.submitLateWrite(...LATE_ARGS)
    expect(page.pendingWrite).toMatchObject({ kind: 'late', idempotencyKey: 'KEY-1' })
    expect(ElMessage.warning).toHaveBeenCalledWith('请求结果未知，请使用相同请求重试')
    // 同键但 kind 不符（handle 内容）→ 拒绝
    expect(
      await machine.submitItemWrite(3, 77, 11, PERIOD, 'MAINTAIN', '线下处理说明', null, 4, 'KEY-1')
    ).toBe(false)
    // late 同键同内容重放 → 接受
    const lateSpy = vi
      .spyOn(perfApi, 'appendMyLateResolutionNote')
      .mockResolvedValue({ itemId: 11 })
    expect(await machine.submitLateWrite(...LATE_ARGS, 'KEY-1')).toBe(true)
    expect(lateSpy).toHaveBeenCalledWith(3, PERIOD, 11, '线下处理说明', 4, 'KEY-1')
  })

  it('家族失败（PERF_OBJECTION_NOT_OVERDUE）清命令并刷新', async () => {
    const { page, refresh, machine } = setup()
    vi.spyOn(perfApi, 'appendMyLateResolutionNote').mockRejectedValue(
      preservedFailure('PERF_OBJECTION_NOT_OVERDUE')
    )
    await machine.submitLateWrite(...LATE_ARGS)
    expect(page.pendingWrite).toBeNull()
    expect(refresh).toHaveBeenCalledWith(PERIOD)
  })

  it('周期缺失或保留期间内容不一致的重放直接拒绝、不发请求', async () => {
    const { page, machine } = setup()
    page.pendingWrite = {
      kind: 'late',
      objectionId: 3,
      itemId: 11,
      period: PERIOD,
      resolutionNote: '线下处理说明',
      expectedVersion: 4,
      idempotencyKey: 'KEY-1'
    }
    const lateSpy = vi.spyOn(perfApi, 'appendMyLateResolutionNote')
    // 周期身份不完整
    expect(
      await machine.submitLateWrite(
        3,
        { periodType: 'MONTHLY', periodKey: '' },
        11,
        '线下处理说明',
        4
      )
    ).toBe(false)
    // 内容漂移（说明不同、缺键）
    expect(await machine.submitLateWrite(3, PERIOD, 11, '别的说明', 4)).toBe(false)
    expect(lateSpy).not.toHaveBeenCalled()
  })
})

describe('handleWriteRetry 与 clearRetainedWrite', () => {
  it('周期未切：按原载荷原键重放 handle 命令', async () => {
    const { machine } = setup()
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValueOnce(new Error('网络中断'))
    await machine.submitItemWrite(...HANDLE_ARGS)
    const handleSpy = vi
      .spyOn(perfApi, 'handleMyObjectionItem')
      .mockResolvedValue({ itemId: 11, state: 'MAINTAINED' })
    expect(await machine.handleWriteRetry()).toBe(true)
    expect(handleSpy).toHaveBeenCalledWith(3, 77, PERIOD, 'MAINTAIN', '结论说明', null, 4, 'KEY-1')
  })

  it('周期已切：作废保留命令并告警，不发送任何请求', async () => {
    const { page, machine } = setup({ periodType: 'MONTHLY', periodKey: '2026-10' })
    const handleSpy = vi
      .spyOn(perfApi, 'handleMyObjectionItem')
      .mockRejectedValueOnce(new Error('网络中断'))
    await machine.submitItemWrite(...HANDLE_ARGS)
    expect(await machine.handleWriteRetry()).toBe(false)
    expect(page.pendingWrite).toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith('考核周期已切换，原请求已作废，请重新操作')
    // 仅第一次（被保留的）提交调用过 API，重试作废路径不发送请求
    expect(handleSpy).toHaveBeenCalledTimes(1)
  })

  it('无保留命令时重试直接拒绝；提交在途时放弃命令无效', async () => {
    const { page, machine } = setup()
    expect(await machine.handleWriteRetry()).toBe(false)
    page.pendingWrite = {
      kind: 'late',
      objectionId: 3,
      itemId: 11,
      period: PERIOD,
      resolutionNote: 'x',
      expectedVersion: 4,
      idempotencyKey: 'KEY-1'
    }
    page.writeSubmitting = true
    machine.clearRetainedWrite()
    expect(page.pendingWrite).not.toBeNull()
    page.writeSubmitting = false
    machine.clearRetainedWrite()
    expect(page.pendingWrite).toBeNull()
  })
})
