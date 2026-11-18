/**
 * 当期汇总表格列清单与单元格展示纯函数（T-0040）
 *
 * 移植旧 `summary/Summary.vue` 页内展示方法（:473-531）与列模板（:129-215）。
 * 列口径说明（核对表十-2）：旧 `performance-shared/assessmentRule.getSummaryColumnDefs`
 * 是 V1 AgGrid 形状、V2 零引用，不得移植；本页汇总列为页面自有 el-table 模板列，
 * 就地定义为下述 SUMMARY_TABLE_COLUMNS（列序/表头文案与旧模板逐列一致）。
 */
import { absentDisplay, type SummaryRowDisplay } from './summaryModel'

/** 汇总列 key（与旧模板列序一致：员工/部门/结果状态/加权原始分/个人等级/个人系数/部门最终等级/适用系数/综合参考/计算依据） */
export const SUMMARY_COLUMN_KEYS = [
  'staff',
  'department',
  'status',
  'weightedRawScore',
  'personalGrade',
  'personalCoefficient',
  'departmentFinalGrade',
  'departmentCoefficient',
  'comprehensiveReference',
  'calculationBasis'
] as const

export type SummaryColumnKey = (typeof SUMMARY_COLUMN_KEYS)[number]

export interface SummaryColumnDef {
  key: SummaryColumnKey
  label: string
  width?: number
  minWidth?: number
}

/** 列清单（旧 Summary.vue:182-215 的 el-table-column 逐列承接；结果状态列为 tag 渲染） */
export const SUMMARY_TABLE_COLUMNS: SummaryColumnDef[] = [
  { key: 'staff', label: '员工', minWidth: 140 },
  { key: 'department', label: '部门', minWidth: 130 },
  { key: 'status', label: '结果状态', width: 130 },
  { key: 'weightedRawScore', label: '加权原始分', width: 110 },
  { key: 'personalGrade', label: '个人等级', width: 90 },
  { key: 'personalCoefficient', label: '个人系数', width: 90 },
  { key: 'departmentFinalGrade', label: '部门最终等级', width: 110 },
  { key: 'departmentCoefficient', label: '适用系数', width: 90 },
  { key: 'comprehensiveReference', label: '综合参考', width: 100 },
  { key: 'calculationBasis', label: '计算依据', minWidth: 150 }
]

/** 缺席事实统一展示「暂无」（旧 :480-483） */
export function displayOrDash(value: unknown): string {
  if (value == null || value === '') return '暂无'
  return String(value)
}

/** 员工单元格：`姓名（staffId）` 拼接（旧 :484-490，与结果查询页只显姓名不同，按源码保留差异） */
export function staffDisplay(row: SummaryRowDisplay | null): string {
  if (!row) return '暂无'
  const hasStaffId = row.staffId != null && row.staffId !== ''
  if (row.staffName && hasStaffId) return row.staffName + '（' + row.staffId + '）'
  if (row.staffName) return String(row.staffName)
  if (hasStaffId) return String(row.staffId)
  return '暂无'
}

/** 部门名称：未关联显示 `/`（旧 :494-498） */
export function departmentOrgNameDisplay(row: SummaryRowDisplay | null): string {
  const department = row?.department
  if (!department || department.orgName == null || department.orgName === '') return '/'
  return String(department.orgName)
}

/** 部门最终等级：未关联 `/`、已关联无值「暂无」（旧 :499-504） */
export function departmentFinalGradeDisplay(row: SummaryRowDisplay | null): string {
  const department = row?.department
  if (!department || department.linked !== true) return '/'
  if (department.finalGrade == null || department.finalGrade === '') return '暂无'
  return String(department.finalGrade)
}

/** 适用系数：走 absentDisplay（displayValue→value→`/`，旧 :505-509） */
export function departmentCoefficientDisplay(row: SummaryRowDisplay | null): string {
  const department = row?.department
  if (!department) return '/'
  return absentDisplay(department.coefficient)
}

/** 综合参考：无资源 `/`，否则 absentDisplay（旧 :510-513） */
export function comprehensiveReferenceDisplay(row: SummaryRowDisplay | null): string {
  if (!row || !row.comprehensiveReference) return '/'
  return absentDisplay(row.comprehensiveReference)
}

/** 计算依据：缺席 `/`（旧 :514-517） */
export function calculationBasisDisplay(row: SummaryRowDisplay | null): string {
  if (!row || row.calculationBasis == null || row.calculationBasis === '') return '/'
  return String(row.calculationBasis)
}

/** 个人方案：方案名 +（配置版本 N）（旧 :518-525） */
export function personalSchemeDisplay(row: SummaryRowDisplay | null): string {
  const scheme = row?.personalScheme
  if (!scheme || !scheme.schemeName) return '暂无'
  let label = String(scheme.schemeName)
  if (scheme.schemeVersion != null && scheme.schemeVersion !== '') {
    label += '（配置版本 ' + scheme.schemeVersion + '）'
  }
  return label
}

/** 未发布行提示（两档，旧 :526-531） */
export function unpublishedHint(row: SummaryRowDisplay | null): string {
  if (row && row.status === 'PENDING_DEPARTMENT_RESULT') {
    return '部门评定尚未完成，本期结果还未形成。结果发布后，这里会显示分数、等级、系数和部门联动情况。'
  }
  return '本期考核结果尚未发布。当前显示员工、部门、周期、状态和已计算分数；领导评语与考核表可直接查看，考核人评分明细与部门联动将在发布后显示。'
}

/** 评语分组标题名（旧 :537-540） */
export function evaluatorCommentName(comment: { evaluatorName: string | null } | null): string {
  if (!comment) return '姓名未维护'
  return comment.evaluatorName || '姓名未维护'
}

/** 评语分组 key（旧 :532-535） */
export function evaluatorCommentKey(comment: unknown, index: number): string {
  const id = comment && (comment as { evaluatorId?: unknown }).evaluatorId
  if (id != null && id !== '') {
    return 'comment-' + id
  }
  return 'comment-index-' + index
}

/** 周期下拉项文案：label 优先，否则 periodKey + (月度|季度)（旧 :473-479） */
export function formatPeriodLabel(period: {
  label?: unknown
  periodType?: string | null
  periodKey?: string | null
}): string {
  if (!period) return ''
  if (typeof period.label === 'string' && period.label) return period.label
  if (!period.periodKey) return ''
  if (period.periodType === 'MONTHLY') return period.periodKey + ' (月度)'
  if (period.periodType === 'QUARTERLY') return period.periodKey + ' (季度)'
  return period.periodKey
}

/** 列单元格文本（结果状态列由模板以 tag 渲染，不走此处） */
export function summaryCellText(key: SummaryColumnKey, row: SummaryRowDisplay): string {
  switch (key) {
    case 'staff':
      return staffDisplay(row)
    case 'department':
      return departmentOrgNameDisplay(row)
    case 'weightedRawScore':
      return displayOrDash(row.weightedRawScore)
    case 'personalGrade':
      return displayOrDash(row.personalGrade)
    case 'personalCoefficient':
      return absentDisplay(row.personalCoefficient)
    case 'departmentFinalGrade':
      return departmentFinalGradeDisplay(row)
    case 'departmentCoefficient':
      return departmentCoefficientDisplay(row)
    case 'comprehensiveReference':
      return comprehensiveReferenceDisplay(row)
    case 'calculationBasis':
      return calculationBasisDisplay(row)
    default:
      return ''
  }
}
