/**
 * T-0039 确认/异议命令生命周期单测
 *
 * 重点（旧 PersonalResult.vue:873-1252，只读参照 76d3468 基准）：
 * - 命令坐标 = resultId + expectedVersion（resultRowVersion），从同一显示行构造；
 * - 一条逻辑命令一枚 Idempotency-Key；unknown 传输结果保留原命令原键重放；
 * - PERF_CONCURRENT_UPDATE 仅允许一次 same-key 重放后作废；
 * - 确定性拒绝清除保留命令；保留命令在途时主提交路径关闭；
 * - 写成功刷新显式携带命令捕获的原周期；刷新失败不误判为写失败；
 * - 异议保留命令匹配 reason/evaluatorIds（顺序敏感）。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as perfApi from '@/api/performance-v2-eval'
import { usePersonalResultCommands } from '@/modules/performance-v2-eval/composables/usePersonalResultCommands'
import type { PersonalResultCommandContext } from '@/modules/performance-v2-eval/composables/personalResultCommandShared'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-10' }

/** 构造保留失败 Result 形状 */
function failedResult(reasonCode: string): {
  code: number
  message: string
  data: { reasonCode: string }
} {
  return { code: -1, message: 'backend message', data: { reasonCode } }
}

function publishedRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    resultId: 12,
    status: 'PUBLISHED_PENDING_CONFIRMATION',
    published: true,
    resultVersion: 99,
    resultRowVersion: 7,
    actions: { canConfirm: true, canObject: true, deadline: '2026-11-05T18:00:00' },
    confirmation: { confirmationId: 55, roundNo: 1, status: 'PUBLISHED_PENDING_CONFIRMATION' },
    ...overrides
  }
}

function setup(
  options: {
    published?: Record<string, unknown> | null
    selected?: { periodType: string | null; periodKey: string | null }
    loadResult?: (
      periodOverride?: { periodType: string; periodKey: string } | null
    ) => Promise<unknown>
  } = {}
) {
  const published = options.published === undefined ? publishedRow() : options.published
  // 直接引用调用方传入的周期对象（不复制），供测试中途切换周期
  const selected = options.selected ? options.selected : { ...PERIOD }
  const loadResult = options.loadResult || vi.fn(() => Promise.resolve())
  const context: PersonalResultCommandContext = {
    published: () => published as never,
    confirmation: () => {
      const row = published as {
        confirmation?: { confirmationId?: unknown; roundNo?: unknown; status?: unknown } | null
      }
      return row && row.confirmation ? (row.confirmation as never) : null
    },
    canOfferConfirm: () => true,
    canOfferObjection: () => true,
    hasValidPeriod: () => Boolean(selected.periodType && selected.periodKey),
    getPeriodParams: () => ({ ...selected }),
    selectedPeriod: () => ({ ...selected }),
    loadResult: loadResult as never,
    resultRefreshFailed: () => false
  }
  const commands = usePersonalResultCommands(context)
  return { commands, loadResult }
}

/** 让确认链通过弹窗与周期复核（默认确认继续） */
async function clickConfirmThroughDialog(
  commands: ReturnType<typeof usePersonalResultCommands>
): Promise<void> {
  await commands.handleConfirmClick()
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  vi.spyOn(perfApi, 'generateIdempotencyKey').mockReturnValue('key-minted-1')
})

describe('确认命令：坐标与成功路径', () => {
  it('点击确认 → 弹窗 → confirmMyResult(resultId, period, resultRowVersion, key)', async () => {
    const confirmSpy = vi.spyOn(perfApi, 'confirmMyResult').mockResolvedValue({} as never)
    const { commands, loadResult } = setup()
    await clickConfirmThroughDialog(commands)
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '请确认您已查看本期个人考核结果。确认后本轮确认不可撤回，是否继续？',
      '确认考核结果',
      { type: 'warning', confirmButtonText: '确认已查看', cancelButtonText: '取消' }
    )
    expect(confirmSpy).toHaveBeenCalledWith(12, PERIOD, 7, 'key-minted-1')
    // 成功后清空保留命令并以捕获周期刷新
    expect(commands.pendingConfirmCommand.value).toBeNull()
    expect(loadResult).toHaveBeenCalledWith(PERIOD)
    expect(ElMessage.success).toHaveBeenCalledWith('考核结果已确认')
  })

  it('写成功但刷新失败 → 专用 warning，不误判为写失败', async () => {
    vi.spyOn(perfApi, 'confirmMyResult').mockResolvedValue({} as never)
    const { commands } = setup({
      loadResult: () => Promise.reject(new Error('刷新失败'))
    })
    await clickConfirmThroughDialog(commands)
    expect(ElMessage.warning).toHaveBeenCalledWith('考核结果已确认，但刷新失败，请手动刷新查看')
    expect(commands.confirmSubmitting.value).toBe(false)
  })

  it('published 行缺坐标 fail-closed：报中文错、不发请求', async () => {
    const confirmSpy = vi.spyOn(perfApi, 'confirmMyResult').mockResolvedValue({} as never)
    const { commands } = setup({ published: publishedRow({ resultRowVersion: null }) })
    await commands.handleConfirmClick()
    expect(ElMessage.error).toHaveBeenCalledWith('考核结果已变化，请刷新后再确认')
    expect(confirmSpy).not.toHaveBeenCalled()
  })
})

describe('确认命令：unknown 保留 + 同键重放', () => {
  it('unknown 传输失败保留命令；重试携带原载荷原键', async () => {
    const confirmSpy = vi
      .spyOn(perfApi, 'confirmMyResult')
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({} as never)
    const { commands, loadResult } = setup()
    await clickConfirmThroughDialog(commands)
    expect(commands.pendingConfirmCommand.value).not.toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith('请求结果未知，请使用相同请求重试')
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    // 成功路径被 unknown 阻断：无刷新、无成功消息
    expect(loadResult).not.toHaveBeenCalled()

    await commands.handleConfirmRetry()
    expect(confirmSpy).toHaveBeenCalledTimes(2)
    expect(confirmSpy).toHaveBeenLastCalledWith(12, PERIOD, 7, 'key-minted-1')
    // 重放成功后命令清除
    expect(commands.pendingConfirmCommand.value).toBeNull()
  })

  it('保留命令在途时主提交路径关闭：handleConfirmClick 不动作、错键 submit 被拒', async () => {
    vi.spyOn(perfApi, 'confirmMyResult').mockRejectedValue(new Error('network down'))
    const confirmSpy = perfApi.confirmMyResult as ReturnType<typeof vi.fn>
    const { commands } = setup()
    await clickConfirmThroughDialog(commands)
    expect(commands.pendingConfirmCommand.value).not.toBeNull()
    const calls = confirmSpy.mock.calls.length

    // 主路径关闭：点击不弹窗不发包
    await commands.handleConfirmClick()
    expect(ElMessageBox.confirm).toHaveBeenCalledTimes(1)
    expect(confirmSpy.mock.calls.length).toBe(calls)

    // 错键直提交被拒（命令坐标校验）
    await commands.submitPersonalResultConfirm(12, PERIOD, 7, 'another-key')
    expect(confirmSpy.mock.calls.length).toBe(calls)
  })

  it('PERF_CONCURRENT_UPDATE：保留并刷新一次；唯一一次同键重放后再冲突即作废', async () => {
    vi.spyOn(perfApi, 'confirmMyResult').mockResolvedValue({} as never)
    const first = setup()
    // 第一次提交即并发冲突（非重放状态）→ 保留 + 刷新
    const confirmSpy = perfApi.confirmMyResult as ReturnType<typeof vi.fn>
    confirmSpy.mockRejectedValueOnce(failedResult('PERF_CONCURRENT_UPDATE'))
    await first.commands.handleConfirmClick()
    expect(first.commands.pendingConfirmCommand.value).not.toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith('考核结果已被更新，请刷新后重试')
    expect(first.loadResult).toHaveBeenCalledWith(PERIOD)

    // 同键重放再冲突 → 清除 + 专用文案 + 再刷新
    confirmSpy.mockRejectedValueOnce(failedResult('PERF_CONCURRENT_UPDATE'))
    await first.commands.handleConfirmRetry()
    expect(first.commands.pendingConfirmCommand.value).toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith('确认请求仍未完成，请刷新后重新确认')
    expect(first.loadResult).toHaveBeenCalledTimes(2)
  })

  it('确定性拒绝（CONFIRM_DEADLINE）清除保留命令并刷新', async () => {
    vi.spyOn(perfApi, 'confirmMyResult').mockResolvedValue({} as never)
    const confirmSpy = perfApi.confirmMyResult as ReturnType<typeof vi.fn>
    confirmSpy.mockRejectedValueOnce(failedResult('PERF_CONFIRM_DEADLINE'))
    const { commands, loadResult } = setup()
    await commands.handleConfirmClick()
    expect(commands.pendingConfirmCommand.value).toBeNull()
    // 刷新族码走 warning + 页面映射文案（旧 PersonalResult.vue:1027-1029）
    expect(ElMessage.warning).toHaveBeenCalledWith('已超过本轮确认截止时间，无法确认')
    expect(loadResult).toHaveBeenCalledWith(PERIOD)
  })

  it('重试前周期不一致 → 作废保留命令且不发包；放弃路径同款清理', async () => {
    vi.spyOn(perfApi, 'confirmMyResult').mockRejectedValue(new Error('network down'))
    const confirmSpy = perfApi.confirmMyResult as ReturnType<typeof vi.fn>
    const selected = { ...PERIOD }
    const { commands, loadResult } = setup({ selected })
    await clickConfirmThroughDialog(commands)
    const calls = confirmSpy.mock.calls.length

    // 保留命令在途，然后用户切换了周期
    selected.periodKey = '2026-11'
    await commands.handleConfirmRetry()
    expect(commands.pendingConfirmCommand.value).toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith('考核周期已切换，原确认请求已作废，请重新确认')
    expect(confirmSpy.mock.calls.length).toBe(calls)

    // 切回原周期另起一条 unknown 保留命令验证放弃路径
    selected.periodKey = '2026-10'
    await clickConfirmThroughDialog(commands)
    expect(commands.pendingConfirmCommand.value).not.toBeNull()
    await commands.abandonConfirmCommand()
    expect(commands.pendingConfirmCommand.value).toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith(
      '已放弃该确认请求。若结果已被确认，刷新后即可看到最新状态'
    )
    expect(loadResult).toHaveBeenCalled()
  })

  it('弹窗期间周期被切换 → 点击作废不发包', async () => {
    const confirmSpy = vi.spyOn(perfApi, 'confirmMyResult').mockResolvedValue({} as never)
    const selected = { ...PERIOD }
    const context: PersonalResultCommandContext = {
      published: () => publishedRow() as never,
      confirmation: () => ({ confirmationId: 55, roundNo: 1 }) as never,
      canOfferConfirm: () => true,
      canOfferObjection: () => true,
      hasValidPeriod: () => true,
      getPeriodParams: () => ({ ...selected }),
      selectedPeriod: () => ({ ...selected }),
      loadResult: () => Promise.resolve(),
      resultRefreshFailed: () => false
    }
    const commands = usePersonalResultCommands(context)
    const pending = commands.handleConfirmClick()
    // 弹窗在途时切换周期
    selected.periodKey = '2026-11'
    await pending
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('考核周期已切换，请重新确认')
  })
})

describe('异议命令：坐标、保留与重放', () => {
  function clickObjection(
    commands: ReturnType<typeof usePersonalResultCommands>,
    reason = '对评分有异议',
    evaluatorIds = [3, 4]
  ): Promise<unknown> {
    commands.objectionReason.value = reason
    commands.objectionEvaluatorIds.value = evaluatorIds
    return commands.handleObjectionClick()
  }

  it('缺原因/缺考核人的前端校验顺序与文案', async () => {
    const submitSpy = vi.spyOn(perfApi, 'submitMyObjection').mockResolvedValue({} as never)
    const { commands } = setup()
    await clickObjection(commands, '   ', [3])
    expect(ElMessage.error).toHaveBeenCalledWith('请填写异议原因后再提交')
    await clickObjection(commands, '理由', [])
    expect(ElMessage.error).toHaveBeenCalledWith('请至少选择一名本期考核人')
    expect(submitSpy).not.toHaveBeenCalled()
  })

  it('提交成功：body 坐标来自同显示行、原周期刷新、成功文案', async () => {
    const submitSpy = vi.spyOn(perfApi, 'submitMyObjection').mockResolvedValue({} as never)
    const { commands, loadResult } = setup()
    await clickObjection(commands)
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '提交后本期考核结果进入异议处理中，原确认倒计时暂停，是否继续？',
      '提出异议',
      { type: 'warning', confirmButtonText: '提交异议', cancelButtonText: '取消' }
    )
    expect(submitSpy).toHaveBeenCalledWith(12, PERIOD, '对评分有异议', [3, 4], 7, 'key-minted-1')
    expect(commands.pendingObjectionCommand.value).toBeNull()
    expect(loadResult).toHaveBeenCalledWith(PERIOD)
    expect(ElMessage.success).toHaveBeenCalledWith('异议已提交，等待考核人处理')
  })

  it('unknown 传输失败保留命令；重试要求同 reason/evaluatorIds（顺序敏感）', async () => {
    const submitSpy = vi
      .spyOn(perfApi, 'submitMyObjection')
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({} as never)
    const { commands } = setup()
    await clickObjection(commands)
    expect(commands.pendingObjectionCommand.value).not.toBeNull()

    // 错载荷（换 evaluatorIds 顺序）的直提交被拒
    await commands.submitPersonalResultObjection(
      12,
      PERIOD,
      '对评分有异议',
      [4, 3],
      7,
      'key-minted-1'
    )
    expect(submitSpy).toHaveBeenCalledTimes(1)

    await commands.handleObjectionRetry()
    expect(submitSpy).toHaveBeenCalledTimes(2)
    expect(submitSpy).toHaveBeenLastCalledWith(
      12,
      PERIOD,
      '对评分有异议',
      [3, 4],
      7,
      'key-minted-1'
    )
    expect(commands.pendingObjectionCommand.value).toBeNull()
  })

  it('PERF_OBJECTION_DEADLINE：清除 + 专用文案 + 原周期刷新', async () => {
    vi.spyOn(perfApi, 'submitMyObjection').mockResolvedValue({} as never)
    const submitSpy = perfApi.submitMyObjection as ReturnType<typeof vi.fn>
    submitSpy.mockRejectedValueOnce(failedResult('PERF_OBJECTION_DEADLINE'))
    const { commands, loadResult } = setup()
    await clickObjection(commands)
    expect(commands.pendingObjectionCommand.value).toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith(
      '异议窗口已结束或已在处理中，请刷新查看本人异议进度'
    )
    expect(loadResult).toHaveBeenCalledWith(PERIOD)
  })

  it('PERF_CONCURRENT_UPDATE 同款单次重放语义', async () => {
    vi.spyOn(perfApi, 'submitMyObjection').mockResolvedValue({} as never)
    const submitSpy = perfApi.submitMyObjection as ReturnType<typeof vi.fn>
    const { commands } = setup()
    submitSpy.mockRejectedValueOnce(failedResult('PERF_CONCURRENT_UPDATE'))
    await clickObjection(commands)
    expect(commands.pendingObjectionCommand.value).not.toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith('考核结果已被更新，请刷新后重试')

    submitSpy.mockRejectedValueOnce(failedResult('PERF_CONCURRENT_UPDATE'))
    await commands.handleObjectionRetry()
    expect(commands.pendingObjectionCommand.value).toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith('异议请求仍未完成，请刷新后重新提交')
  })

  it('表单禁用与主路径关闭：保留命令在途时不可打开表单、点击不动作', async () => {
    vi.spyOn(perfApi, 'submitMyObjection').mockRejectedValue(new Error('network down'))
    const submitSpy = perfApi.submitMyObjection as ReturnType<typeof vi.fn>
    const { commands } = setup()
    await clickObjection(commands)
    const calls = submitSpy.mock.calls.length

    commands.openObjectionForm()
    expect(commands.objectionFormOpen.value).toBe(false)
    await clickObjection(commands)
    expect(ElMessageBox.confirm).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls.length).toBe(calls)
    expect(commands.objectionInputDisabled()).toBe(true)

    await commands.abandonObjectionCommand()
    expect(commands.pendingObjectionCommand.value).toBeNull()
    expect(commands.objectionInputDisabled()).toBe(false)
  })
})

describe('周期切换重置与在途 veto', () => {
  it('resetCommandSurface 清空命令/表单面', () => {
    vi.spyOn(perfApi, 'submitMyObjection').mockRejectedValue(new Error('network down'))
    const { commands } = setup()
    commands.objectionReason.value = '理由'
    commands.objectionEvaluatorIds.value = [3]
    commands.openObjectionForm()
    expect(commands.objectionFormOpen.value).toBe(true)
    commands.resetCommandSurface()
    expect(commands.objectionFormOpen.value).toBe(false)
    expect(commands.objectionReason.value).toBe('')
    expect(commands.objectionEvaluatorIds.value).toEqual([])
    expect(commands.pendingConfirmCommand.value).toBeNull()
    expect(commands.pendingObjectionCommand.value).toBeNull()
  })
})
