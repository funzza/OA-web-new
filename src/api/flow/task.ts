/**
 * 流程任务接口函数
 * 来源后端：ProcessTaskController.java:916, 932, 1133 (@RequestMapping("/process/inst")) / WfProcessAct.java
 * 来源旧前端：src/store/modules/flow/index.js:25-37, 93-95
 */

import { http } from '@/core/http'

/** 流程任务实体（对齐 WfProcessAct.java） */
export type FlowTaskItem = {
  entId?: number | string
  entName?: string
  procInstId?: number | string
  wfInstId?: number | string
  wfId?: number | string
  wfName?: string
  baseUrl?: string
  mobUrl?: string
  wfCateId?: number | string
  wfCateName?: string
  importance?: number | string
  importanceName?: string
  wfTitle?: string
  createManId?: number | string
  createMan?: string
  createTime?: string
  avatarPath?: string
  isH?: number | string
  isHName?: string
  backFlag?: number
  processState?: number | string
  processStateName?: string
  actInstId?: number | string
  actNodeId?: number | string
  tacheCode?: string
  actName?: string
  taskId?: number | string
  orgId?: number | string
  userId?: number | string
  userName?: string
  toUserId?: number | string
}

/** 分页任务响应结果 */
export interface FlowTaskPageResult {
  list: FlowTaskItem[]
  total?: number
  pageNum?: number
  pageNo?: number
  pageSize?: number
  pages?: number
}

/** 任务查询参数（对齐 ProcessTaskController.pageWaitDealTask / pageDealedTask / pageProc） */
export interface FlowTaskQueryParams {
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
  bidId?: number
  entId?: string | number
}

/**
 * 分页查询待办任务
 * 路径：GET /process/inst/pageWaitDealTask
 * @backend-debt(BD-201) 底层复用 pageProc，允许外部 entId 覆写租户，前端禁止外传跨企 entId
 * @security-debt(SEC-201)
 */
export function pageWaitDealTaskApi(params?: FlowTaskQueryParams): Promise<FlowTaskPageResult> {
  return http.get<FlowTaskPageResult>('/process/inst/pageWaitDealTask', params)
}

/**
 * 分页查询已办任务
 * 路径：GET /process/inst/pageDealedTask
 * @backend-debt(BD-201)
 * @security-debt(SEC-201)
 */
export function pageDealedTaskApi(params?: FlowTaskQueryParams): Promise<FlowTaskPageResult> {
  return http.get<FlowTaskPageResult>('/process/inst/pageDealedTask', params)
}

/**
 * 根据流程实例 ID 获取流程活动与路由信息
 * 路径：GET /process/inst/getProcByWfInstId
 * @backend-debt(BD-203) 零权限注解且未校验当前用户是否为参与人
 * @security-debt(SEC-202)
 */
export function getProcByWfInstIdApi(params: {
  wfInstId: number | string
  msgId?: number | string
}): Promise<FlowTaskItem> {
  return http.get<FlowTaskItem>('/process/inst/getProcByWfInstId', params)
}
