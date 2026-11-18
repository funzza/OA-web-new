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

/** 分页获取部门考核关系列表。POST /performance/department/relation/pageList */
export function relationPageList(data: RelationPageParams): Promise<RelationPageResult> {
  return http.post('/performance/department/relation/pageList', data)
}

/** 移除部门评审关系。POST /performance/department/relation/removeRelation */
export function removeRelation(data: RemoveRelationParams): Promise<unknown> {
  return http.post('/performance/department/relation/removeRelation', data)
}

/** 获取可选评审部门列表。POST /performance/department/relation/getOptionalList */
export function getOptionalList(data: OptionalOrgListParams): Promise<EvaluatedOrg[]> {
  return http.post('/performance/department/relation/getOptionalList', data)
}

/** 设置部门互评关系。POST /performance/department/relation/setMutualEvaluationRelation */
export function setMutualEvaluationRelation(
  data: SetMutualEvaluationRelationParams
): Promise<unknown> {
  return http.post('/performance/department/relation/setMutualEvaluationRelation', data)
}

/** 获取当前部门需考核的部门列表（互评-待考核）。GET /performance/department/relation/getEvaluatedOrgListByEvaluatingOrgId */
export function getEvaluatedOrgListByEvaluatingOrgId(): Promise<EvaluatedOrgItem[]> {
  return http.get('/performance/department/relation/getEvaluatedOrgListByEvaluatingOrgId')
}

/** 获取当前部门自评部门列表。GET /performance/department/relation/selfEvaluationOrgList */
export function selfEvaluationOrgList(): Promise<OrgSimpleItem[]> {
  return http.get('/performance/department/relation/selfEvaluationOrgList')
}

/** 保存部门互评内容。POST /performance/department/evaluation/saveMutualEvaluationContent */
export function saveMutualEvaluationContent(
  data: SaveMutualEvaluationContentParams
): Promise<unknown> {
  return http.post('/performance/department/evaluation/saveMutualEvaluationContent', data)
}

/** 获取已完成的部门互评内容。GET /performance/department/evaluation/getCompleteContent */
export function getCompleteContent(): Promise<CompleteContentItem[]> {
  return http.get('/performance/department/evaluation/getCompleteContent')
}

/** 获取所有需考核打分的部门列表。GET /performance/department/score/getAllEvaluatedOrgList */
export function getAllEvaluatedOrgList(): Promise<DepartmentScoreRow[]> {
  return http.get('/performance/department/score/getAllEvaluatedOrgList')
}

/** 按部门取互评内容（旧页面直连接口收口，参数 evaluatedOrgId 核对 Scoring.vue:309-315）。POST /performance/department/evaluation/getEvaluationContentByOrgId */
export function getEvaluationContentByOrgId(
  data: EvaluationContentByOrgParams
): Promise<EvaluationContentItem[]> {
  return http.post('/performance/department/evaluation/getEvaluationContentByOrgId', data)
}

/**
 * 保存部门考核打分。POST /performance/department/score/saveDepartmentScore。
 * 请求体为打分行整行对象原样提交（Scoring.vue:329 提交 curScoringOrg），
 * 保留旧整行提交语义，严禁在 API 层裁剪字段。
 */
export function saveDepartmentScore(data: DepartmentScoreRow): Promise<unknown> {
  return http.post('/performance/department/score/saveDepartmentScore', data)
}
