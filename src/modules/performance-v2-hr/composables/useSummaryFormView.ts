/**
 * 只读考核表弹窗状态机（T-0040）
 *
 * 承接旧 `summary/Summary.vue:410-420,554-630`：弹窗自持中文错误态与请求
 * 序列（周期切换或更新打开后丢弃陈旧响应）；客户端拒绝（非显式周期/非正整
 * 数 staffId）落入弹窗可重试错误态。
 */
import { reactive } from 'vue'
import { fetchSummaryFormView } from '@/api/performance-v2-hr/summary'
import { pageErrorText } from '@/modules/performance-shared/resultReasons'
import { parseSummaryFormViewEnvelope, type SummaryFormView } from './summaryFormViewModel'

/** 考核表查看失败文案表（旧 Summary.vue:375-382 逐条承接） */
export const FORM_VIEW_ERROR_TEXTS: Record<string, string> = {
  PERF_PERIOD_REQUIRED: '请选择考核周期后重试',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_EMPLOYEE_ASSESSMENT_DISABLED: '本期员工考核未开启，暂无考核表',
  PERF_FORBIDDEN: '您没有查看考核表的权限',
  PERF_DATA_SCOPE_DENIED: '您没有查看该范围考核结果的权限'
}

const FORM_VIEW_FALLBACK_TEXT = '查看考核表失败，请稍后重试'

export interface UseSummaryFormViewOptions {
  /** 当前周期参数（usePeriodDiscovery.getPeriodParams） */
  getPeriod: () => { periodType: string | null; periodKey: string | null }
  /** 是否已选中合法周期（usePeriodDiscovery.hasValidPeriod） */
  hasValidPeriod: () => boolean
}

export interface SummaryFormViewState {
  visible: boolean
  loading: boolean
  error: string | null
  data: SummaryFormView | null
  staffId: number | null
  requestSeq: number
}

export function useSummaryFormView(options: UseSummaryFormViewOptions) {
  const state = reactive<SummaryFormViewState>({
    visible: false,
    loading: false,
    error: null,
    data: null,
    staffId: null,
    requestSeq: 0
  })

  /** 展开区「查看考核表」（旧 :554-558） */
  function openFormView(row: { staffId?: unknown } | null): Promise<unknown> {
    const staffId = row && row.staffId
    if (!options.hasValidPeriod() || staffId == null || staffId === '') return Promise.resolve()
    return loadFormView(staffId as number)
  }

  /** 弹窗错误重试（旧 :559-561） */
  function retryFormView(): Promise<unknown> {
    if (state.staffId == null) return Promise.resolve()
    return loadFormView(state.staffId)
  }

  /** 周期切换或关闭弹窗时作废在途请求与已渲染弹窗体（旧 :620-630） */
  function resetFormViewSurface(): void {
    state.requestSeq += 1
    state.visible = false
    state.loading = false
    state.error = null
    state.data = null
    state.staffId = null
  }

  /** 加载考核表（旧 :563-595） */
  function loadFormView(staffId: number): Promise<unknown> {
    const seq = ++state.requestSeq
    const period = options.getPeriod()
    state.visible = true
    state.loading = true
    state.error = null
    state.data = null
    state.staffId = staffId
    let request: ReturnType<typeof fetchSummaryFormView>
    try {
      request = fetchSummaryFormView(period, staffId)
    } catch (error) {
      // 客户端拒绝（非显式周期 / 非正整数 staffId）落入弹窗可重试中文错误态
      state.loading = false
      state.error = pageErrorText(error, FORM_VIEW_ERROR_TEXTS, FORM_VIEW_FALLBACK_TEXT)
      return Promise.resolve()
    }
    return request
      .then((envelope) => {
        if (seq !== state.requestSeq) return
        state.loading = false
        state.data = parseSummaryFormViewEnvelope(envelope)
      })
      .catch((error: unknown) => {
        if (seq !== state.requestSeq) return
        state.loading = false
        state.data = null
        console.warn('[perf-v2] summary form-view request failed:', error)
        state.error = pageErrorText(error, FORM_VIEW_ERROR_TEXTS, FORM_VIEW_FALLBACK_TEXT)
      })
  }

  return { state, openFormView, retryFormView, resetFormViewSurface }
}
