/**
 * 个人考核结果评分详情弹窗状态（T-0039）
 *
 * 移植自旧 `PersonalResult.vue`（只读参照 76d3468 基准）的 formView 状态段：
 * data 定义 :453-459、openFormView/loadFormView :610-638、周期切换重置
 * :747-753。弹窗载荷经 parseMyResultFormViewData 解析；失败走 FORM_VIEW_-
 * ERROR_TEXTS 映射；单调 requestSeq 丢弃陈旧响应；无周期时不发包。
 */
import { reactive } from 'vue'
import { getMyResultFormView, type PerfV2Period } from '@/api/performance-v2-eval'
import { pageErrorText } from '@/modules/performance-shared'
import { parseMyResultFormViewData, type MyResultFormView } from './personalResultFormView'
import { FORM_VIEW_ERROR_TEXTS } from './personalResultErrorTexts'

export interface PersonalResultFormViewState {
  visible: boolean
  loading: boolean
  error: string | null
  data: MyResultFormView | null
  requestSeq: number
}

export interface UsePersonalResultFormViewOptions {
  /** 是否已选中发现周期（guard：无周期不发包） */
  hasValidPeriod: () => boolean
  /** 当前周期请求参数 */
  getPeriodParams: () => PerfV2Period | null
}

export function usePersonalResultFormView(options: UsePersonalResultFormViewOptions) {
  const formView = reactive<PersonalResultFormViewState>({
    visible: false,
    loading: false,
    error: null,
    data: null,
    requestSeq: 0
  })

  /** 打开弹窗并加载（旧 openFormView，:610-613） */
  function openFormView(): Promise<void> {
    formView.visible = true
    return loadFormView()
  }

  /**
   * 加载评分详情（旧 loadFormView，:614-638）：无周期不发请求，直接进入
   * 「请选择考核周期后再查看评分详情」错误态。
   */
  function loadFormView(): Promise<void> {
    if (!options.hasValidPeriod()) {
      formView.loading = false
      formView.data = null
      formView.error = '请选择考核周期后再查看评分详情'
      return Promise.resolve()
    }
    const period = options.getPeriodParams()
    if (!period) {
      formView.loading = false
      formView.data = null
      formView.error = '请选择考核周期后再查看评分详情'
      return Promise.resolve()
    }
    const seq = ++formView.requestSeq
    formView.loading = true
    formView.error = null
    formView.data = null
    return getMyResultFormView(period)
      .then((data) => {
        if (seq !== formView.requestSeq) return
        formView.data = parseMyResultFormViewData(data)
        formView.loading = false
      })
      .catch((error: unknown) => {
        if (seq !== formView.requestSeq) return
        formView.loading = false
        formView.data = null
        formView.error = pageErrorText(error, FORM_VIEW_ERROR_TEXTS, '评分详情加载失败，请稍后重试')
      })
  }

  /** 周期切换/重置时关闭弹窗并清空（旧 resetResultSurface 的 formView 段，:747-753） */
  function resetFormViewSurface(): void {
    formView.requestSeq++
    formView.loading = false
    formView.error = null
    formView.data = null
    formView.visible = false
  }

  return {
    formView,
    openFormView,
    loadFormView,
    resetFormViewSurface
  }
}

export type UsePersonalResultFormView = ReturnType<typeof usePersonalResultFormView>
