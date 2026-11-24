/**
 * 合同管理接口（人事档案域：合同模板与种类 /crm/contract、员工合同 /crm/staffContract）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/crm/contract_manage/Contract.vue（左栏合同模板 + 右栏合同种类）
 * - src/views/crm/contract_manage/StaffContract.vue（员工合同）
 * 后端对照（字段逐项核对，严禁瞎编）：
 * - StaffContractTplController.java（/staff/finance）+ domain/DefStaffContractTpl.java、
 *   dto/ContractTpl.java（page 返回 ContractTpl = DefStaffContractTpl + fileName/filePath/tplTypeName）、
 *   domain/DefStaffContractCate.java（listcate 返回全字段）
 * - StmStaffContractController.java（/staff/contract）+ domain/StmStaffContract.java、
 *   dto/StaffContractDto.java（pageContract 返回 a.* + fileName/staffName/orgName/filePath）、
 *   dto/StaffContractAttachDto.java / dto/FileInfo.java（getAttachById 返回 fileId/fileName/filePath）
 * - resources/mapper/staff/DefStaffContractTplMapper.xml、DefStaffContractCateMapper.xml、StmStaffContractMapper.xml
 * 接口契约零改动：含后端原有拼写 enableipl/disableipl 与删除入参 staffContactId，严禁“修正”。
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import type { HrSavedId } from './hr-staff'

/* ------------------------------------------------------------------ */
/* 合同模板 /staff/finance                                              */
/* ------------------------------------------------------------------ */

/** 合同模板分页行（后端 ContractTpl = DefStaffContractTpl + fileName/filePath/tplTypeName） */
export interface ContractTplItem {
  tplId: number | string
  entId?: number | string
  tplName?: string
  tplType?: number | string
  /** 模板类型字典值名（ContractTpl.java:13） */
  tplTypeName?: string
  tplFileId?: number | string
  /** 合同模板附件名（ContractTpl.java:11） */
  fileName?: string
  /** 合同模板附件路径（ContractTpl.java:12） */
  filePath?: string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/** 合同模板分页参数（旧 Contract.vue:598-600，tplName 恒传空串） */
export interface ContractTplQueryParams {
  pageNo?: number
  pageSize?: number
  tplName?: string
}

/** 合同模板新增/修改请求体（旧 Contract.vue:701-714；新增时 tplFileId 取上传文件 id） */
export interface ContractTplSavePayload {
  tplId?: number | string
  entId?: number | string
  tplName?: string
  tplType?: number | string
  tplFileId?: number | string
}

/**
 * 分页查询合同模板：POST /staff/finance/page（StaffContractTplController.java:167-187）
 * @backend-debt(BD-001) 可空字段序列化为空串 ""
 * @backend-debt(BD-005) 弱类型 Map 裸 Integer.parseInt 解析分页参数
 * @backend-debt(BD-006) 纯只读分页查询误用 POST 动词
 * @backend-debt(BD-503) 人事合同模板误挂 /staff/finance 路径，且第 174 行允许外传 entId 越权覆盖租户
 */
export function pageContractTplApi(
  params?: ContractTplQueryParams
): Promise<PageResult<ContractTplItem>> {
  return http.post<PageResult<ContractTplItem>>('/staff/finance/page', params)
}

/**
 * 新增合同模板：POST /staff/finance/save（StaffContractTplController.java:59-73）
 * @backend-debt(BD-004) 返回 64 位雪花主键裸 Long
 * @backend-debt(BD-503) 路径误挂 /staff/finance 且直绑 DefStaffContractTpl 实体
 * @security-debt(SEC-503) 实体 Mass Assignment 风险
 */
export function saveContractTplApi(data: ContractTplSavePayload): Promise<HrSavedId> {
  return http.post<HrSavedId>('/staff/finance/save', data)
}

/**
 * 修改合同模板：POST /staff/finance/update（StaffContractTplController.java:128-142）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-503) 直绑实体且仅 entId 为空时回填，未校验原记录归属当前租户
 * @security-debt(SEC-503) 实体 Mass Assignment 与跨租户更新隐患
 */
export function updateContractTplApi(data: ContractTplSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/finance/update', data)
}

/**
 * 删除合同模板：GET /staff/finance/delete（StaffContractTplController.java:81-101）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 软删写操作误用 GET 动词
 * @backend-debt(BD-503) findById 软删未核验目标模板归属当前 entId
 */
export function deleteContractTplApi(tplId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/finance/delete', { tplId })
}

/**
 * 启用合同模板：GET /staff/finance/enableipl（后端原有拼写，严禁改动；StaffContractTplController.java:196-208）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态变更误用 GET 动词
 * @backend-debt(BD-012) 端点路径历史错拼 enableipl（原意 enableTpl）
 * @backend-debt(BD-503) 单行启用 findById 未校 entId 归属
 */
export function enableContractTplApi(tplId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/finance/enableipl', { tplId })
}

/**
 * 停用合同模板：GET /staff/finance/disableipl（后端原有拼写，严禁改动；StaffContractTplController.java:236-248）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 状态变更误用 GET 动词
 * @backend-debt(BD-012) 端点路径历史错拼 disableipl（原意 disableTpl）
 * @backend-debt(BD-503) 单行停用 findById 未校 entId 归属
 */
export function disableContractTplApi(tplId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/finance/disableipl', { tplId })
}

/**
 * 批量删除合同模板：POST /staff/finance/deleteBatch（裸 id 数组；StaffContractTplController.java:109-119）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组请求体与空串响应
 * @backend-debt(BD-503) 单/批协议割裂且路径误挂 /staff/finance
 */
export function deleteContractTplBatchApi(tplIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/finance/deleteBatch', tplIds)
}

/**
 * 批量启用合同模板：POST /staff/finance/enableiplBatch（裸 id 数组；StaffContractTplController.java:217-227）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-012) 路径历史错拼 enableiplBatch
 * @backend-debt(BD-503) 单/批启停协议割裂
 */
export function enableContractTplBatchApi(tplIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/finance/enableiplBatch', tplIds)
}

/**
 * 批量停用合同模板：POST /staff/finance/disableiplBatch（裸 id 数组；StaffContractTplController.java:257-267）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-012) 路径历史错拼 disableiplBatch
 * @backend-debt(BD-503) 单/批启停协议割裂
 */
export function disableContractTplBatchApi(tplIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/finance/disableiplBatch', tplIds)
}

/* ------------------------------------------------------------------ */
/* 合同种类 /staff/finance（cate 系列）                                 */
/* ------------------------------------------------------------------ */

/** 合同种类行（后端 DefStaffContractCate 全字段真实声明） */
export interface ContractCateItem {
  contractCateId: number | string
  entId?: number | string
  tplId?: number | string
  cateName?: string
  /** 是否为入职合同 1 是 0 否 */
  isJoin?: number | string
  /** 合同到期提醒提前天数 */
  remindDay?: number | string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
}

/** 合同种类新增/修改请求体（旧 Contract.vue:542,549；新增时 tplId 取左栏选中行） */
export interface ContractCateSavePayload {
  contractCateId?: number | string
  tplId?: number | string
  cateName?: string
  isJoin?: number | string
  remindDay?: number | string
}

/**
 * 查询合同种类列表：GET /staff/finance/listcate（StaffContractTplController.java:277-293）
 * @backend-debt(BD-001) tplId 为空或 0 时无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 同一列表接口空参数返回空串、有参数返回数组，防腐层归一为 ContractCateItem[]
 * @backend-debt(BD-503) 读接口无权限注解且误挂 /staff/finance 路径
 */
export async function listContractCateApi(params: {
  tplId: number | string
}): Promise<ContractCateItem[]> {
  const res = await http.get<ContractCateItem[] | OaEmptyResult>('/staff/finance/listcate', params)
  return Array.isArray(res) ? res : []
}

/**
 * 新增合同种类：POST /staff/finance/addcate（StaffContractTplController.java:328-345）
 * @backend-debt(BD-004) 返回 64 位雪花主键裸 Long
 * @backend-debt(BD-503) 直绑 DefStaffContractCate 实体且允许外传 entId 覆盖租户
 * @security-debt(SEC-503) 实体 Mass Assignment 风险
 */
export function addContractCateApi(data: ContractCateSavePayload): Promise<HrSavedId> {
  return http.post<HrSavedId>('/staff/finance/addcate', data)
}

/**
 * 修改合同种类：POST /staff/finance/updatecate（StaffContractTplController.java:302-319）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-503) 直绑实体且未校验原记录归属当前 entId
 * @security-debt(SEC-503) 实体 Mass Assignment 与跨租户更新隐患
 */
export function updateContractCateApi(data: ContractCateSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/finance/updatecate', data)
}

/**
 * 删除合同种类：GET /staff/finance/deletecate（StaffContractTplController.java:354-366）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 软删写操作误用 GET 动词
 * @backend-debt(BD-503) findById 软删未校 entId 归属
 */
export function deleteContractCateApi(contractCateId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/finance/deletecate', { contractCateId })
}

/**
 * 批量删除合同种类：POST /staff/finance/deleteCateBatch（裸 id 数组；StaffContractTplController.java:375-385）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 裸数组入参与空串响应
 * @backend-debt(BD-503) 单删 GET 与批量 POST 协议割裂
 */
export function deleteContractCateBatchApi(
  contractCateIds: Array<number | string>
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/finance/deleteCateBatch', contractCateIds)
}

/* ------------------------------------------------------------------ */
/* 员工合同 /staff/contract                                             */
/* ------------------------------------------------------------------ */

/** 员工合同附件项（后端 FileInfo：fileId/fileName/filePath；StmStaffContractAttachMapper.xml 序列化同构） */
export interface StaffContractAttachItem {
  fileId: number | string
  fileName?: string
  filePath?: string
}

/**
 * 员工合同分页行（后端 StaffContractDto = StmStaffContract + staffName/orgName；
 * StmStaffContractMapper.xml:20-45 pageContract 返回 a.* + fileName/staffName/orgName/filePath）
 */
export interface StaffContractItem {
  staffContractId: number | string
  entId?: number | string
  orgId?: number | string
  staffId?: number | string
  /** 签署人姓名（join sm_user.user_name） */
  staffName?: string
  /** 部门名称（join sm_org.full_name） */
  orgName?: string
  contractName?: string
  /** 合同类型（后端列为 VARCHAR，旧页面选项值为数字，提交时按数字序列化） */
  contractType?: number | string
  stFileId?: number | string
  /** 主附件名（join sm_file.file_name） */
  fileName?: string
  /** 主附件路径（join sm_file.file_path） */
  filePath?: string
  startDate?: number | string
  endDate?: number | string
  state?: number | string
  remark?: string
  deleteMark?: number | string
  wfInstId?: number | string
}

/**
 * 员工合同分页参数（旧 StaffContract.vue:157-165 paramData 全字段；
 * remark/startTime/endTime 后端不读，按零改动原则原样发送）
 */
export interface StaffContractQueryParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  contractType?: number | string
  remark?: string
  startTime?: string
  endTime?: string
}

/** 员工合同新增/修改请求体（旧 StaffContract.vue:464-470；日期毫秒、附件数组） */
export interface StaffContractSavePayload {
  staffContractId?: number | string
  staffId?: number | string
  staffName?: string
  orgId?: number | string
  orgName?: string
  contractName?: string
  contractType?: number | string
  startDate?: number | string
  endDate?: number | string
  state?: number | string
  remark?: string
  /** 总公司分公司区别 1 总公司 0 分公司（旧 formData 默认 1） */
  companyState?: number | string
  stFileId?: number | string
  staffContractAttachList?: StaffContractAttachItem[]
}

/**
 * 分页查询员工合同：POST /staff/contract/pageContract（StmStaffContractController.java:248-277）
 * @backend-debt(BD-001) 可空字段序列化为空串 ""
 * @backend-debt(BD-005) 弱类型 Map 裸 Integer.parseInt 解析分页
 * @backend-debt(BD-006) 纯只读分页误用 POST 动词
 * @backend-debt(BD-504) 允许外传 entId 越权覆盖当前租户，且静默忽略前端传来的 remark/startTime/endTime
 * @security-debt(SEC-503) 分页查询无权限注解，任意员工可读取全企员工合同列表
 */
export function pageStaffContractApi(
  params?: StaffContractQueryParams
): Promise<PageResult<StaffContractItem>> {
  return http.post<PageResult<StaffContractItem>>('/staff/contract/pageContract', params)
}

/**
 * 新增员工合同：POST /staff/contract/save（StmStaffContractController.java:64-96）
 * @backend-debt(BD-004) 返回 64 位雪花主键裸 Long
 * @backend-debt(BD-504) 无事务保护，且未对 staffContractAttachList 判空（为 null 时 for-each 直接抛 NPE）
 */
export function saveStaffContractApi(data: StaffContractSavePayload): Promise<HrSavedId> {
  return http.post<HrSavedId>('/staff/contract/save', data)
}

/**
 * 修改员工合同：POST /staff/contract/update（StmStaffContractController.java:97-136）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空串
 * @backend-debt(BD-008) 无事务先循环物理删除原合同附件再逐条重插
 * @backend-debt(BD-504) 仅 entId 为空时回填且未验原合同租户归属，staffContractAttachList 为 null 触发 NPE
 */
export function updateStaffContractApi(data: StaffContractSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/contract/update', data)
}

/**
 * 查询员工合同附件：GET /staff/contract/getAttachById（StmStaffContractController.java:278-303）
 * @backend-debt(BD-001) 附件可空字段序列化为空串 ""
 * @backend-debt(BD-504) 循环逐条查询 sm_file 造成 N+1 且未校验合同归属当前 entId
 * @security-debt(SEC-503) 零权限注解，遍历 staffContractId 可越权拉取他人合同附件路径
 */
export function getStaffContractAttachApi(params: {
  staffContractId: number | string
}): Promise<StaffContractAttachItem[]> {
  return http.get<StaffContractAttachItem[]>('/staff/contract/getAttachById', params)
}

/**
 * 删除员工合同
 * 路径：GET /staff/contract/deleteStaffContract
 * 注意：后端入参名为 staffContactId（缺字母 r，StmStaffContractController.java:144-157），原样保留
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-006) 软删写操作误用 GET 动词
 * @backend-debt(BD-012) 入参名历史错拼 staffContactId（缺字母 r）
 * @backend-debt(BD-014) 第 147-149 行判空调用 Result.error(...) 漏写 return 关键字
 * @backend-debt(BD-504) findById 软删未校 entId 归属
 */
export function deleteStaffContractApi(staffContactId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/staff/contract/deleteStaffContract', { staffContactId })
}
