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
import type { StaffItem, StaffPartTimeInfo, StaffDetailInfo as StaffDetailItem } from '@/api/staff'

/** 兼职信息行契约（DefStaffPartTime + StaffPartTimeDto）由 src/api/staff 统一定义并再导出 */
export type { StaffPartTimeInfo } from '@/api/staff'

/**
 * 员工列表行（crm-hr 员工管理页行契约）
 * 通用 StaffItem 已按后端 DefStaffBase + StaffBaseExtend 完整声明全字段
 * （含本页编辑回填使用的 staffState/sex/birthday/officeDate/partTimeInfoList 等），
 * 此处保留类型名以稳定本页与分片外引用方，避免重复声明导致与基类漂移
 */
export type CrmStaffItem = StaffItem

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
}

/**
 * 员工详细信息（旧 Staff.vue:435-458 formData，GET /staff/base/infoDetail 响应）
 * 与 src/api/staff 的 StaffDetailInfo 同源再导出：后端 StaffHandler.java:255-266 对同一接口
 * （infoDetail）只返回 StaffDetailExtend（DefStaffDetail 全列 + 字典名 + partTimeList，不含基表列），
 * 两处定义必须单一来源，避免与 def_staff_base 字段漂移；既有导入方（getStaffInfoDetailApi /
 * saveStaffDetailApi / staffPure.ts 等）零改动。
 */
export type { StaffDetailInfo as StaffDetailItem } from '@/api/staff'

/** 人员附件项（后端 StaffFileAttachDto = FileInfo + attachType/attachTypeName；旧 Staff.vue atts 元素） */
export interface StaffFileAttachItem {
  fileId: number | string
  fileName?: string
  filePath?: string
  attachType?: number | string
  attachTypeName?: string
}

/** 工作经历项（后端 DefStaffPrecv：seqId/staffId/entId/companyName/beginDate/endDate/post/workDesc/leaveReason） */
export interface StaffPrecvItem {
  seqId?: number | string
  staffId?: number | string
  entId?: number | string
  companyName?: string
  post?: string
  beginDate?: number | string
  endDate?: number | string
  workDesc?: string
  leaveReason?: string
}

/** 项目经历项（后端 DefStaffProject：seqId/staffId/entId/beginDate/endDate/scale/post） */
export interface StaffProjectItem {
  seqId?: number | string
  staffId?: number | string
  entId?: number | string
  beginDate?: number | string
  endDate?: number | string
  scale?: string
  post?: string
}

/**
 * 教育经历项（后端 DefStaffEducation：seqId/staffId/entId/school/major/beginDate/endDate/education/mode）
 * educationName 为前端按学历字典反查的展示名（旧 Staff.vue:1044-1051），非后端字段
 */
export interface StaffEducationItem {
  seqId?: number | string
  staffId?: number | string
  entId?: number | string
  education?: number | string
  educationName?: string
  mode?: string
  beginDate?: number | string
  endDate?: number | string
  school?: string
  major?: string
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
 * 路径：GET /staff/contract/getStaffFile（响应 { atts }，StmStaffFileAttachServiceImpl.java:47-72）
 */
export function getStaffFileApi(params: { staffId: number | string }): Promise<{
  atts: StaffFileAttachItem[]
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
 * 入职前奖惩项（后端 DefStaffPrereward；GET /staff/pre/get 随 staffPreDto 返回，本页不消费）
 */
export interface StaffPrerewardItem {
  seqId?: number | string
  staffId?: number | string
  entId?: number | string
  rewardName?: string
  rewardDate?: number | string
  remark?: string
}

/**
 * 入职前培训项（后端 DefStaffPretrain；GET /staff/pre/get 随 staffPreDto 返回，本页不消费）
 */
export interface StaffPretrainItem {
  seqId?: number | string
  staffId?: number | string
  entId?: number | string
  trainName?: string
  beginDate?: number | string
  endDate?: number | string
  trainUnit?: string
  remark?: string
}

/**
 * 查询员工工作经历
 * 路径：GET /staff/pre/get（响应 staffPreDto：precvs/prerewards/pretrains，StaffPerServiceImpl.java:118-127）
 */
export function getStaffPrecvApi(params: { staffId: number | string }): Promise<{
  precvs: StaffPrecvItem[]
  prerewards: StaffPrerewardItem[]
  pretrains: StaffPretrainItem[]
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
 * 路径：GET /staff/edu/get（响应 StaffInfoDto：staffId/entId/educations，DefStaffOtherInfoServiceImpl.java:40-46）
 */
export function getStaffEduApi(params: { staffId: number | string }): Promise<{
  educations: StaffEducationItem[]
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
