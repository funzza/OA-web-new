/**
 * 月度考勤组合逻辑（任务卡 T-0023）
 * 仅覆盖 /crm/AttendanceMange（考勤记录管理）双视图：考勤概览 + 打卡明细。
 * 个人版 /vacation/MyAttendance 的页面结构与请求契约与旧实现差异较大（双表同屏、无分页、
 * {type,month,staffId} 精简请求体），由 useMyAttendance 单独实现。
 *
 * 含 LI-096 修复：明细动态列生成对空列表/空 checkinDayDataVoList 做保护（旧
 * attendanceManage/index.vue:295 读 detailPage.list[0].checkinDayDataVoList，空数组即
 * TypeError）；顺带修复 allegeCount 字段名（后端真名 replenishCardCount）、跳转按钮
 * pages 来源、this.toPage 死代码、表头硬编码色值（旧 :86 #f5f7fa/#606266，改设计令牌）。
 *
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * attendanceManage/index.vue:4-50,54-108,127-135,174-208,233-286,289-325,328-435
 */

import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  pageMonthAttendanceSummaryApi,
  pageMonthAttendanceDetailApi,
  downloadMonthAttendanceApi,
  type AttendanceDetailItem,
  type AttendanceSummaryItem,
  type MonthAttendanceParams
} from '@/api/crm/attendance'
import {
  assemblyCalendarRows,
  buildCalendarDayColumns,
  clampPageNo,
  getCurrentYearMonth,
  isPageJumpOk,
  normalizeReplenishCardCount,
  resolveMonthAttribution,
  type CalendarDayColumn
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import {
  buildMonthAttendanceParams,
  hasMonthAttendanceFuzzyFilter,
  normalizeMonthAttendancePage
} from '@/modules/crm-attendance/composables/monthAttendancePure'
import type { AttendanceCalendarRow, AttendanceViewMode } from '@/modules/crm-attendance/types'

export function useMonthAttendance() {
  const viewMode = ref<AttendanceViewMode>('summary')
  const loading = ref(false)
  const loadError = ref<string | boolean>(false)
  const exporting = ref(false)

  /** 查询条件（旧页 staffName/orgName/selectMonth） */
  const staffName = ref('')
  const orgName = ref('')
  /** 月份选择器值（Date 或 yyyy-MM 字符串，旧页 el-date-picker type=month 混用两种形态） */
  const monthValue = ref<Date | string>(getCurrentYearMonth())

  /** 概览表数据 */
  const summaryList = ref<AttendanceSummaryItem[]>([])
  const summaryTotal = ref(0)
  const summaryPages = ref(0)
  const pageSize = ref(10)
  const pageNo = ref(1)
  const summaryToPage = ref<number | string>('')

  /** 明细表数据与动态列 */
  const detailList = ref<AttendanceDetailItem[]>([])
  const detailTotal = ref(0)
  const detailPages = ref(0)
  const detailToPage = ref<number | string>('')
  const dayColumns = ref<CalendarDayColumn[]>([])
  const detailRows = ref<AttendanceCalendarRow[]>([])

  const summaryJumpOk = () => isPageJumpOk(summaryToPage.value, summaryPages.value)
  const detailJumpOk = () => isPageJumpOk(detailToPage.value, detailPages.value)

  /**
   * 组装请求参数（P0-6 三方根治）：
   * - 姓名与部门均为空时，不携带 staffName/orgName 键，对齐旧前端首次请求并走后端原生 Redis ZSet 分页；
   * - 任一条件非空时携带两键（仅填姓名时保留 orgName: '' 命中后端 AttendanceHandle.java:632 模糊分支）。
   */
  function buildParams(): MonthAttendanceParams {
    const attribution = resolveMonthAttribution(monthValue.value)
    return buildMonthAttendanceParams({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      month: attribution.month,
      staffName: staffName.value,
      orgName: orgName.value
    })
  }

  /** 查询月度考勤汇总（旧 getSummaryInfo） */
  async function loadSummary(): Promise<void> {
    loading.value = true
    loadError.value = false
    const isFuzzyFilter = hasMonthAttendanceFuzzyFilter(staffName.value, orgName.value)
    try {
      const page = await pageMonthAttendanceSummaryApi(buildParams())
      const normalized = normalizeMonthAttendancePage(page, {
        pageNo: pageNo.value,
        pageSize: pageSize.value,
        isFuzzyFilter
      })
      summaryList.value = normalized.list.map(normalizeReplenishCardCount)
      summaryTotal.value = normalized.total
      summaryPages.value = normalized.pages
      pageSize.value = normalized.pageSize
    } catch (error) {
      summaryList.value = []
      summaryTotal.value = 0
      summaryPages.value = 0
      loadError.value =
        error instanceof Error && error.message.trim()
          ? error.message.trim()
          : '考勤概览加载失败，请稍后重试'
    } finally {
      loading.value = false
    }
  }

  /**
   * 查询月度考勤明细并生成动态日历列（旧 getDetailInfo + generatedFields + assemblyDetailData）
   * LI-096：buildCalendarDayColumns 对空列表/空 checkinDayDataVoList 返回空数组，不抛错
   */
  async function loadDetail(): Promise<void> {
    loading.value = true
    loadError.value = false
    const isFuzzyFilter = hasMonthAttendanceFuzzyFilter(staffName.value, orgName.value)
    try {
      const page = await pageMonthAttendanceDetailApi(buildParams())
      const normalized = normalizeMonthAttendancePage(page, {
        pageNo: pageNo.value,
        pageSize: pageSize.value,
        isFuzzyFilter
      })
      detailList.value = normalized.list
      detailTotal.value = normalized.total
      detailPages.value = normalized.pages
      pageSize.value = normalized.pageSize
      dayColumns.value = buildCalendarDayColumns(detailList.value)
      detailRows.value = assemblyCalendarRows(detailList.value)
    } catch (error) {
      detailList.value = []
      detailTotal.value = 0
      detailPages.value = 0
      dayColumns.value = []
      detailRows.value = []
      loadError.value =
        error instanceof Error && error.message.trim()
          ? error.message.trim()
          : '打卡明细加载失败，请稍后重试'
    } finally {
      loading.value = false
    }
  }

  /** 重试当前视图当前页（供 OaTable / AttendanceCalendarTable @retry 调用） */
  async function retryLoad(): Promise<void> {
    if (viewMode.value === 'summary') {
      await loadSummary()
    } else {
      await loadDetail()
    }
  }

  /** 按当前视图模式加载（旧 changeViewMode 语义，但页码重置为 1，修旧不重置越界缺陷） */
  async function loadByViewMode(): Promise<void> {
    pageNo.value = 1
    if (viewMode.value === 'summary') {
      await loadSummary()
    } else {
      await loadDetail()
    }
  }

  /** 切换视图模式（旧 :367-376 changeViewMode） */
  async function changeViewMode(next: AttendanceViewMode): Promise<void> {
    if (viewMode.value === next) return
    viewMode.value = next
    await loadByViewMode()
  }

  /**
   * 查询（旧 onSearch：月份归属校验 → toast 并重置当月或归一化后查询）
   * 与旧实现差异：旧页把 selectMonth 覆写为字符串后校验只首次生效，新实现每次都校验
   */
  async function search(): Promise<void> {
    const attribution = resolveMonthAttribution(monthValue.value)
    if (!attribution.isOk) {
      ElMessage.warning(attribution.error)
      monthValue.value = getCurrentYearMonth()
      return
    }
    monthValue.value = attribution.month
    await loadByViewMode()
  }

  /** 重置（旧 onReset：清空姓名/部门、月份回当月并查询；页码一并回 1） */
  async function reset(): Promise<void> {
    staffName.value = ''
    orgName.value = ''
    monthValue.value = getCurrentYearMonth()
    summaryToPage.value = ''
    detailToPage.value = ''
    await loadByViewMode()
  }

  /** 概览分页 change（旧 getSummaryCurPage；页容量变更时归第 1 页） */
  async function changeSummaryPage(next: number, nextPageSize?: number): Promise<void> {
    if (
      nextPageSize !== undefined &&
      Number.isFinite(nextPageSize) &&
      nextPageSize > 0 &&
      Math.floor(nextPageSize) !== pageSize.value
    ) {
      pageSize.value = Math.floor(nextPageSize)
      pageNo.value = 1
    } else {
      pageNo.value = clampPageNo(next, summaryPages.value)
    }
    summaryToPage.value = ''
    await loadSummary()
  }

  /** 概览页码跳转（旧 summaryGoToPage） */
  async function jumpSummaryPage(): Promise<void> {
    if (!summaryJumpOk()) return
    pageNo.value = Number(summaryToPage.value)
    await loadSummary()
  }

  /** 明细分页 change（旧 getDetailCurPage；页容量变更时归第 1 页） */
  async function changeDetailPage(next: number, nextPageSize?: number): Promise<void> {
    if (
      nextPageSize !== undefined &&
      Number.isFinite(nextPageSize) &&
      nextPageSize > 0 &&
      Math.floor(nextPageSize) !== pageSize.value
    ) {
      pageSize.value = Math.floor(nextPageSize)
      pageNo.value = 1
    } else {
      pageNo.value = clampPageNo(next, detailPages.value)
    }
    detailToPage.value = ''
    await loadDetail()
  }

  /** 明细页码跳转（旧 detailGoToPage） */
  async function jumpDetailPage(): Promise<void> {
    if (!detailJumpOk()) return
    pageNo.value = Number(detailToPage.value)
    await loadDetail()
  }

  /** 导出考勤报表（旧 downAttendanceReport；参数仅 month，与旧页一致） */
  async function exportReport(): Promise<void> {
    const attribution = resolveMonthAttribution(monthValue.value)
    if (!attribution.isOk) {
      ElMessage.warning(attribution.error)
      return
    }
    exporting.value = true
    try {
      await downloadMonthAttendanceApi(attribution.month)
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '导出失败')
    } finally {
      exporting.value = false
    }
  }

  return {
    viewMode,
    loading,
    loadError,
    exporting,
    staffName,
    orgName,
    monthValue,
    summaryList,
    summaryTotal,
    summaryPages,
    pageSize,
    pageNo,
    summaryToPage,
    summaryJumpOk,
    detailList,
    detailTotal,
    detailPages,
    detailToPage,
    detailJumpOk,
    dayColumns,
    detailRows,
    loadSummary,
    loadDetail,
    retryLoad,
    loadByViewMode,
    changeViewMode,
    search,
    reset,
    changeSummaryPage,
    jumpSummaryPage,
    changeDetailPage,
    jumpDetailPage,
    exportReport
  }
}
