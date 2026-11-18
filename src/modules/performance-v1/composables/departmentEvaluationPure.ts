/**
 * 部门互评/自评/打分三页共享纯函数（T-0037 department-eval 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - MutualEvaluation.vue:237-255（fillData 汇总条幅装配）
 * - MutualEvaluation.vue:197-217（必填宽松判空与 confirm 文案 join(' ') 拼接）
 * - Scoring.vue:221-226（页面本地等级选项，不带系数）
 * - Scoring.vue:284-308（打分列表汇总装配，按 markScoreId 真值分流）
 * - Scoring.vue:37-44（列表等级文案：markLevel 假值显示「待考核」）
 * - MutualEvaluation.vue:2、SelfEvaluation.vue:2、Scoring.vue:2 与各自 data
 *   默认 true（设置未返回时按启用展示）
 */

import type {
  CompleteContentItem,
  DepartmentScoreRow,
  EvaluatedOrgItem,
  PerformanceSettingsExtend
} from '@/api/performance-v1'

/** 部门打分等级选项项（旧 Scoring.vue:221-226 本地结构 {value, text}） */
export interface DepartmentScoreLevelOption {
  value: number
  text: string
}

/** 部门打分视图表单绑定行（收窄 markLevel/note 供 v-model 绑定，兼容 saveDepartmentScore 入参） */
export interface DepartmentScoreFormRow extends DepartmentScoreRow {
  markLevel?: number | string
  note?: string
}

function isDepartmentScoreFormRow(row: DepartmentScoreRow): row is DepartmentScoreFormRow {
  return row.markLevel !== null && row.note !== null
}

/**
 * 原地将可空打分行归一为视图表单行（保留原对象引用，满足旧 Scoring.vue:319/329 整行原样提交语义）。
 * 后端 Jackson2Object 默认把 null 转为 ""，此处仅针对测试或异常 null 值兜底清理。
 */
export function normalizeDepartmentScoreRow(row: DepartmentScoreRow): DepartmentScoreFormRow {
  if (row.markLevel === null) {
    row.markLevel = undefined
  }
  if (row.note === null) {
    row.note = ''
  }
  if (isDepartmentScoreFormRow(row)) {
    return row
  }
  return {
    ...row,
    markLevel: row.markLevel ?? undefined,
    note: row.note ?? ''
  }
}

/**
 * 页面本地等级选项（0优秀/1良好/2合格/3需改进，不带系数）。
 * 与 performance-shared 的 DEPARTMENT_LEVEL_OPTIONS（带系数）两套并存，
 * 页面语义按旧不带系数（旧 Scoring.vue:221-226 与旧 shared 本就并存）。
 */
export const DEPARTMENT_SCORE_LEVEL_OPTIONS: DepartmentScoreLevelOption[] = [
  { value: 0, text: '优秀' },
  { value: 1, text: '良好' },
  { value: 2, text: '合格' },
  { value: 3, text: '需改进' }
]

/** 部门互评汇总条幅装配结果（字段名对照旧 MutualEvaluation.vue data :130-135） */
export interface MutualSummary {
  evaluatedOrgNames: string
  evaluatedOrgSize: number
  unCompleteEvaluatedOrgNames: string
  unCompleteEvaluatedOrgSize: number
  completeEvaluatedOrgNames: string
  completeEvaluatedOrgSize: number
}

/**
 * 互评汇总装配（旧 fillData :237-255）：
 * 未考核=待考核列表长度、已完成=已完成列表长度、需考核=两者之和；
 * 名称统一取行字段 evaluatedOrgName 并以空格拼接（尾随空格与旧一致）。
 */
export function assembleMutualSummary(
  evaluatedOrgList: EvaluatedOrgItem[],
  completeContentList: CompleteContentItem[]
): MutualSummary {
  const summary: MutualSummary = {
    evaluatedOrgNames: '',
    evaluatedOrgSize: 0,
    unCompleteEvaluatedOrgNames: '',
    unCompleteEvaluatedOrgSize: evaluatedOrgList.length,
    completeEvaluatedOrgNames: '',
    completeEvaluatedOrgSize: completeContentList.length
  }
  summary.evaluatedOrgSize = summary.unCompleteEvaluatedOrgSize + summary.completeEvaluatedOrgSize
  evaluatedOrgList.forEach((item) => {
    summary.evaluatedOrgNames += item.evaluatedOrgName + ' '
    summary.unCompleteEvaluatedOrgNames += item.evaluatedOrgName + ' '
  })
  completeContentList.forEach((item) => {
    summary.evaluatedOrgNames += item.evaluatedOrgName + ' '
    summary.completeEvaluatedOrgNames += item.evaluatedOrgName + ' '
  })
  return summary
}

/** 部门打分汇总条幅装配结果（字段名对照旧 Scoring.vue data :228-234） */
export interface ScoreSummary {
  allOrgNames: string
  allOrgSize: number
  completeMarkOrgNames: string
  completeMarkOrgSize: number
  unCompleteMarkOrgNames: string
  unCompleteMarkOrgSize: number
}

/**
 * 打分列表汇总装配（旧 getAllEvaluatedOrgList 内联装配 :284-308）：
 * 总数量=行数；逐行按 markScoreId 真值分流已完成/未完成（JS 真值语义与旧一致）。
 */
export function assembleScoreSummary(rows: DepartmentScoreRow[]): ScoreSummary {
  const summary: ScoreSummary = {
    allOrgNames: '',
    allOrgSize: rows.length,
    completeMarkOrgNames: '',
    completeMarkOrgSize: 0,
    unCompleteMarkOrgNames: '',
    unCompleteMarkOrgSize: 0
  }
  rows.forEach((item) => {
    summary.allOrgNames += item.orgName + ' '
    if (item.markScoreId) {
      summary.completeMarkOrgNames += item.orgName + ' '
      summary.completeMarkOrgSize += 1
    } else {
      summary.unCompleteMarkOrgNames += item.orgName + ' '
      summary.unCompleteMarkOrgSize += 1
    }
  })
  return summary
}

/**
 * 打分列表「考核等级」列文案（旧 Scoring.vue:37-44）：
 * markLevel 假值（含数字 0）显示「待考核」——旧 v-if="scope.row.markLevel"
 * 本就存在数字 0 因 falsy 落入「待考核」的行为，按旧保留；
 * 真值时按本地等级选项 Number 比对取文案，无匹配渲染空串。
 */
export function getDepartmentScoreLevelText(
  markLevel: DepartmentScoreRow['markLevel'] | null
): string {
  if (!markLevel) {
    return '待考核'
  }
  const option = DEPARTMENT_SCORE_LEVEL_OPTIONS.find((item) => Number(markLevel) === item.value)
  return option ? option.text : ''
}

/**
 * 将后端或表单行上的 markLevel 解析为单选框绑定的数值（0/1/2/3）。
 * 后端 OrgMarkScore.markLevel 为 String（OrgMarkScore.java:24-25），
 * 且 Jackson2Object 会把 null 转为 ""；必须先拦截 ""/空白串/null/undefined/非数字，
 * 严禁 Number("") 误转成 0。
 */
export function parseMarkLevelForRadio(
  markLevel: DepartmentScoreRow['markLevel'] | null
): number | undefined {
  if (markLevel === '' || markLevel == null) {
    return undefined
  }
  if (typeof markLevel === 'string' && markLevel.trim() === '') {
    return undefined
  }
  const parsed = Number(markLevel)
  return Number.isFinite(parsed) ? parsed : undefined
}

/**
 * 互评必填宽松判空（旧 MutualEvaluation.vue:199-206 `== undefined || == ''`）：
 * 仅 undefined/null/空串视为未填，空白字符按旧不算未填。
 * 类型谓词收窄，供提交前分支排除后继续使用字符串值。
 */
export function hasEvaluationText(value: string | undefined | null): value is string {
  return !(value === undefined || value === null || value === '')
}

/**
 * 互评提交前 confirm 拼接文案（旧 MutualEvaluation.vue:209-214）：
 * 数组 join(' ')，标点与双空格原样保留。部门名由视图传入
 * evaluatedOrgName（旧此处误读 orgName 显示 undefined，差异见核对表）。
 */
export function buildMutualConfirmMessage(
  orgName: string | undefined,
  criterion: string,
  comment: string
): string {
  return [
    '您当前所考核的部门为：',
    orgName,
    ',  考核指标为：',
    criterion,
    ',  考核结果为：',
    comment,
    '。  请确认无误后提交。提交后将不可修改！'
  ].join(' ')
}

/** 部门评估三页涉及的启用开关字段名（GET getSettingsExtend 的 data 字段） */
export type DepartmentEvalSettingsKey =
  | 'enableDepartmentPerformance'
  | 'enableDepartmentMutualEvaluation'
  | 'enableDepartmentSelfEvaluation'

/**
 * 启用守卫判定（旧 MutualEvaluation.vue:2、SelfEvaluation.vue:2、Scoring.vue:2）：
 * 设置未返回（null）时按启用展示（旧 data 默认值 true，:138-139/:25-26/:237）；
 * 返回后要求所列开关全部为真值，与旧 v-if 条件一致。
 */
export function isDepartmentEvalEnabled(
  settings: PerformanceSettingsExtend | null,
  keys: DepartmentEvalSettingsKey[]
): boolean {
  if (settings === null) {
    return true
  }
  return keys.every((key) => Boolean(settings[key]))
}
