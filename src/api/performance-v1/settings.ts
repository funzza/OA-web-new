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
import type { OaEmptyResult } from '@/types/api'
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

/**
 * 获取绩效考核扩展设置（含启用状态、截止时间）。GET /performance/setting/getSettingsExtend
 * @backend-debt(BD-627) PerformanceSettingController.java:376-386
 * @security-debt(SEC-627) PerformanceSettingController 全 11 端点缺失 @RequiresPermissions
 */
export function getSettingsExtend(): Promise<PerformanceSettingsExtend> {
  return http.get<PerformanceSettingsExtend>('/performance/setting/getSettingsExtend')
}

/**
 * 启用/停用员工考核。POST /performance/setting/toggleStaffAssessment，status '0' 启用 / '1' 停用
 * @backend-debt(BD-627) PerformanceSettingController.java:66-109 反直觉编码 '0'=启用/'1'=停用（BD-012）且返无参 Result.success()（BD-001）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function toggleStaffAssessment(data: ToggleStaffAssessmentParams): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/performance/setting/toggleStaffAssessment', data)
}

/**
 * 切换员工考核周期。GET /performance/setting/setStaffPerformancePeriod，period 0 月度 / 1 季度
 * @backend-debt(BD-627) PerformanceSettingController.java:271-293 误用 GET 执行状态写库且返无参 Result.success()（BD-006/BD-001）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function setStaffPerformancePeriod(
  params: SetStaffPerformancePeriodParams
): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/performance/setting/setStaffPerformancePeriod', params)
}

/**
 * 获取目标员工考核规则。GET /performance/setting/getStaffAssessmentRule
 * @backend-debt(BD-627) PerformanceSettingController.java:122-138 未配置时 Result.success(null) 经 BD-001 序列化为空串 ""
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getStaffAssessmentRule(params: {
  staffId: number | string
}): Promise<StaffAssessmentRule | null> {
  return http.get<StaffAssessmentRule | null>('/performance/setting/getStaffAssessmentRule', params)
}

/**
 * 保存目标员工考核规则。POST /performance/setting/setEmployeeAssessmentRule。
 * gradeScaleCode 三值语义见 types.ts（旧 api/performance.js:79-80 注释）；
 * 旧 FE-06 只读版不发送该字段（undefined 语义 = 不修改）。
 * @backend-debt(BD-627) PerformanceSettingController.java:146-229 校验耦合磁盘模板文件且返无参 Result.success()（BD-001/BD-050）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function setEmployeeAssessmentRule(
  data: SetEmployeeAssessmentRuleParams
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/performance/setting/setEmployeeAssessmentRule', data)
}

/**
 * 设置部门考核打分状态。POST /performance/setting/setDeptPerformanceStateByOrg，state 0 启用 / 1 停用
 * @backend-debt(BD-627) PerformanceSettingController.java:339-349 反直觉状态码 0=启用/1=停用（BD-012）且返无参 Result.success()
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function setDeptPerformanceStateByOrg(
  data: SetDeptStateByOrgParams
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/performance/setting/setDeptPerformanceStateByOrg', data)
}

/**
 * 设置部门自评状态。POST /performance/setting/setDeptSelfEvaluationStateByOrg
 * @backend-debt(BD-627) PerformanceSettingController.java:328-336 入参 Map<String,String> 且返无参 Result.success()（BD-001/BD-006）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function setDeptSelfEvaluationStateByOrg(
  data: SetDeptStateByOrgParams
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/performance/setting/setDeptSelfEvaluationStateByOrg', data)
}

/**
 * 设置部门互评状态。POST /performance/setting/setDeptMutualEvaluationStateByOrg
 * @backend-debt(BD-627) PerformanceSettingController.java:317-325 入参 Map<String,String> 且返无参 Result.success()（BD-001/BD-006）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function setDeptMutualEvaluationStateByOrg(
  data: SetDeptStateByOrgParams
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/performance/setting/setDeptMutualEvaluationStateByOrg', data)
}

/**
 * 获取当前员工个人考核设置（data 可能为空字符串，见 types.ts）。GET /performance/setting/getPersonalSetting
 * @backend-debt(BD-627) PerformanceSettingController.java:112-115 无配置时经 BD-001 返回空串 ""
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getPersonalSetting(): Promise<PersonalSettingResult> {
  return http.get<PersonalSettingResult>('/performance/setting/getPersonalSetting')
}

/**
 * 设置考核人。POST /performance/appraisalRelation/setEvaluatorStaff（旧 appraisalRelation 域收口）
 * @backend-debt(BD-627) PerformanceAppraisalRelationController.java:58-78 直绑 PerformanceAppraisalRelation 实体且返无参 Result.success()
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function setEvaluatorStaff(data: SetEvaluatorStaffParams): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/performance/appraisalRelation/setEvaluatorStaff', data)
}
