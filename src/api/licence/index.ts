/**
 * 证照办理与证照管理模块接口（任务卡 T-0028 / T-0078）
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
 * @security-debt(SEC-540) 后端残留两个 0 权限注解破坏性接口 GET /licence/cate/test（LicenceCateController.java:216-220）
 * 与 GET /licence/info/test（LicenceInfoController.java:537-541），调用即跨全库软删个人证照分类树（LI-173⑦）；
 * 本模块严禁封装或触发上述两端点。
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）
 */

import { http, downloadAndSaveBlob, uploadFiles } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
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
 * 对照旧 store/modules/licenceManage/index.js:16-20、后端 LicenceCateController.java:42-45
 * @backend-debt(BD-001) 类别节点可空数值字段经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-540) 证照分类模块未统一权限校验与树查询性能模型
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
 * 对照旧 store/modules/licenceManage/index.js:23-27、后端 LicenceCateController.java:158-200
 * @backend-debt(BD-001) 树节点可空计费字段（price/isFree）在 null 时序列化为 ""
 * @backend-debt(BD-540) 后端 findSubCate 递归 N+1 查库且忽略 upCateId 入参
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
 * 对照旧 store/modules/licenceManage/index.js:31-35、后端 LicenceCateController.java:127-152
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 软删写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷为无参空串，统一以 OaEmptyResult 收口
 * @backend-debt(BD-540) findById(cateId) 未校验当前会话 entId 归属
 */
export function removeLicenceCateApi(params: { cateId: number | string }): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/licence/cate/info/remove', params)
}

/**
 * 新增证照类别
 * 路径：GET /licence/cate/info/save，参数 { upCateId, cateName, licenceType }
 * 对照旧 store/modules/licenceManage/index.js:37-41、后端 LicenceCateController.java:55-71
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 新增写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-540) 上级类别 findById(upCateId) 缺失 entId 租户归属校验
 */
export function saveLicenceCateApi(params: {
  upCateId: number | string
  cateName: string
  licenceType: number | string
}): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/licence/cate/info/save', params)
}

/**
 * 修改证照类别
 * 路径：GET /licence/cate/info/update，参数 { cateId, cateName, licenceType, price?, isFree? }
 * 对照旧 TypeSetting.vue:225-229、后端 LicenceCateController.java:81-119
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 修改写操作误用幂等 GET
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-540) LicenceCateController.java:114 对 required=false 的 Integer isFree 直接拆箱判 == 0，缺传即 NPE
 */
export function updateLicenceCateApi(params: {
  cateId: number | string
  cateName: string
  licenceType: number | string
  price?: number | string
  isFree?: number | string
}): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/licence/cate/info/update', params)
}

/**
 * 按公司查询证照类别树（持有人视图左栏）
 * 路径：POST /licence/cate/getLicenceCateByCompany，请求体 {}
 * 对照旧 Search.vue:639、后端 LicenceCateController.java:223-237
 * @backend-debt(BD-006) 纯只读树查询误用 POST 且声明未使用的 Map 请求体
 * @backend-debt(BD-540) 持有人视图将身份证号复用为叶子节点 cateId，且未标注权限码
 */
export function getLicenceCateByCompanyApi(): Promise<LicenceCateTree> {
  return http.post<LicenceCateTree>('/licence/cate/getLicenceCateByCompany', {})
}

/**
 * 按公司查询持有人下拉列表（录入弹窗关联公司、持证人编辑所属公司）
 * 路径：POST /licence/cate/getHolderByCompanyList，请求体 {}
 * 对照旧 LicenceManEdit.vue:539、Maintain.vue:1238、后端 LicenceCateController.java:239-245
 * @backend-debt(BD-006) 纯只读下拉误用 POST + Map，返回裸 Map<Long, String> 键值对
 * @backend-debt(BD-540) 下拉接口缺失权限码与租户隔离约束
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
 * 对照旧 Search.vue:410-418,624-627、后端 LicenceInfoController.java:77-116
 * @backend-debt(BD-001) 证照行可空数值与时间列经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-005) 入参 Map<String, String> 裸调 Integer.parseInt 解析页码
 * @backend-debt(BD-541) 允许请求参数 entId 覆盖当前会话租户且递归 getSubLicenceCateIds 存在 N+1
 * @security-debt(SEC-541) 分页接口缺失权限注解且响应裸返明文 idCard
 */
export function pageLicenceInfoApi(
  params: LicencePageQueryParams
): Promise<PageResult<LicenceInfoItem>> {
  return http.get<PageResult<LicenceInfoItem>>('/licence/info/page', params)
}

/**
 * 录入证照信息（请求体为数组，旧页面仅传选中行）
 * 路径：POST /licence/info/input
 * 对照旧 Edit.vue:235、Maintain.vue:926、后端 LicenceInfoController.java:228-280
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-542) LicenceInfoController.java:236-254 仅校验并触发首条记录 get(0) 计费，多行遍历校验已被注释
 */
export function inputLicenceInfoApi(list: LicenceInfoItem[]): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/info/input', list)
}

/**
 * 删除证照信息（请求体为证照 ID 数组）
 * 路径：POST /licence/info/delete
 * 对照旧 store/modules/licenceManage/index.js:59-62、后端 LicenceInfoController.java:385-402
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-543) 批量软删循环 findById/update 缺失 entId 校验且无事务保护
 */
export function deleteLicenceInfoApi(licenceIds: (number | string)[]): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/info/delete', licenceIds)
}

/**
 * 修改证照信息
 * 路径：POST /licence/info/update，请求体为整行证照（issuing/yearlyInspection 为时间戳）
 * 对照旧 store/modules/licenceManage/index.js:65-70、后端 LicenceInfoController.java:410-435
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-543) 按 licenceId 单查更新未核验当前会话 entId 归属
 */
export function updateLicenceInfoApi(info: LicenceInfoItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/info/update', info)
}

/**
 * 修改证照信息 V2（持有人视图编辑证照，issuing/yearlyInspection 为日期字符串）
 * 路径：POST /licence/info/updateLicenceInfoV2
 * 对照旧 Maintain.vue:1373、后端 LicenceInfoController.java:588-633
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-544) 新增分支 findBy("idCard").get(0) 空列表越界、编辑分支缺判空与 entId 校验
 * @security-debt(SEC-541) 0 权限注解即可新增或篡改任意 licenceId 证照记录
 */
export function updateLicenceInfoV2Api(
  info: LicenceEditLicenceV2Payload | LicenceInfoItem
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/info/updateLicenceInfoV2', info)
}

/**
 * 变更持有人（批量改持证人信息与归属公司）
 * 路径：POST /licence/info/updateHolder，请求体 { licenceIdList, ownerName, sex, idCard, companyId }
 * 对照旧 Maintain.vue:1265-1273、后端 LicenceInfoController.java:553-586
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 使用万能 Map<String, Object> 接收请求体并强制类型转换
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-544) 裸强转 (Long) params.get("companyId") 易抛 ClassCastException 且循环更新无判空与 entId 校验
 * @security-debt(SEC-541) 0 权限注解即可批量篡改任意证照持有人与身份证号
 */
export function updateHolderApi(params: LicenceUpdateHolderParams): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/info/updateHolder', params)
}

/**
 * 根据证照 ID 获取附件列表
 * 路径：GET /licence/info/listAttachs，参数 { licenceId }
 * 对照旧 Search.vue:748、后端 LicenceInfoController.java:468-488
 * @backend-debt(BD-004) 响应 seqId/fileId 为 64 位雪花主键
 * @backend-debt(BD-543) 逐条 N+1 查 sm_file 且文件记录缺失时 BeanUtils.copyProperties 直接 NPE
 */
export function listAttachsApi(params: {
  licenceId: number | string
}): Promise<LicenceAttachItem[]> {
  return http.get<LicenceAttachItem[]>('/licence/info/listAttachs', params)
}

/**
 * 批量添加证照附件
 * 路径：POST /licence/info/addAttachs，请求体 [{ licenceId, attachId }]
 * 对照旧 Maintain.vue:1046-1054、后端 LicenceInfoController.java:442-460
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-543) 批量绑定循环 save 无事务且不核验证照与文件归属
 */
export function addAttachsApi(
  list: { licenceId: number | string; attachId: number | string }[]
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/info/addAttachs', list)
}

/**
 * 批量删除证照附件（按 seqId）
 * 路径：POST /licence/info/removeAttachs，请求体为 seqId 数组
 * 对照旧 Maintain.vue:1103、后端 LicenceInfoController.java:495-506
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-543) 循环 deleteById 缺失 entId 租户边界校验
 */
export function removeAttachsApi(seqIds: (number | string)[]): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/info/removeAttachs', seqIds)
}

/**
 * 按附件 ID 删除证照附件（持有人视图卡片内删除）
 * 路径：POST /licence/info/removeAttachByAttachId，请求体为裸 attachId
 * 对照旧 Maintain.vue:1388、后端 LicenceInfoController.java:509-515
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 请求体为裸 @RequestBody Long attachId 标量
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-543) 按 attachId 删除缺失 entId 校验
 * @security-debt(SEC-541) 0 权限注解即可跨租户删除任意证照附件关联
 */
export function removeAttachByAttachIdApi(attachId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/info/removeAttachByAttachId', attachId)
}

/**
 * 按持证人查询证照（持有人视图）
 * 路径：POST /licence/info/getLicenceByHolder，请求体 { idCard, ownerName }
 * 对照旧 Search.vue:672、后端 LicenceInfoController.java:543-550
 * @backend-debt(BD-006) 纯只读查询误用 POST + Map<String, Object>
 * @backend-debt(BD-544) 持有人视图聚合接口无权限注解且嵌套返回明文 idCard
 * @security-debt(SEC-541) 裸返持证人明文身份证号与全部证件明细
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
 * 对照旧 Edit.vue:249-252（window.open + ?token=）、后端 LicenceInfoController.java:288-310
 * @backend-debt(BD-044) 使用 gb2312/iso8859-1 手工拼接 Content-Disposition 与旧 .xls 模板
 * @backend-debt(BD-542) 控制器手工写入 Access-Control-Allow-Origin: * 通配 CORS 响应头
 */
export function downloadLicenceTemplateApi(): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/licence/info/template/file', undefined, '证照.xls')
}

/**
 * 导入证照 Excel（multipart，字段名 file）
 * 路径：POST /licence/info/import
 * 对照旧 Edit.vue:254-270（util.uploadFile）、后端 LicenceInfoController.java:318-377
 * @backend-debt(BD-001) 导入成功返无参 Result.success()（data: ""）
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-542) 落盘临时 Excel 文件未清理、后缀截取缺判空且硬编码仅支持个人证照
 */
export async function importLicenceInfoApi(file: File): Promise<OaEmptyResult> {
  return uploadFiles<OaEmptyResult>('/licence/info/import', file)
}

/**
 * 导出公司证照（LI-103：改 Blob 鉴权下载）
 * 路径：GET /licence/info/outPutLicenceCompany，参数同分页查询
 * 对照旧 Search.vue:585-588、后端 LicenceInfoController.java:119-147
 * @backend-debt(BD-043) 写出二进制流后仍返回 Result 对象
 * @backend-debt(BD-044) 依赖旧 ExcelExportHelper 双轨导出编码
 * @backend-debt(BD-541) 允许入参 entId 覆盖租户且 0 权限注解
 * @security-debt(SEC-541) 公司证照台账导出缺失 @RequiresPermissions 校验
 */
export function exportLicenceCompanyApi(
  params: LicencePageQueryParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/licence/info/outPutLicenceCompany', params, '公司证照导出.xls')
}

/**
 * 导出个人证照（LI-103：改 Blob 鉴权下载）
 * 路径：GET /licence/info/outPutLicence，参数同分页查询
 * 对照旧 Search.vue:590-592、后端 LicenceInfoController.java:151-194
 * @backend-debt(BD-043) 写出二进制流后仍返回 Result 对象
 * @backend-debt(BD-044) 依赖旧 ExcelExportHelper 双轨导出编码
 * @backend-debt(BD-541) 允许入参 entId 覆盖租户且 0 权限注解
 * @security-debt(SEC-541) 个人证照导出 0 权限注解裸泄持证人身份证号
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
 * 对照旧 BackWarnSet.vue:158-170、后端 LicenceBackWarnController.java:62-68
 * @backend-debt(BD-001) 未配置记录时 findOneBy 返回 null，经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-545) 归还预警详情返回多态对象或空串且缺权限注解
 */
export function getLicenceWarnInfoApi(): Promise<LicenceBackWarnItem | null | string> {
  return http.get<LicenceBackWarnItem | null | string>('/licence/warn/info')
}

/**
 * 保存归还提醒配置（表单值 + 原配置其余字段，对齐旧 onSave 合并逻辑）
 * 路径：POST /licence/warn/save
 * 对照旧 BackWarnSet.vue:196-218、后端 LicenceBackWarnController.java:39-55
 * @backend-debt(BD-004) 成功返回 64 位雪花主键 seqId
 * @backend-debt(BD-007) 写接口成功返回主键与无参空串混排，统一以 OaEmptyResult 收口
 * @backend-debt(BD-009) 编辑分支调用 updateByPrimaryKey 全列覆盖，须回传原记录全部字段
 * @backend-debt(BD-545) 更新分支未核验 seqId 归属当前会话 entId
 * @security-debt(SEC-541) 归还预警保存端点缺失 @RequiresPermissions 校验
 */
export function saveLicenceWarnApi(payload: LicenceBackWarnItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/warn/save', payload)
}

/* ------------------------------------------------------------------ */
/* 四、证件费用（/licence/cost/*）                                       */
/* ------------------------------------------------------------------ */

/**
 * 分页查询证件费用登记（按公司类别）
 * 路径：POST /licence/cost/cateList，请求体 { pageNo, pageSize, entId, cateName }
 * 对照旧 Expense.vue:167、后端 LicenceCostController.java:57-63
 * @backend-debt(BD-005) 使用 Map<String, String> 裸解析页码参数
 * @backend-debt(BD-006) 纯只读分页查询误用 POST
 * @backend-debt(BD-546) 证照费用控制器全量 10 个端点均缺失权限注解
 * @security-debt(SEC-541) 证件费用登记分页 0 权限注解
 */
export function pageCateCostApi(
  params: LicenceCateCostQueryParams
): Promise<PageResult<LicenceCateCostItem>> {
  return http.post<PageResult<LicenceCateCostItem>>('/licence/cost/cateList', params)
}

/**
 * 保存证件费用登记（年金额/折价比例）
 * 路径：POST /licence/cost/saveCost，请求体为整行类别
 * 对照旧 Expense.vue:207、后端 LicenceCostController.java:65-75
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-546) 保存费率未核验 cateId 租户归属且 0 权限注解
 * @security-debt(SEC-541) 证件费用登记保存 0 权限注解
 */
export function saveCateCostApi(item: LicenceCateCostItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/cost/saveCost', item)
}

/**
 * 分页查询证件费用台账
 * 路径：POST /licence/cost/accountList，请求体 { pageNo, pageSize, ownerName, cateName, payMode, isStaff, isFree, isCompany, addItems }
 * 对照旧 Account.vue:394、后端 LicenceCostController.java:96-117
 * @backend-debt(BD-005) Map<String, String> 裸调 Integer.parseInt 解析页码
 * @backend-debt(BD-006) 纯只读台账分页误用 POST
 * @backend-debt(BD-546) 台账列表裸返持证人身份证号与费用标准且 0 权限注解
 * @security-debt(SEC-541) 证件费用台账分页 0 权限注解
 */
export function pageLicenceAccountApi(
  params: LicenceAccountQueryParams
): Promise<PageResult<LicenceAccountItem>> {
  return http.post<PageResult<LicenceAccountItem>>('/licence/cost/accountList', params)
}

/**
 * 保存/更新证件费用台账
 * 路径：POST /licence/cost/saveAccount，请求体为整行台账
 * 对照旧 Account.vue:509、后端 LicenceCostController.java:119-137
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写接口成功载荷统一以 OaEmptyResult 收口
 * @backend-debt(BD-546) BeanUtils 拷贝整行更新 DefLicenceInfo 缺失 entId 校验且 0 权限注解
 * @security-debt(SEC-541) 证件费用台账保存 0 权限注解可篡改计费口径
 */
export function saveLicenceAccountApi(item: LicenceAccountItem): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/licence/cost/saveAccount', item)
}

/**
 * 分页查询证件费用账单
 * 路径：POST /licence/cost/bill，请求体 { pageNo, pageSize, orgName, ownerName, idCard, payMode }
 * 对照旧 Bill.vue:186、后端 LicenceCostController.java:139-159
 * @backend-debt(BD-005) Map<String, String> 裸调 Integer.parseInt 解析页码
 * @backend-debt(BD-006) 纯只读账单分页误用 POST
 * @backend-debt(BD-546) DefLicenceInfoMapper.xml:361 漏逗号 SQL 语法缺陷（LI-173①）、硬编码 ent_id=1 且 LEFT JOIN 退化
 * @security-debt(SEC-541) 证件费用账单分页 0 权限注解且存在 CONCAT 语法缺陷
 */
export function pageLicenceBillApi(
  params: LicenceBillQueryParams
): Promise<PageResult<LicenceBillItem>> {
  return http.post<PageResult<LicenceBillItem>>('/licence/cost/bill', params)
}

/**
 * 导出费用账单（LI-103：改 Blob 鉴权下载）
 * 路径：GET /licence/cost/downBill
 * 对照旧 Bill.vue:204-211（window.open + ?token=）、后端 LicenceCostController.java:161-202
 * @backend-debt(BD-044) EasyExcel 写出 .xlsx MIME 却拼接 .xls 后缀且误用字面量 replace("\\+", "%20")
 * @backend-debt(BD-546) 复用 selectBill SQL 存在 ownerName 漏逗号语法缺陷与硬编码 ent_id=1
 * @security-debt(SEC-541) 费用账单导出 0 权限注解裸泄持证人身份证号与费用汇总
 */
export function downloadLicenceBillApi(
  params: LicenceBillQueryParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/licence/cost/downBill', params, '证照费用账单.xls')
}

/**
 * 导出费用明细（LI-103：改 Blob 鉴权下载）
 * 路径：GET /licence/cost/downAccount
 * 对照旧 Account.vue:593-600（window.open + ?token=）、后端 LicenceCostController.java:204-220
 * @backend-debt(BD-044) EasyExcel 写出 .xlsx MIME 却拼接 .xls 后缀且误用字面量 replace("\\|", "%20")
 * @backend-debt(BD-546) 导出接口 0 权限注解且未做租户与字段脱敏边界控制
 * @security-debt(SEC-541) 费用明细导出 0 权限注解裸泄持证人身份证号与台账明细
 */
export function downloadLicenceAccountApi(
  params: LicenceAccountQueryParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob('/licence/cost/downAccount', params, '证照费用明细表.xls')
}
