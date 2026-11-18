/**
 * 我的绩效考核表——填报数据提取与等级回填纯函数（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:965-983`
 * （getRegularEmployeeReportData）、`:985-999`（getSupervisionEngineerReportData）、
 * `:504-507`（LI-046 等级 String 回填），行为零改动。
 */
import type { EvaluationFormDataMap } from '@/api/performance-v1'
import { buildSupervisorPrefixes } from './myReportPlanFields'

/**
 * 指标评分表提取：仅取 employee_ 前缀字段（旧 :965-983）。
 * 值原样拷贝（含 null/''，与旧一致——空值由 checkFormData 前置拦截）。
 */
export function extractRegularEmployeeReportData(
  formValues: EvaluationFormDataMap
): EvaluationFormDataMap {
  const employeeReportData: EvaluationFormDataMap = {}
  Object.keys(formValues).forEach((key) => {
    if (key.startsWith('employee_')) {
      employeeReportData[key] = formValues[key]
    }
  })
  return employeeReportData
}

/**
 * 工作计划表提取：命中 12 组前缀正则且值非 null/undefined 才收（旧 :985-999）。
 * 正则顺序沿用旧 supervisorEngineerEvaluationPrefixes。
 */
export function extractSupervisionEngineerReportData(
  formValues: EvaluationFormDataMap
): EvaluationFormDataMap {
  const prefixes = buildSupervisorPrefixes()
  const employeeReportData: EvaluationFormDataMap = {}
  Object.keys(formValues).forEach((key) => {
    for (let j = 0; j < prefixes.length; j++) {
      if (prefixes[j].test(key) && formValues[key] != null && formValues[key] != undefined) {
        employeeReportData[key] = formValues[key]
      }
    }
  })
  return employeeReportData
}

/**
 * LI-046 回填：performance_evaluation_grade 非空（非 undefined/null/''）时
 * String(grade) 原地转换（旧 :504-507）。后端把等级存为 int，而模板 radio
 * optionItems 的 value 为字符串，不转换会因 int !== string 不回填。
 * 返回同一对象便于链式 setFormData 与断言。
 */
export function backfillGradeAsString(
  contentFormData: EvaluationFormDataMap
): EvaluationFormDataMap {
  const grade = contentFormData.performance_evaluation_grade
  if (grade !== undefined && grade !== null && grade !== '') {
    contentFormData.performance_evaluation_grade = String(grade)
  }
  return contentFormData
}

/**
 * 解析 getEmployeeEvaluationData 的 data 载荷（旧 :485-494）：
 * JSON 字符串则 parse，同时拆出 employee_form_state / refusal_note /
 * leader_form_fill_in_time。data 为 ''/null 返回 null（无存量数据）。
 */
export interface ContentFormDataParsed {
  contentFormData: EvaluationFormDataMap
  employeeFormState: number | string | undefined
  refusalNote: string | null | undefined
  leaderFormFillInTime: string
}

export function parseContentFormData(data: string | null): ContentFormDataParsed | null {
  if (data == null || data === '') return null
  const parsed: EvaluationFormDataMap = typeof data === 'string' ? JSON.parse(data) : data
  const leaderFormFillInTime = parsed.leader_form_fill_in_time
  return {
    contentFormData: parsed,
    employeeFormState: parsed.employee_form_state as number | string | undefined,
    refusalNote: parsed.refusal_note as string | null | undefined,
    leaderFormFillInTime: leaderFormFillInTime ? String(leaderFormFillInTime) : ''
  }
}
