/**
 * 部门评估域接口（任务卡 T-0037「地基」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/api/performance.js:361-447（department 域九个函数）
 * - 旧页面直连收口：Scoring.vue:315
 *   `/performance/department/evaluation/getEvaluationContentByOrgId`、
 *   Scoring.vue:329 `/performance/department/score/saveDepartmentScore`
 *   （请求体为列表整行对象原样提交，保留旧整行提交语义）。
 * - 其余调用方：DepartmentSetting.vue:262/301/328、MutualEvaluation.vue:193/224/233、
 *   SelfEvaluation.vue:74。
 */

import { http } from '@/core/http'
import type { OaEmptyResult } from '@/types/api'
import type {
  CompleteContentItem,
  DepartmentScoreRow,
  EvaluatedOrg,
  EvaluatedOrgItem,
  EvaluationContentByOrgParams,
  EvaluationContentItem,
  OptionalOrgListParams,
  OrgSimpleItem,
  RelationPageParams,
  RelationPageResult,
  RemoveRelationParams,
  SaveMutualEvaluationContentParams,
  SetMutualEvaluationRelationParams
} from './types'

/**
 * 分页获取部门考核关系列表。POST /performance/department/relation/pageList
 * @backend-debt(BD-629) DepartmentEvaluationRelationController.java:56-87 读分页误用 POST + Map<String,String>（BD-005/BD-006）
 * @security-debt(SEC-627) DepartmentEvaluationRelationController 全 6 端点缺失 @RequiresPermissions
 */
export function relationPageList(data: RelationPageParams): Promise<RelationPageResult> {
  return http.post<RelationPageResult>('/performance/department/relation/pageList', data)
}

/**
 * 移除部门评审关系。POST /performance/department/relation/removeRelation
 * @backend-debt(BD-629) DepartmentEvaluationRelationController.java:91-112 入参 Map<String,String> 且返无参 Result.success()（BD-001/BD-006）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function removeRelation(data: RemoveRelationParams): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/performance/department/relation/removeRelation', data)
}

/**
 * 获取可选评审部门列表。POST /performance/department/relation/getOptionalList
 * @backend-debt(BD-629) DepartmentEvaluationRelationController.java:115-135 读端点误用 POST + Map<String,String>
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getOptionalList(data: OptionalOrgListParams): Promise<EvaluatedOrg[]> {
  return http.post<EvaluatedOrg[]>('/performance/department/relation/getOptionalList', data)
}

/**
 * 设置部门互评关系。POST /performance/department/relation/setMutualEvaluationRelation
 * @backend-debt(BD-629) DepartmentEvaluationRelationController.java:139-171 入参 Map<String,Object> 且返无参 Result.success()（BD-001/BD-006）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function setMutualEvaluationRelation(
  data: SetMutualEvaluationRelationParams
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>(
    '/performance/department/relation/setMutualEvaluationRelation',
    data
  )
}

/**
 * 获取当前部门需考核的部门列表（互评-待考核）。GET /performance/department/relation/getEvaluatedOrgListByEvaluatingOrgId
 * @backend-debt(BD-629) DepartmentEvaluationRelationController.java:210-228 仅按固定角色 ID 判定部门评审身份
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getEvaluatedOrgListByEvaluatingOrgId(): Promise<EvaluatedOrgItem[]> {
  return http.get<EvaluatedOrgItem[]>(
    '/performance/department/relation/getEvaluatedOrgListByEvaluatingOrgId'
  )
}

/**
 * 获取当前部门自评部门列表。GET /performance/department/relation/selfEvaluationOrgList
 * @backend-debt(BD-629) DepartmentEvaluationRelationController.java:238-241
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function selfEvaluationOrgList(): Promise<OrgSimpleItem[]> {
  return http.get<OrgSimpleItem[]>('/performance/department/relation/selfEvaluationOrgList')
}

/**
 * 保存部门互评内容。POST /performance/department/evaluation/saveMutualEvaluationContent
 * @backend-debt(BD-629) DepartmentEvaluationController.java:39-67 入参 Map<String,String> 且返无参 Result.success()（BD-001/BD-006）
 * @security-debt(SEC-627) DepartmentEvaluationController 全 3 端点缺失 @RequiresPermissions
 */
export function saveMutualEvaluationContent(
  data: SaveMutualEvaluationContentParams
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>(
    '/performance/department/evaluation/saveMutualEvaluationContent',
    data
  )
}

/**
 * 获取已完成的部门互评内容。GET /performance/department/evaluation/getCompleteContent
 * @backend-debt(BD-629) DepartmentEvaluationController.java:90-111
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getCompleteContent(): Promise<CompleteContentItem[]> {
  return http.get<CompleteContentItem[]>('/performance/department/evaluation/getCompleteContent')
}

/**
 * 获取所有需考核打分的部门列表。GET /performance/department/score/getAllEvaluatedOrgList
 * @backend-debt(BD-629) DepartmentScoreController.java:51-54
 * @security-debt(SEC-627) DepartmentScoreController 全 3 端点缺失 @RequiresPermissions
 */
export function getAllEvaluatedOrgList(): Promise<DepartmentScoreRow[]> {
  return http.get<DepartmentScoreRow[]>('/performance/department/score/getAllEvaluatedOrgList')
}

/**
 * 按部门取互评内容（旧页面直连接口收口，参数 evaluatedOrgId 核对 Scoring.vue:309-315）。POST /performance/department/evaluation/getEvaluationContentByOrgId
 * @backend-debt(BD-629) 旧页路径 getEvaluationContentByOrgId 与后端 DepartmentEvaluationController.java:114 getMutualEvaluationContentByOrgId 历史失配（保真不擅改 URL）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getEvaluationContentByOrgId(
  data: EvaluationContentByOrgParams
): Promise<EvaluationContentItem[]> {
  return http.post<EvaluationContentItem[]>(
    '/performance/department/evaluation/getEvaluationContentByOrgId',
    data
  )
}

/**
 * 保存部门考核打分。POST /performance/department/score/saveDepartmentScore。
 * 请求体为打分行整行对象原样提交（Scoring.vue:329 提交 curScoringOrg），
 * 保留旧整行提交语义，严禁在 API 层裁剪字段。
 * @backend-debt(BD-629) DepartmentScoreController.java:31-48 直绑 OrgMarkScore 持久化实体且返无参 Result.success()（BD-001）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions 且存在 Mass Assignment 风险
 */
export function saveDepartmentScore(data: DepartmentScoreRow): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/performance/department/score/saveDepartmentScore', data)
}
