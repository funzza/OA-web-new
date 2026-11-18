/**
 * T-0040 汇总导出失败文案与 blockers 渲染差分单测
 * 对照旧 src/views/performance/v2/summary/summaryExportModel.js:27-57,139-156
 * 与旧 Summary.vue:736-783 交付/失败面。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pageErrorText } from '@/modules/performance-shared/resultReasons'
import {
  blockerLinesOf,
  EXPORT_BLOCKER_LABELS,
  EXPORT_ERROR_TEXTS,
  EXPORT_UNREACHABLE_MESSAGE
} from '@/modules/performance-v2-hr/composables/summaryExportModel'

vi.mock('@/api/performance-v2-hr/summary', () => ({
  exportSummaries: vi.fn()
}))

import { exportSummaries } from '@/api/performance-v2-hr/summary'
import type { SummaryExportDelivery } from '@/api/performance-v2-hr/summary'
import { useSummaryExport } from '@/modules/performance-v2-hr/composables/useSummaryExport'

const failureResult = (reasonCode: string, data?: unknown) => ({
  code: -1,
  message: 'backend message',
  data: { reasonCode, ...(data ? { blockers: data } : {}) }
})

describe('T-0040 导出错误码→文案映射（旧 summaryExportModel.js:45-57）', () => {
  it('五枚举 + 周期/权限类共 11 键逐条一致', () => {
    expect(Object.keys(EXPORT_ERROR_TEXTS)).toHaveLength(11)
    expect(EXPORT_ERROR_TEXTS.PERF_EXPORT_NOT_READY).toBe('本期考核尚未全部完成，暂不能导出汇总表')
    expect(EXPORT_ERROR_TEXTS.PERF_EXPORT_EMPTY).toBe('所选周期没有可导出的考核结果')
    expect(EXPORT_ERROR_TEXTS.PERF_EXPORT_FILTER_INVALID).toBe('导出条件无效，请重新选择周期后重试')
    expect(EXPORT_ERROR_TEXTS.PERF_EXPORT_SOURCE_INCOMPLETE).toBe(
      '导出所需考核数据不完整，请联系管理员核查'
    )
    expect(EXPORT_ERROR_TEXTS.PERF_EXPORT_VERSION_CHANGED).toBe(
      '考核结果刚发生更新，请稍后重试导出'
    )
    expect(EXPORT_ERROR_TEXTS.PERF_FORBIDDEN).toBe('您没有导出考核结果汇总的权限')
  })

  it('映射 reason 显示冻结文案，未映射 reason 以后端 message 兜底', () => {
    expect(pageErrorText(failureResult('PERF_EXPORT_EMPTY'), EXPORT_ERROR_TEXTS)).toBe(
      '所选周期没有可导出的考核结果'
    )
    expect(pageErrorText(failureResult('PERF_UNKNOWN_X'), EXPORT_ERROR_TEXTS)).toBe(
      'backend message'
    )
    expect(EXPORT_UNREACHABLE_MESSAGE).toBe('导出服务响应异常，请稍后重试')
  })
})

describe('T-0040 PERF_EXPORT_NOT_READY blockers 中文清单（旧 :139-156）', () => {
  it('九类固定目录标签一致', () => {
    expect(EXPORT_BLOCKER_LABELS.PERIOD_NOT_FROZEN).toBe('周期未冻结')
    expect(EXPORT_BLOCKER_LABELS.RESULT_INVALID).toBe('存在失效结果')
    expect(Object.keys(EXPORT_BLOCKER_LABELS)).toHaveLength(9)
  })

  it('「类别 ×数量」渲染；无正整数计数仅展示类别；未知码原样', () => {
    const lines = blockerLinesOf({
      blockers: [
        { reasonCode: 'SCORE_PENDING', count: 3 },
        { reasonCode: 'PERIOD_NOT_FROZEN' },
        { reasonCode: 'SOME_NEW_CODE', count: 0 },
        { reasonCode: 'DEPARTMENT_PENDING', count: 1.5 },
        { count: 2 },
        null
      ]
    })
    expect(lines).toEqual(['评分未完成 ×3', '周期未冻结', 'SOME_NEW_CODE', '部门评定未完成'])
  })

  it('缺失/畸形 blockers 渲染为空清单', () => {
    expect(blockerLinesOf(null)).toEqual([])
    expect(blockerLinesOf({ blockers: 'bad' })).toEqual([])
    expect(blockerLinesOf({})).toEqual([])
  })
})

describe('T-0040 导出状态机（useSummaryExport，旧 Summary.vue:710-783）', () => {
  beforeEach(() => {
    vi.mocked(exportSummaries).mockReset()
  })

  it('NOT_READY 失败：冻结文案 + blockers 清单进入错误面', async () => {
    vi.mocked(exportSummaries).mockRejectedValue(
      failureResult('PERF_EXPORT_NOT_READY', [
        { reasonCode: 'SCORE_PENDING', count: 2 },
        { reasonCode: 'PUBLICATION_PENDING', count: 1 }
      ])
    )
    const { state, handleExportSummaries } = useSummaryExport({ hasValidPeriod: () => true })
    await handleExportSummaries(() => ({ periodType: 'MONTHLY', periodKey: '2026-09' }))
    expect(state.exportLoading).toBe(false)
    expect(state.exportError).toBe('本期考核尚未全部完成，暂不能导出汇总表')
    expect(state.exportBlockerLines).toEqual(['评分未完成 ×2', '结果待发布 ×1'])
  })

  it('NOT_READY 失败：兼容 BusinessError.raw.data.blockers 结构', async () => {
    vi.mocked(exportSummaries).mockRejectedValue({
      code: -1,
      message: 'backend message',
      raw: {
        code: -1,
        message: 'backend message',
        data: {
          reasonCode: 'PERF_EXPORT_NOT_READY',
          blockers: [{ reasonCode: 'SCORE_PENDING', count: 2 }]
        }
      }
    })
    const { state, handleExportSummaries } = useSummaryExport({ hasValidPeriod: () => true })
    await handleExportSummaries(() => ({ periodType: 'MONTHLY', periodKey: '2026-09' }))
    expect(state.exportError).toBe('本期考核尚未全部完成，暂不能导出汇总表')
    expect(state.exportBlockerLines).toEqual(['评分未完成 ×2'])
  })

  it('平台 code 1/2：不覆盖页面错误面（全局流程已由 api 层触发）', async () => {
    vi.mocked(exportSummaries).mockRejectedValue({ code: 1, message: '登录失效' })
    const { state, handleExportSummaries } = useSummaryExport({ hasValidPeriod: () => true })
    await handleExportSummaries(() => ({ periodType: 'MONTHLY', periodKey: '2026-09' }))
    expect(state.exportError).toBeNull()
    expect(state.exportLoading).toBe(false)
  })

  it('传输失败：诚实兜底文案，绝不虚构业务 reason', async () => {
    vi.mocked(exportSummaries).mockRejectedValue(new Error('Network Error'))
    const { state, handleExportSummaries } = useSummaryExport({ hasValidPeriod: () => true })
    await handleExportSummaries(() => ({ periodType: 'MONTHLY', periodKey: '2026-09' }))
    expect(state.exportError).toBe('导出汇总表失败，请稍后重试')
    expect(state.exportBlockerLines).toEqual([])
  })

  it('异常响应体（不落盘）：导出服务响应异常文案', async () => {
    vi.mocked(exportSummaries).mockResolvedValue({ kind: 'unreachable' })
    const { state, handleExportSummaries } = useSummaryExport({ hasValidPeriod: () => true })
    await handleExportSummaries(() => ({ periodType: 'MONTHLY', periodKey: '2026-09' }))
    expect(state.exportError).toBe('导出服务响应异常，请稍后重试')
  })

  it('周期切换作废在途导出：reset 递增序列，陈旧失败不落新周期错误面', async () => {
    let resolveFirst!: (value: SummaryExportDelivery) => void
    vi.mocked(exportSummaries).mockImplementationOnce(
      () => new Promise<SummaryExportDelivery>((resolve) => (resolveFirst = resolve))
    )
    const { state, handleExportSummaries, resetExportSurface } = useSummaryExport({
      hasValidPeriod: () => true
    })
    const first = handleExportSummaries(() => ({ periodType: 'MONTHLY', periodKey: '2026-09' }))
    resetExportSurface()
    resolveFirst({ kind: 'unreachable' })
    await first
    // 周期切换已递增序列：旧周期的 unreachable 响应被丢弃
    expect(state.exportError).toBeNull()
    expect(state.exportLoading).toBe(false)
  })
})
