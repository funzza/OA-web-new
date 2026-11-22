/**
 * 我的休假记录页组合逻辑（/vacation/LeaveRecord，旧 src/views/vacation/LeaveRecord.vue）
 *
 * 含 LI-096 修复：
 * - 未注册组件 vue-datepicker-local（旧 :56/:61）统一改为 el-date-picker；
 * - 查询参数对齐：旧模板绑 param.keyword/param.dateMod 而 paramData 正名为 keyWord/dateMode
 *   （旧 :9/:41 vs :150-160），请求时双套键并存；新实现统一采用 paramData 正名单套键；
 * - 假期类型下拉按字典 holidayType 全量 1-13 对齐（旧 :15-26 硬编码 1-9 缺 10-13）。
 *
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * LeaveRecord.vue:8-64,70-107,112-118,125-138,150-160,220-238,250-262,270-291,292-321,323-342
 */

import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  getDateModDictApi,
  getHolidayCountApi,
  getVacationTypeDictApi,
  pageHolidayRecordApi,
  type VacationFlowRecordItem
} from '@/api/crm/attendance'
import {
  clampPageNo,
  getCurrentYearMonth,
  isPageJumpOk,
  mergeLeaveCountInfo,
  toSafeNumber
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import type { DictValueItem } from '@/api/sys/dict'
import type { LeaveRecordCountInfo } from '@/modules/crm-attendance/types'
import { LEAVE_HOLIDAY_COUNT_KEYS } from '@/modules/crm-attendance/types'

/** 休假记录"查看"跳转路径（旧 LeaveRecord.vue:337-342 showFlow） */
const LEAVE_FLOW_PATH = '/flow/holiday?wfInstId='

/** 初始查询参数（旧 paramData :150-160；entId 旧硬编码 '1'，后端不消费，按契约零改动保留） */
interface LeaveRecordParam {
  pageNo: number
  pageSize: number
  entId: string
  keyWord: string
  holType: string
  /** 时间段（字典 dateMod 值或 365 按年份查询） */
  dateMod: string | number
  startTime: string
  endTime: string
  /** 年份（dateMod==365 时显示并参与请求） */
  someYear: number | string
}

function createInitialParams(): LeaveRecordParam {
  return {
    pageNo: 1,
    pageSize: 10,
    entId: '1',
    keyWord: '',
    holType: '',
    dateMod: '',
    startTime: '',
    endTime: '',
    someYear: ''
  }
}

/**
 * 统计卡初始键（旧 countInfo :220-232：count/days/holidayType1..9）
 * holidayType1..9 为旧前端自有键（后端 HolidayCountDto.java:15-91 只下发
 * usedHolidayType1..13，故这 9 项恒为空展示），按既有口径单独建模，
 * 详见 modules/crm-attendance/types.ts 的 LeaveRecordCountInfo 说明
 */
function createLeaveCountInfo(): LeaveRecordCountInfo {
  const info: LeaveRecordCountInfo = { count: '', days: '' }
  for (const key of LEAVE_HOLIDAY_COUNT_KEYS) {
    if (key !== 'count' && key !== 'days') info[key] = ''
  }
  return info
}

export function useLeaveRecordQuery() {
  const router = useRouter()
  const param = reactive(createInitialParams())
  const loading = ref(false)
  const list = ref<VacationFlowRecordItem[]>([])
  const total = ref(0)
  const pages = ref(0)
  const pageSize = ref(10)
  const toPage = ref<number | string>('')

  /** 统计卡（旧 getCount 按键过滤拷贝） */
  const countInfo = ref<LeaveRecordCountInfo>(createLeaveCountInfo())

  /** 时间段字典（旧 :252 getSmDictValByKeyCode('dateMod')） */
  const dateTypeList = ref<DictValueItem[]>([])
  /** 假期类型字典（旧为硬编码 1-9；新实现按字典全量对齐） */
  const holidayTypeList = ref<DictValueItem[]>([])
  /** 年份下拉（旧 :255-258：当年起共 20 年） */
  const someYearList = ref<number[]>([])
  const thisYear = Number(getCurrentYearMonth().slice(0, 4))
  for (let i = 0; i < 20; i += 1) someYearList.value.push(thisYear - i)

  const jumpOk = () => isPageJumpOk(toPage.value, pages.value)

  /** 是否显示年份下拉（旧 :48 v-if dateMod == 365） */
  const showSomeYear = () => String(param.dateMod) === '365'
  /** 是否显示申请时间起止（旧 :54/:59 v-if !dateMod） */
  const showDateRange = () => !param.dateMod

  async function loadCount(): Promise<void> {
    const count = await getHolidayCountApi({ ...param })
    countInfo.value = mergeLeaveCountInfo(createLeaveCountInfo(), count)
  }

  async function loadData(): Promise<void> {
    loading.value = true
    try {
      // 旧页 loadData（:308）原样透传整个 param（含 keyWord/holType/dateMod/someYear/起止日期），
      // 后端 selectRecord 当前仅消费 pageNo/pageSize（StmHolidayMapper.xml:149-155），
      // 按接口契约零改动原则仍全量发送
      const page = await pageHolidayRecordApi({ ...param })
      const rows: VacationFlowRecordItem[] = (Array.isArray(page.list) ? page.list : []).map(
        (row, idx) => ({
          ...row,
          index: idx + 1
        })
      )
      list.value = rows
      total.value = toSafeNumber(page.total)
      pages.value = toSafeNumber(page.pages)
      pageSize.value = toSafeNumber(page.pageSize, 10)
    } finally {
      loading.value = false
    }
  }

  /** 查询（旧 onSearch：统计与列表一起刷新） */
  async function search(): Promise<void> {
    param.pageNo = 1
    toPage.value = ''
    await Promise.all([loadCount(), loadData()])
  }

  /** 重置（旧 onReset：恢复初始参数后重查） */
  async function reset(): Promise<void> {
    Object.assign(param, createInitialParams())
    toPage.value = ''
    await Promise.all([loadCount(), loadData()])
  }

  /** 分页 change（旧 changeCurrPage） */
  async function changePage(pageNo: number): Promise<void> {
    param.pageNo = clampPageNo(pageNo, pages.value)
    toPage.value = ''
    await loadData()
  }

  /** 页码跳转（旧 goToCurrPage） */
  async function jumpPage(): Promise<void> {
    if (!jumpOk()) return
    param.pageNo = Number(toPage.value)
    await loadData()
  }

  /**
   * 时间段切换联动（旧 :323-335 dateModChange）
   * 选具体时间段 → 清空年份；选按年份查询 → 清空起止并预填年份；选请选择 → 仅清空年份
   */
  function onDateModChange(value: number | string): void {
    param.startTime = ''
    param.endTime = ''
    if (value && String(value) !== '365') {
      param.someYear = ''
    } else if (String(value) === '365') {
      param.someYear = thisYear
    } else {
      param.someYear = ''
    }
  }

  /** "查看"跳转流程页（旧 :337-342） */
  function showFlow(wfInstId: number | string | undefined): void {
    if (wfInstId === undefined || wfInstId === null || wfInstId === '') return
    router.push(`${LEAVE_FLOW_PATH}${wfInstId}`)
  }

  /** 初始化（字典与首屏数据） */
  async function init(): Promise<void> {
    const [dateMod, holidayType] = await Promise.all([
      getDateModDictApi(),
      getVacationTypeDictApi()
    ])
    dateTypeList.value = dateMod
    holidayTypeList.value = holidayType
    await Promise.all([loadCount(), loadData()])
  }

  return {
    param,
    loading,
    list,
    total,
    pages,
    pageSize,
    toPage,
    jumpOk,
    countInfo,
    dateTypeList,
    holidayTypeList,
    someYearList,
    showSomeYear,
    showDateRange,
    init,
    search,
    reset,
    changePage,
    jumpPage,
    onDateModChange,
    showFlow
  }
}
