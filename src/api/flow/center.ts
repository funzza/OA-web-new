/**
 * 流程中心顶层大厅接口定义与 TS 类型
 * 对照旧前端：
 * - src/views/flow/new/New.vue:95-100
 * - src/views/flow/new/NewMod.vue:92-96
 * - src/views/flow/Index.vue:442-465, 477-488, 673-711
 * - src/store/modules/flow/index.js:15-17, 30-32, 40-42
 * - src/store/modules/flow/form/fm_config/fm_cate/index.js:71-75
 * 对照后端：
 * - ProcessTaskController.java:950-960, 1152-1178
 */

import { http, downloadAndSaveBlob } from '@/core/http'
import type { OaEmptyResult } from '@/types/api'
import type { FlowTaskPageResult } from './task'

/** 流程分类下拉项 */
export interface FlowCateItem {
  wfCateId?: number | string
  entId?: number | string
  cateModId?: number | string
  cateName?: string
  cateIcon?: string
  cateDesc?: string
  sort?: number | string
  deleteMark?: number
  state?: number
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
}

/** 流程简要定义项 */
export interface FlowWfInfoItem {
  wfId?: number | string
  wfModId?: number | string
  entId?: number | string
  wfName?: string
  wfCode?: string
  initial?: string
  baseUrl?: string
  mobUrl?: string
  wfCateId?: number | string
  wfCateName?: string
  wfDesc?: string
  sort?: number | string
  isCommon?: number
  state?: number
  deleteMark?: number
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
}

/** 流程模板简要定义项 */
export interface FlowModWfInfoItem {
  wfModId?: number | string
  wfName?: string
  wfCode?: string
  initial?: string
  baseUrl?: string
  mobUrl?: string
  cateModId?: number | string
  wfCateName?: string
  wfDesc?: string
  sort?: number | string
  isCommon?: number
  tacheType?: number
  state?: number
  deleteMark?: number
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
}

/** 流程分类分组（新建流程 /flow/new） */
export interface FlowCateWfGroup {
  wfCateId?: number | string
  wfCate?: FlowCateItem
  wfCount?: number
  wfInfos?: FlowWfInfoItem[]
}

/** 流程模板分类分组（新建流程模板 /flow/newmod） */
export interface FlowModCateWfGroup {
  cateModId?: number | string
  wfCate?: FlowCateItem
  wfCount?: number
  wfInfos?: FlowModWfInfoItem[]
}

/** 流程下拉选项简单结构 */
export interface FlowInfoSimpleItem {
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
  isCommon?: number
  state?: number
  deleteMark?: number
}

/** 流程中心列表查询参数 */
export interface FlowCenterQueryParams {
  importance?: string | number
  beginDate?: string
  endDate?: string
  wfCateId?: string | number
  wfId?: string | number
  createTimeType?: string | number
  isH?: number | null
  wfTitle?: string
  pageNo?: number
  pageSize?: number
  thisYear?: boolean
  outPut?: number
}

/** 批量任务流转项（修复 LI-063） */
export interface BatchFinishTaskItem {
  taskId: number | string
  note: string
}

/** 流程导出参数 */
export interface FlowExportProcParams {
  fromFlag: number
  beginDate?: string
  endDate?: string
  wfCateId?: string | number
  wfId?: string | number
  createTimeType?: string | number
  isH?: number | null
  wfTitle?: string
}

/** 流程分类查询参数 */
export interface FlowCateListParams {
  state?: number | string
  deleteMark?: number
  entId?: number | string
  cateName?: string
}

/**
 * 查询新建流程分类与流程列表
 * 路径：GET /wf/listCateWf
 * @backend-debt(BD-204) 流程分类/模板列表空集返空串且无权限注解
 */
export function listCateWfApi(params: { wfFlag: number }): Promise<FlowCateWfGroup[]> {
  return http.get<FlowCateWfGroup[]>('/wf/listCateWf', params)
}

/**
 * 查询新建流程模板分类与流程列表
 * 路径：GET /wf/mod/listCateWf
 * @backend-debt(BD-204)
 */
export function listModCateWfApi(params: { wfFlag: number }): Promise<FlowModCateWfGroup[]> {
  return http.get<FlowModCateWfGroup[]>('/wf/mod/listCateWf', params)
}

/**
 * 获取流程分类列表（下拉字典）
 * 路径：GET /wf/cate/list
 */
export function listFlowCateApi(params?: FlowCateListParams): Promise<FlowCateItem[]> {
  return http.get<FlowCateItem[]>('/wf/cate/list', params)
}

/**
 * 获取流程简要信息列表（流程名称下拉字典）
 * 路径：GET /wf/list
 */
export function listWfInfoApi(params?: {
  state?: number
  deleteMark?: number
  wfCateId?: number | string
}): Promise<FlowInfoSimpleItem[]> {
  return http.get<FlowInfoSimpleItem[]>('/wf/list', params)
}

/**
 * 分页查询当前用户发起的流程请求（我的请求，type = 1）
 * 路径：GET /process/inst/pageReqProc
 * @backend-debt(BD-201)
 */
export function pageReqProcApi(params?: FlowCenterQueryParams): Promise<FlowTaskPageResult> {
  return http.get<FlowTaskPageResult>('/process/inst/pageReqProc', params)
}

/**
 * 分页查询流程活动（流程查询 type = 4 / 流程监控 type = 5）
 * 路径：GET /process/inst/pageProcAct
 * @backend-debt(BD-201) 允许外部 entId 覆写租户，前端禁止外传跨企 entId
 * @security-debt(SEC-201)
 */
export function pageProcActApi(params?: FlowCenterQueryParams): Promise<FlowTaskPageResult> {
  return http.get<FlowTaskPageResult>('/process/inst/pageProcAct', params)
}

/**
 * 待办批量任务审批 / 批量知晓（修复 LI-063）
 * 路径：POST /process/inst/finishTaskBatch
 * @backend-debt(BD-201) 接收 List<Map<String, String>> 且空列表静默返无参 Result.success()
 */
export function finishTaskBatchApi(data: BatchFinishTaskItem[]): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/inst/finishTaskBatch', data)
}

/**
 * 导出流程数据
 * 路径：GET /process/inst/exportProc
 * 走二进制流带 token 头下载并解析后端 Content-Disposition 文件名
 * @backend-debt(BD-201) 流式写出后仍返 Result.success()，且 fromFlag 缺严格白名单
 * @security-debt(SEC-201)
 */
export async function exportProcApi(params: FlowExportProcParams): Promise<void> {
  await downloadAndSaveBlob('/process/inst/exportProc', params, '流程列表.xls')
}
