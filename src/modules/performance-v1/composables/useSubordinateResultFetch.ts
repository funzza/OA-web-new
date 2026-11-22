/**
 * 下属绩效管理页（Result）取数与导出（T-0037 subordinate 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/subordinatePerformanceMangement/Result.vue：
 * - getMonthlyData（:617-644）：data 为 string 时视为业务提示 toast 且 canExport=false；
 *   统计值在 string 分支不清空（保留上月陈旧值，遗留行为保留）
 * - getAnnualData（:668-748）：等级行走 buildGradeAnnualItem；分数行 slice(1) 映射月份并
 *   装配折线序列（无月度分数员工不进序列，下标错位遗留行为保留）；完成后
 *   showAnnualDrawSeries = annualDrawSeries。旧 changeDate 年度分支与 drawAnnual 的重取
 *   竞态会双请求并翻倍，本实现保持同构调用序列按旧可观察行为保留（见 legacySuspects）
 * - 导出（LI-119）：旧 :455-478 window.open 拼 token 改 Blob 鉴权下载，query {year,month}/{year} 一致
 * - 请求失败：旧为未捕获 rejection（清空已同步发生、后续 draw 不执行），新 catch 后
 *   直接返回（提示由 http 拦截器统一弹出，可观察行为一致）
 */
import { ElMessage } from 'element-plus'
import {
  downloadEmployeeAnnualPerformance,
  downloadEmployeeMonthlyPerformance,
  getEmployeeMonthlyPerformanceByExaminer,
  getEmployeeYearPerformanceByExaminer
} from '@/api/performance-v1'
import type { AnnualPerformanceItem } from '@/api/performance-v1'
import { readChartPalette } from '@/components/charts/chartPalette'
import { buildGradeAnnualItem, isGradeEvaluationType } from '@/modules/performance-shared'
import {
  MONTH_KEYS,
  buildAnnualListItem,
  buildAnnualLineSeries,
  type MonthlyItem
} from './subordinateResultPure'
import type { ResultState } from './subordinateResultState'

export interface ResultFetchReturn {
  /** 月度取数（旧 :617-644 getMonthlyData） */
  getMonthlyData: () => Promise<void>
  /** 年度取数与装配（旧 :668-748 getAnnualData） */
  getAnnualData: () => Promise<void>
  /** 当前年月（旧 :646-650 getCurYearMonth） */
  getCurYearMonth: (now?: Date) => void
  /** 月度导出（旧 :455-468，LI-119 改 Blob 鉴权下载） */
  exportMonthlyData: () => Promise<void>
  /** 年度导出（旧 :470-478，LI-119 改 Blob 鉴权下载） */
  exportAnnualData: () => Promise<void>
}

export function createResultFetch(state: ResultState): ResultFetchReturn {
  /** 旧 :646-650：year=当前年、month=当前月（下拉选中值仍为 ''，怪异行为保留） */
  function getCurYearMonth(now: Date = new Date()): void {
    state.year.value = now.getFullYear()
    state.month.value = now.getMonth() + 1
  }

  /** 旧 :617-644：先清空数据再请求；string 提示分支保留统计值陈旧行为 */
  async function getMonthlyData(): Promise<void> {
    const params = {
      year: state.year.value,
      month: state.month.value
    }

    state.monthItemList.value = []
    state.monthlyList.value = []

    let data
    try {
      data = await getEmployeeMonthlyPerformanceByExaminer(params)
    } catch {
      // 旧无 catch（未捕获 rejection）；此处静默返回，提示由拦截器统一弹出
      return
    }

    if (typeof data == 'string') {
      // 旧 :629 toast("提醒", res.data, 1500, { type: "warning" })，弹窗形态由 ElMessage 承接
      ElMessage.warning(data)
      state.canExport.value = false
      return
    }

    state.canExport.value = true
    state.avgScore.value = String(data.avgScore ?? '')
    state.maxScore.value = String(data.maxScore ?? '')
    state.medianScore.value = String(data.medianScore ?? '')
    state.minScore.value = String(data.minScore ?? '')
    state.staffNumber.value = String(data.staffNumber ?? '')

    // 旧 :639 直接赋值；employeePerformances 缺失时旧页在过滤 computed 抛 TypeError，
    // 新按空数组兜底（仅畸形数据场景，见核对表差异说明 8）
    state.monthItemList.value = Array.isArray(data.employeePerformances)
      ? (data.employeePerformances as MonthlyItemRow[])
      : []
    state.monthlyList.value = state.filteredMonthItemList.value
  }

  /** 旧 :668-748：先清空四集合再请求；等级/分数分行分别装配 */
  async function getAnnualData(): Promise<void> {
    state.annualList.value = []
    state.annualGradeList.value = []
    state.annualDrawSeries.value = []
    state.showAnnualDrawSeries.value = []

    let data
    try {
      data = await getEmployeeYearPerformanceByExaminer({ year: state.year.value })
    } catch {
      // 同 getMonthlyData
      return
    }

    if (typeof data == 'string') {
      ElMessage.warning(data)
      state.canExport.value = false
      return
    }

    state.canExport.value = true
    // 折线色按员工序号令牌色盘循环（替代旧 :320 30 色硬编码表）
    const palette = readChartPalette()
    let staffPerformanceIndex = 0

    for (const item of data as AnnualPerformanceItem[]) {
      if (isGradeEvaluationType(item)) {
        // 旧 :693-695：等级行委托 buildGradeAnnualItem
        state.annualGradeList.value.push(buildGradeAnnualItem(item, MONTH_KEYS))
      } else {
        // 旧 :698-715：分数行月份映射 + 固定字段
        const annualListItem = buildAnnualListItem(item, MONTH_KEYS)
        state.annualList.value.push(annualListItem)
        // 旧 :717-742：无月度分数（slice(1) 后为空）的员工不进序列（staffPerformanceIndex 独立计数）
        const monthlyScores = Array.isArray(item.monthlyScores) ? item.monthlyScores : []
        if (monthlyScores.slice(1).length > 0) {
          state.annualDrawSeries.value.push(
            buildAnnualLineSeries(item, staffPerformanceIndex, palette)
          )
          staffPerformanceIndex++
        }
      }
    }

    // 旧 :746：完成后 showAnnualDrawSeries = annualDrawSeries（label/endLabel 保持新建的 false）
    state.showAnnualDrawSeries.value = state.annualDrawSeries.value
  }

  /** 旧 :455-468 exportMonthlyData：query {year, month} 一致，LI-119 改 Blob 鉴权下载 */
  async function exportMonthlyData(): Promise<void> {
    try {
      await downloadEmployeeMonthlyPerformance({
        year: state.year.value,
        month: state.month.value
      })
    } catch {
      // 下载失败提示由拦截器统一弹出
    }
  }

  /** 旧 :470-478 exportAnnualData：query {year} 一致 */
  async function exportAnnualData(): Promise<void> {
    try {
      await downloadEmployeeAnnualPerformance({ year: state.year.value })
    } catch {
      // 同上
    }
  }

  return {
    getMonthlyData,
    getAnnualData,
    getCurYearMonth,
    exportMonthlyData,
    exportAnnualData
  }
}

/** 月度行别名 */
type MonthlyItemRow = MonthlyItem
