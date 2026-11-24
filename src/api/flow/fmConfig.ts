/**
 * 流程引擎配置（一）接口定义与 TS 类型
 * 覆盖流程类型（/wf/cate/*）、流程类型模板（/wf/cate/mod/*）、
 * 流程信息（/wf/*）与流程信息模板（/wf/mod/*）四组契约。
 * 接口契约零改动，逐条对照旧前端：
 * - src/store/modules/flow/form/fm_config/fm_cate/index.js
 * - src/store/modules/flow/form/fm_config/fm_cate_mod/index.js
 * - src/store/modules/flow/form/fm_config/fm_info/index.js
 * - src/store/modules/flow/form/fm_config/fm_info_mod/index.js
 * - src/views/flow/form/fm_config/fm_cate/Index.vue、Edit.vue、CateModSelector.vue
 * - src/views/flow/form/fm_config/fm_cate_mod/Index.vue、Edit.vue
 * - src/views/flow/form/fm_config/fm_info/Index.vue、Edit.vue、FlowModSelector.vue、LinkFlow.vue
 * - src/views/flow/form/fm_config/fm_info_mod/Index.vue、Edit.vue
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'

/** 流程类型行数据（GET /wf/cate/page、GET /wf/cate/list） */
export interface FlowCateItem {
  wfCateId?: number | string
  entId?: number | string
  cateModId?: number | string
  cateName?: string
  cateIcon?: string
  cateDesc?: string
  sort?: number | string
  state?: number
  deleteMark?: number
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
}

/** 流程类型模板行数据（GET /wf/cate/mod/page、GET /wf/cate/mod/list） */
export interface FlowCateModItem {
  cateModId?: number | string
  cateName?: string
  cateIcon?: string
  cateDesc?: string
  sort?: number | string
  state?: number
  deleteMark?: number
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
}

/** 流程信息行数据（GET /wf/page、GET /wf/list） */
export interface FlowInfoItem {
  wfId?: number | string
  wfModId?: number | string
  entId?: number | string
  wfName?: string
  wfCode?: string
  initial?: string
  wfCateId?: number | string
  wfCateName?: string
  wfDesc?: string
  baseUrl?: string
  mobUrl?: string
  sort?: number | string
  state?: number
  isCommon?: number
  deleteMark?: number
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
}

/** 流程信息模板行数据（GET /wf/mod/page、GET /wf/mod/listCanAddWfMod） */
export interface FlowInfoModItem {
  wfModId?: number | string
  wfName?: string
  wfCode?: string
  initial?: string
  cateModId?: number | string
  wfCateModName?: string
  wfCateName?: string
  baseUrl?: string
  mobUrl?: string
  state?: number
  tacheType?: number
  wfDesc?: string
  sort?: number | string
  isCommon?: number
  deleteMark?: number
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
}

/** 流程类型分页查询参数（对照 fm_cate/Index.vue:92-99） */
export interface FlowCateQueryParams {
  cateName?: string
  state?: number | string | null
  entId?: string | number
  deleteMark?: number
  pageNo?: number
  pageSize?: number
}

/** 流程类型模板分页查询参数（对照 fm_cate_mod/Index.vue:79-86） */
export interface FlowCateModQueryParams {
  cateName?: string
  state?: number | string | null
  entId?: string | number
  deleteMark?: number
  pageNo?: number
  pageSize?: number
}

/** 流程信息分页查询参数（对照 fm_info/Index.vue:98-106） */
export interface FlowInfoQueryParams {
  wfName?: string
  wfCateId?: string | number
  state?: number | string | null
  entId?: string | number
  deleteMark?: number
  pageNo?: number
  pageSize?: number
}

/** 流程信息模板分页查询参数（对照 fm_info_mod/Index.vue:92-100） */
export interface FlowInfoModQueryParams {
  wfName?: string
  cateModId?: string | number
  state?: number | string | null
  entId?: string | number
  deleteMark?: number
  pageNo?: number
  pageSize?: number
}

/** 流程类型新增/修改请求体（对照 fm_cate/Edit.vue:44-84） */
export interface FlowCateSavePayload {
  wfCateId?: number | string
  entId?: string | number
  cateModId?: number | string
  cateName?: string
  cateIcon?: string
  sort?: number | string
  state?: number
  cateDesc?: string
}

/** 流程类型模板新增/修改请求体（对照 fm_cate_mod/Edit.vue:46-78） */
export interface FlowCateModSavePayload {
  cateModId?: number | string
  cateName?: string
  cateIcon?: string
  sort?: number | string
  state?: number
  cateDesc?: string
}

/** 流程信息新增/修改请求体（对照 fm_info/Edit.vue:47-86） */
export interface FlowInfoSavePayload {
  wfId?: number | string
  entId?: string | number
  wfName?: string
  wfCateId?: number | string | null
  state?: number
  wfDesc?: string
  sort?: number | string
  isCommon?: number
}

/** 流程信息模板新增/修改请求体（对照 fm_info_mod/Edit.vue:88-143） */
export interface FlowInfoModSavePayload {
  wfModId?: number | string
  wfName?: string
  wfCode?: string
  cateModId?: number | string | null
  baseUrl?: string
  mobUrl?: string
  state?: number
  tacheType?: number
  wfDesc?: string
  sort?: number | string
  isCommon?: number
}

/** 批量操作 ID 数组请求体（deleteBatch / enableBatch / disableBatch） */
export type BatchIdsPayload = Array<number | string>

/** 关联流程保存请求体（对照 fm_info/LinkFlow.vue:194-198） */
export interface FlowRelaWfSavePayload {
  wfId?: number | string
  relaWfIds?: string
  entId?: string | number
}

// ==================== 流程类型（/wf/cate/*） ====================

/**
 * 分页查询流程类型：GET /wf/cate/page
 * @backend-debt(BD-204) 流程类型/模板配置单行删与启停全用 GET 写库、读取端点零权限、权限码错拼 wf:case:mod:*
 * @security-debt(SEC-204)
 */
export function pageFlowCateApi(params: FlowCateQueryParams): Promise<PageResult<FlowCateItem>> {
  return http.get<PageResult<FlowCateItem>>('/wf/cate/page', params)
}

/** 流程类型下拉列表：GET /wf/cate/list */
export function listFlowCateApi(params?: FlowCateQueryParams): Promise<FlowCateItem[]> {
  return http.get<FlowCateItem[]>('/wf/cate/list', params)
}

/** 从流程类型模板库添加（提交 cateModIds 字符串）：POST /wf/cate/add */
export function addFlowCateFromModApi(data: { cateModIds: string }): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/cate/add', data)
}

/** 新增流程类型（完整分类对象）：POST /wf/cate/add */
export function createFlowCateApi(data: FlowCateSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/cate/add', data)
}

/** 修改流程类型：POST /wf/cate/update */
export function updateFlowCateApi(data: FlowCateSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/cate/update', data)
}

/** 删除流程类型：GET /wf/cate/delete */
export function deleteFlowCateApi(wfCateId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/cate/delete', { wfCateId })
}

/** 启用流程类型：GET /wf/cate/enable */
export function enableFlowCateApi(wfCateId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/cate/enable', { wfCateId })
}

/** 停用流程类型：GET /wf/cate/disable */
export function disableFlowCateApi(wfCateId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/cate/disable', { wfCateId })
}

/** 批量删除流程类型：POST /wf/cate/deleteBatch */
export function deleteFlowCateBatchApi(ids: BatchIdsPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/cate/deleteBatch', ids)
}

/** 批量启用流程类型：POST /wf/cate/enableBatch */
export function enableFlowCateBatchApi(ids: BatchIdsPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/cate/enableBatch', ids)
}

/** 批量停用流程类型：POST /wf/cate/disableBatch */
export function disableFlowCateBatchApi(ids: BatchIdsPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/cate/disableBatch', ids)
}

// ==================== 流程类型模板（/wf/cate/mod/*） ====================

/** 分页查询流程类型模板：GET /wf/cate/mod/page */
export function pageFlowCateModApi(
  params: FlowCateModQueryParams
): Promise<PageResult<FlowCateModItem>> {
  return http.get<PageResult<FlowCateModItem>>('/wf/cate/mod/page', params)
}

/** 流程类型模板下拉列表：GET /wf/cate/mod/list */
export function listFlowCateModApi(params?: FlowCateModQueryParams): Promise<FlowCateModItem[]> {
  return http.get<FlowCateModItem[]>('/wf/cate/mod/list', params)
}

/** 查询可添加的流程类型模板：GET /wf/cate/mod/listCanAddWfCateMod */
export function listCanAddWfCateModApi(params?: { cateName?: string }): Promise<FlowCateModItem[]> {
  return http.get<FlowCateModItem[]>('/wf/cate/mod/listCanAddWfCateMod', params)
}

/** 新增流程类型模板：POST /wf/cate/mod/add（后端 WfCateModController:147 返 seqId） */
export function createFlowCateModApi(data: FlowCateModSavePayload): Promise<number | string> {
  return http.post<number | string>('/wf/cate/mod/add', data)
}

/** 修改流程类型模板：POST /wf/cate/mod/update */
export function updateFlowCateModApi(data: FlowCateModSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/cate/mod/update', data)
}

/** 删除流程类型模板：GET /wf/cate/mod/delete */
export function deleteFlowCateModApi(cateModId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/cate/mod/delete', { cateModId })
}

/** 启用流程类型模板：GET /wf/cate/mod/enable */
export function enableFlowCateModApi(cateModId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/cate/mod/enable', { cateModId })
}

/** 停用流程类型模板：GET /wf/cate/mod/disable */
export function disableFlowCateModApi(cateModId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/cate/mod/disable', { cateModId })
}

// ==================== 流程信息（/wf/*） ====================

/** 分页查询流程信息：GET /wf/page */
export function pageFlowInfoApi(params: FlowInfoQueryParams): Promise<PageResult<FlowInfoItem>> {
  return http.get<PageResult<FlowInfoItem>>('/wf/page', params)
}

/** 流程信息下拉列表：GET /wf/list */
export function listFlowInfoApi(params?: FlowInfoQueryParams): Promise<FlowInfoItem[]> {
  return http.get<FlowInfoItem[]>('/wf/list', params)
}

/** 从流程信息模板库添加（提交 wfModIds 字符串）：POST /wf/add */
export function addFlowInfoFromModApi(data: { wfModIds: string }): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/add', data)
}

/** 新增流程信息（完整流程信息对象）：POST /wf/add */
export function createFlowInfoApi(data: FlowInfoSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/add', data)
}

/** 修改流程信息：POST /wf/update */
export function updateFlowInfoApi(data: FlowInfoSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/update', data)
}

/** 删除流程信息：GET /wf/delete */
export function deleteFlowInfoApi(wfId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/delete', { wfId })
}

/** 启用流程信息：GET /wf/enable */
export function enableFlowInfoApi(wfId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/enable', { wfId })
}

/** 停用流程信息：GET /wf/disable */
export function disableFlowInfoApi(wfId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/disable', { wfId })
}

/** 批量删除流程信息：POST /wf/deleteBatch */
export function deleteFlowInfoBatchApi(ids: BatchIdsPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/deleteBatch', ids)
}

/** 批量启用流程信息：POST /wf/enableBatch */
export function enableFlowInfoBatchApi(ids: BatchIdsPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/enableBatch', ids)
}

/** 批量停用流程信息：POST /wf/disableBatch */
export function disableFlowInfoBatchApi(ids: BatchIdsPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/disableBatch', ids)
}

/** 查询可添加的流程信息模板：GET /wf/mod/listCanAddWfMod */
export function listCanAddWfModApi(params?: {
  wfName?: string
  cateModId?: string | number
}): Promise<FlowInfoModItem[]> {
  return http.get<FlowInfoModItem[]>('/wf/mod/listCanAddWfMod', params)
}

// ==================== 关联流程（/wf/*RelaWf，保契约完整） ====================

/** 查询已关联的业务流程列表：GET /wf/listRelaWf */
export function listRelaWfApi(wfId: number | string): Promise<FlowInfoItem[]> {
  return http.get<FlowInfoItem[]>('/wf/listRelaWf', { wfId })
}

/** 查询未关联的业务流程列表：GET /wf/listCanAddRelaWf */
export function listCanAddRelaWfApi(wfId: number | string): Promise<FlowInfoItem[]> {
  return http.get<FlowInfoItem[]>('/wf/listCanAddRelaWf', { wfId })
}

/** 添加关联流程：POST /wf/addRelaWf */
export function addRelaWfApi(data: FlowRelaWfSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/addRelaWf', data)
}

/** 清空关联流程：GET /wf/clearRelaWf */
export function clearRelaWfApi(wfId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/clearRelaWf', { wfId })
}

// ==================== 流程信息模板（/wf/mod/*） ====================

/** 分页查询流程信息模板：GET /wf/mod/page */
export function pageFlowInfoModApi(
  params: FlowInfoModQueryParams
): Promise<PageResult<FlowInfoModItem>> {
  return http.get<PageResult<FlowInfoModItem>>('/wf/mod/page', params)
}

/** 新增流程信息模板：POST /wf/mod/add（后端 WfModController:157 返 seqId） */
export function createFlowInfoModApi(data: FlowInfoModSavePayload): Promise<number | string> {
  return http.post<number | string>('/wf/mod/add', data)
}

/** 修改流程信息模板：POST /wf/mod/update */
export function updateFlowInfoModApi(data: FlowInfoModSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/wf/mod/update', data)
}

/** 删除流程信息模板：GET /wf/mod/delete */
export function deleteFlowInfoModApi(wfModId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/mod/delete', { wfModId })
}

/** 启用流程信息模板：GET /wf/mod/enable */
export function enableFlowInfoModApi(wfModId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/mod/enable', { wfModId })
}

/** 停用流程信息模板：GET /wf/mod/disable */
export function disableFlowInfoModApi(wfModId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/wf/mod/disable', { wfModId })
}
