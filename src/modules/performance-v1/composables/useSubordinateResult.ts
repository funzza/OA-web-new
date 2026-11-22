/**
 * 下属绩效管理页（Result）状态与动作主 composable（T-0037 subordinate 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/subordinatePerformanceMangement/Result.vue：
 * - created（:370-378）：取当前年月后立即查当月数据（下拉仍显示「请选择」，怪异行为保留）
 * - changeDate（:520-545）/ changeDateMode（:547-564）/ changeViewMode（:652-666）
 * - 过滤五态（:566-614）：明细态过滤 monthlyList 并切换 showDifference；图表态切
 *   monthlyDrawMode 后 drawMonthly（柱色语义在 subordinateResultPure）
 * - 图例勾选（:490-516）、显示分数/员工信息 checkbox（:480-488 @change 二次取反 bug
 *   按旧可观察行为保留）、drawAnnual（:851-856 空且全选时重取数）、drawMonthly（:848-850）
 * - 图表 option 由 draw 动作更新的快照状态驱动（旧 :key 递增重建的等价实现，
 *   tooltip 行数据保持活引用 monthlyList 与旧一致）
 */
import { computed, nextTick, watch, type ComputedRef } from 'vue'
import type { EChartsOption } from 'echarts'
import { readChartPalette } from '@/components/charts/chartPalette'
import { useSettingStore } from '@/stores/setting'
import {
  MONTH_OPTIONS,
  buildMonthlyBarData,
  filterMonthlyItems,
  resolveSelectedYearMonth,
  selectAnnualDrawSeries,
  FILTER_MODE_TO_DRAW_MODE,
  type AnnualTableRow,
  type MonthStats,
  type MonthlyFilterMode
} from './subordinateResultPure'
import {
  buildAnnualLineOption,
  buildMonthlyBarOption,
  recolorAnnualLineSeries
} from './subordinateResultChart'
import { createResultState, type ResultState } from './subordinateResultState'
import { createResultFetch } from './useSubordinateResultFetch'

export interface SubordinateResultViewReturn extends ResultState {
  yearOptions: number[]
  monthOptions: string[]
  monthStats: ComputedRef<MonthStats>
  monthlyBarOption: ComputedRef<EChartsOption>
  annualLineOption: ComputedRef<EChartsOption>
  legendColor: (index: number) => string
  initPage: () => void
  changeDate: () => Promise<void>
  changeDateMode: () => void
  changeViewMode: (val: number) => void
  showMaxScore: () => void
  showMinScore: () => void
  showAboveAverage: () => void
  showBelowAverage: () => void
  showAll: () => void
  toggleAllEmployeePerformance: () => void
  toggleEmployeePerformance: (item: AnnualTableRow) => void
  checkAnnualDrawShowScore: () => void
  checkAnnualDrawShowName: () => void
  drawMonthly: () => void
  drawAnnual: () => Promise<void>
  exportMonthlyData: () => Promise<void>
  exportAnnualData: () => Promise<void>
}

/** 兼容未挂载 Pinia 的孤立单测：有 Pinia 时自动响应主题切换（与 OaChart.vue:88-94 同款） */
function resolveSettingStore(): ReturnType<typeof useSettingStore> | null {
  try {
    return useSettingStore()
  } catch {
    return null
  }
}

export function useSubordinateResult(): SubordinateResultViewReturn {
  const state = createResultState()
  const fetcher = createResultFetch(state)
  const settingStore = resolveSettingStore()

  /** 年份下拉 2024..2050（旧 :374-376 硬编码区间保留） */
  const yearOptions = Array.from({ length: 2050 - 2024 + 1 }, (_, i) => 2024 + i)
  const monthOptions = MONTH_OPTIONS

  /** 月度统计口径（供过滤/着色/柱色，等价旧 this.avgScore 等实例属性直取） */
  const monthStats = computed<MonthStats>(() => ({
    avgScore: state.avgScore.value,
    maxScore: state.maxScore.value,
    minScore: state.minScore.value
  }))

  /**
   * 月度柱状图 option：由 drawMonthly 快照（xAxis/series/avgScore）驱动；
   * tooltip 行保持活引用 monthlyList（旧 BarChart formatter 活读 this.dataList，错位行为一致）
   */
  const monthlyBarOption = computed<EChartsOption>(() => {
    void settingStore?.theme
    return buildMonthlyBarOption({
      xAxisData: state.monthlyDrawsXAxis.value.map((item) => (item == null ? item : String(item))),
      seriesData: state.monthlyDrawSeries.value,
      avgScore: state.avgScore.value,
      getTooltipRow: (index: number) => state.monthlyList.value[index]
    })
  })

  /** 年度折线图 option：由勾选序列 showAnnualDrawSeries 驱动 */
  const annualLineOption = computed<EChartsOption>(() => {
    void settingStore?.theme
    return buildAnnualLineOption({
      monthOptions,
      drawSeries: state.showAnnualDrawSeries.value,
      colors: readChartPalette()
    })
  })

  /** 年度图例文字色：令牌 CSS 变量循环（替代旧 :69 30 色内联色） */
  function legendColor(index: number): string {
    return `var(--chart-color-${(index % 8) + 1})`
  }

  /** created（旧 :370-378）：取当前年月并立即查当月数据 */
  function initPage(): void {
    fetcher.getCurYearMonth()
    void fetcher.getMonthlyData()
  }

  /** 旧 :520-545 changeDate：未选月份 month=0 的怪异行为保留（resolveSelectedYearMonth） */
  async function changeDate(): Promise<void> {
    const resolved = resolveSelectedYearMonth(
      state.selectedYear.value,
      state.selectedMonth.value,
      monthOptions,
      state.year.value
    )
    state.month.value = resolved.month
    state.year.value = resolved.year

    if (!state.isAnnualDateMode.value) {
      await fetcher.getMonthlyData()
      if (state.viewMode.value === 1) {
        nextTick(() => {
          drawMonthly()
        })
      }
    } else {
      // 旧 :536-543：不 await 取数、nextTick 后 drawAnnual（全选且序列为空时会重取，
      // 与取数竞态致数据翻倍——遗留行为保留，见 legacySuspects）
      void fetcher.getAnnualData()
      if (state.viewMode.value === 1) {
        nextTick(() => {
          void drawAnnual()
        })
      }
    }
  }

  /** 旧 :547-564 changeDateMode */
  function changeDateMode(): void {
    state.isAnnualDateMode.value = !state.isAnnualDateMode.value
    if (state.isAnnualDateMode.value) {
      if (state.viewMode.value === 1) {
        nextTick(() => {
          void drawAnnual()
        })
      } else {
        void fetcher.getAnnualData()
      }
    } else if (state.viewMode.value === 1) {
      nextTick(() => {
        drawMonthly()
      })
    }
  }

  /** 旧 :652-666 changeViewMode：先注册 nextTick 重绘再切 viewMode */
  function changeViewMode(val: number): void {
    if (state.isAnnualDateMode.value) {
      nextTick(() => {
        void drawAnnual()
      })
    } else {
      nextTick(() => {
        drawMonthly()
      })
    }
    state.viewMode.value = val
  }

  /** 过滤五态公共体（旧 :566-614）：明细态改 monthlyList，图表态改 drawMode 后重绘 */
  function applyMonthlyFilter(mode: MonthlyFilterMode): void {
    if (state.viewMode.value == 0) {
      // 旧：仅高于/低于平均开启 ± 差值
      state.showDifference.value = mode === 'aboveAverage' || mode === 'belowAverage'
      state.monthlyList.value = filterMonthlyItems(
        state.filteredMonthItemList.value,
        mode,
        monthStats.value
      )
    } else {
      state.monthlyDrawMode.value = FILTER_MODE_TO_DRAW_MODE[mode]
      drawMonthly()
    }
  }

  function showMaxScore(): void {
    applyMonthlyFilter('max')
  }

  function showMinScore(): void {
    applyMonthlyFilter('min')
  }

  function showAboveAverage(): void {
    applyMonthlyFilter('aboveAverage')
  }

  function showBelowAverage(): void {
    applyMonthlyFilter('belowAverage')
  }

  function showAll(): void {
    applyMonthlyFilter('all')
  }

  /** 旧 :490-507 toggleAllEmployeePerformance：全选时序列直取 annualDrawSeries 引用 */
  function toggleAllEmployeePerformance(): void {
    state.annualListCheckAll.value = !state.annualListCheckAll.value
    if (state.annualListCheckAll.value) {
      state.annualList.value.forEach((item) => {
        item.checked = true
      })
      state.showAnnualDrawSeries.value = state.annualDrawSeries.value
    } else {
      state.annualList.value.forEach((item) => {
        item.checked = false
      })
      state.showAnnualDrawSeries.value = []
    }
    void drawAnnual()
  }

  /** 旧 :509-516 toggleEmployeePerformance：逐个勾回全部后全选框不自动恢复（保留） */
  function toggleEmployeePerformance(item: AnnualTableRow): void {
    item.checked = !item.checked
    if (!item.checked) {
      state.annualListCheckAll.value = false
    }
    void drawAnnual()
  }

  /**
   * 旧 :480-483 checkAnnualDrawShowScore：@change 处理器内二次取反（v-model 先更新、
   * change 后触发，旧 bootstrap-vue 1.0.2 与新 element-plus 2.14.7 事件顺序一致），
   * 勾选后即被取复位——遗留行为按旧保留
   */
  function checkAnnualDrawShowScore(): void {
    state.annualDrawShowScore.value = !state.annualDrawShowScore.value
    void drawAnnual()
  }

  /** 旧 :485-488 checkAnnualDrawShowName，同上 */
  function checkAnnualDrawShowName(): void {
    state.annualDrawShowName.value = !state.annualDrawShowName.value
    void drawAnnual()
  }

  /** 旧 :775-796/:848-850 drawMonthly：按 drawMode 快照柱数据（语义柱色在 pure 层） */
  function drawMonthly(): void {
    const data = buildMonthlyBarData(
      state.filteredMonthItemList.value,
      state.monthlyDrawMode.value,
      monthStats.value,
      readChartPalette()
    )
    state.monthlyDrawsXAxis.value = data.xAxisData
    state.monthlyDrawSeries.value = data.seriesData
  }

  /** 旧 :851-856 drawAnnual：勾选序列为空且全选时重取年度数据（遗留竞态同构保留） */
  async function drawAnnual(): Promise<void> {
    if (state.showAnnualDrawSeries.value.length <= 0 && state.annualListCheckAll.value) {
      await fetcher.getAnnualData()
    }
    setShowAnnualDrawSeries()
  }

  /** 旧 :750-773 setShowAnnualDrawSeries：按勾选与开关装配（下标错位行为在 pure 层等价处理） */
  function setShowAnnualDrawSeries(): void {
    state.showAnnualDrawSeries.value = selectAnnualDrawSeries(
      state.annualList.value,
      state.annualDrawSeries.value,
      state.annualDrawShowScore.value,
      state.annualDrawShowName.value
    )
  }

  // 主题切换响应（P1-2）：重算月度柱色与年度折线序列色，保持 showAnnualDrawSeries 与 annualDrawSeries 引用同一性语义
  if (settingStore) {
    watch(
      () => settingStore.theme,
      () => {
        if (state.monthlyDrawSeries.value.length > 0) {
          drawMonthly()
        }
        if (state.annualDrawSeries.value.length > 0) {
          const sameRef = state.showAnnualDrawSeries.value === state.annualDrawSeries.value
          state.annualDrawSeries.value = recolorAnnualLineSeries(
            state.annualDrawSeries.value,
            readChartPalette()
          )
          if (sameRef) {
            state.showAnnualDrawSeries.value = state.annualDrawSeries.value
          } else {
            setShowAnnualDrawSeries()
          }
        }
      }
    )
  }

  return {
    ...state,
    yearOptions,
    monthOptions,
    monthStats,
    monthlyBarOption,
    annualLineOption,
    legendColor,
    initPage,
    changeDate,
    changeDateMode,
    changeViewMode,
    showMaxScore,
    showMinScore,
    showAboveAverage,
    showBelowAverage,
    showAll,
    toggleAllEmployeePerformance,
    toggleEmployeePerformance,
    checkAnnualDrawShowScore,
    checkAnnualDrawShowName,
    drawMonthly,
    drawAnnual,
    exportMonthlyData: fetcher.exportMonthlyData,
    exportAnnualData: fetcher.exportAnnualData
  }
}
