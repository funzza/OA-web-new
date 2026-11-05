/**
 * 工作台首页数据接口函数
 * 来源后端：dashboardController.java, ScheduleController.java, StaffBaseController.java
 * 来源旧前端：src/views/index/Index.vue, src/views/personal/show/ScheduleEdit.vue
 */

import { http } from '@/core/http'

/** 首页信息条目 */
export interface InfoItem {
  wfInstId?: number | string
  infoTitle?: string
  important?: number
  issueDate?: string
  [key: string]: unknown
}

/** 首页信息分类分组 */
export interface InfoCategoryGroup {
  bigCate?: number | string
  bigCateName?: string
  infos: InfoItem[]
  [key: string]: unknown
}

/** 工作日程条目 */
export interface ScheduleItem {
  schId?: number | string
  schTitle?: string
  schRecord?: string
  startTime?: number | string
  endTime?: number | string
  schType?: number | string
  schTypeName?: string
  createUserName?: string
  schToUser?: number | string
  schToUserName?: string
  importance?: number
  [key: string]: unknown
}

/** 新增/更新日程载荷 */
export interface SchedulePayload {
  schId?: number | string
  schTitle: string
  schRecord: string
  startTime: number
  endTime: number
  schType: number | string
  schToUser?: number | string
  schToUserName?: string
  importance?: number
  [key: string]: unknown
}

/** 通讯录联系人条目 */
export interface ContactItem {
  staffId?: number | string
  staffName?: string
  orgName?: string
  mobile?: string
  officePhone?: string
  [key: string]: unknown
}

/** 首页文件资料条目 */
export interface FileDocItem {
  datumId?: number | string
  datumName?: string
  modifyTime?: string
  fileId?: number | string
  [key: string]: unknown
}

/**
 * 批量按信息大类查询首页展示信息
 * 路径：POST /busi/index/listInfoByBigCates
 */
export function listInfoByBigCatesApi(
  bigCates: Array<string | number>
): Promise<InfoCategoryGroup[]> {
  return http.post<InfoCategoryGroup[]>('/busi/index/listInfoByBigCates', bigCates)
}

/**
 * 查询指定某一天的日程列表（someDay 格式 yyyy-MM-dd）
 * 路径：GET /busi/index/listSchedule
 */
export function listScheduleApi(params: { someDay: string }): Promise<ScheduleItem[]> {
  return http.get<ScheduleItem[]>('/busi/index/listSchedule', params)
}

/**
 * 保存工作日程（新增）
 * 路径：POST /busi/index/saveSchedule
 */
export function saveScheduleApi(payload: SchedulePayload): Promise<unknown> {
  return http.post<unknown>('/busi/index/saveSchedule', payload)
}

/**
 * 修改工作日程
 * 路径：POST /busi/index/updateSchedule
 */
export function updateScheduleApi(payload: SchedulePayload): Promise<unknown> {
  return http.post<unknown>('/busi/index/updateSchedule', payload)
}

/**
 * 删除工作日程
 * 路径：GET /busi/index/removeSchedule
 */
export function removeScheduleApi(params: { schId: number | string }): Promise<unknown> {
  return http.get<unknown>('/busi/index/removeSchedule', params)
}

/**
 * 查询最近联系人
 * 路径：GET /busi/index/listContact
 */
export function listContactApi(params?: { staffName?: string | null }): Promise<ContactItem[]> {
  return http.get<ContactItem[]>('/busi/index/listContact', params)
}

/**
 * 查询我的下属员工
 * 路径：GET /staff/base/listSubStaff
 */
export function listSubStaffApi(params?: { staffName?: string | null }): Promise<ContactItem[]> {
  return http.get<ContactItem[]>('/staff/base/listSubStaff', params)
}

/**
 * 查询同部门员工
 * 路径：GET /staff/base/listSameOrgStaff
 */
export function listSameOrgStaffApi(params?: {
  staffName?: string | null
}): Promise<ContactItem[]> {
  return http.get<ContactItem[]>('/staff/base/listSameOrgStaff', params)
}

/**
 * 查询首页资料文件列表
 * 路径：GET /busi/index/filedownList
 */
export function filedownListApi(params?: unknown): Promise<FileDocItem[]> {
  return http.get<FileDocItem[]>('/busi/index/filedownList', params)
}
