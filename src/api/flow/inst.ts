/**
 * 流程实例、任务日志、审批操作与关联流程接口
 * 对照后端：ProcessTaskController.java
 * 对照旧前端：src/store/modules/flow/index.js:15-103
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type { InstFlowData } from '@/flow/diagram/types'

/** 流程任务日志明细项 */
export interface FlowTaskLogItem {
  actName?: string
  dealUserName?: string
  actionName?: string
  createTime?: string
  dealTime?: string
  useTime?: string
  suggest?: string
  actInstId?: number | string
  procInstId?: number | string
  taskId?: number | string
  avatarPath?: string
  [key: string]: unknown
}

/** 查询流程任务日志参数 */
export interface FlowTaskLogQueryParams {
  procInstId: number | string
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 查询单环节任务日志参数 */
export interface ActTaskLogQueryParams {
  procInstId: number | string
  actInstId: number | string
  [key: string]: unknown
}

/** 可退往的活动节点项 */
export interface RefundableActItem {
  key: string | number
  label: string
  [key: string]: unknown
}

/** 流程回退参数 */
export interface BackDirectPayload {
  taskId: number | string
  toActInstId: number | string
  note?: string
  [key: string]: unknown
}

/** 审批流转/任务调度参数 */
export interface FinishTaskPayload {
  taskId: number | string
  note: string
  nextStaffId?: number | string | null
  [key: string]: unknown
}

/** 校验是否需要人工确认下一环节处理人参数 */
export interface CheckManTaskParams {
  taskId?: number | string | null
  wfId?: number | string | null
  [key: string]: unknown
}

/** 撤销流程参数 */
export interface CancelProcessPayload {
  wfInstId: number | string
  taskId?: number | string
  note?: string
  [key: string]: unknown
}

/** 发起人撤回参数 */
export interface RecallProcessParams {
  taskId: number | string
  [key: string]: unknown
}

/** 关联流程列表项 */
export interface RelaProcItem {
  wfInstId?: number | string
  procInstId?: number | string
  tacheCode?: string
  taskId?: number | string
  isH?: number | string
  userId?: number | string
  wfCateName?: string
  wfName?: string
  wfTitle?: string
  createMan?: string
  createTime?: string
  baseUrl?: string
  [key: string]: unknown
}

/**
 * 分页查询流程任务日志
 * 路径：GET /process/inst/pageProcTaskLog
 */
export function pageProcTaskLogApi(
  params: FlowTaskLogQueryParams
): Promise<PageResult<FlowTaskLogItem>> {
  return http.get<PageResult<FlowTaskLogItem>>('/process/inst/pageProcTaskLog', params)
}

/**
 * 查询指定环节的单任务日志列表
 * 路径：GET /process/inst/listActTaskLog
 */
export function listActTaskLogApi(params: ActTaskLogQueryParams): Promise<FlowTaskLogItem[]> {
  return http.get<FlowTaskLogItem[]>('/process/inst/listActTaskLog', params)
}

/**
 * 获取流程当前能够退往的活动节点列表
 * 路径：GET /process/inst/getRefundableAct
 */
export function getRefundableActApi(params: {
  taskId: number | string
}): Promise<RefundableActItem[]> {
  return http.get<RefundableActItem[]>('/process/inst/getRefundableAct', params)
}

/**
 * 回退到指定活动节点
 * 路径：POST /process/inst/backDirect
 */
export function backDirectApi(data: BackDirectPayload): Promise<unknown> {
  return http.post<unknown>('/process/inst/backDirect', data)
}

/**
 * 任务调度（提交审批意见并转下一环节）
 * 路径：POST /process/inst/finishTask
 */
export function finishTaskApi(data: FinishTaskPayload): Promise<unknown> {
  return http.post<unknown>('/process/inst/finishTask', data)
}

/**
 * 校验是否需要人工确认下一环节处理人
 * 路径：GET /process/inst/checkManTask
 * 返回值支持原生 boolean 与字符串 'true' 归一化为 boolean
 */
export async function checkManTaskApi(params?: CheckManTaskParams): Promise<boolean> {
  const res = await http.get<boolean | string>('/process/inst/checkManTask', params)
  return res === true || res === 'true'
}

/**
 * 撤销流程
 * 路径：POST /process/inst/cancelProcess
 */
export function cancelProcessApi(data: CancelProcessPayload): Promise<unknown> {
  return http.post<unknown>('/process/inst/cancelProcess', data)
}

/**
 * 发起人撤回流程
 * 路径：GET /process/inst/toWfApply
 */
export function recallProcessApi(params: RecallProcessParams): Promise<unknown> {
  return http.get<unknown>('/process/inst/toWfApply', params)
}

/**
 * 流程任务催办
 * 路径：POST /process/inst/urgeTask
 */
export function urgeTaskApi(data: Record<string, unknown>): Promise<unknown> {
  return http.post<unknown>('/process/inst/urgeTask', data)
}

/**
 * 分页查询关联流程
 * 路径：GET /process/inst/pageRelaProc
 */
export function pageRelaProcApi(
  params: Record<string, unknown>
): Promise<PageResult<RelaProcItem>> {
  return http.get<PageResult<RelaProcItem>>('/process/inst/pageRelaProc', params)
}

/**
 * 根据投标 ID 获取已存档的关联流程列表
 * 路径：GET /busi/bid/listBidProc
 */
export function listBidProcApi(params: { bidId: number | string }): Promise<RelaProcItem[]> {
  return http.get<RelaProcItem[]>('/busi/bid/listBidProc', params)
}

/**
 * 根据工程项目 ID 获取已存档的关联流程列表
 * 路径：GET /project/build/listBidProc
 */
export function listProjectProcApi(params: {
  projectId: number | string
}): Promise<RelaProcItem[]> {
  return http.get<RelaProcItem[]>('/project/build/listBidProc', params)
}

/**
 * 获取流程实例明细与节点连线数据
 * 路径：GET /process/inst/getProcess
 */
export function getProcInstDetailApi(params: { wfInstId: number | string }): Promise<InstFlowData> {
  return http.get<InstFlowData>('/process/inst/getProcess', params)
}
