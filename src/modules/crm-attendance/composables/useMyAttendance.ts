/**
 * 我的考勤打卡记录组合逻辑（/vacation/MyAttendance）
 * 对照旧前端：src/views/vacation/MyAttendance.vue:1-282（基准 commit 87d191f7...）
 *
 * 旧页结构（审查退回后按实测重写）：
 * - 无「考勤概览/打卡明细」切换按钮、无分页器；汇总表（28 列 b-table）与打卡明细
 *   日历矩阵（el-table 动态日列）上下同屏展示（旧 :20-48）；
 * - 初始化与月份切换（changeFields）时同时请求 getSummaryInfo 与 getDetailInfo，
 *   请求体严格为 { type: "0"/"1", month, staffId }，不带 pageNo/pageSize（旧 :165-195）；
 * - staffId 取当前登录用户（旧 :160 util.storage.local.get("userInfo").staffId），
 *   此处经 getStaffId 解析函数在请求时动态读取，避免 setup 一次性取值在用户信息
 *   未就绪时省略 staffId 导致后端返回全员考勤数据（AttendanceHandle.java:352-364）。
 *
 * LI-096 修复：明细动态列对空列表/空 checkinDayDataVoList 做保护（旧 :202
 * detailPage[0] 空数组 TypeError）；allegeCount→replenishCardCount（后端真名）。
 */

import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  pageMonthAttendanceSummaryApi,
  pageMonthAttendanceDetailApi,
  type AttendanceDetailItem,
  type AttendanceSummaryItem
} from '@/api/crm/attendance'
import {
  assemblyCalendarRows,
  buildCalendarDayColumns,
  getCurrentYearMonth,
  normalizeReplenishCardCount,
  resolveMonthAttribution,
  type CalendarDayColumn
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import type { AttendanceCalendarRow } from '@/modules/crm-attendance/types'

export interface UseMyAttendanceOptions {
  /** 请求时动态解析当前登录用户 staffId（避免用户信息未就绪时省略该键） */
  getStaffId: () => number | string | undefined
}

export function useMyAttendance(options: UseMyAttendanceOptions) {
  const loading = ref(false)
  /** 月份选择器值（Date 或 yyyy-MM 字符串） */
  const monthValue = ref<Date | string>(getCurrentYearMonth())

  /** 汇总表数据（28 列，无分页） */
  const summaryList = ref<AttendanceSummaryItem[]>([])

  /** 打卡明细动态列与行数据 */
  const dayColumns = ref<CalendarDayColumn[]>([])
  const detailRows = ref<AttendanceCalendarRow[]>([])

  /**
   * 加载汇总与明细（旧 init/changeFields：两个接口同时请求）
   * 月份归属校验失败时 toast 旧文案并重置当月，与考勤记录管理一致
   */
  async function loadAll(): Promise<void> {
    const attribution = resolveMonthAttribution(monthValue.value)
    if (!attribution.isOk) {
      ElMessage.warning(attribution.error)
      monthValue.value = getCurrentYearMonth()
      return
    }
    monthValue.value = attribution.month

    const staffId = options.getStaffId()
    // 请求体严格对齐旧页：仅 type/month/staffId，不带 pageNo/pageSize
    const summaryParams = { type: '0', month: attribution.month, staffId }
    const detailParams = { type: '1', month: attribution.month, staffId }

    loading.value = true
    try {
      const [summaryPage, detailPage] = await Promise.all([
        pageMonthAttendanceSummaryApi(summaryParams),
        pageMonthAttendanceDetailApi(detailParams)
      ])
      summaryList.value = (Array.isArray(summaryPage.list) ? summaryPage.list : []).map(
        normalizeReplenishCardCount
      )
      // LI-096：空列表时 buildCalendarDayColumns 返回空数组，仅渲染固定列
      const detailList: AttendanceDetailItem[] = Array.isArray(detailPage.list)
        ? detailPage.list
        : []
      dayColumns.value = buildCalendarDayColumns(detailList)
      detailRows.value = assemblyCalendarRows(detailList)
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    monthValue,
    summaryList,
    dayColumns,
    detailRows,
    loadAll
  }
}
