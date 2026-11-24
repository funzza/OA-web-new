/**
 * 招聘申请流程接口
 * 任务卡：docs/tasks/T-0048.md（人事招聘、入转离与合同社保类流程表单 7 卡并行批次 ③）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/human_resource/RecruitApply.vue:924（info）
 * - src/views/flow/form/human_resource/RecruitApply.vue:857（save）
 * - src/views/flow/form/human_resource/RecruitApply.vue:898（submit）
 * - src/views/flow/form/human_resource/RecruitApply.vue:984（project/detail/get/formInfo）
 * 后端对照：RecruitApplyController（busi/recruit）
 *
 * @backend-debt(BD-331)
 * @security-debt(SEC-330)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/**
 * 招聘申请业务实体（旧前端键名为 recruitExtend）
 * 字段严格对照旧前端 RecruitApply.vue:356-533 的 form 定义与 :812-841 的 initformInfo 组装
 */
export interface RecruitExtendEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string | null
  applyManName?: string
  applyDate?: number | string
  orgName?: string
  entId?: number | string
  finishState?: number | string
  createTime?: number | string
  finishTime?: number | string
  /** 岗位名称 */
  postName?: string
  /** 需求人数 */
  numberNeeded?: number | string
  /** 期望到岗时间（提交时转为毫秒时间戳） */
  expectDate?: number | string
  /** 性别要求：0 不限 / 1 男 / 2 女 */
  requireSex?: number | string
  requireSexName?: string
  /** 年龄要求：0 无要求 / 1 有要求 */
  requireAge?: number | string
  requireAgeName?: string
  /** 年龄下限 */
  requireAgeMin?: number | string
  /** 年龄上限 */
  requireAgeMax?: number | string
  /** 学历要求：0 不限 / 1 大专及以上 / 2 本科及以上 / 3 硕士及以上 */
  requireEducation?: number | string
  requireEducationName?: string
  /** 经验要求 */
  requireExperience?: string
  /** 其他要求 */
  requireOther?: string
  /** 工作类别：0 合同工 / 1 实习生 */
  jobCategory?: number | string
  jobCategoryName?: string
  /** 工作地址 */
  jobAddress?: string
  /** 岗位职责 */
  jobDuty?: string
  /** 建议薪资 */
  salaryRecommendations?: string
  projectId?: number | string
  projectName?: string
  /** 流程编码，提交时固定为 recruitApply */
  wfCode?: string
}

/** 招聘申请详情响应（旧 RecruitApply.vue:926-928 取 wfBaseMsg / recruitExtend / attaches） */
export interface RecruitDetailResponse {
  recruitExtend?: RecruitExtendEntity
  wfBaseMsg?: WfBaseMsgPayload
  attaches?: UploadedFileItem[]
}

/** 招聘申请保存/提交请求载荷（旧 RecruitApply.vue:836-839 组装 param） */
export interface RecruitSavePayload {
  recruitExtend: RecruitExtendEntity
  wfBaseMsg: WfBaseMsgPayload
  attaches: UploadedFileItem[]
}

/**
 * 招聘申请保存/提交响应
 * 旧前端 RecruitApply.vue:860 直接取 `res.data` 作为 wfInstId（响应体即 ID 本身，非对象）
 */
export type RecruitSaveResult = number | string

/**
 * 获取招聘申请详情
 * 路径：GET /busi/recruit/info
 * 对照旧前端 RecruitApply.vue:924
 */
export function getRecruitInfoApi(wfInstId: number | string): Promise<RecruitDetailResponse> {
  return http.get<RecruitDetailResponse>('/busi/recruit/info', { wfInstId })
}

/**
 * 保存招聘申请
 * 路径：POST /busi/recruit/save
 * 对照旧前端 RecruitApply.vue:857（响应体为新建流程实例 ID）
 */
export function saveRecruitApi(payload: RecruitSavePayload): Promise<RecruitSaveResult> {
  return http.post<RecruitSaveResult>('/busi/recruit/save', payload)
}

/**
 * 提交招聘申请
 * 路径：POST /busi/recruit/submit，响应 data 为 wfInstId（RecruitApplyController.java:27-30）
 * 对照旧前端 RecruitApply.vue:898
 */
export function submitRecruitApi(payload: RecruitSavePayload): Promise<RecruitSaveResult> {
  return http.post<RecruitSaveResult>('/busi/recruit/submit', payload)
}
