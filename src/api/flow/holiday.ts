/**
 * 休假申请流程接口
 * 对照旧前端：HolidayApply.vue:622,675,705,717,732,744,1034,1045,1071,1111,1161
 * 后端对照：HolidayController.java:50-97、HolController.java:688-850、ExceptionDaysController.java:140-175
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import { createFlowFormApi, type WfBaseMsgPayload, type FlowFormApi } from '@/api/flow/form-factory'

/** 休假信息实体（详情返回） */
export interface HolidayEntity {
  wfInstId?: number | string | null
  holidayType?: string | number | null
  holidayTypeName?: string | null
  beginDate?: number | string | null
  endDate?: number | string | null
  beginHour?: string | null
  endHour?: string | null
  applyDate?: number | string | null
  applyMan?: number | string | null
  applyManName?: string | null
  orgName?: string | null
  totalDays?: number | string | null
  tripReason?: string | null
  finishState?: number | null
  createTime?: number | string | null
  finishTime?: number | string | null
  entId?: number | string | null
  importance?: string | number | null
  wfId?: number | string | null
  wfTitle?: string | null
  nextStaffId?: number | string | null
}

/** 详情响应结构体 */
export interface HolidayDetailResponse {
  holiday?: HolidayEntity
  wfBaseMsg?: WfBaseMsgPayload
  attachs?: UploadedFileItem[]
}

/** 休假提交/保存时的业务实体契约 */
export interface HolidaySubmitEntity {
  wfInstId?: number | string | null
  holidayType: string | number | null
  beginDate: number | string | null // 毫秒时间戳 Date.parse(...)
  endDate: number | string | null // 毫秒时间戳 Date.parse(...)
  beginHour: string // 去掉末尾“时”字的纯时间字符串，如 "08:30"
  endHour: string // 去掉末尾“时”字的纯时间字符串，如 "17:30"
  applyDate: number | string | null // 毫秒时间戳 Date.parse(...)
  totalDays: number | string | null
  tripReason: string
}

/** 休假流程保存/提交载荷契约 */
export interface HolidaySaveSubmitPayload {
  wfBaseMsg: WfBaseMsgPayload
  holiday: HolidaySubmitEntity
  attachs: UploadedFileItem[]
}

/** 节假日/补班日数据项 */
export interface ExceptionDayItem {
  date: string
  year?: string | number
  flag?: string
}

/** 休假余额查询参数契约 */
export interface VacationResidueQueryParams {
  wfInstId?: number | string | null
}

/**
 * 标准休假流程三件套 API 工厂实例
 * @backend-debt(BD-250) HolidayController 全 5 端点零权限与参与人校验，日期需毫秒时间戳且附件必填硬编码
 * @security-debt(SEC-251)
 */
export const holidayFlowApi: FlowFormApi<
  HolidayDetailResponse,
  HolidaySaveSubmitPayload,
  number | string
> = createFlowFormApi<HolidayDetailResponse, HolidaySaveSubmitPayload, number | string>(
  '/busi/holiday'
)

/**
 * 获取休假申请信息
 * 路径：GET /busi/holiday/info
 * @backend-debt(BD-250)
 * @security-debt(SEC-251)
 */
export function getHolidayInfoApi(wfInstId: number | string): Promise<HolidayDetailResponse> {
  return holidayFlowApi.getInfo(wfInstId)
}

/**
 * 保存休假申请
 * 路径：POST /busi/holiday/save
 * @backend-debt(BD-250)
 */
export function saveHolidayApi(payload: HolidaySaveSubmitPayload): Promise<number | string> {
  return holidayFlowApi.save(payload)
}

/**
 * 提交休假申请（保存并启动流程）
 * 路径：POST /busi/holiday/submit
 * @backend-debt(BD-250)
 */
export function submitHolidayApi(payload: HolidaySaveSubmitPayload): Promise<number | string> {
  return holidayFlowApi.submit(payload)
}

/**
 * 获取本年度法定节假日列表
 * 路径：GET /sm/exceptionDays/get/thisYear/festival
 * 对照旧前端：HolidayApply.vue:1034
 * 后端对照：ExceptionDaysController.java:140-155
 * @backend-debt(BD-251) 跨调无权限节假日与 HolController 5 个余额端点（公式双份人工同步）
 */
export function getThisYearFestivalsApi(): Promise<ExceptionDayItem[]> {
  return http.get<ExceptionDayItem[]>('/sm/exceptionDays/get/thisYear/festival')
}

/**
 * 获取本年度周末补班日列表
 * 路径：GET /sm/exceptionDays/get/thisYear/weekendWorkDay
 * 对照旧前端：HolidayApply.vue:1045
 * 后端对照：ExceptionDaysController.java:161-175
 */
export function getThisYearWeekendWorkDaysApi(): Promise<ExceptionDayItem[]> {
  return http.get<ExceptionDayItem[]>('/sm/exceptionDays/get/thisYear/weekendWorkDay')
}

/**
 * 获取年假余额
 * 路径：GET /staff/hol/getAnnualVacationResidue
 * 对照旧前端：HolidayApply.vue:685
 * 后端对照：HolController.java:688-709
 */
export function getAnnualVacationResidueApi(
  params?: VacationResidueQueryParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getAnnualVacationResidue', params)
}

/**
 * 获取评优奖励假余额
 * 路径：GET /staff/hol/getAwardVacationResidue
 * 对照旧前端：HolidayApply.vue:703
 * 后端对照：HolController.java:713-753
 */
export function getAwardVacationResidueApi(
  params?: VacationResidueQueryParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getAwardVacationResidue', params)
}

/**
 * 获取加班调休假余额
 * 路径：GET /staff/hol/getWorkVacationResidue
 * 对照旧前端：HolidayApply.vue:716
 * 后端对照：HolController.java:805-813
 */
export function getWorkVacationResidueApi(
  params?: VacationResidueQueryParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getWorkVacationResidue', params)
}

/**
 * 获取外派调休假余额
 * 路径：GET /staff/hol/getExpatriateVacationResidue
 * 对照旧前端：HolidayApply.vue:729
 * 后端对照：HolController.java:757-799
 */
export function getExpatriateVacationResidueApi(
  params?: VacationResidueQueryParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getExpatriateVacationResidue', params)
}

/**
 * 获取月休假余额
 * 路径：GET /staff/hol/getMonthlyVacationResidue
 * 对照旧前端：HolidayApply.vue:742
 * 后端对照：HolController.java:817-850
 */
export function getMonthlyVacationResidueApi(
  params?: VacationResidueQueryParams
): Promise<number | string> {
  return http.get<number | string>('/staff/hol/getMonthlyVacationResidue', params)
}
