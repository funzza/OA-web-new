/**
 * 证照办理与证照管理模块接口（任务卡 T-0028）
 * 覆盖路由：/licence/* 5 条 + /licencemanage/* 11 条（共 16 条）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/licenceManage/index.js:16-104（类别树/类别增删改/证照分页/删除/修改/附件/预警）
 * - src/views/licenceManage/Edit.vue:235,251,258（录入/模板下载/导入）
 * - src/views/licenceManage/Search.vue:587,592,639,672,748（导出/公司类别树/持有人查询/附件列表）
 * - src/views/licenceManage/Maintain.vue:926,956,999,1054,1103,1161,1238,1273,1373,1388
 *   （录入/修改/删除/附件增删/公司树/持有人/变更持有人/V2 修改/按附件 id 删除）
 * - src/views/licenceManage/Expense.vue:167,207、Account.vue:394,509,597,598、Bill.vue:186,209
 * 对照后端：
 * - LicenceInfoController.java:77-78,119,151,228-229,288-289,318-319,385-386,410-411,442-443,
 *   468-469,495-496,509-510,543-544,553-554,588-589
 * - LicenceCateController.java:42-43,55-56,81-82,127-128,158-159,223-224,239-240
 * - LicenceBackWarnController.java:39-40,62-63
 * - LicenceCostController.java:57-58,65-66,96-97,119-120,139-140,161-162,204-205
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）
 */

import { http, downloadAndSaveBlob, uploadFiles } from '@/core/http'
import type { PageResult } from '@/types/api'
import type {
  LicenceAccountItem,
  LicenceAccountQueryParams,
  LicenceAttachItem,
  LicenceBackWarnItem,
  LicenceBillItem,
  LicenceBillQueryParams,
  LicenceCateCostItem,
  LicenceCateCostQueryParams,
  LicenceCateNode,
  LicenceCateTree,
  LicenceCompanyOption,
  LicenceEditLicenceV2Payload,
  LicenceHolderInfo,
  LicenceInfoItem,
  LicencePageQueryParams,
  LicenceUpdateHolderParams
} from './types'

/** 接口契约类型对外再导出（页面与 composable 统一从 @/api/licence 引入） */
export type {
  LicenceAccountItem,
  LicenceAccountQueryParams,
  LicenceAttachFileInfo,
  LicenceAttachItem,
  LicenceBackWarnItem,
  LicenceBillItem,
  LicenceBillQueryParams,
  LicenceCateCostItem,
  LicenceCateCostQueryParams,
  LicenceCateNode,
  LicenceCateTree,
  LicenceCompanyOption,
  LicenceEditLicenceV2Payload,
  LicenceHolderInfo,
  LicenceInfoItem,
  LicencePageQueryParams,
  LicenceUpdateHolderParams
} from './types'

/* ------------------------------------------------------------------ */
/* 一、证照类别（/licence/cate/*）                                      */
/* ------------------------------------------------------------------ */

/**
 * 按上级 ID 查询下级证照类别
 * 路径：GET /licence/cate/list/next，参数 { upCateId }
 * 对照旧 store/modules/licenceManage/index.js:16-20、后端 LicenceCateController.java:42-43
 */
export function listNextLicenceCateApi(params: {
  upCateId: number | string
}): Promise<LicenceCateNode[]> {
  return http.get<LicenceCateNode[]>('/licence/cate/list/next', params)
}

/**
 * 查询证照类别树
 * 路径：GET /licence/cate/cateTree，参数 { licenceType, upCateId }（均可选；
 * 旧 LicenceManEdit.vue:527 仅传 licenceType，TypeSetting.vue:155 另传 upCateId=0，后端仅读 licenceType）
 * 对照旧 store/modules/licenceManage/index.js:23-27、后端 LicenceCateController.java:158-159
 */
export function getLicenceCateTreeApi(params?: {
  licenceType?: number | string
  upCateId?: number | string
}): Promise<LicenceCateTree> {
  return http.get<LicenceCateTree>('/licence/cate/cateTree', params)
}

/**
 * 删除证照类别
 * 路径：GET /licence/cate/info/remove，参数 { cateId }
 * 对照旧 store/modules/licenceManage/index.js:31-35、后端 LicenceCateController.java:127-128
 */
export function removeLicenceCateApi(params: { cateId: number | string }): Promise<unknown> {
  return http.get<unknown>('/licence/cate/info/remove', params)
}

/**
 * 新增证照类别
 * 路径：GET /licence/cate/info/save，参数 { upCateId, cateName, licenceType }
 * 对照旧 store/modules/licenceManage/index.js:37-41、后端 LicenceCateController.java:55-56
 */
export function saveLicenceCateApi(params: {
  upCateId: number | string
  cateName: string
  licenceType: number | string
}): Promise<unknown> {
  return http.get<unknown>('/licence/cate/info/save', params)
}

/**
 * 修改证照类别
 * 路径：GET /licence/cate/info/update，参数 { cateId, cateName, licenceType, price?, isFree? }
 * 对照旧 TypeSetting.vue:225-229、后端 LicenceCateController.java:81-82
 */
export function updateLicenceCateApi(params: {
  cateId: number | string
  cateName: string
  licenceType: number | string
  price?: number | string
  isFree?: number | string
}): Promise<unknown> {
  return http.get<unknown>('/licence/cate/info/update', params)
}

/**
 * 按公司查询证照类别树（持有人视图左栏）
 * 路径：POST /licence/cate/getLicenceCateByCompany，请求体 {}
 * 对照旧 Search.vue:639、后端 LicenceCateController.java:223-224
 */
export function getLicenceCateByCompanyApi(): Promise<LicenceCateTree> {
  return http.post<LicenceCateTree>('/licence/cate/getLicenceCateByCompany', {})
}

/**
 * 按公司查询持有人下拉列表（录入弹窗关联公司、持证人编辑所属公司）
 * 路径：POST /licence/cate/getHolderByCompanyList，请求体 {}
 * 对照旧 LicenceManEdit.vue:539、Maintain.vue:1238、后端 LicenceCateController.java:239-240
 */
export function getHolderByCompanyListApi(): Promise<LicenceCompanyOption[]> {
  return http.post<LicenceCompanyOption[]>('/licence/cate/getHolderByCompanyList', {})
}

/* ------------------------------------------------------------------ */
/* 二、证照信息（/licence/info/*）                                      */
/* ------------------------------------------------------------------ */

/**
 * 分页查询证照信息
 * 路径：GET /licence/info/page，参数 { ownerName, idCard, keyword, cateId, pageNo, pageSize, licenceType }
 * 对照旧 Search.vue:410-418,624-627、后端 LicenceInfoController.java:77-78
 */
export function pageLicenceInfoApi(
  params: LicencePageQueryParams
): Promise<PageResult<LicenceInfoItem>> {
  return http.get<PageResult<LicenceInfoItem>>('/licence/info/page', params)
}

/**
 * 录入证照信息（请求体为数组，旧页面仅传选中行）
 * 路径：POST /licence/info/input
 * 对照旧 Edit.vue:235、Maintain.vue:926、后端 LicenceInfoController.java:228-229
 */
export function inputLicenceInfoApi(list: LicenceInfoItem[]): Promise<unknown> {
  return http.post<unknown>('/licence/info/input', list)
}

/**
 * 删除证照信息（请求体为证照 ID 数组）
 * 路径：POST /licence/info/delete
 * 对照旧 store/modules/licenceManage/index.js:59-62、后端 LicenceInfoController.java:385-386
 */
export function deleteLicenceInfoApi(licenceIds: (number | string)[]): Promise<unknown> {
  return http.post<unknown>('/licence/info/delete', licenceIds)
}

/**
 * 修改证照信息
 * 路径：POST /licence/info/update，请求体为整行证照（issuing/yearlyInspection 为时间戳）
 * 对照旧 store/modules/licenceManage/index.js:65-70、后端 LicenceInfoController.java:410-411
 */
export function updateLicenceInfoApi(info: LicenceInfoItem): Promise<unknown> {
  return http.post<unknown>('/licence/info/update', info)
}

/**
 * 修改证照信息 V2（持有人视图编辑证照，issuing/yearlyInspection 为日期字符串）
 * 路径：POST /licence/info/updateLicenceInfoV2
 * 对照旧 Maintain.vue:1373、后端 LicenceInfoController.java:588-589
 */
export function updateLicenceInfoV2Api(
  info: LicenceEditLicenceV2Payload | LicenceInfoItem
): Promise<unknown> {
  return http.post<unknown>('/licence/info/updateLicenceInfoV2', info)
}

/**
 * 变更持有人（批量改持证人信息与归属公司）
 * 路径：POST /licence/info/updateHolder，请求体 { licenceIdList, ownerName, sex, idCard, companyId }
 * 对照旧 Maintain.vue:1265-1273、后端 LicenceInfoController.java:553-554
 */
export function updateHolderApi(params: LicenceUpdateHolderParams): Promise<unknown> {
  return http.post<unknown>('/licence/info/updateHolder', params)
}

/**
 * 根据证照 ID 获取附件列表
 * 路径：GET /licence/info/listAttachs，参数 { licenceId }
 * 对照旧 Search.vue:748、后端 LicenceInfoController.java:468-469
 */
export function listAttachsApi(params: {
  licenceId: number | string
}): Promise<LicenceAttachItem[]> {
  return http.get<LicenceAttachItem[]>('/licence/info/listAttachs', params)
}

/**
 * 批量添加证照附件
 * 路径：POST /licence/info/addAttachs，请求体 [{ licenceId, attachId }]
 * 对照旧 Maintain.vue:1046-1054、后端 LicenceInfoController.java:442-443
 */
export function addAttachsApi(
  list: { licenceId: number | string; attachId: number | string }[]
): Promise<unknown> {
  return http.post<unknown>('/licence/info/addAttachs', list)
}

/**
 * 批量删除证照附件（按 seqId）
 * 路径：POST /licence/info/removeAttachs，请求体为 seqId 数组
 * 对照旧 Maintain.vue:1103、后端 LicenceInfoController.java:495-496
 */
export function removeAttachsApi(seqIds: (number | string)[]): Promise<unknown> {
  return http.post<unknown>('/licence/info/removeAttachs', seqIds)
}

/**
 * 按附件 ID 删除证照附件（持有人视图卡片内删除）
 * 路径：POST /licence/info/removeAttachByAttachId，请求体为裸 attachId
 * 对照旧 Maintain.vue:1388、后端 LicenceInfoController.java:509-510
 */
export function removeAttachByAttachIdApi(attachId: number | string): Promise<unknown> {
  return http.post<unknown>('/licence/info/removeAttachByAttachId', attachId)
}

/**
 * 按持证人查询证照（持有人视图）
 * 路径：POST /licence/info/getLicenceByHolder，请求体 { idCard, ownerName }
 * 对照旧 Search.vue:672、后端 LicenceInfoController.java:543-544
 */
export function getLicenceByHolderApi(params: {
  idCard?: string
  ownerName?: string
}): Promise<LicenceHolderInfo[]> {
  return http.post<LicenceHolderInfo[]>('/licence/info/getLicenceByHolder', params)
}

/**
 * 下载证照 Excel 导入模板（LI-103：改 Blob 鉴权下载，移除 URL 明文 token）
 * 路径：GET /licence/info/template/file
 * 对照旧 Edit.vue:249-252（window.open + ?token=）、后端 LicenceInfoController.java:288-289
 */
export function downloadLicenceTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/licence/info/template/file', undefined, '证照.xls')
}

/**
 * 导入证照 Excel（multipart，字段名 file）
 * 路径：POST /licence/info/import
 * 对照旧 Edit.vue:254-270（util.uploadFile）、后端 LicenceInfoController.java:318-319
 */
export async function importLicenceInfoApi(file: File): Promise<unknown> {
  return uploadFiles<unknown>('/licence/info/import', file)
}

/**
 * 导出公司证照（LI-103：改 Blob 鉴权下载）
 * 路径：GET /licence/info/outPutLicenceCompany，参数同分页查询
 * 对照旧 Search.vue:585-588、后端 LicenceInfoController.java:119-120
 */
export function exportLicenceCompanyApi(
  params: LicencePageQueryParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/licence/info/outPutLicenceCompany', params, '公司证照导出.xls')
}

/**
 * 导出个人证照（LI-103：改 Blob 鉴权下载）
 * 路径：GET /licence/info/outPutLicence，参数同分页查询
 * 对照旧 Search.vue:590-592、后端 LicenceInfoController.java:151-152
 */
export function exportLicencePersonalApi(
  params: LicencePageQueryParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/licence/info/outPutLicence', params, '个人证照导出.xls')
}

/* ------------------------------------------------------------------ */
/* 三、证照归还预警（/licence/warn/*）                                   */
/* ------------------------------------------------------------------ */

/**
 * 查询当前企业归还提醒配置
 * 路径：GET /licence/warn/info（无参数）
 * 对照旧 BackWarnSet.vue:158-170、后端 LicenceBackWarnController.java:62-63
 */
export function getLicenceWarnInfoApi(): Promise<LicenceBackWarnItem | null | string> {
  return http.get<LicenceBackWarnItem | null | string>('/licence/warn/info')
}

/**
 * 保存归还提醒配置（表单值 + 原配置其余字段，对齐旧 onSave 合并逻辑）
 * 路径：POST /licence/warn/save
 * 对照旧 BackWarnSet.vue:196-218、后端 LicenceBackWarnController.java:39-40
 */
export function saveLicenceWarnApi(payload: LicenceBackWarnItem): Promise<unknown> {
  return http.post<unknown>('/licence/warn/save', payload)
}

/* ------------------------------------------------------------------ */
/* 四、证件费用（/licence/cost/*）                                       */
/* ------------------------------------------------------------------ */

/**
 * 分页查询证件费用登记（按公司类别）
 * 路径：POST /licence/cost/cateList，请求体 { pageNo, pageSize, entId, cateName }
 * 对照旧 Expense.vue:167、后端 LicenceCostController.java:57-58
 */
export function pageCateCostApi(
  params: LicenceCateCostQueryParams
): Promise<PageResult<LicenceCateCostItem>> {
  return http.post<PageResult<LicenceCateCostItem>>('/licence/cost/cateList', params)
}

/**
 * 保存证件费用登记（年金额/折价比例）
 * 路径：POST /licence/cost/saveCost，请求体为整行类别
 * 对照旧 Expense.vue:207、后端 LicenceCostController.java:65-66
 */
export function saveCateCostApi(item: LicenceCateCostItem): Promise<unknown> {
  return http.post<unknown>('/licence/cost/saveCost', item)
}

/**
 * 分页查询证件费用台账
 * 路径：POST /licence/cost/accountList，请求体 { pageNo, pageSize, ownerName, cateName, payMode, isStaff, isFree, isCompany, addItems }
 * 对照旧 Account.vue:394、后端 LicenceCostController.java:96-97
 */
export function pageLicenceAccountApi(
  params: LicenceAccountQueryParams
): Promise<PageResult<LicenceAccountItem>> {
  return http.post<PageResult<LicenceAccountItem>>('/licence/cost/accountList', params)
}

/**
 * 保存/更新证件费用台账
 * 路径：POST /licence/cost/saveAccount，请求体为整行台账
 * 对照旧 Account.vue:509、后端 LicenceCostController.java:119-120
 */
export function saveLicenceAccountApi(item: LicenceAccountItem): Promise<unknown> {
  return http.post<unknown>('/licence/cost/saveAccount', item)
}

/**
 * 分页查询证件费用账单
 * 路径：POST /licence/cost/bill，请求体 { pageNo, pageSize, orgName, ownerName, idCard, payMode }
 * 对照旧 Bill.vue:186、后端 LicenceCostController.java:139-140
 */
export function pageLicenceBillApi(
  params: LicenceBillQueryParams
): Promise<PageResult<LicenceBillItem>> {
  return http.post<PageResult<LicenceBillItem>>('/licence/cost/bill', params)
}

/**
 * 导出费用账单（LI-103：改 Blob 鉴权下载）
 * 路径：GET /licence/cost/downBill
 * 对照旧 Bill.vue:204-211（window.open + ?token=）、后端 LicenceCostController.java:161-162
 */
export function downloadLicenceBillApi(
  params: LicenceBillQueryParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/licence/cost/downBill', params, '证照费用账单.xls')
}

/**
 * 导出费用明细（LI-103：改 Blob 鉴权下载）
 * 路径：GET /licence/cost/downAccount
 * 对照旧 Account.vue:593-600（window.open + ?token=）、后端 LicenceCostController.java:204-205
 */
export function downloadLicenceAccountApi(
  params: LicenceAccountQueryParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/licence/cost/downAccount', params, '证照费用明细表.xls')
}
