/**
 * 当期汇总导出状态机（T-0040）
 *
 * 承接旧 `summary/Summary.vue:631-639,710-783`：周期切换作废在途导出
 * （exportRequestSeq 递增丢陈旧响应）；失败 Result 映射 EXPORT_ERROR_TEXTS；
 * PERF_EXPORT_NOT_READY 渲染 blockers 中文清单；平台 code 1/2 的全局流程
 * 已在 api 层触发（导出跳过拦截器，见 api/performance-v2-hr/summary.ts），
 * 此处不再重复弹窗。导出按钮可见性 = canRead && perf:result:export（页面落实）。
 */
import { reactive } from 'vue'
import { exportSummaries, type SummaryPeriodInput } from '@/api/performance-v2-hr/summary'
import {
  carriesResultBody,
  failedResultRecordOf
} from '@/modules/performance-shared/resultEnvelope'
import { pageErrorText, reasonOf } from '@/modules/performance-shared/resultReasons'
import {
  blockerLinesOf,
  EXPORT_ERROR_TEXTS,
  EXPORT_UNREACHABLE_MESSAGE
} from './summaryExportModel'

export interface UseSummaryExportOptions {
  /** 是否已选中合法周期（usePeriodDiscovery.hasValidPeriod） */
  hasValidPeriod: () => boolean
}

export interface SummaryExportState {
  exportLoading: boolean
  exportRequestSeq: number
  exportError: string | null
  exportBlockerLines: string[]
}

/** 平台级失败（登录失效/无权限）：全局流程已走，页面不再覆盖文案 */
function isPlatformFailure(result: unknown): boolean {
  const code = (result as { code?: unknown } | null)?.code
  return code === 1 || code === 2
}

export function useSummaryExport(options: UseSummaryExportOptions) {
  const state = reactive<SummaryExportState>({
    exportLoading: false,
    exportRequestSeq: 0,
    exportError: null,
    exportBlockerLines: []
  })

  /** 周期切换作废在途导出（旧 :631-639） */
  function resetExportSurface(): void {
    state.exportRequestSeq += 1
    state.exportLoading = false
    state.exportError = null
    state.exportBlockerLines = []
  }

  /** 失败文案：映射 reason 显示冻结文案，其余以后端 message 兜底（旧 :776-783） */
  function showExportFailure(result: unknown): void {
    state.exportError = pageErrorText(result, EXPORT_ERROR_TEXTS, EXPORT_UNREACHABLE_MESSAGE)
    const record = failedResultRecordOf(result)
    state.exportBlockerLines =
      reasonOf(result) === 'PERF_EXPORT_NOT_READY'
        ? blockerLinesOf(record?.data ?? (result as { data?: unknown })?.data)
        : []
  }

  /** 触发导出（旧 :710-735 + 交付分类 :736-775） */
  function handleExportSummaries(getPeriod: () => SummaryPeriodInput): Promise<unknown> {
    if (!options.hasValidPeriod() || state.exportLoading) return Promise.resolve()
    const seq = ++state.exportRequestSeq
    const period = getPeriod()
    state.exportLoading = true
    state.exportError = null
    state.exportBlockerLines = []
    return exportSummaries(period)
      .then((delivery) => {
        if (seq !== state.exportRequestSeq) return
        state.exportLoading = false
        if (delivery.kind === 'unreachable') {
          showExportFailure({ message: EXPORT_UNREACHABLE_MESSAGE })
          return
        }
        // workbook：公共通道已触发另存为，成功即清错误面
      })
      .catch((error: unknown) => {
        if (seq !== state.exportRequestSeq) return
        state.exportLoading = false
        if (isPlatformFailure(error)) return
        if (carriesResultBody(error)) {
          // 业务失败 Result（含从 Blob 解析出的导出拒绝或 BusinessError.raw.data）
          showExportFailure(error)
          return
        }
        // 传输失败无业务 Result：保持诚实兜底文案并记录技术日志
        console.warn('[perf-v2] summary export request failed:', error)
        state.exportError = '导出汇总表失败，请稍后重试'
        state.exportBlockerLines = []
      })
  }

  return { state, resetExportSurface, handleExportSummaries }
}
