/**
 * 考勤与假期管理模块接口（任务卡 T-0023）
 * 覆盖路由：/crm/vacation、/crm/vacationedit、/crm/attenRecord、/crm/expatriateVacationEdit、
 * /crm/usedVacationEdit、/crm/AttendanceMange、/vacation/*、/attendance/index
 * 线级契约类型统一定义于同目录 attendanceTypes.ts（规避 D18 单文件 400 行门禁），
 * 本文件经 export type 再导出，消费方仍从 '@/api/crm/attendance' 引入。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/crm/staff/Vacation.vue:639-743（假期查询 5 Tab 列表/启停年假/导出）
 * - src/views/crm/staff/VacationEdit.vue:379-521（加班评优假录入增删查导）
 * - src/views/crm/staff/ExpatriateVacationEdit.vue:333-419（外派调休假录入增删查）
 * - src/views/crm/staff/usedVacationEdit.vue:355-406（已休假期录入增删查）
 * - src/views/crm/staff/AttenRecord.vue:227-273（未打卡记录分页与导出）
 * - src/views/crm/attendanceManage/index.vue:262-286（月度考勤汇总/明细/导出）
 * - src/views/vacation/MyVacation.vue:424-506、MyAttendance.vue:175-190、LeaveRecord.vue:294-308
 *
 * 后端对照：staff/controller/HolController.java、sys/controller/ManuallyUsedVacationController.java、
 * rpt/controller/AttenRecordController.java、attendance/controller/AttendanceHandle.java、
 * busi/controller/HolidayController.java、busi/controller/ResumptionFromLeaveController.java
 *
 * 注意：任务卡 §3 所列 /staff/vacation/*、/checkin/month/* 等路径在旧前端与后端均不存在，
 * 本文件一律以旧前端实际调用点 + 后端 Controller 实测为准，差异见
 * docs/checklists/crm-attendance.md 第七节。旧页面经 window.open 拼接明文 token 的导出
 * （Vacation.vue:639-651、VacationEdit.vue:518、AttenRecord.vue:271、attendanceManage:282）
 * 统一改用 downloadAndSaveBlob 走 token 请求头（LI-015/D17），请求参数与旧页面逐字一致。
 */

import { http, downloadAndSaveBlob } from '@/core/http'
import type { PageResult } from '@/types/api'
import {
  getCustomDictValByKeyCodeApi,
  getSmDictValByKeyCodeApi,
  type DictValueItem
} from '@/api/sys/dict'
import type {
  AttenRecordItem,
  AttenRecordPageParams,
  AttendanceDetailItem,
  AttendanceSummaryItem,
  HolidayCountInfo,
  HolidayRecordItem,
  HolidayRecordPageParams,
  LeaveRecordPageParams,
  ManuallyUsedVacationItem,
  ManuallyUsedVacationPageParams,
  MonthAttendanceParams,
  MyVacationRecordParams,
  ResumptionFromLeaveItem,
  SaveHolidayRecordPayload,
  SaveManuallyUsedVacationPayload,
  VacationBalanceTabKey,
  VacationCollectItem,
  VacationCollectPageParams,
  VacationFlowRecordItem,
  VacationResidueParams
} from './attendanceTypes'

export type {
  AttenRecordItem,
  AttenRecordPageParams,
  AttendanceDetailItem,
  AttendanceSummaryItem,
  CheckinDayDataVo,
  HolidayCountInfo,
  HolidayRecordItem,
  HolidayRecordPageParams,
  LeaveRecordPageParams,
  ManuallyUsedVacationItem,
  ManuallyUsedVacationPageParams,
  MonthAttendanceParams,
  MyVacationRecordParams,
  ResumptionFromLeaveItem,
  SaveHolidayRecordPayload,
  SaveManuallyUsedVacationPayload,
  VacationBalanceTabKey,
  VacationCollectItem,
  VacationCollectPageParams,
  VacationFlowRecordItem,
  VacationResidueParams
} from './attendanceTypes'

/* ------------------------------------------------------------------ 假期查询（/crm/vacation） */

const VACATION_BALANCE_PATH: Record<VacationBalanceTabKey, string> = {
  annual: '/staff/hol/annualVacation',
  expatriate: '/staff/hol/expatriateVacation',
  work: '/staff/hol/workVacation',
  award: '/staff/hol/awardVacation',
  monthly: '/staff/hol/monthlyVacation'
}

/** 假期余额 Tab 导出文件名兜底（后端 Content-disposition 优先，LI-004 双编码解析） */
const VACATION_BALANCE_EXPORT_NAME: Record<VacationBalanceTabKey, string> = {
  annual: '员工年假统计表.xls',
  expatriate: '员工外派调休统计表.xls',
  work: '员工加班调休统计表.xls',
  award: '员工评优奖励假统计表.xls',
  monthly: '员工月休假统计表.xls'
}

/** 假期余额分页查询（旧 Vacation.vue:666-716 五个 Tab 各自调用） */
export function pageVacationBalanceApi(
  tab: VacationBalanceTabKey,
  params?: VacationCollectPageParams
): Promise<PageResult<VacationCollectItem>> {
  return http.get<PageResult<VacationCollectItem>>(VACATION_BALANCE_PATH[tab], {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 启用年假（旧 Vacation.vue:743；后端 HolController.java:871-885） */
export function enableAnnualVacationApi(staffId: number | string): Promise<unknown> {
  return http.get('/staff/hol/enableAnnualVacation', { staffId })
}

/**
 * 停用年假（旧 Vacation.vue:729）
 * 后端映射拼写为 disableAnnualVaction（漏字母 n），与旧前端保持一致，严禁"纠正"
 */
export function disableAnnualVacationApi(staffId: number | string): Promise<unknown> {
  return http.get('/staff/hol/disableAnnualVaction', { staffId })
}

/** 假期余额按 Tab 导出（旧 Vacation.vue:639-651；参数仅 token，不带筛选，与旧页一致） */
export function downloadVacationBalanceApi(
  tab: VacationBalanceTabKey,
  params?: VacationCollectPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob(
    `${VACATION_BALANCE_PATH[tab]}Down`,
    params,
    VACATION_BALANCE_EXPORT_NAME[tab]
  )
}

/* ------------------------------------------------------------------ 假期录入（加班评优假 / 外派调休假） */

/** 加班评优假录入分页（旧 VacationEdit.vue:491；后端 HolController.java:257-261） */
export function pageOvertimeVacationRecordApi(
  params?: HolidayRecordPageParams
): Promise<PageResult<HolidayRecordItem>> {
  return http.get<PageResult<HolidayRecordItem>>('/staff/hol/listRecordWorkAward', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 外派调休假录入分页（旧 ExpatriateVacationEdit.vue:409；后端 HolController.java:299-303） */
export function pageExpatriateVacationRecordApi(
  params?: HolidayRecordPageParams
): Promise<PageResult<HolidayRecordItem>> {
  return http.get<PageResult<HolidayRecordItem>>('/staff/hol/listRecordExpatriate', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 保存/修改假期录入记录（后端 HolController.java:174-202） */
export function saveHolidayRecordApi(payload: SaveHolidayRecordPayload): Promise<unknown> {
  return http.post('/staff/hol/saveRecord', payload)
}

/** 删除假期录入记录（旧 VacationEdit.vue:379、ExpatriateVacationEdit.vue:333；后端逻辑删除） */
export function removeHolidayRecordApi(row: HolidayRecordItem): Promise<unknown> {
  return http.post('/staff/hol/removeRecord', row)
}

/** 加班评优假录入导出（旧 VacationEdit.vue:518-520；后端 HolController.java:264-296） */
export function downloadOvertimeVacationRecordApi(
  params?: HolidayRecordPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/staff/hol/workAwardRecordDown', params, '假期录入详情表.xls')
}

/* ------------------------------------------------------------------ 已休假期录入（/crm/usedVacationEdit） */

/** 已休假期分页（旧 usedVacationEdit.vue:372；后端 ManuallyUsedVacationController.java:83-102） */
export function pageManuallyUsedVacationApi(
  params?: ManuallyUsedVacationPageParams
): Promise<PageResult<ManuallyUsedVacationItem>> {
  return http.post<PageResult<ManuallyUsedVacationItem>>('/mUsedVacation/getInfo', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 保存/修改已休假期（后端 ManuallyUsedVacationController.java:34-63，按 staffId+holidayType 查重） */
export function saveManuallyUsedVacationApi(
  payload: SaveManuallyUsedVacationPayload
): Promise<unknown> {
  return http.post('/mUsedVacation/save', payload)
}

/** 删除已休假期（旧 usedVacationEdit.vue:402；后端逻辑删除） */
export function removeManuallyUsedVacationApi(row: ManuallyUsedVacationItem): Promise<unknown> {
  return http.post('/mUsedVacation/remove', row)
}

/* ------------------------------------------------------------------ 未打卡记录（/crm/attenRecord） */

/**
 * 未打卡记录分页（旧 AttenRecord.vue:227）
 * 响应体为 { pageInfo: PageInfo } 嵌套（后端 StmAttenRecordServiceImpl.java:36-38），与其它分页不同
 */
export function pageAttenRecordApi(
  params?: AttenRecordPageParams
): Promise<{ pageInfo: PageResult<AttenRecordItem> }> {
  return http.post<{ pageInfo: PageResult<AttenRecordItem> }>('/staff/atten/info', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 未打卡记录导出（旧 AttenRecord.vue:266-273；参数含 pageNo/pageSize 旧冗余项，原样保留） */
export function downloadAttenRecordApi(
  params?: AttenRecordPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/staff/atten/export', params, '未打卡记录.xls')
}

/* ------------------------------------------------------------------ 月度考勤（/crm/AttendanceMange、/vacation/MyAttendance） */

/** 月度考勤汇总分页（后端 AttendanceHandle.java:76-87，响应为 MyPageHelp） */
export function pageMonthAttendanceSummaryApi(
  params?: MonthAttendanceParams
): Promise<PageResult<AttendanceSummaryItem>> {
  return http.post<PageResult<AttendanceSummaryItem>>('/attendance/handle/getSummaryInfo', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 月度考勤明细分页（后端 AttendanceHandle.java:58-67，响应为 MyPageHelp） */
export function pageMonthAttendanceDetailApi(
  params?: MonthAttendanceParams
): Promise<PageResult<AttendanceDetailItem>> {
  return http.post<PageResult<AttendanceDetailItem>>('/attendance/handle/getDetailInfo', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 导出考勤报表（旧 attendanceManage/index.vue:282-285；后端仅消费 month，参数与旧页一致） */
export function downloadMonthAttendanceApi(
  month: string
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/attendance/handle/exportAttendance', { month }, '考勤统计报表.xls')
}

/* ------------------------------------------------------------------ 个人假期与休假记录（/vacation/*） */

/**
 * 年假余额（旧 MyVacation.vue:440）
 * 路径：GET /staff/hol/getAnnualVacationResidue；后端 HolController.java:688-709
 */
export function getAnnualVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getAnnualVacationResidue', params)
}

/** 评优奖励假余额（旧 MyVacation.vue:444；后端 HolController.java:713-753） */
export function getAwardVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getAwardVacationResidue', params)
}

/** 加班调休假余额（旧 MyVacation.vue:448；后端 HolController.java:805-813） */
export function getWorkVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getWorkVacationResidue', params)
}

/** 外派调休假余额（旧 MyVacation.vue:452；后端 HolController.java:757-800） */
export function getExpatriateVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getExpatriateVacationResidue', params)
}

/** 月休假余额（旧 MyVacation.vue:456；后端 HolController.java:817-852） */
export function getMonthlyVacationResidueApi(
  params?: VacationResidueParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getMonthlyVacationResidue', params)
}

/**
 * 个人假期统计（旧 MyVacation.vue:424 无参、LeaveRecord.vue:294 传参；后端 HolidayController.java:99-102）
 * 后端 count() 不声明任何查询参数：MyVacation 无参调用，LeaveRecord 按旧页行为整包透传
 * paramData（后端忽略），参数形态按 LeaveRecordPageParams 精确枚举
 */
export function getHolidayCountApi(params?: LeaveRecordPageParams): Promise<HolidayCountInfo> {
  return http.get<HolidayCountInfo>('/busi/holiday/count', params)
}

/** 我的休假记录分页（旧 MyVacation.vue:476、LeaveRecord.vue:308；后端 HolidayController.java:104-107） */
export function pageHolidayRecordApi(
  params?: LeaveRecordPageParams
): Promise<PageResult<VacationFlowRecordItem>> {
  return http.get<PageResult<VacationFlowRecordItem>>('/busi/holiday/record', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 我的假期（假期录入记录）分页（旧 MyVacation.vue:463；后端 HolController.java:665-683） */
export function pageMyVacationRecordApi(
  params?: MyVacationRecordParams
): Promise<PageResult<HolidayRecordItem>> {
  return http.get<PageResult<HolidayRecordItem>>('/staff/hol/listRecord', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/** 销假记录分页（旧 MyVacation.vue:489；后端 ResumptionFromLeaveController.java:98-101） */
export function pageResumptionFromLeaveApi(
  params?: MyVacationRecordParams
): Promise<PageResult<ResumptionFromLeaveItem>> {
  return http.get<PageResult<ResumptionFromLeaveItem>>('/busi/resumptionFromLeave/record', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/* ------------------------------------------------------------------ 字典（复用 src/api/sys/dict.ts） */

/**
 * 假期类型字典（旧 MyVacation.vue:531，keyCode=holidayType，/custom/dict 前缀）
 * 销假记录 typeName 由该字典 keyValue→valueName 映射（旧 :499）
 */
export function getVacationTypeDictApi(): Promise<DictValueItem[]> {
  return getCustomDictValByKeyCodeApi('holidayType')
}

/** 休假时间段字典（旧 LeaveRecord.vue:252、MyVacation.vue:352，keyCode=dateMod，/sm/dict 前缀） */
export function getDateModDictApi(): Promise<DictValueItem[]> {
  return getSmDictValByKeyCodeApi('dateMod')
}
