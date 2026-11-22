/**
 * 假期查询页组合逻辑（/crm/vacation，旧 src/views/crm/staff/Vacation.vue）
 * 5 个 Tab 假期余额统计列表：工龄年假 / 外派调休 / 加班调休 / 评优奖励假 / 月休假
 * 含 LI-095 修复：重置完整清空姓名与部门；启用年假确认文案修正；导出改 Blob 下载
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

import { ref, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  pageVacationBalanceApi,
  enableAnnualVacationApi,
  disableAnnualVacationApi,
  downloadVacationBalanceApi,
  type VacationBalanceTabKey,
  type VacationCollectItem,
  type VacationCollectPageParams
} from '@/api/crm/attendance'
import {
  clampPageNo,
  isPageJumpOk,
  toSafeNumber
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import type { VacationBalanceTabMeta } from '@/modules/crm-attendance/types'

/** 5 个 Tab 元信息（旧 Vacation.vue:30-34 按钮组；仅工龄年假表有启停操作列 :43-46） */
export const VACATION_BALANCE_TABS: VacationBalanceTabMeta[] = [
  { key: 'annual', label: '工龄年假记录', showAnnualOperation: true },
  { key: 'expatriate', label: '外派调休假记录', showAnnualOperation: false },
  { key: 'work', label: '加班调休假记录', showAnnualOperation: false },
  { key: 'award', label: '评优奖励假记录', showAnnualOperation: false },
  { key: 'monthly', label: '月休假记录', showAnnualOperation: false }
]

/** 单个 Tab 的查询与分页状态（旧页 5 个 Tab 各自独立保留筛选与页码） */
interface TabQueryState {
  staffName: string
  orgName: string
  pageNo: number
}

/** 旧确认文案：停用年假（Vacation.vue:726，保持原文） */
const DISABLE_CONFIRM_TEXT = '您确认停用该条休假信息嘛？'
/** LI-095 修复：启用年假确认文案（旧 :740 误用停用话术） */
const ENABLE_CONFIRM_TEXT = '您确认启用该条休假信息嘛？'

export function useVacationBalanceQuery() {
  const activeTab = ref<VacationBalanceTabKey>('annual')
  const loading = ref(false)
  const exporting = ref(false)
  const list = ref<VacationCollectItem[]>([])
  const total = ref(0)
  const pages = ref(0)
  const pageSize = ref(10)

  /** 当前筛选输入（旧页 staffName/orgName 为页面级输入框，:260-261） */
  const staffName = ref('')
  const orgName = ref('')
  /** 页码跳转输入 */
  const toPage = ref<number | string>('')

  /** 5 个 Tab 独立状态（旧页 5 套 param 互不同步） */
  const tabStates: Record<VacationBalanceTabKey, TabQueryState> = {
    annual: { staffName: '', orgName: '', pageNo: 1 },
    expatriate: { staffName: '', orgName: '', pageNo: 1 },
    work: { staffName: '', orgName: '', pageNo: 1 },
    award: { staffName: '', orgName: '', pageNo: 1 },
    monthly: { staffName: '', orgName: '', pageNo: 1 }
  }

  const currentTabMeta = ref<VacationBalanceTabMeta>(
    VACATION_BALANCE_TABS.find((item) => item.key === activeTab.value) ?? VACATION_BALANCE_TABS[0]
  )

  /** 当前 Tab 的页码（OaTable 分页器当前页绑定） */
  const pageNo = computed(() => tabStates[activeTab.value].pageNo)

  async function loadData(): Promise<void> {
    const state = tabStates[activeTab.value]
    loading.value = true
    try {
      const params: VacationCollectPageParams = {
        pageNo: clampPageNo(state.pageNo),
        pageSize: pageSize.value,
        staffName: state.staffName,
        orgName: state.orgName
      }
      const page = await pageVacationBalanceApi(activeTab.value, params)
      list.value = Array.isArray(page.list) ? page.list : []
      total.value = toSafeNumber(page.total)
      pages.value = toSafeNumber(page.pages)
      pageSize.value = toSafeNumber(page.pageSize, 10)
      if (state.pageNo > 1 && pages.value > 0 && state.pageNo > pages.value) {
        state.pageNo = pages.value
      }
    } finally {
      loading.value = false
    }
  }

  /** 切换 Tab（旧 :614-633 只改 flag 并查询，不同步当前输入的姓名/部门） */
  async function switchTab(tab: VacationBalanceTabKey): Promise<void> {
    if (activeTab.value === tab) return
    activeTab.value = tab
    currentTabMeta.value =
      VACATION_BALANCE_TABS.find((item) => item.key === tab) ?? VACATION_BALANCE_TABS[0]
    staffName.value = tabStates[tab].staffName
    orgName.value = tabStates[tab].orgName
    await loadData()
  }

  /** 查询（旧 :374-417：pageNo=1 并注入当前输入） */
  async function search(): Promise<void> {
    const state = tabStates[activeTab.value]
    state.staffName = staffName.value
    state.orgName = orgName.value
    state.pageNo = 1
    toPage.value = ''
    await loadData()
  }

  /**
   * 重置（LI-095 修复）
   * 旧 :445-477 只重置 param（丢弃 staffName/orgName 键）却不清空输入框，用户看到"重置无效"；
   * 新实现完整恢复初始筛选状态：输入框与 Tab 状态一并清空
   */
  async function reset(): Promise<void> {
    staffName.value = ''
    orgName.value = ''
    const state = tabStates[activeTab.value]
    state.staffName = ''
    state.orgName = ''
    state.pageNo = 1
    toPage.value = ''
    await loadData()
  }

  /** 分页 change（旧 :418-444 getCurPage） */
  async function changePage(nextPageNo: number): Promise<void> {
    tabStates[activeTab.value].pageNo = clampPageNo(nextPageNo, pages.value)
    toPage.value = ''
    await loadData()
  }

  /** 页容量 change（OaTable 分页器页容量切换） */
  async function changePageSize(nextPageSize: number): Promise<void> {
    pageSize.value = nextPageSize
    tabStates[activeTab.value].pageNo = 1
    await loadData()
  }

  /** 页码跳转（旧 :479-504 goToCurrPage；pages 改取分页响应，修旧恒 disabled 缺陷） */
  async function jumpPage(): Promise<void> {
    if (!isPageJumpOk(toPage.value, pages.value)) return
    tabStates[activeTab.value].pageNo = Number(toPage.value)
    await loadData()
  }

  const jumpOk = () => isPageJumpOk(toPage.value, pages.value)

  /** 启用年假（旧 :740-744：确认后调用并静默重查；LI-095 修正确认文案） */
  async function enableAnnualVacation(staffId: number | string): Promise<void> {
    try {
      await ElMessageBox.confirm(ENABLE_CONFIRM_TEXT, '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return // 用户取消
    }
    await enableAnnualVacationApi(staffId)
    await loadData()
  }

  /** 停用年假（旧 :726-730，确认文案保持原文） */
  async function disableAnnualVacation(staffId: number | string): Promise<void> {
    try {
      await ElMessageBox.confirm(DISABLE_CONFIRM_TEXT, '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return // 用户取消
    }
    await disableAnnualVacationApi(staffId)
    await loadData()
  }

  /** 按当前 Tab 导出（旧 :635-655 downVacation；改 Blob 下载，不带筛选参数与旧页一致） */
  async function exportCurrent(): Promise<void> {
    exporting.value = true
    try {
      await downloadVacationBalanceApi(activeTab.value)
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '导出失败')
    } finally {
      exporting.value = false
    }
  }

  return {
    activeTab,
    currentTabMeta,
    loading,
    exporting,
    list,
    total,
    pages,
    pageSize,
    pageNo,
    staffName,
    orgName,
    toPage,
    jumpOk,
    loadData,
    switchTab,
    search,
    reset,
    changePage,
    changePageSize,
    jumpPage,
    enableAnnualVacation,
    disableAnnualVacation,
    exportCurrent
  }
}
