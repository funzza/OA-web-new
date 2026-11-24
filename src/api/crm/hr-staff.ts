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
import type { OaEmptyResult } from '@/types/api'
import type { StaffItem, StaffPartTimeInfo, StaffDetailInfo as StaffDetailItem } from '@/api/staff'

/**
 * 人事域新增写接口返回的 64 位雪花主键
 * @backend-debt(BD-004) 后端 SequenceUtil 雪花主键裸返 JSON Long，未来位宽扩展须切换为 JSON string
 */
export type HrSavedId = number | string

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

/** 人员附件查询响应（后端 StmStaffFileAttachServiceImpl.java:48,70-71 返回 { atts }） */
export interface StaffFileAttachResult {
  atts: StaffFileAttachItem[]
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

/** 入职前经历聚合响应（后端 staffPreDto.java:15-20：staffId/entId/precvs/prerewards/pretrains） */
export interface StaffPreInfoResult {
  staffId?: number | string
  entId?: number | string
  precvs: StaffPrecvItem[]
  prerewards: StaffPrerewardItem[]
  pretrains: StaffPretrainItem[]
}

/** 教育经历查询响应（后端 StaffInfoDto.java:7-10：staffId/entId/educations） */
export interface StaffEduInfoResult {
  staffId?: number | string
  entId?: number | string
  educations: StaffEducationItem[]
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
 * 路径：GET /staff/base/info（后端 StaffHandler.java:94-97 为 GET；旧 store 的 POST 写法为死代码）
 * @backend-debt(BD-001) 可空数值/日期列经 Jackson2Object 序列化为空串 ""，前端须非空串守卫
 * @backend-debt(BD-012) 性别编码 0=男/1=女与后端实体注释相反（LI-180）
 * @backend-debt(BD-500) 基本信息与扩展信息拆分双端点，宽表直返含 idCard 冗余列
 * @security-debt(SEC-501) 缺失 @RequiresPermissions 权限注解，凭 staffId 可跨权限读取员工基础档案
 */
export function getStaffBaseInfoApi(staffId: number | string): Promise<CrmStaffItem> {
  return http.get<CrmStaffItem>('/staff/base/info', { staffId })
}

/**
 * 新增员工基本信息
 * 路径：POST /staff/base/add（StaffHandler.java:105-118；DefStaffBaseServiceImpl.java:144-176 返 staffId）
 * @backend-debt(BD-004) 返回 64 位雪花主键裸 Long
 * @backend-debt(BD-012) 性别编码沿用旧前端 0=男/1=女口径（LI-180）
 * @backend-debt(BD-500) 后端先保存兼职再调用 addStaff 生成 staffId 致兼职 staffId 为空，且 partTimeInfoList 为 null 时 NPE
 */
export function addStaffApi(data: StaffSavePayload): Promise<HrSavedId> {
  return http.post<HrSavedId>('/staff/base/add', data)
}

/**
 * 修改员工基本信息
 * 路径：POST /staff/base/update（StaffHandler.java:126-146；DefStaffBaseServiceImpl.java:182-259）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回无参空串
 * @backend-debt(BD-500) 仅 entId 为空时回填且 partTimeInfoList 为 null 触发 NPE，离职禁号未同步吊销活跃 Token
 * @security-debt(SEC-048) 离职状态联动停用关联 sm_user 时未吊销 sm_user_token 活跃会话
 */
export function updateStaffApi(data: StaffSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/base/update', data)
}

/**
 * 删除员工（批量）
 * 路径：POST /staff/base/delete，请求体为裸 staffId 数组（后端 StaffHandler.java:153-163）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-500) 批量删除直接按 staffIds 操作且单/批接口形态与启停分裂
 */
export function deleteStaffApi(staffIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/base/delete', staffIds)
}

/**
 * 启用员工
 * 路径：GET /staff/base/enable（StaffHandler.java:170-178）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 写操作误用幂等 GET 动词
 * @backend-debt(BD-500) 单行启用漏验 entId 租户归属且单/批协议分裂
 */
export function enableStaffApi(staffId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/base/enable', { staffId })
}

/**
 * 停用员工
 * 路径：GET /staff/base/disable（StaffHandler.java:202-210）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 写操作误用幂等 GET 动词
 * @backend-debt(BD-500) 单行停用漏验 entId 且未同步清理存量在线会话
 * @security-debt(SEC-048) 停用员工账号不吊销已有 sm_user_token
 */
export function disableStaffApi(staffId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/base/disable', { staffId })
}

/**
 * 批量启用员工
 * 路径：POST /staff/base/enableBatch，请求体为裸 staffId 数组（StaffHandler.java:185-195）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-500) 批量启用未按会话 entId 隔离过滤
 */
export function enableStaffBatchApi(staffIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/base/enableBatch', staffIds)
}

/**
 * 批量停用员工
 * 路径：POST /staff/base/disableBatch，请求体为裸 staffId 数组（StaffHandler.java:217-227）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-500) 批量停用未按 entId 隔离且未吊销活跃会话
 * @security-debt(SEC-048) 批量停用不吊销关联用户活跃 Token
 */
export function disableStaffBatchApi(staffIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/base/disableBatch', staffIds)
}

/**
 * 查询员工详细信息
 * 路径：GET /staff/base/infoDetail（StaffHandler.java:255-266）
 * @backend-debt(BD-001) 扩展表数值/日期空值序列化为空串 ""
 * @backend-debt(BD-501) 扩展表无记录且存在兼职列表时后端 staffDetail.setPartTimeList 直接触发 NPE
 * @security-debt(SEC-501) 零权限注解且无 entId 校验，遍历 staffId 可跨企读取明文身份证号与敏感详情
 */
export function getStaffInfoDetailApi(params: {
  staffId: number | string
}): Promise<StaffDetailItem> {
  return http.get<StaffDetailItem>('/staff/base/infoDetail', params)
}

/**
 * 保存员工详细信息
 * 路径：POST /staff/base/saveDetail（StaffHandler.java:235-248）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-501) 直绑 DefStaffDetail 实体无 entId 归属校验且同步花名册无事务保护
 */
export function saveStaffDetailApi(data: StaffDetailItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/base/saveDetail', data)
}

/**
 * 查询员工人员附件
 * 路径：GET /staff/contract/getStaffFile（StmStaffContractController.java:324-327；StmStaffFileAttachServiceImpl.java:47-72）
 * @backend-debt(BD-001) 附件属性可空字段序列化为空串 ""
 * @backend-debt(BD-501) 循环 N+1 查询 sm_file 与字典且未判空（缺失文件/字典即 NPE），查询附件表未带 entId
 * @security-debt(SEC-503) 零权限注解且不校目标 staffId 租户归属，可越权读取他人人事档案附件路径
 */
export function getStaffFileApi(params: {
  staffId: number | string
}): Promise<StaffFileAttachResult> {
  return http.get<StaffFileAttachResult>('/staff/contract/getStaffFile', params)
}

/**
 * 保存员工人员附件
 * 路径：POST /staff/contract/saveStaffFile（StmStaffContractController.java:304-323，先全删再逐条插入）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-008) 无事务全删重插反模式，中途异常将丢失原附件关联
 * @backend-debt(BD-501) 未校验目标 staffId 租户归属即全量删插附件记录
 * @security-debt(SEC-503) 零权限注解，任意登录用户可传入他人 staffId 清空或篡改他人档案附件
 */
export function saveStaffFileApi(data: {
  staffId: number | string
  atts: StaffFileAttachItem[]
}): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/contract/saveStaffFile', data)
}

/**
 * 查询员工工作经历
 * 路径：GET /staff/pre/get（StaffPerController.java:67-70；StaffPerServiceImpl.java:118-127）
 * @backend-debt(BD-001) 经历日期/空列表字段存在空串污染风险
 * @backend-debt(BD-501) 控制器残留未清理 Git 冲突标记且接口不校验目标 staffId 的 entId 归属
 * @security-debt(SEC-503) 零权限注解，任意员工可按 staffId 跨人查询入职前履历/奖惩/培训记录
 */
export function getStaffPrecvApi(params: {
  staffId: number | string
}): Promise<StaffPreInfoResult> {
  return http.get<StaffPreInfoResult>('/staff/pre/get', params)
}

/**
 * 保存员工工作经历（先删后插）
 * 路径：POST /staff/pre/savePrecv（StaffPerController.java:72-77；StaffPerServiceImpl.java:130-147）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-008) 无事务先按 staffId 全删后逐条重插，主键每次保存均漂移
 * @backend-debt(BD-501) 先反写花名册再落主库且无事务保障、无 entId 归属校验
 * @security-debt(SEC-503) 零权限注解，任意员工可篡改他人工作履历
 */
export function saveStaffPrecvApi(data: {
  staffId: number | string
  precvs: StaffPrecvItem[]
}): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/pre/savePrecv', data)
}

/**
 * 查询员工项目经历
 * 路径：GET /staff/project/get（DefStaffProjectController.java:30-34，响应直接为数组）
 * @backend-debt(BD-001) 日期与文本列可空值序列化为空串 ""
 * @backend-debt(BD-501) 与工作/教育经历包裹 DTO 形态不统一，直接裸返数组且未校验 entId
 * @security-debt(SEC-503) 零权限注解，凭 staffId 可越权读取他人项目经历
 */
export function getStaffProjectApi(params: {
  staffId: number | string
}): Promise<StaffProjectItem[]> {
  return http.get<StaffProjectItem[]>('/staff/project/get', params)
}

/**
 * 保存员工项目经历
 * 路径：POST /staff/project/save（DefStaffProjectController.java:36-42）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-008) 全删重插且同步花名册缺乏事务原子性
 * @backend-debt(BD-501) 无 entId 归属核验即可覆写任意 staffId 项目经历
 * @security-debt(SEC-503) 零权限注解，任意登录员工可篡改他人项目经历
 */
export function saveStaffProjectApi(data: {
  staffId: number | string
  projects: StaffProjectItem[]
}): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/project/save', data)
}

/**
 * 查询员工教育经历
 * 路径：GET /staff/edu/get（StaffEduController.java:70-73；DefStaffOtherInfoServiceImpl.java:40-46）
 * @backend-debt(BD-001) 学历与起止日期列可空值序列化为空串 ""
 * @backend-debt(BD-501) 按 staffId 单表查询未校验 entId 归属，且未返回学历字典显示名
 * @security-debt(SEC-503) 零权限注解，任意员工可按 staffId 越权读取他人教育经历
 */
export function getStaffEduApi(params: { staffId: number | string }): Promise<StaffEduInfoResult> {
  return http.get<StaffEduInfoResult>('/staff/edu/get', params)
}

/**
 * 保存员工教育经历（旧 Staff.vue:1056-1070 显式传 entId: ''）
 * 路径：POST /staff/edu/saveStaffInfo（StaffEduController.java:76-82；DefStaffOtherInfoServiceImpl.java:25-77）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-008) 无事务先全删该员工教育经历再逐条重插
 * @backend-debt(BD-501) 未校验目标 staffId 归属当前租户即物理删除原教育记录并反写花名册
 * @security-debt(SEC-503) 零权限注解，任意登录员工可篡改他人学历档案
 */
export function saveStaffEduApi(data: {
  entId?: number | string
  staffId: number | string
  educations: StaffEducationItem[]
}): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/edu/saveStaffInfo', data)
}
