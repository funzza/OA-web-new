/**
 * 绩效内容存储域接口（任务卡 T-0037「地基」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/api/performance.js:166-238（contentStorage 域）
 * - 调用方：Report.vue:483/779/1013（填报/打分）、Score.vue:225-244（关联部门
 *   绩效）、EmployeeAssessmentResult.vue:504-530（项目团队考核数据）。
 *
 * 契约口径：bindOrgPerformance 的 `org_performance_coefficient` 为后端蛇形
 * 参数名，原样保留（看似冗余/不规范也不改，任务卡约束 2）。
 */

import { http } from '@/core/http'
import type {
  BindOrgPerformanceParams,
  EmployeeEvaluationDataResult,
  MarkingParams,
  ProjectTeamEvaluationParams,
  ProjectTeamEvaluationResult,
  RefusalParams,
  SaveEmployeeReportParams,
  UnBindOrgPerformanceParams
} from './types'

/** 保存员工绩效考核填报数据。POST /contentStorage/saveEmployeeReport */
export function saveEmployeeReport(data: SaveEmployeeReportParams): Promise<unknown> {
  return http.post('/contentStorage/saveEmployeeReport', data)
}

/** 领导打分提交。POST /contentStorage/marking */
export function marking(data: MarkingParams): Promise<unknown> {
  return http.post('/contentStorage/marking', data)
}

/** 驳回员工填报。POST /contentStorage/refusal */
export function refusal(data: RefusalParams): Promise<unknown> {
  return http.post('/contentStorage/refusal', data)
}

/** 获取员工当期填报数据（data 为 JSON 字符串，无数据为 ''/null）。POST /contentStorage/getEmployeeEvaluationData */
export function getEmployeeEvaluationData(params: {
  staffId: number | string
}): Promise<EmployeeEvaluationDataResult> {
  return http.post('/contentStorage/getEmployeeEvaluationData', params)
}

/** 关联部门绩效（蛇形参数名 org_performance_coefficient 原样保留）。POST /contentStorage/bindOrgPerformance */
export function bindOrgPerformance(data: BindOrgPerformanceParams): Promise<unknown> {
  return http.post('/contentStorage/bindOrgPerformance', data)
}

/** 取消关联部门绩效（data 为提示文案，Score.vue:239）。POST /contentStorage/unBindOrgPerformance */
export function unBindOrgPerformance(data: UnBindOrgPerformanceParams): Promise<string> {
  return http.post('/contentStorage/unBindOrgPerformance', data)
}

/** 获取非自营项目团队考核数据（普通员工月度考核）。POST /contentStorage/getNonOwnedProjectTeamEvaluationData */
export function getNonOwnedProjectTeamEvaluationData(
  params: ProjectTeamEvaluationParams
): Promise<ProjectTeamEvaluationResult> {
  return http.post('/contentStorage/getNonOwnedProjectTeamEvaluationData', params)
}

/** 获取自营项目团队考核数据（管理层季度考核，季度模式追加 year/quarter）。POST /contentStorage/getOwnedProjectTeamEvaluationData */
export function getOwnedProjectTeamEvaluationData(
  params: ProjectTeamEvaluationParams
): Promise<ProjectTeamEvaluationResult> {
  return http.post('/contentStorage/getOwnedProjectTeamEvaluationData', params)
}
