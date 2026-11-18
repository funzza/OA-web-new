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
import type { PageResult } from '@/types/api'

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

/** 分页查询合同模板：POST /staff/finance/page */
export function pageContractTplApi(
  params?: ContractTplQueryParams
): Promise<PageResult<ContractTplItem>> {
  return http.post<PageResult<ContractTplItem>>('/staff/finance/page', params)
}

/** 新增合同模板：POST /staff/finance/save */
export function saveContractTplApi(data: ContractTplSavePayload): Promise<unknown> {
  return http.post('/staff/finance/save', data)
}

/** 修改合同模板：POST /staff/finance/update */
export function updateContractTplApi(data: ContractTplSavePayload): Promise<unknown> {
  return http.post('/staff/finance/update', data)
}

/** 删除合同模板：GET /staff/finance/delete */
export function deleteContractTplApi(tplId: number | string): Promise<unknown> {
  return http.get('/staff/finance/delete', { tplId })
}

/** 启用合同模板：GET /staff/finance/enableipl（后端原有拼写，严禁改动） */
export function enableContractTplApi(tplId: number | string): Promise<unknown> {
  return http.get('/staff/finance/enableipl', { tplId })
}

/** 停用合同模板：GET /staff/finance/disableipl（后端原有拼写，严禁改动） */
export function disableContractTplApi(tplId: number | string): Promise<unknown> {
  return http.get('/staff/finance/disableipl', { tplId })
}

/** 批量删除合同模板：POST /staff/finance/deleteBatch（裸 id 数组） */
export function deleteContractTplBatchApi(tplIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/finance/deleteBatch', tplIds)
}

/** 批量启用合同模板：POST /staff/finance/enableiplBatch（裸 id 数组） */
export function enableContractTplBatchApi(tplIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/finance/enableiplBatch', tplIds)
}

/** 批量停用合同模板：POST /staff/finance/disableiplBatch（裸 id 数组） */
export function disableContractTplBatchApi(tplIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/finance/disableiplBatch', tplIds)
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

/** 查询合同种类列表：GET /staff/finance/listcate（tplId 为空串时后端返回空列表） */
export function listContractCateApi(params: {
  tplId: number | string
}): Promise<ContractCateItem[]> {
  return http.get<ContractCateItem[]>('/staff/finance/listcate', params)
}

/** 新增合同种类：POST /staff/finance/addcate */
export function addContractCateApi(data: ContractCateSavePayload): Promise<unknown> {
  return http.post('/staff/finance/addcate', data)
}

/** 修改合同种类：POST /staff/finance/updatecate */
export function updateContractCateApi(data: ContractCateSavePayload): Promise<unknown> {
  return http.post('/staff/finance/updatecate', data)
}

/** 删除合同种类：GET /staff/finance/deletecate */
export function deleteContractCateApi(contractCateId: number | string): Promise<unknown> {
  return http.get('/staff/finance/deletecate', { contractCateId })
}

/** 批量删除合同种类：POST /staff/finance/deleteCateBatch（裸 id 数组） */
export function deleteContractCateBatchApi(
  contractCateIds: Array<number | string>
): Promise<unknown> {
  return http.post('/staff/finance/deleteCateBatch', contractCateIds)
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

/** 分页查询员工合同：POST /staff/contract/pageContract */
export function pageStaffContractApi(
  params?: StaffContractQueryParams
): Promise<PageResult<StaffContractItem>> {
  return http.post<PageResult<StaffContractItem>>('/staff/contract/pageContract', params)
}

/** 新增员工合同：POST /staff/contract/save */
export function saveStaffContractApi(data: StaffContractSavePayload): Promise<unknown> {
  return http.post('/staff/contract/save', data)
}

/** 修改员工合同：POST /staff/contract/update */
export function updateStaffContractApi(data: StaffContractSavePayload): Promise<unknown> {
  return http.post('/staff/contract/update', data)
}

/** 查询员工合同附件：GET /staff/contract/getAttachById */
export function getStaffContractAttachApi(params: {
  staffContractId: number | string
}): Promise<StaffContractAttachItem[]> {
  return http.get<StaffContractAttachItem[]>('/staff/contract/getAttachById', params)
}

/**
 * 删除员工合同
 * 路径：GET /staff/contract/deleteStaffContract
 * 注意：后端入参名为 staffContactId（缺一个 a，StmStaffContractController.java:144-146），原样保留
 */
export function deleteStaffContractApi(staffContactId: number | string): Promise<unknown> {
  return http.get('/staff/contract/deleteStaffContract', { staffContactId })
}
