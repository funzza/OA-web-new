/**
 * 员工转正申请流程接口
 * 任务卡：docs/tasks/T-0048.md（人事招聘、入转离与合同社保类流程表单 7 卡并行批次 ③）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/human_resource/RegularWorkerApply.vue:814（info）
 * - src/views/flow/form/human_resource/RegularWorkerApply.vue:763（save）
 * - src/views/flow/form/human_resource/RegularWorkerApply.vue:804（submit）
 * - src/views/flow/form/human_resource/RegularWorkerApply.vue:862（/busi/jobApply/list 绑定求职申请单）
 * - src/views/flow/form/human_resource/RegularWorkerApply.vue:884（/busi/regularWorker/bindingFlow）
 * - src/views/flow/form/human_resource/RegularWorkerApply.vue:845（project/detail/get/formInfo）
 * 后端对照：RegularWorkerApplyController（busi/regularWorker）、StmJobApplyController（/busi/jobApply）
 *
 * @backend-debt(BD-332)
 * @backend-debt(BD-330)
 * @security-debt(SEC-330)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { OaEmptyResult } from '@/types/api'

/** 关联的求职申请流程项（旧 RegularWorkerApply.vue:832-837 组装 relevanceFlowList） */
export interface JobApplyFlowItem {
  wfInstId?: number | string
  wfTitle?: string
  name?: string
  post?: string
}

/** 员工转正业务实体（旧前端键名为 regularWorkerExtend） */
export interface RegularWorkerExtendEntity {
  wfInstId?: number | string
  wfId?: number | string
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string
  orgName?: string
  orgMan?: string
  entId?: number | string
  finishState?: number | string
  createTime?: number | string
  finishTime?: number | string
  projectId?: number | string
  projectName?: string
  /** 职位 */
  postName?: string
  /** 直属上级 */
  superior?: string
  /** 中心/部门负责人 */
  principal?: string
  /** 入职时间（提交时转为毫秒时间戳） */
  hireDate?: number | string
  /** 试用期结束时间（提交时转为毫秒时间戳） */
  probationPeriodEndDate?: number | string
  /** 试用期个人总结 */
  probationPeriodSummary?: string
  /** 关联求职申请单标题（只读展示） */
  jobApplyWfInstIdName?: string
  /** 关联求职申请流程实例 ID */
  relationJobApplyWfInstId?: number | string
  /** 流程编码，提交时固定为 regularWorkerApply */
  wfCode?: string
}

/** 员工转正详情响应（旧 RegularWorkerApply.vue:816-818） */
export interface RegularWorkerDetailResponse {
  wfBaseMsg?: WfBaseMsgPayload
  regularWorkerExtend?: RegularWorkerExtendEntity
  attaches?: UploadedFileItem[]
}

/** 员工转正保存/提交请求载荷（旧 RegularWorkerApply.vue:742-745） */
export interface RegularWorkerSavePayload {
  regularWorkerExtend: RegularWorkerExtendEntity
  wfBaseMsg: WfBaseMsgPayload
  attaches: UploadedFileItem[]
}

/**
 * 员工转正保存/提交响应
 * 旧前端 RegularWorkerApply.vue:766 直接取 `res.data` 作为 wfInstId（响应体即 ID 本身，非对象）
 */
export type RegularWorkerSaveResult = number | string

/**
 * 获取员工转正申请详情
 * 路径：GET /busi/regularWorker/info
 * 对照旧前端 RegularWorkerApply.vue:814
 */
export function getRegularWorkerInfoApi(
  wfInstId: number | string
): Promise<RegularWorkerDetailResponse> {
  return http.get<RegularWorkerDetailResponse>('/busi/regularWorker/info', { wfInstId })
}

/**
 * 保存员工转正申请
 * 路径：POST /busi/regularWorker/save
 * 对照旧前端 RegularWorkerApply.vue:763（响应体为新建流程实例 ID）
 */
export function saveRegularWorkerApi(
  payload: RegularWorkerSavePayload
): Promise<RegularWorkerSaveResult> {
  return http.post<RegularWorkerSaveResult>('/busi/regularWorker/save', payload)
}

/**
 * 提交员工转正申请
 * 路径：POST /busi/regularWorker/submit，响应 data 为 wfInstId（RegularWorkerApplyController.java:30-33）
 * 对照旧前端 RegularWorkerApply.vue:804
 */
export function submitRegularWorkerApi(
  payload: RegularWorkerSavePayload
): Promise<RegularWorkerSaveResult> {
  return http.post<RegularWorkerSaveResult>('/busi/regularWorker/submit', payload)
}

/**
 * 按申请人姓名查询可绑定的求职申请流程列表
 * 路径：POST /busi/jobApply/list
 * 对照旧前端 RegularWorkerApply.vue:857-867（参数仅 defaultName 一项）
 */
export function listJobApplyApi(params: { defaultName: string }): Promise<JobApplyFlowItem[]> {
  return http.post<JobApplyFlowItem[]>('/busi/jobApply/list', params)
}

/**
 * 绑定员工入职关联的求职申请流程
 * 路径：POST /busi/regularWorker/bindingFlow，后端返无参 Result.success() 空串（RegularWorkerApplyController.java:46-53）
 * 对照旧前端 RegularWorkerApply.vue:869-892
 */
export function bindRegularWorkerFlowApi(params: {
  wfInstId: number | string
  relevanceFlowId: number | string
}): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/regularWorker/bindingFlow', params)
}

/*
 * 项目基本信息查询的既有封装见 index.ts 的只读复用再导出：
 * GET /project/detail/get/formInfo（对照旧前端 RegularWorkerApply.vue:845-848）。
 * 本仓 src/api/project/core.ts:217 已有同一路径的封装，此处薄封装委托，避免重复定义
 * 同一路径（先例：src/api/system/auditBid.ts:271、src/api/profile-entrust/index.ts:298），
 * 且不修改既有 API 文件。
 */
