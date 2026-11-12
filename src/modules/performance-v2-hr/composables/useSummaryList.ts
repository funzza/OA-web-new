/**
 * 当期汇总列表加载状态机（T-0040）
 *
 * 承接旧 `summary/Summary.vue:391-421,640-708` 的列表 data/方法：请求序列守卫
 * 丢弃陈旧响应；分类错误态（无权限/周期失效/普通失败）逐条对齐。本页绝不发送
 * 任何选择器：列表请求只带 { page, pageSize }（旧 :679-681 注释口径）。
 */
import { reactive } from 'vue'
import { listSummaries } from '@/api/performance-v2-hr/summary'
import {
  isSummaryDeniedError,
  isSummaryPeriodError,
  pageErrorText,
  reasonOf
} from '@/modules/performance-shared/resultReasons'
import { parseSummaryListEnvelope, summaryRowDisplay, type SummaryRowDisplay } from './summaryModel'

/** 自有流程失败文案表（旧 Summary.vue:361-369 逐条承接） */
export const SUMMARY_ERROR_TEXTS: Record<string, string> = {
  PERF_PERIOD_REQUIRED: '请选择考核周期后重试',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_PERIOD_SELECTOR_INVALID: '筛选条件无效，请调整后重试',
  PERF_EMPLOYEE_ASSESSMENT_DISABLED: '本期员工考核未开启，暂无考核结果',
  PERF_FORBIDDEN: '您没有查看考核结果汇总的权限',
  PERF_DATA_SCOPE_DENIED: '您没有查看该范围考核结果的权限'
}

export interface UseSummaryListOptions {
  /** 当前周期参数（usePeriodDiscovery.getPeriodParams） */
  getPeriod: () => { periodType: string | null; periodKey: string | null }
  /** 是否已选中合法周期（usePeriodDiscovery.hasValidPeriod） */
  hasValidPeriod: () => boolean
}

export interface SummaryListState {
  pageSize: number
  currentPage: number
  listLoading: boolean
  listRequestSeq: number
  listError: string | null
  listErrorCode: string | number | null
  listDenied: boolean
  listPeriodInvalid: boolean
  listTotal: number
  rows: SummaryRowDisplay[]
}

export function useSummaryList(options: UseSummaryListOptions) {
  const state = reactive<SummaryListState>({
    pageSize: 10,
    currentPage: 1,
    listLoading: false,
    listRequestSeq: 0,
    listError: null,
    listErrorCode: null,
    listDenied: false,
    listPeriodInvalid: false,
    listTotal: 0,
    rows: []
  })

  /** 周期切换清空列表面（旧 :640-648） */
  function resetListSurface(): void {
    state.listError = null
    state.listErrorCode = null
    state.listDenied = false
    state.listPeriodInvalid = false
    state.listTotal = 0
    state.currentPage = 1
    state.rows = []
  }

  function loadFirstPage(): Promise<unknown> {
    return loadSummaries(1)
  }

  function handlePageChange(page: number): Promise<unknown> {
    return loadSummaries(page)
  }

  /** 加载指定页（旧 :665-708）：本页只带 { page, pageSize }，不发任何选择器 */
  function loadSummaries(page: number): Promise<unknown> {
    if (!options.hasValidPeriod()) return Promise.resolve()
    const requestedPage = page > 0 ? page : 1
    const seq = ++state.listRequestSeq
    const period = options.getPeriod()
    state.listLoading = true
    state.listError = null
    state.listErrorCode = null
    state.listDenied = false
    state.listPeriodInvalid = false
    return listSummaries(period, { page: requestedPage, pageSize: state.pageSize })
      .then((envelope) => {
        if (seq !== state.listRequestSeq) return
        const parsed = parseSummaryListEnvelope(envelope, requestedPage)
        state.rows = parsed.items
          .map((row) => summaryRowDisplay(row))
          .filter((row): row is SummaryRowDisplay => row !== null)
        state.listTotal = parsed.total
        state.currentPage = parsed.page
        state.listLoading = false
      })
      .catch((error: unknown) => {
        if (seq !== state.listRequestSeq) return
        state.listLoading = false
        state.rows = []
        state.listTotal = 0
        state.listErrorCode =
          reasonOf(error) || (error as { code?: string | number | null })?.code || null
        if (isSummaryDeniedError(error)) {
          state.listDenied = true
          state.listError = null
          return
        }
        if (isSummaryPeriodError(error)) {
          state.listPeriodInvalid = true
        }
        state.listError = pageErrorText(
          error,
          SUMMARY_ERROR_TEXTS,
          '加载当期考核结果汇总失败，请重试'
        )
      })
  }

  return { state, resetListSurface, loadFirstPage, loadSummaries, handlePageChange }
}
