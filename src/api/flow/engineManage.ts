/**
 * 流程引擎配置管理接口定义与 TS 类型
 * 对照旧前端：
 * - src/store/modules/flow/manage/tache/index.js（环节增删改查与批量）
 * - src/store/modules/flow/manage/mod/index.js（流程模板增删改查与批量）
 * - src/store/modules/flow/manage/base/index.js（流程图详情保存/读取）
 * - src/store/modules/flow/manage/apply/index.js（流程应用与环节调度规则）
 * - src/api/flowRuleGroup.js（规则组/虚拟部门/规则组人员）
 * 对照后端：
 * - TacheController.java（/process/tache）
 * - ProcessModController.java（/process/mod）
 * - ProcessAppController.java（/process/app）
 * - TacheRuleController.java（/process/tacherule）
 * - DefFlowGroupController（/flowGroup）
 *
 * 接口契约零改动：路径、HTTP 方法、请求参数名与旧页面保持严格一致
 * （单行删除/启停参数名以后端 @RequestParam 为准：tacheId/modId/appId/ruleId）。
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import type {
  FlowGroupBatchAddResult,
  FlowGroupByStaffParams,
  FlowGroupItem,
  FlowGroupPageParams,
  FlowGroupSavePayload,
  FlowGroupStaffItem,
  FlowGroupStaffPageParams,
  ModSavePayload,
  ProcAppItem,
  ProcAppPageParams,
  ProcAppSavePayload,
  ProcModDetailData,
  ProcModItem,
  ProcModPageParams,
  ProcModSavePayload,
  StationItem,
  StationPageParams,
  TacheItem,
  TachePageParams,
  TacheRuleItem,
  TacheRulePageParams,
  TacheRuleSavePayload,
  TacheSavePayload,
  VirtualOrgItem,
  VirtualOrgPageParams,
  VirtualOrgSavePayload,
  WfCateItem,
  WfCateListParams,
  WfInfoItem,
  WfInfoListParams
} from './engineManageTypes'

/** 后端分页响应统一结构（PageInfo：list/total/pageNum/pageSize/pages） */
export type EnginePageResult<T> = PageResult<T>

/** 批量操作入参（旧 doBatchOption：POST 原始 ID 数组） */
export type EngineBatchIds = Array<number | string>

// 类型统一从 engineManageTypes 再导出，保持页面侧单一声明来源
export type {
  FlowGroupBatchAddResult,
  FlowGroupByStaffParams,
  FlowGroupItem,
  FlowGroupPageParams,
  FlowGroupSavePayload,
  FlowGroupStaffItem,
  FlowGroupStaffPageParams,
  ModFlowLink,
  ModFlowNode,
  ModSavePayload,
  ProcAppItem,
  ProcAppPageParams,
  ProcAppSavePayload,
  ProcModDetailData,
  ProcModItem,
  ProcModPageParams,
  ProcModSavePayload,
  StationItem,
  StationPageParams,
  TacheItem,
  TachePageParams,
  TacheRuleItem,
  TacheRulePageParams,
  TacheRuleSavePayload,
  TacheSavePayload,
  VirtualOrgItem,
  VirtualOrgPageParams,
  VirtualOrgSavePayload,
  WfCateItem,
  WfCateListParams,
  WfInfoItem,
  WfInfoListParams
} from './engineManageTypes'

// ===================== 环节配置 /process/tache =====================

/**
 * 分页查询环节列表：GET /process/tache/page
 * @backend-debt(BD-205) 流程引擎定义单行删/启停误用 GET 写库、新增直绑实体返雪花 ID 而改删返空串
 * @security-debt(SEC-204)
 */
export function pageTacheApi(params?: TachePageParams): Promise<EnginePageResult<TacheItem>> {
  return http.get<EnginePageResult<TacheItem>>('/process/tache/page', params)
}

/** 新增环节：POST /process/tache/add（TacheController:88 返 seqId） */
export function addTacheApi(data: TacheSavePayload): Promise<number | string> {
  return http.post<number | string>('/process/tache/add', data)
}

/** 修改环节：POST /process/tache/update */
export function updateTacheApi(data: TacheSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/tache/update', data)
}

/** 删除环节：GET /process/tache/delete（参数 tacheId，对齐 TacheController:120） */
export function deleteTacheApi(tacheId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/tache/delete', { tacheId })
}

/** 启用环节：GET /process/tache/enable */
export function enableTacheApi(tacheId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/tache/enable', { tacheId })
}

/** 停用环节：GET /process/tache/disable */
export function disableTacheApi(tacheId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/tache/disable', { tacheId })
}

/** 批量删除环节：POST /process/tache/deleteBatch（请求体为 ID 数组） */
export function deleteTacheBatchApi(ids: EngineBatchIds): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/tache/deleteBatch', ids)
}

/** 批量启用环节：POST /process/tache/enableBatch */
export function enableTacheBatchApi(ids: EngineBatchIds): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/tache/enableBatch', ids)
}

/** 批量停用环节：POST /process/tache/disableBatch */
export function disableTacheBatchApi(ids: EngineBatchIds): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/tache/disableBatch', ids)
}

// ===================== 流程模板 /process/mod =====================

/** 分页查询流程模板列表：GET /process/mod/page */
export function pageProcModApi(params?: ProcModPageParams): Promise<EnginePageResult<ProcModItem>> {
  return http.get<EnginePageResult<ProcModItem>>('/process/mod/page', params)
}

/** 新增流程模板：POST /process/mod/add（ProcessModController:162 返 modId） */
export function addProcModApi(data: ProcModSavePayload): Promise<number | string> {
  return http.post<number | string>('/process/mod/add', data)
}

/** 修改流程模板：POST /process/mod/update */
export function updateProcModApi(data: ProcModSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/mod/update', data)
}

/** 删除流程模板：GET /process/mod/delete（参数 modId，对齐 ProcessModController:195） */
export function deleteProcModApi(modId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/mod/delete', { modId })
}

/** 启用流程模板：GET /process/mod/enable */
export function enableProcModApi(modId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/mod/enable', { modId })
}

/** 停用流程模板：GET /process/mod/disable */
export function disableProcModApi(modId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/mod/disable', { modId })
}

/** 批量删除流程模板：POST /process/mod/deleteBatch */
export function deleteProcModBatchApi(ids: EngineBatchIds): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/mod/deleteBatch', ids)
}

/** 批量启用流程模板：POST /process/mod/enableBatch */
export function enableProcModBatchApi(ids: EngineBatchIds): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/mod/enableBatch', ids)
}

/** 批量停用流程模板：POST /process/mod/disableBatch */
export function disableProcModBatchApi(ids: EngineBatchIds): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/mod/disableBatch', ids)
}

/** 按模板 ID 获取流程图详情：GET /process/mod/infoDetail（参数 modId） */
export function getProcModDetailApi(modId: number | string): Promise<ProcModDetailData> {
  return http.get<ProcModDetailData>('/process/mod/infoDetail', { modId })
}

/** 按流程应用 ID 获取流程图详情：GET /process/mod/infoDetailByWfId（参数 wfId） */
export function getProcModDetailByWfIdApi(wfId: number | string): Promise<ProcModDetailData> {
  return http.get<ProcModDetailData>('/process/mod/infoDetailByWfId', { wfId })
}

/** 保存流程图详情：POST /process/mod/saveDetail（GoJS GraphLinksModel 兼容五字段载荷） */
export function saveProcModDetailApi(data: ModSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/mod/saveDetail', data)
}

// ===================== 流程应用 /process/app =====================

/** 分页查询流程应用列表：GET /process/app/page */
export function pageProcAppApi(params?: ProcAppPageParams): Promise<EnginePageResult<ProcAppItem>> {
  return http.get<EnginePageResult<ProcAppItem>>('/process/app/page', params)
}

/** 新增流程应用：POST /process/app/add（ProcessAppController:127 返 appId） */
export function addProcAppApi(data: ProcAppSavePayload): Promise<number | string> {
  return http.post<number | string>('/process/app/add', data)
}

/** 修改流程应用：POST /process/app/update */
export function updateProcAppApi(data: ProcAppSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/app/update', data)
}

/** 删除流程应用：GET /process/app/delete（参数 appId，对齐 ProcessAppController:196） */
export function deleteProcAppApi(appId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/app/delete', { appId })
}

/** 启用流程应用：GET /process/app/enable */
export function enableProcAppApi(appId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/app/enable', { appId })
}

/** 停用流程应用：GET /process/app/disable */
export function disableProcAppApi(appId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/app/disable', { appId })
}

/** 批量删除流程应用：POST /process/app/deleteBatch */
export function deleteProcAppBatchApi(ids: EngineBatchIds): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/app/deleteBatch', ids)
}

// ===================== 环节调度规则 /process/tacherule =====================

/** 分页查询环节调度规则列表：GET /process/tacherule/page（后端强制要求 appId） */
export function pageTacheRuleApi(
  params?: TacheRulePageParams
): Promise<EnginePageResult<TacheRuleItem>> {
  return http.get<EnginePageResult<TacheRuleItem>>('/process/tacherule/page', params)
}

/** 查询应用下可配置环节列表：GET /process/tacherule/listWfTache（参数 appId） */
export function listWfTacheApi(appId: number | string): Promise<TacheItem[]> {
  return http.get<TacheItem[]>('/process/tacherule/listWfTache', { appId })
}

/** 新增环节调度规则：POST /process/tacherule/add（TacheRuleController:163 返 seqId） */
export function addTacheRuleApi(data: TacheRuleSavePayload): Promise<number | string> {
  return http.post<number | string>('/process/tacherule/add', data)
}

/** 修改环节调度规则：POST /process/tacherule/update */
export function updateTacheRuleApi(data: TacheRuleSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/tacherule/update', data)
}

/** 删除环节调度规则：GET /process/tacherule/delete（参数 ruleId，对齐 TacheRuleController:214） */
export function deleteTacheRuleApi(ruleId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/tacherule/delete', { ruleId })
}

/** 启用环节调度规则：GET /process/tacherule/enable */
export function enableTacheRuleApi(ruleId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/tacherule/enable', { ruleId })
}

/** 停用环节调度规则：GET /process/tacherule/disable */
export function disableTacheRuleApi(ruleId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/tacherule/disable', { ruleId })
}

// ===================== 流程规则组 /flowGroup =====================

/**
 * 分页查询规则组列表：GET /flowGroup/page
 * @backend-debt(BD-206) DefFlowGroupController 全 18 端点零权限注解，直绑 DefFlowGroup/SmOrg 实体
 * @security-debt(SEC-203)
 */
export function pageFlowGroupApi(
  params?: FlowGroupPageParams
): Promise<EnginePageResult<FlowGroupItem>> {
  return http.get<EnginePageResult<FlowGroupItem>>('/flowGroup/page', params)
}

/** 获取规则组详情：GET /flowGroup/info */
export function getFlowGroupApi(groupId: number | string): Promise<FlowGroupItem> {
  return http.get<FlowGroupItem>('/flowGroup/info', { groupId })
}

/** 新增规则组：POST /flowGroup/add（DefFlowGroupController:110 返保存后的 DefFlowGroup） */
export function addFlowGroupApi(data: FlowGroupSavePayload): Promise<FlowGroupItem> {
  return http.post<FlowGroupItem>('/flowGroup/add', data)
}

/** 修改规则组：POST /flowGroup/update */
export function updateFlowGroupApi(data: FlowGroupSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/flowGroup/update', data)
}

/** 删除规则组：POST /flowGroup/delete（请求体 { groupId }） */
export function deleteFlowGroupApi(groupId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/flowGroup/delete', { groupId })
}

/** 停用规则组：POST /flowGroup/stop（请求体 { groupId }） */
export function stopFlowGroupApi(groupId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/flowGroup/stop', { groupId })
}

/** 启用规则组：POST /flowGroup/start（请求体 { groupId }） */
export function startFlowGroupApi(groupId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/flowGroup/start', { groupId })
}

/** 分页查询虚拟部门列表：GET /flowGroup/virtualOrg/page */
export function pageVirtualOrgApi(
  params?: VirtualOrgPageParams
): Promise<EnginePageResult<VirtualOrgItem>> {
  return http.get<EnginePageResult<VirtualOrgItem>>('/flowGroup/virtualOrg/page', params)
}

/** 新增虚拟部门：POST /flowGroup/virtualOrg/add（DefFlowGroupController:266 返保存后的 SmOrg） */
export function addVirtualOrgApi(data: VirtualOrgSavePayload): Promise<VirtualOrgItem> {
  return http.post<VirtualOrgItem>('/flowGroup/virtualOrg/add', data)
}

/** 修改虚拟部门：POST /flowGroup/virtualOrg/update */
export function updateVirtualOrgApi(data: VirtualOrgSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/flowGroup/virtualOrg/update', data)
}

/** 删除虚拟部门：POST /flowGroup/virtualOrg/delete */
export function deleteVirtualOrgApi(orgId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/flowGroup/virtualOrg/delete', { orgId })
}

/** 分页查询规则组内员工列表：GET /flowGroup/staffList */
export function pageFlowGroupStaffApi(
  params?: FlowGroupStaffPageParams
): Promise<EnginePageResult<FlowGroupStaffItem>> {
  return http.get<EnginePageResult<FlowGroupStaffItem>>('/flowGroup/staffList', params)
}

/** 添加员工到规则组：POST /flowGroup/addStaff（DefFlowGroupController:178 返 BatchAddResult） */
export function addFlowGroupStaffApi(data: {
  groupId: number | string
  staffIds: Array<number | string>
}): Promise<FlowGroupBatchAddResult> {
  return http.post<FlowGroupBatchAddResult>('/flowGroup/addStaff', data)
}

/** 按部门/岗位条件批量添加员工到规则组：POST /flowGroup/addStaffByCondition */
export function addFlowGroupStaffByConditionApi(data: {
  groupId: number | string
  orgId?: number | string
  stationId?: number | string
}): Promise<FlowGroupBatchAddResult> {
  return http.post<FlowGroupBatchAddResult>('/flowGroup/addStaffByCondition', data)
}

/** 移除规则组员工：POST /flowGroup/removeStaff */
export function removeFlowGroupStaffApi(data: {
  groupId: number | string
  staffIds: Array<number | string>
}): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/flowGroup/removeStaff', data)
}

/** 员工维度查询其所属规则组：GET /flowGroup/listByStaffId */
export function listFlowGroupByStaffIdApi(
  params?: FlowGroupByStaffParams
): Promise<FlowGroupItem[]> {
  return http.get<FlowGroupItem[]>('/flowGroup/listByStaffId', params)
}

// ===================== 岗位 /staff/station =====================

/** 分页查询企业岗位列表：GET /staff/station/page（旧 listAllStation，供调度规则指定岗位使用） */
export function pageStationApi(params?: StationPageParams): Promise<EnginePageResult<StationItem>> {
  return http.get<EnginePageResult<StationItem>>('/staff/station/page', params)
}

// ===================== 流程列表与分类 /wf =====================

/** 获取流程简要信息列表（规则组流程类型下拉）：GET /wf/list */
export function listWfInfoApi(params?: WfInfoListParams): Promise<WfInfoItem[]> {
  return http.get<WfInfoItem[]>('/wf/list', params)
}

/** 获取流程分类列表（左侧流程分类筛选）：GET /wf/cate/list */
export function listFlowCateApi(params?: WfCateListParams): Promise<WfCateItem[]> {
  return http.get<WfCateItem[]>('/wf/cate/list', params)
}
