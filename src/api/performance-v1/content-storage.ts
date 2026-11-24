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
import type { OaEmptyResult } from '@/types/api'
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

/**
 * 保存员工绩效考核填报数据。POST /contentStorage/saveEmployeeReport
 * @backend-debt(BD-626) ContentStorageController.java:132-163 写 MongoDB 无跨库事务且返无参 Result.success()（BD-001/BD-050）
 * @security-debt(SEC-626) ContentStorageController 全 8 端点缺失 @RequiresPermissions
 */
export function saveEmployeeReport(data: SaveEmployeeReportParams): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/contentStorage/saveEmployeeReport', data)
}

/**
 * 领导打分提交。POST /contentStorage/marking
 * @backend-debt(BD-626) ContentStorageController.java:201-267 无考评关系校验且返无参 Result.success()（BD-001/BD-050）
 * @security-debt(SEC-626) 仅凭请求体 staffId 即可越权篡改任意员工评分
 */
export function marking(data: MarkingParams): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/contentStorage/marking', data)
}

/**
 * 驳回员工填报。POST /contentStorage/refusal
 * @backend-debt(BD-626) ContentStorageController.java:270-315 驳回清空且 :309 对无 ent_id 文档覆写调用者租户（BD-050）
 * @security-debt(SEC-626) 缺失审批人关系校验与 @RequiresPermissions
 */
export function refusal(data: RefusalParams): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/contentStorage/refusal', data)
}

/**
 * 获取员工当期填报数据（data 为 JSON 字符串，无数据为 ''/null）。POST /contentStorage/getEmployeeEvaluationData
 * @backend-debt(BD-626) ContentStorageController.java:552-631 将 MongoDB 文档二次序列化为 JSON 字符串下发，空集返空串 ""（BD-001/BD-050）
 * @security-debt(SEC-626) 允许传入任意 staffId 窥探他人自评与打分数据
 */
export function getEmployeeEvaluationData(params: {
  staffId: number | string
}): Promise<EmployeeEvaluationDataResult> {
  return http.post<EmployeeEvaluationDataResult>(
    '/contentStorage/getEmployeeEvaluationData',
    params
  )
}

/**
 * 关联部门绩效（蛇形参数名 org_performance_coefficient 原样保留）。POST /contentStorage/bindOrgPerformance
 * @backend-debt(BD-626) ContentStorageController.java:827-861 蛇形参数与无参 Result.success()（BD-001/BD-006/BD-050）
 * @security-debt(SEC-626) 缺失 @RequiresPermissions
 */
export function bindOrgPerformance(data: BindOrgPerformanceParams): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/contentStorage/bindOrgPerformance', data)
}

/**
 * 取消关联部门绩效（data 为提示文案，Score.vue:239）。POST /contentStorage/unBindOrgPerformance
 * @backend-debt(BD-626) ContentStorageController.java:864-890 成功将中文提示塞入 Result.data（BD-007/BD-050）
 * @security-debt(SEC-626) 缺失 @RequiresPermissions
 */
export function unBindOrgPerformance(data: UnBindOrgPerformanceParams): Promise<string> {
  return http.post<string>('/contentStorage/unBindOrgPerformance', data)
}

/**
 * 获取非自营项目团队考核数据（普通员工月度考核）。POST /contentStorage/getNonOwnedProjectTeamEvaluationData
 * @backend-debt(BD-626) ContentStorageController.java:499-536 读接口误用 POST 且以 JSON 字符串承载 MongoDB 动态文档（BD-006/BD-050）
 * @security-debt(SEC-626) 缺失 @RequiresPermissions 与考评关系校验
 */
export function getNonOwnedProjectTeamEvaluationData(
  params: ProjectTeamEvaluationParams
): Promise<ProjectTeamEvaluationResult> {
  return http.post<ProjectTeamEvaluationResult>(
    '/contentStorage/getNonOwnedProjectTeamEvaluationData',
    params
  )
}

/**
 * 获取自营项目团队考核数据（管理层季度考核，季度模式追加 year/quarter）。POST /contentStorage/getOwnedProjectTeamEvaluationData
 * @backend-debt(BD-626) ContentStorageController.java:415-495 读接口误用 POST 且以 JSON 字符串承载 MongoDB 动态文档（BD-006/BD-050）
 * @security-debt(SEC-626) 缺失 @RequiresPermissions 与考评关系校验
 */
export function getOwnedProjectTeamEvaluationData(
  params: ProjectTeamEvaluationParams
): Promise<ProjectTeamEvaluationResult> {
  return http.post<ProjectTeamEvaluationResult>(
    '/contentStorage/getOwnedProjectTeamEvaluationData',
    params
  )
}
