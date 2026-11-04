/**
 * 员工与人员接口
 * 对照旧前端：src/store/modules/crm/staff/index.js:15-26、src/views/crm/staff/StaffSelector.vue:61-69,182-185、src/components/user/SelectUser.vue:139-150
 * 后端对照：StaffHandler.java:72-88
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/** 员工信息项数据契约 */
export interface StaffItem {
  staffId: number | string
  staffName: string
  stationName?: string
  mobile?: string
  orgId?: number | string
  orgName?: string
  entId?: number | string
  loginName?: string
  hasUser?: boolean | string | number | null
  state?: number | string
  deleteMark?: number
  valid?: number
  [key: string]: unknown
}

/** 员工分页查询参数契约 */
export interface StaffQueryParams {
  pageNo?: number
  pageSize?: number
  entId?: number | string
  orgId?: number | string
  staffName?: string
  stationName?: string
  loginName?: string
  hasUser?: boolean | string | number | null
  state?: number | string
  deleteMark?: number
  valid?: number
  [key: string]: unknown
}

/**
 * 分页查询员工信息
 * 路径：GET /staff/base/page
 */
export function pageStaffApi(params?: StaffQueryParams): Promise<PageResult<StaffItem>> {
  return http.get<PageResult<StaffItem>>('/staff/base/page', params)
}

/**
 * 分页查询有效员工信息（用于人员选择弹窗等）
 * 路径：GET /staff/base/valid/page
 */
export function pageValidStaffApi(params?: StaffQueryParams): Promise<PageResult<StaffItem>> {
  return http.get<PageResult<StaffItem>>('/staff/base/valid/page', params)
}

/** 员工详情查询契约 */
export interface StaffDetailInfo extends StaffItem {
  haveAnnualVacation?: number | string
  partTimeList?: unknown[]
  [key: string]: unknown
}

/**
 * 获取员工详细信息
 * 路径：GET /staff/base/infoDetail
 * 对照旧前端：HolidayApply.vue:675
 * 后端对照：StaffHandler.java:255-265
 */
export function getStaffInfoDetailApi(params: {
  staffId: number | string
}): Promise<StaffDetailInfo> {
  return http.get<StaffDetailInfo>('/staff/base/infoDetail', params)
}
