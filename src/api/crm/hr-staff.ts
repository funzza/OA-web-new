/**
 * 员工档案接口（人事档案域：/crm/staff）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/crm/staff/Staff.vue（员工列表/详细信息/人员附件/三类经历）
 * - src/views/crm/staff/StaffEdit.vue（员工新增/编辑）
 * - src/store/modules/crm/staff/index.js（分页/新增/修改/删除/启停）
 * 后端对照：StaffHandler.java（/staff/base）、StmStaffContractController.java（/staff/contract）、
 *           StaffPerController.java（/staff/pre）、DefStaffProjectController.java（/staff/project）、
 *           StaffEduController.java（/staff/edu）
 * 接口契约零改动：路径、HTTP 方法、参数字段名、请求体形态（含裸 id 数组 body）与旧页面严格一致。
 */

import { http } from '@/core/http'
import type { StaffItem } from '@/api/staff'

/**
 * 员工列表行（在通用 StaffItem 上补充本页编辑回填使用的全字段）
 * 字段来源：后端 DefStaffBaseMapper.xml staffInfo SQL 片段 + DefStaffBase/DefStaffDetail
 */
export interface CrmStaffItem extends StaffItem {
  staffState?: number | string
  sex?: number | string
  staffNo?: string
  superiorId?: number | string
  superiorName?: string
  superior?: string
  postId?: number | string
  stationId?: number | string
  company?: string
  project?: string
  birthday?: string
  birthdayMonth?: string
  age?: number | string
  officeDate?: string
  email?: string
  emergency?: string
  emergencyPhone?: string
  province?: string
  county?: string
  address?: string
  idCard?: string
  jobLevel?: number | string
  imageId?: number | string
  imagePath?: string
  partTimeInfoList?: StaffPartTimeInfo[]
}

/** 兼职信息行（后端 StaffPartTimeDto：orgId/superiorId/postId/stationId/company/project） */
export interface StaffPartTimeInfo {
  orgId?: number | string
  orgName?: string
  superiorId?: number | string
  superior?: string
  postId?: number | string
  stationId?: number | string
  company?: string
  project?: string
  [key: string]: unknown
}

/** 员工新增/修改请求体（旧 Staff.vue staffSaveHandler 提交的 form 全字段 + 兼职 + 头像） */
export interface StaffSavePayload {
  staffId?: number | string
  staffState?: number | string
  staffName?: string
  sex?: number | string
  staffNo?: string
  orgId?: number | string
  orgName?: string
  superiorId?: number | string
  superior?: string
  postId?: number | string
  stationId?: number | string
  company?: string
  project?: string
  birthday?: number | string
  birthdayMonth?: string
  age?: number | string
  officeDate?: number | string
  mobile?: string
  email?: string
  emergency?: string
  emergencyPhone?: string
  province?: string
  county?: string
  address?: string
  idCard?: string
  jobLevel?: number | string
  imageId?: number | string
  entId?: number | string
  partTimeInfoList?: StaffPartTimeInfo[]
  [key: string]: unknown
}

/** 员工详细信息（旧 Staff.vue:435-458 formData，GET /staff/base/infoDetail 响应） */
export interface StaffDetailItem {
  staffId?: number | string
  inTime?: number | string
  nextDate?: number | string
  workYear?: number | string
  idCard?: string
  startWorkDate?: string
  professionWorkYear?: string
  professionManageYear?: string
  departureTime?: number | string
  departureReason?: string
  idTerm?: string
  maritalStatus?: number | string
  politicalStatus?: number | string
  partTimeList?: unknown[]
  [key: string]: unknown
}

/** 人员附件项（旧 Staff.vue atts 元素：上传结果 + attachType） */
export interface StaffFileAttachItem {
  fileId: number | string
  fileName?: string
  filePath?: string
  attachType?: number | string
  attachTypeName?: string
  [key: string]: unknown
}

/** 工作经历项（旧 Staff.vue:460-489 fromPrecv 展平值） */
export interface StaffPrecvItem {
  companyName?: string
  post?: string
  beginDate?: number | string
  endDate?: number | string
  [key: string]: unknown
}

/** 项目经历项（旧 Staff.vue:536-566 formProjectData 展平值） */
export interface StaffProjectItem {
  beginDate?: number | string
  endDate?: number | string
  scale?: string
  post?: string
  [key: string]: unknown
}

/** 教育经历项（旧 Staff.vue:493-535 formEducation 展平值 + educationName 反查） */
export interface StaffEducationItem {
  education?: number | string
  educationName?: string
  mode?: string
  beginDate?: number | string
  endDate?: number | string
  school?: string
  major?: string
  [key: string]: unknown
}

/**
 * 员工分页查询复用既有定义（src/api/staff/index.ts，路径/参数与旧 StaffGrid 完全一致，避免重复实现）：
 * - pageStaffApi → GET /staff/base/page
 * - pageValidStaffApi → GET /staff/base/valid/page
 */
export { pageStaffApi, pageValidStaffApi } from '@/api/staff'
export type { StaffItem, StaffQueryParams } from '@/api/staff'

/**
 * 获取员工基本信息
 * 路径：GET /staff/base/info（后端 StaffHandler.java:94-97 为 GET；旧 store 的 POST 写法为死代码，见核对表 §十二-2）
 */
export function getStaffBaseInfoApi(staffId: number | string): Promise<CrmStaffItem> {
  return http.get<CrmStaffItem>('/staff/base/info', { staffId })
}

/**
 * 新增员工基本信息
 * 路径：POST /staff/base/add
 */
export function addStaffApi(data: StaffSavePayload): Promise<unknown> {
  return http.post('/staff/base/add', data)
}

/**
 * 修改员工基本信息
 * 路径：POST /staff/base/update
 */
export function updateStaffApi(data: StaffSavePayload): Promise<unknown> {
  return http.post('/staff/base/update', data)
}

/**
 * 删除员工（批量）
 * 路径：POST /staff/base/delete，请求体为裸 staffId 数组（后端 @RequestBody List<Long>）
 */
export function deleteStaffApi(staffIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/base/delete', staffIds)
}

/**
 * 启用员工
 * 路径：GET /staff/base/enable
 */
export function enableStaffApi(staffId: number | string): Promise<unknown> {
  return http.get('/staff/base/enable', { staffId })
}

/**
 * 停用员工
 * 路径：GET /staff/base/disable
 */
export function disableStaffApi(staffId: number | string): Promise<unknown> {
  return http.get('/staff/base/disable', { staffId })
}

/**
 * 批量启用员工
 * 路径：POST /staff/base/enableBatch，请求体为裸 staffId 数组
 */
export function enableStaffBatchApi(staffIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/base/enableBatch', staffIds)
}

/**
 * 批量停用员工
 * 路径：POST /staff/base/disableBatch，请求体为裸 staffId 数组
 */
export function disableStaffBatchApi(staffIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/base/disableBatch', staffIds)
}

/**
 * 查询员工详细信息
 * 路径：GET /staff/base/infoDetail
 */
export function getStaffInfoDetailApi(params: {
  staffId: number | string
}): Promise<StaffDetailItem> {
  return http.get<StaffDetailItem>('/staff/base/infoDetail', params)
}

/**
 * 保存员工详细信息
 * 路径：POST /staff/base/saveDetail
 */
export function saveStaffDetailApi(data: StaffDetailItem): Promise<unknown> {
  return http.post('/staff/base/saveDetail', data)
}

/**
 * 查询员工人员附件
 * 路径：GET /staff/contract/getStaffFile
 */
export function getStaffFileApi(params: { staffId: number | string }): Promise<{
  atts: StaffFileAttachItem[]
  [key: string]: unknown
}> {
  return http.get('/staff/contract/getStaffFile', params)
}

/**
 * 保存员工人员附件
 * 路径：POST /staff/contract/saveStaffFile（后端先按 staffId 全删再逐条插入）
 */
export function saveStaffFileApi(data: {
  staffId: number | string
  atts: StaffFileAttachItem[]
}): Promise<unknown> {
  return http.post('/staff/contract/saveStaffFile', data)
}

/**
 * 查询员工工作经历
 * 路径：GET /staff/pre/get（响应 { precvs }）
 */
export function getStaffPrecvApi(params: { staffId: number | string }): Promise<{
  precvs: StaffPrecvItem[]
  [key: string]: unknown
}> {
  return http.get('/staff/pre/get', params)
}

/**
 * 保存员工工作经历（先删后插）
 * 路径：POST /staff/pre/savePrecv
 */
export function saveStaffPrecvApi(data: {
  staffId: number | string
  precvs: StaffPrecvItem[]
}): Promise<unknown> {
  return http.post('/staff/pre/savePrecv', data)
}

/**
 * 查询员工项目经历
 * 路径：GET /staff/project/get（响应直接为数组）
 */
export function getStaffProjectApi(params: {
  staffId: number | string
}): Promise<StaffProjectItem[]> {
  return http.get<StaffProjectItem[]>('/staff/project/get', params)
}

/**
 * 保存员工项目经历
 * 路径：POST /staff/project/save
 */
export function saveStaffProjectApi(data: {
  staffId: number | string
  projects: StaffProjectItem[]
}): Promise<unknown> {
  return http.post('/staff/project/save', data)
}

/**
 * 查询员工教育经历
 * 路径：GET /staff/edu/get（响应 { educations }）
 */
export function getStaffEduApi(params: { staffId: number | string }): Promise<{
  educations: StaffEducationItem[]
  [key: string]: unknown
}> {
  return http.get('/staff/edu/get', params)
}

/**
 * 保存员工教育经历（旧 Staff.vue:1056-1070 显式传 entId: ''）
 * 路径：POST /staff/edu/saveStaffInfo
 */
export function saveStaffEduApi(data: {
  entId?: number | string
  staffId: number | string
  educations: StaffEducationItem[]
}): Promise<unknown> {
  return http.post('/staff/edu/saveStaffInfo', data)
}
