/**
 * 绩效考核设置域接口（任务卡 T-0037「地基」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/api/performance.js:12-112（settings 域 + :153-163 appraisalRelation 域）
 * - 调用方：Report.vue:333/346、Score.vue:196、EmployeeSetting.vue:354、
 *   DepartmentSetting.vue:235、MutualEvaluation.vue:167、SelfEvaluation.vue:48、
 *   Scoring.vue:259、EmployeeConfigDetail.vue:313-507
 *
 * 契约口径：默认拦截器（resolve 信封内 data 载荷）；状态参数 state/status
 * 取值 '0' 启用 / '1' 停用，period 0 月度 / 1 季度，与旧一致。
 */

import { http } from '@/core/http'
import type {
  PerformanceSettingsExtend,
  PersonalSettingResult,
  SetDeptStateByOrgParams,
  SetEmployeeAssessmentRuleParams,
  SetEvaluatorStaffParams,
  SetStaffPerformancePeriodParams,
  StaffAssessmentRule,
  ToggleStaffAssessmentParams
} from './types'

/** 获取绩效考核扩展设置（含启用状态、截止时间）。GET /performance/setting/getSettingsExtend */
export function getSettingsExtend(): Promise<PerformanceSettingsExtend> {
  return http.get('/performance/setting/getSettingsExtend')
}

/** 启用/停用员工考核。POST /performance/setting/toggleStaffAssessment，status '0' 启用 / '1' 停用 */
export function toggleStaffAssessment(data: ToggleStaffAssessmentParams): Promise<unknown> {
  return http.post('/performance/setting/toggleStaffAssessment', data)
}

/** 切换员工考核周期。GET /performance/setting/setStaffPerformancePeriod，period 0 月度 / 1 季度 */
export function setStaffPerformancePeriod(
  params: SetStaffPerformancePeriodParams
): Promise<unknown> {
  return http.get('/performance/setting/setStaffPerformancePeriod', params)
}

/** 获取目标员工考核规则。GET /performance/setting/getStaffAssessmentRule */
export function getStaffAssessmentRule(params: {
  staffId: number | string
}): Promise<StaffAssessmentRule | null> {
  return http.get('/performance/setting/getStaffAssessmentRule', params)
}

/**
 * 保存目标员工考核规则。POST /performance/setting/setEmployeeAssessmentRule。
 * gradeScaleCode 三值语义见 types.ts（旧 api/performance.js:79-80 注释）；
 * 旧 FE-06 只读版不发送该字段（undefined 语义 = 不修改）。
 */
export function setEmployeeAssessmentRule(data: SetEmployeeAssessmentRuleParams): Promise<unknown> {
  return http.post('/performance/setting/setEmployeeAssessmentRule', data)
}

/** 设置部门考核打分状态。POST /performance/setting/setDeptPerformanceStateByOrg，state 0 启用 / 1 停用 */
export function setDeptPerformanceStateByOrg(data: SetDeptStateByOrgParams): Promise<unknown> {
  return http.post('/performance/setting/setDeptPerformanceStateByOrg', data)
}

/** 设置部门自评状态。POST /performance/setting/setDeptSelfEvaluationStateByOrg */
export function setDeptSelfEvaluationStateByOrg(data: SetDeptStateByOrgParams): Promise<unknown> {
  return http.post('/performance/setting/setDeptSelfEvaluationStateByOrg', data)
}

/** 设置部门互评状态。POST /performance/setting/setDeptMutualEvaluationStateByOrg */
export function setDeptMutualEvaluationStateByOrg(data: SetDeptStateByOrgParams): Promise<unknown> {
  return http.post('/performance/setting/setDeptMutualEvaluationStateByOrg', data)
}

/** 获取当前员工个人考核设置（data 可能为空字符串，见 types.ts）。GET /performance/setting/getPersonalSetting */
export function getPersonalSetting(): Promise<PersonalSettingResult> {
  return http.get('/performance/setting/getPersonalSetting')
}

/** 设置考核人。POST /performance/appraisalRelation/setEvaluatorStaff（旧 appraisalRelation 域收口） */
export function setEvaluatorStaff(data: SetEvaluatorStaffParams): Promise<unknown> {
  return http.post('/performance/appraisalRelation/setEvaluatorStaff', data)
}
