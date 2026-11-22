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
  toSafeNumber,
  type CalendarDayColumn
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import type { AttendanceCalendarRow, AttendanceViewMode } from '@/modules/crm-attendance/types'

export function useMonthAttendance() {
  const viewMode = ref<AttendanceViewMode>('summary')
  const loading = ref(false)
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
   * 组装请求参数（旧 attendanceManage:406-409）
   * 契约零改动要点：staffName/orgName 两个键必须始终携带（空串也保留）。后端
   * AttendanceHandle.java:624-633 getStaffIds 仅在 userName != null || orgName != null
   * 时才进入 staffBaseService.fuzzyQueryIdByStaffName 按姓名模糊查询；若省略空串键，
   * 只填姓名时后端双 null 会跳过模糊查询、退化为全员 ZSet 分页，姓名筛选即失效
   * （与旧页始终发送 orgName: "" 的行为对齐）。
   */
  function buildParams(): MonthAttendanceParams {
    const attribution = resolveMonthAttribution(monthValue.value)
    return {
      pageNo: clampPageNo(pageNo.value),
      pageSize: pageSize.value,
      month: attribution.month,
      staffName: staffName.value,
      orgName: orgName.value
    }
  }

  /** 查询月度考勤汇总（旧 getSummaryInfo） */
  async function loadSummary(): Promise<void> {
    loading.value = true
    try {
      const page = await pageMonthAttendanceSummaryApi(buildParams())
      summaryList.value = (Array.isArray(page.list) ? page.list : []).map(
        normalizeReplenishCardCount
      )
      summaryTotal.value = toSafeNumber(page.total)
      summaryPages.value = toSafeNumber(page.pages)
      const resolvedPageSize = toSafeNumber(page.pageSize, pageSize.value)
      if (resolvedPageSize > 0) pageSize.value = resolvedPageSize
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
    try {
      const page = await pageMonthAttendanceDetailApi(buildParams())
      detailList.value = Array.isArray(page.list) ? page.list : []
      detailTotal.value = toSafeNumber(page.total)
      detailPages.value = toSafeNumber(page.pages)
      const resolvedPageSize = toSafeNumber(page.pageSize, pageSize.value)
      if (resolvedPageSize > 0) pageSize.value = resolvedPageSize
      dayColumns.value = buildCalendarDayColumns(detailList.value)
      detailRows.value = assemblyCalendarRows(detailList.value)
    } finally {
      loading.value = false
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
