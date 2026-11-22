/**
 * 我的假期页组合逻辑（/vacation/MyVacation，旧 src/views/vacation/MyVacation.vue）
 * 3 个 Tab：休假记录（/busi/holiday/record）/ 我的假期（/staff/hol/listRecord）/ 销假记录
 * （/busi/resumptionFromLeave/record，假期类别由 holidayType 字典映射）
 *
 * 含 LI-096 修复：
 * - 先 await 假期类型字典加载完成再请求销假记录/渲染 typeName（旧 :381-385 未 await 字典即
 *   并发初始化，首次进销假页签 typeName 竞态为 undefined）；
 * - 销假记录"相关销假流程"列修复 <templage slot="wfInstId"> 拼错（旧 :150），查看按钮正常渲染。
 *
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * MyVacation.vue:5-14,18-82,85-89,91-173,239-272,350-363,422-506,529-537
 */

import { ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  getHolidayCountApi,
  getVacationTypeDictApi,
  getAnnualVacationResidueApi,
  getAwardVacationResidueApi,
  getWorkVacationResidueApi,
  getExpatriateVacationResidueApi,
  getMonthlyVacationResidueApi,
  pageHolidayRecordApi,
  pageMyVacationRecordApi,
  pageResumptionFromLeaveApi,
  type HolidayCountInfo,
  type HolidayRecordItem,
  type ResumptionFromLeaveItem,
  type VacationFlowRecordItem
} from '@/api/crm/attendance'
import {
  buildVacationTypeNameMap,
  clampPageNo,
  createHolidayCountInfo,
  mergeHolidayCountInfo,
  toSafeNumber
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import type { MyVacationTabKey } from '@/modules/crm-attendance/types'

/** 休假记录"查看"跳转路径（旧 MyVacation.vue:95 showFlow('/flow/holiday?wfInstId=', ...)） */
const LEAVE_FLOW_PATH = '/flow/holiday?wfInstId='
/** 销假记录"查看"跳转路径（旧 :151 showFlow('/flow/resumptionFromLeave?wfInstId=', ...)） */
const RESUMPTION_FLOW_PATH = '/flow/resumptionFromLeave?wfInstId='

/** 分页变化入参（对接 OaTable pagination-change 事件） */
export interface MyVacationPaginationParams {
  pageNo: number
  pageSize?: number
}

/**
 * 单个 Tab 的分页状态（三个 Tab 行类型不同，按 Tab 各自收敛；
 * 旧页三套 param/records 互不同步，MyVacation.vue:184-194）
 */
interface TabPageState<TRow> {
  list: TRow[]
  total: number
  pages: number
  pageNo: number
  pageSize: number
}

function createTabPageState<TRow>(): TabPageState<TRow> {
  return { list: [], total: 0, pages: 0, pageNo: 1, pageSize: 10 }
}

/** 三个 Tab 行类型的联合（currentTab 读写分页状态用） */
type MyVacationTabRow = VacationFlowRecordItem | HolidayRecordItem | ResumptionFromLeaveItem

export function useMyVacation() {
  const router = useRouter()
  const activeTab = ref<MyVacationTabKey>('leave')
  const loading = ref(false)
  /** 字典是否已加载完成（销假记录 typeName 映射前置条件） */
  const dictReady = ref(false)
  const holidayTypeNames = ref(new Map<string, string>())

  /** 统计卡（旧 countInfo：count/days/usedHolidayType1..13） */
  const countInfo = ref<HolidayCountInfo>(createHolidayCountInfo())
  /** 可休假期余额（旧 5 个 residue；后端 BigDecimal，经 toSafeNumber 归一为天数数值） */
  const annualVacationResidue = ref(0)
  const awardVacationResidue = ref(0)
  const workVacationResidue = ref(0)
  const expatriateVacationResidue = ref(0)
  const monthlyVacationResidue = ref(0)

  const leaveTab = ref<TabPageState<VacationFlowRecordItem>>(createTabPageState())
  const vacationTab = ref<TabPageState<HolidayRecordItem>>(createTabPageState())
  const resumptionTab = ref<TabPageState<ResumptionFromLeaveItem>>(createTabPageState())

  const currentTab = (): TabPageState<MyVacationTabRow> =>
    activeTab.value === 'leave'
      ? leaveTab.value
      : activeTab.value === 'vacation'
        ? vacationTab.value
        : resumptionTab.value

  /** 拉取个人假期统计与余额（旧 created：getCount + getVacationCount） */
  async function loadCountAndResidue(): Promise<void> {
    const [count, annual, award, work, expatriate, monthly] = await Promise.all([
      getHolidayCountApi(),
      getAnnualVacationResidueApi({ wfInstId: '' }),
      getAwardVacationResidueApi({ wfInstId: '' }),
      getWorkVacationResidueApi({ wfInstId: '' }),
      getExpatriateVacationResidueApi({ wfInstId: '' }),
      getMonthlyVacationResidueApi({ wfInstId: '' })
    ])
    countInfo.value = mergeHolidayCountInfo(createHolidayCountInfo(), count)
    // 假期余额为天数数值：空串防御见 toSafeNumber（严禁裸 Number("")===0）
    annualVacationResidue.value = toSafeNumber(annual)
    awardVacationResidue.value = toSafeNumber(award)
    workVacationResidue.value = toSafeNumber(work)
    expatriateVacationResidue.value = toSafeNumber(expatriate)
    monthlyVacationResidue.value = toSafeNumber(monthly)
  }

  /** 休假记录 Tab（旧 loadData：/busi/holiday/record） */
  async function loadLeaveRecord(): Promise<void> {
    loading.value = true
    try {
      const page = await pageHolidayRecordApi({
        pageNo: clampPageNo(leaveTab.value.pageNo),
        pageSize: leaveTab.value.pageSize
      })
      const rows: VacationFlowRecordItem[] = (Array.isArray(page.list) ? page.list : []).map(
        (row, idx) => ({
          ...row,
          index: idx + 1
        })
      )
      leaveTab.value.list = rows
      leaveTab.value.total = toSafeNumber(page.total)
      leaveTab.value.pages = toSafeNumber(page.pages)
    } finally {
      loading.value = false
    }
  }

  /** 我的假期 Tab（旧 getVacationRecord：/staff/hol/listRecord） */
  async function loadMyVacationRecord(): Promise<void> {
    loading.value = true
    try {
      const page = await pageMyVacationRecordApi({
        pageNo: clampPageNo(vacationTab.value.pageNo),
        pageSize: vacationTab.value.pageSize
      })
      const rows: HolidayRecordItem[] = (Array.isArray(page.list) ? page.list : []).map(
        (row, idx) => ({
          ...row,
          index: idx + 1
        })
      )
      vacationTab.value.list = rows
      vacationTab.value.total = toSafeNumber(page.total)
      vacationTab.value.pages = toSafeNumber(page.pages)
    } finally {
      loading.value = false
    }
  }

  /**
   * 销假记录 Tab（旧 getResumptionFromLeave：/busi/resumptionFromLeave/record）
   * typeName 依赖字典映射，仅字典就绪后调用（LI-096 竞态修复）
   */
  async function loadResumptionRecord(): Promise<void> {
    if (!dictReady.value) await ensureDict()
    loading.value = true
    try {
      const page = await pageResumptionFromLeaveApi({
        pageNo: clampPageNo(resumptionTab.value.pageNo),
        pageSize: resumptionTab.value.pageSize
      })
      const rows: ResumptionFromLeaveItem[] = (Array.isArray(page.list) ? page.list : []).map(
        (row, idx) => ({
          ...row,
          index: idx + 1,
          typeName: holidayTypeNames.value.get(String(row.type)) ?? String(row.type ?? '')
        })
      )
      resumptionTab.value.list = rows
      resumptionTab.value.total = toSafeNumber(page.total)
      resumptionTab.value.pages = toSafeNumber(page.pages)
    } finally {
      loading.value = false
    }
  }

  /** 确保假期类型字典已加载（幂等；供初始化与 Tab 切换共用） */
  async function ensureDict(): Promise<void> {
    if (dictReady.value) return
    const items = await getVacationTypeDictApi()
    holidayTypeNames.value = buildVacationTypeNameMap(items)
    dictReady.value = true
  }

  /** 切换 Tab（旧 showLeaveRecord/showVacation/showResumptionFromLeave；flag2/3 懒加载） */
  async function switchTab(tab: MyVacationTabKey): Promise<void> {
    if (activeTab.value === tab) return
    activeTab.value = tab
    if (tab === 'leave') await loadLeaveRecord()
    else if (tab === 'vacation') await loadMyVacationRecord()
    else await loadResumptionRecord()
  }

  /** 分页 change（页码与页容量联动；页容量变更时重置回第 1 页） */
  async function changePage(next: MyVacationPaginationParams): Promise<void> {
    const tab = currentTab()
    const nextPageSize =
      next.pageSize !== undefined && Number.isFinite(next.pageSize) && next.pageSize > 0
        ? Math.floor(next.pageSize)
        : tab.pageSize
    if (nextPageSize !== tab.pageSize) {
      tab.pageSize = nextPageSize
      tab.pageNo = 1
    } else {
      tab.pageNo = clampPageNo(next.pageNo, tab.pages)
    }
    if (activeTab.value === 'leave') await loadLeaveRecord()
    else if (activeTab.value === 'vacation') await loadMyVacationRecord()
    else await loadResumptionRecord()
  }

  /** "查看"跳转流程页（旧 showFlow：拼接 wfInstId；新仓 /flow/holiday 已注册） */
  function showFlow(wfInstId: number | string | undefined): void {
    if (wfInstId === undefined || wfInstId === null || wfInstId === '') return
    const path = activeTab.value === 'resumption' ? RESUMPTION_FLOW_PATH : LEAVE_FLOW_PATH
    router.push(`${path}${wfInstId}`)
  }

  /**
   * 初始化（LI-096 修复：先 await 字典，再加载统计/余额/首个 Tab 数据）
   * 旧 created（:350-363）并发触发且未等待字典，销假记录 typeName 首次渲染为空
   */
  async function init(): Promise<void> {
    loading.value = true
    try {
      await ensureDict()
      await Promise.all([loadCountAndResidue(), loadLeaveRecord()])
    } finally {
      loading.value = false
    }
  }

  return {
    activeTab,
    loading,
    dictReady,
    holidayTypeNames,
    countInfo,
    annualVacationResidue,
    awardVacationResidue,
    workVacationResidue,
    expatriateVacationResidue,
    monthlyVacationResidue,
    leaveTab,
    vacationTab,
    resumptionTab,
    init,
    switchTab,
    changePage,
    showFlow
  }
}
