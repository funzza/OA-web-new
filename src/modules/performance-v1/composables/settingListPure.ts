/**
 * 员工考核设置 / 部门考核设置列表页纯函数（任务卡 T-0037「settings」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - EmployeeSetting.vue：paramData :192-203、职级/周期列 :119-128、
 *   考核表状态列 :142-146、映射兜底 :475-485
 * - DepartmentSetting.vue：评审部门数量列 :25-28、评审部门列表列 :31-46、
 *   三组启停确认文案 :280-347、启停成功 toast :302/:329/:356
 */

import {
  CONTENT_TYPE_TEXT,
  CARRY_FORWARD_TEXT,
  EVALUATION_TYPE_TEXT
} from '@/modules/performance-shared'

/** 员工考核设置筛选默认值（旧 EmployeeSetting.vue:192-203 paramData 原样） */
export const EMPLOYEE_SETTING_FILTER_DEFAULTS = {
  pageNo: 1,
  pageSize: 10,
  userName: '',
  orgId: '',
  configured: '',
  disableAssessment: '',
  performanceCycle: '',
  contentType: '',
  evaluationType: '',
  jobLevel: ''
}

/** 员工职级列文案（旧 :119-123：1 管理层员工 / 0 基层员工 / 其他 未定义） */
export function jobLevelCellText(jobLevel: number | string | null | undefined): string {
  if (jobLevel == 1) return '管理层员工'
  if (jobLevel == 0) return '基层员工'
  return '未定义'
}

/** 考核周期列文案（旧 :125-128：1 季度考核，否则月度考核） */
export function performanceCycleCellText(
  performanceCycle: number | string | null | undefined
): string {
  return performanceCycle == 1 ? '季度考核' : '月度考核'
}

/** 内容结构列文案（旧 :475-477 映射兜底 '-'） */
export function contentTypeCellText(contentType: number | string | null | undefined): string {
  return (contentType != null && CONTENT_TYPE_TEXT[contentType as number]) || '-'
}

/** 评价方式列文案（旧 :479-481） */
export function evaluationTypeCellText(evaluationType: number | string | null | undefined): string {
  return (evaluationType != null && EVALUATION_TYPE_TEXT[evaluationType as number]) || '-'
}

/** 上期计划续入列文案（旧 :483-485） */
export function carryForwardCellText(
  carryForwardEnabled: number | string | null | undefined
): string {
  return (carryForwardEnabled != null && CARRY_FORWARD_TEXT[carryForwardEnabled as number]) || '-'
}

/** 考核表状态列判定（旧 :142-146）：disabled=已停用 / 未配置 / 已配置 */
export function assessmentFormCellState(item: {
  disableAssessment?: number | string | null
  formId?: number | string | null
}): 'disabled' | 'missing' | 'configured' {
  if (item.disableAssessment == 1) return 'disabled'
  if (item.formId == null || item.formId === '') return 'missing'
  return 'configured'
}

/** 考核表状态列文案 */
export function assessmentFormCellText(item: {
  disableAssessment?: number | string | null
  formId?: number | string | null
}): string {
  const state = assessmentFormCellState(item)
  if (state === 'disabled') return '已停用'
  if (state === 'missing') return '未配置'
  return '已配置'
}

/** 部门考核设置查询参数默认值（旧 DepartmentSetting.vue:119-122） */
export const DEPARTMENT_SETTING_PARAMS_DEFAULTS = {
  pageNo: 1,
  pageSize: 10
}

/** 评审部门数量列判定（旧 :25-28） */
export function evaluatingCountDisplay(
  item: { disableMutualEvaluation?: number | string | null; evaluatingCount?: number | string },
  mutualEvaluationEnabled: boolean
): string {
  if (item.disableMutualEvaluation == 1 || !mutualEvaluationEnabled) return '已禁用'
  const count = item.evaluatingCount
  return count == null ? '' : String(count)
}

/** 评审部门列表列三态（旧 :31-46）：disabled=已禁用 / list=遍历数组 / slash='/' */
export function evaluatingOrgListState(
  item: { disableEvaluation?: number | string | null; evaluatingOrgList?: unknown },
  mutualEvaluationEnabled: boolean
): 'disabled' | 'list' | 'slash' {
  if (item.disableEvaluation == 1 || !mutualEvaluationEnabled) return 'disabled'
  if (Array.isArray(item.evaluatingOrgList)) return 'list'
  return 'slash'
}

/** 三组启停业务标识（旧方法名语义） */
export type DeptStateKind = 'performance' | 'selfEvaluation' | 'mutualEvaluation'

/**
 * 三组启停确认文案（旧 :280-293/:307-320/:334-347 逐字保留；
 * 互评启用文案残缺「需要参与部门」为旧原文，按可观察行为原样保留）。
 */
export function deptStateConfirmText(
  kind: DeptStateKind,
  enable: boolean,
  orgName: unknown
): string {
  const name = String(orgName ?? '')
  if (kind === 'performance') {
    return enable
      ? '启用后则该部门需要参与考核,您选择启用考核的部门是: ' + name + '。 您确认启用嘛?'
      : '禁用后则该部门无需参与考核,您选择停用考核的部门是: ' + name + '。 您确认停用嘛?'
  }
  if (kind === 'selfEvaluation') {
    return enable
      ? '启用后则该部门需要提交部门工作自评,您选择启用自评的部门是: ' + name + '。 您确认启用嘛?'
      : '禁用后则该部门无需提交部门工作自评,您选择停用自评的部门是: ' + name + '。 您确认停用嘛?'
  }
  return enable
    ? '启用后则该部门需要参与部门,您选择启用的部门是: ' + name + '。 您确认启用嘛?'
    : '禁用后则该部门无需参与部门互评,您选择停用的部门是: ' + name + '。 您确认停用嘛?'
}

/** 三组启停成功 toast 文案（旧 :302/:329/:356：「恭喜 {orgName} {域} {启用|停用} 成功」） */
export function deptStateToastText(kind: DeptStateKind, enable: boolean, orgName: unknown): string {
  const name = String(orgName ?? '')
  const domain =
    kind === 'performance' ? '考核' : kind === 'selfEvaluation' ? '部门工作自评' : '部门互评'
  return name + ' ' + domain + ' ' + (enable ? '启用' : '停用') + ' 成功'
}

/** 启停 state 请求值（旧 :296-299/:323-326/:350-353：启用 0 / 停用 1） */
export function deptStateValue(enable: boolean): number {
  return enable ? 0 : 1
}

/** 评审部门删除的本地行变更（旧 :361-366：按索引 splice + evaluatingCount--，点击即删无确认） */
export function removeEvaluatingOrgLocally(
  item: { evaluatingOrgList?: Array<unknown>; evaluatingCount?: number | string },
  index: number
): boolean {
  const list = item.evaluatingOrgList
  if (list && list.length > 0) {
    list.splice(index, 1)
    // 旧 `item.evaluatingCount--` 的数值强转语义（数字字符串同样自减）
    item.evaluatingCount = Number(item.evaluatingCount) - 1
    return true
  }
  return false
}
