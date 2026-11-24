/**
 * 流程实例、任务日志、审批操作与关联流程接口
 * 对照后端：ProcessTaskController.java / FmTaskLogServiceImpl.java / FmTaskLogExtend.java / WfProcessAct.java
 * 对照旧前端：src/store/modules/flow/index.js:15-103
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import type { InstFlowData } from '@/flow/diagram/types'

/** 流程任务日志明细项（对齐后端 FmTaskLogExtend extends FmTaskLog） */
export interface FlowTaskLogItem {
  id?: number | string
  taskId?: number | string
  procInstId?: number | string
  actInstId?: number | string
  entId?: number | string
  action?: number | string
  userId?: number | string
  loginCode?: string
  dealTime?: string
  suggest?: string
  actName?: string
  createTime?: string
  dealUserName?: string
  avatarPath?: string
  actionName?: string
  useTime?: string
}

/** 查询流程任务日志参数（对齐 ProcessTaskController.pageProcTaskLog + FmTaskLogServiceImpl.pageTaskLog） */
export interface FlowTaskLogQueryParams {
  procInstId: number | string
  pageNo?: number
  pageSize?: number
  entId?: number | string
}

/** 查询单环节任务日志参数（对齐 ProcessTaskController.listActTaskLog + FmTaskLogServiceImpl.listTaskLog） */
export interface ActTaskLogQueryParams {
  procInstId: number | string
  actInstId?: number | string
  taskId?: number | string
  entId?: number | string
}

/** 可退往的活动节点项（对齐 ProcessServiceImpl.getRefundableAct） */
export interface RefundableActItem {
  key: string | number
  label: string
  actInstId?: number | string
  actName?: string
}

/** 流程回退参数（对齐 ProcessTaskController.backDirect） */
export interface BackDirectPayload {
  taskId: number | string
  toActInstId: number | string
  note?: string
}

/** 审批流转/任务调度参数（对齐 ProcessTaskController.finishTask） */
export interface FinishTaskPayload {
  taskId: number | string
  note: string
  nextStaffId?: number | string | null
}

/** 校验是否需要人工确认下一环节处理人参数（对齐 ProcessTaskController.checkManTask） */
export interface CheckManTaskParams {
  taskId?: number | string | null
  wfId?: number | string | null
}

/** 撤销流程参数（对齐 ProcessTaskController.cancelProcess） */
export interface CancelProcessPayload {
  wfInstId: number | string
  taskId?: number | string
  note?: string
}

/** 发起人撤回参数（对齐 ProcessTaskController.toWfApply） */
export interface RecallProcessParams {
  taskId: number | string
}

/** 流程催办目标项（对齐 ProcessUrgeMsg.java） */
export interface UrgeTaskMsgItem {
  wfInstId?: number | string
  taskId?: number | string
  toUserId?: number | string
}

/** 流程催办请求载荷（对齐 ProcessUrgeData.java） */
export interface UrgeTaskPayload {
  urgeMsgs: UrgeTaskMsgItem[]
  content?: string
  isSendMail?: number | string
  isSendSms?: number | string
}

/** 分页查询关联流程参数（对齐 ProcessTaskController.pageRelaProc） */
export interface PageRelaProcQueryParams {
  wfInstId: number | string
  pageNo?: number
  pageSize?: number
  wfTitle?: string
  wfName?: string
  isH?: number | string | null
}

/** 关联流程列表项（对齐 WfProcessAct.java） */
export interface RelaProcItem {
  entId?: number | string
  entName?: string
  wfInstId?: number | string
  procInstId?: number | string
  wfId?: number | string
  wfCateId?: number | string
  wfCateName?: string
  wfName?: string
  wfTitle?: string
  importance?: number | string
  importanceName?: string
  tacheCode?: string
  actInstId?: number | string
  actNodeId?: number | string
  actName?: string
  taskId?: number | string
  isH?: number | string
  isHName?: string
  backFlag?: number
  processState?: number | string
  processStateName?: string
  orgId?: number | string
  userId?: number | string
  userName?: string
  createManId?: number | string
  createMan?: string
  createTime?: string
  avatarPath?: string
  baseUrl?: string
  mobUrl?: string
}

/**
 * 分页查询流程任务日志
 * 路径：GET /process/inst/pageProcTaskLog
 * @backend-debt(BD-203) 流程日志与元信息读取接口零权限注解且缺参与人归属校验
 * @security-debt(SEC-202)
 */
export function pageProcTaskLogApi(
  params: FlowTaskLogQueryParams
): Promise<PageResult<FlowTaskLogItem>> {
  return http.get<PageResult<FlowTaskLogItem>>('/process/inst/pageProcTaskLog', params)
}

/**
 * 查询指定环节的单任务日志列表
 * 路径：GET /process/inst/listActTaskLog
 * @backend-debt(BD-203)
 * @security-debt(SEC-202)
 */
export function listActTaskLogApi(params: ActTaskLogQueryParams): Promise<FlowTaskLogItem[]> {
  return http.get<FlowTaskLogItem[]>('/process/inst/listActTaskLog', params)
}

/**
 * 获取流程当前能够退往的活动节点列表
 * 路径：GET /process/inst/getRefundableAct
 * @backend-debt(BD-203)
 * @security-debt(SEC-202)
 */
export function getRefundableActApi(params: {
  taskId: number | string
}): Promise<RefundableActItem[]> {
  return http.get<RefundableActItem[]>('/process/inst/getRefundableAct', params)
}

/**
 * 回退到指定活动节点
 * 路径：POST /process/inst/backDirect
 * @backend-debt(BD-202) 接收裸 Map<String, String> 且返无参 Result.success()
 */
export function backDirectApi(data: BackDirectPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/inst/backDirect', data)
}

/**
 * 任务调度（提交审批意见并转下一环节）
 * 路径：POST /process/inst/finishTask
 * @backend-debt(BD-202) 接收裸 Map<String, String> 且返无参 Result.success()
 */
export function finishTaskApi(data: FinishTaskPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/inst/finishTask', data)
}

/**
 * 校验是否需要人工确认下一环节处理人
 * 路径：GET /process/inst/checkManTask
 * 返回值支持原生 boolean 与字符串 'true' 归一化为 boolean
 * @backend-debt(BD-202)
 */
export async function checkManTaskApi(params?: CheckManTaskParams): Promise<boolean> {
  const res = await http.get<boolean | string>('/process/inst/checkManTask', params)
  return res === true || res === 'true'
}

/**
 * 撤销流程
 * 路径：POST /process/inst/cancelProcess
 * @backend-debt(BD-202) 缺失发起人与 entId 归属校验，且返无参 Result.success()
 * @security-debt(SEC-200)
 */
export function cancelProcessApi(data: CancelProcessPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/inst/cancelProcess', data)
}

/**
 * 发起人撤回流程
 * 路径：GET /process/inst/toWfApply
 * @backend-debt(BD-202) 误用幂等 GET 执行流程撤回写库且返无参 Result.success()
 */
export function recallProcessApi(params: RecallProcessParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/process/inst/toWfApply', params)
}

/**
 * 流程任务催办
 * 路径：POST /process/inst/urgeTask
 * @backend-debt(BD-202) 返无参 Result.success()
 */
export function urgeTaskApi(data: UrgeTaskPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/inst/urgeTask', data)
}

/**
 * 分页查询关联流程
 * 路径：GET /process/inst/pageRelaProc
 * @backend-debt(BD-203)
 */
export function pageRelaProcApi(
  params: PageRelaProcQueryParams
): Promise<PageResult<RelaProcItem>> {
  return http.get<PageResult<RelaProcItem>>('/process/inst/pageRelaProc', params)
}

/**
 * 根据投标 ID 获取已存档的关联流程列表
 * 路径：GET /busi/bid/listBidProc
 * @backend-debt(BD-203)
 */
export function listBidProcApi(params: { bidId: number | string }): Promise<RelaProcItem[]> {
  return http.get<RelaProcItem[]>('/busi/bid/listBidProc', params)
}

/**
 * 根据工程项目 ID 获取已存档的关联流程列表
 * 路径：GET /project/build/listBidProc
 * @backend-debt(BD-203)
 */
export function listProjectProcApi(params: {
  projectId: number | string
}): Promise<RelaProcItem[]> {
  return http.get<RelaProcItem[]>('/project/build/listBidProc', params)
}

/**
 * 获取流程实例明细与节点连线数据
 * 路径：GET /process/inst/getProcess
 * @backend-debt(BD-203)
 * @security-debt(SEC-202)
 */
export function getProcInstDetailApi(params: { wfInstId: number | string }): Promise<InstFlowData> {
  return http.get<InstFlowData>('/process/inst/getProcess', params)
}
