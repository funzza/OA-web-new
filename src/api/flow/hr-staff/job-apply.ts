/**
 * 求职申请流程接口
 * 任务卡：docs/tasks/T-0048.md（人事招聘、入转离与合同社保类流程表单 7 卡并行批次 ③）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/human_resource/JobApply.vue:587（submit）
 * - src/views/flow/form/human_resource/JobApply.vue:633（save）
 * - src/views/flow/form/human_resource/JobApply.vue:644（info）
 * - src/views/flow/form/human_resource/JobApply.vue:691（project/detail/get/formInfo）
 * 后端对照：StmJobApplyController（/busi/jobApply）
 *
 * @backend-debt(BD-330)
 * @security-debt(SEC-330)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/**
 * 求职申请业务实体
 * 字段严格对照旧前端 JobApply.vue:319-483 的 form 定义与 :699-738 的 getDataAndReg 组装
 */
export interface JobApplyEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  /** 求职者姓名 */
  name?: string
  /** 性别：1 男 / 2 女 */
  sex?: number | string
  /** 性别名称（只读展示用） */
  sexName?: string
  /** 年龄 */
  age?: number | string
  /** 应聘岗位 */
  post?: string
  /** 最高学历：1 初中 / 2 高中中专 / 3 专科 / 4 本科 / 5 研究生 */
  maxEducatiom?: number | string
  /** 最高学历名称（只读展示用） */
  maxEducatiomName?: string
  /** 期望薪资 */
  salary?: string
  /** 户籍所在地 */
  address?: string
  /** 经历一：公司 / 开始时间 / 结束时间 / 描述 / 备注 */
  company1?: string
  startDate1?: number | string
  endDate1?: number | string
  description1?: string
  remark1?: string
  /** 经历二：公司 / 开始时间 / 结束时间 / 描述 / 备注 */
  company2?: string
  startDate2?: number | string
  endDate2?: number | string
  description2?: string
  remark2?: string
  /** 申请人意见 */
  suggest?: string
  clockReason?: string
  applyMan?: number | string | null
  applyManName?: string
  applyDate?: number | string
  orgName?: string
  entId?: number | string
  finishState?: number | string
  createTime?: number | string
  finishTime?: number | string
  associated?: number | string
  /** 是否与项目相关：1 是 / 0 否 */
  isProject?: number | string
  isProjectName?: string
  projectId?: number | string
  projectName?: string
  /** 流程编码，提交时固定为 jobApply */
  wfCode?: string
}

/** 求职申请详情响应（旧 JobApply.vue:645-647 取 res.data.jobApply / wfBaseMsg / fileInfos） */
export interface JobApplyDetailResponse {
  jobApply?: JobApplyEntity
  wfBaseMsg?: WfBaseMsgPayload
  fileInfos?: UploadedFileItem[]
}

/** 求职申请保存/提交请求载荷（旧 JobApply.vue:733-737 组装 param） */
export interface JobApplySavePayload {
  jobApply: JobApplyEntity
  wfBaseMsg: WfBaseMsgPayload
  fileInfos: UploadedFileItem[]
}

/**
 * 求职申请保存/提交响应
 * 旧前端 JobApply.vue:635 直接取 `res.data` 作为 wfInstId（响应体即 ID 本身，非对象），
 * 与本仓 src/api/flow/holiday.ts:91 的 saveHolidayApi 口径一致
 */
export type JobApplySaveResult = number | string

/**
 * 获取求职申请详情
 * 路径：GET /busi/jobApply/info
 * 对照旧前端 JobApply.vue:644
 */
export function getJobApplyInfoApi(wfInstId: number | string): Promise<JobApplyDetailResponse> {
  return http.get<JobApplyDetailResponse>('/busi/jobApply/info', { wfInstId })
}

/**
 * 保存求职申请
 * 路径：POST /busi/jobApply/save
 * 对照旧前端 JobApply.vue:633（响应体为新建流程实例 ID）
 */
export function saveJobApplyApi(payload: JobApplySavePayload): Promise<JobApplySaveResult> {
  return http.post<JobApplySaveResult>('/busi/jobApply/save', payload)
}

/**
 * 提交求职申请
 * 路径：POST /busi/jobApply/submit，响应 data 为 wfInstId（StmJobApplyController.java:53-57）
 * 对照旧前端 JobApply.vue:587
 */
export function submitJobApplyApi(payload: JobApplySavePayload): Promise<JobApplySaveResult> {
  return http.post<JobApplySaveResult>('/busi/jobApply/submit', payload)
}
