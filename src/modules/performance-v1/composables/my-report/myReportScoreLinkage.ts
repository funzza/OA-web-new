/**
 * 我的绩效考核表——分数联动纯函数（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:576-729`
 * （handleFormChange / calculateScoreCount / handleScoreChange），行为零改动。
 * 仅承载可单测的判定与累计逻辑；渲染器读写与 toast 由 useMyReportFormChange 承接。
 */

import type { EvaluationFormDataMap } from '@/api/performance-v1'

/** 分数联动目标：六前缀之一 → 对应小计字段（旧 Report.vue:712-724 分支表） */
export interface ScoreTarget {
  /** 分数前缀（employee_kpi_score_ 等） */
  prefix: string
  /** 小计字段（*_score_total） */
  totalField: string
  /** 归属角色（决定排除正则与合计字段） */
  role: 'employee' | 'leader'
}

/** 六前缀分支表（顺序与旧 if/else 链一致：leader 优先判定） */
const SCORE_TARGETS: ScoreTarget[] = [
  { prefix: 'leader_kpi_score_', totalField: 'leader_kpi_score_total', role: 'leader' },
  { prefix: 'leader_cpi_score_', totalField: 'leader_cpi_score_total', role: 'leader' },
  { prefix: 'leader_other_score_', totalField: 'leader_other_score_total', role: 'leader' },
  { prefix: 'employee_kpi_score_', totalField: 'employee_kpi_score_total', role: 'employee' },
  { prefix: 'employee_cpi_score_', totalField: 'employee_cpi_score_total', role: 'employee' },
  { prefix: 'employee_other_score_', totalField: 'employee_other_score_total', role: 'employee' }
]

/**
 * 解析字段名对应的联动目标；字段须匹配 /.*score_\d+$/（旧 :711），
 * 未命中六前缀返回 null（与旧分支链落空一致）。
 */
export function resolveScoreTarget(fieldName: string): ScoreTarget | null {
  if (!fieldName.match(/.*score_\d+$/)) return null
  return SCORE_TARGETS.find((target) => fieldName.startsWith(target.prefix)) ?? null
}

/** 非法分数判定：isNaN(Number(value)) 或 <-20 或 >100（旧 :696） */
export function isInvalidScoreInput(value: unknown): boolean {
  const num = Number(value)
  return Number.isNaN(num) || num < -20 || num > 100
}

/**
 * 前缀小计（旧 :643-671）。逐键条件与旧一致：
 * key.startsWith(prefix) 且值非 undefined/null（旧 `value != undefined` 宽松比较）
 * 且非 total 字段本身；员工侧排除含 report 的键、领导侧排除含 explanation 的键
 * （排除正则见函数体，与旧字面一致）；
 * Number 累加（'' → 0，非数值 → NaN，与旧一致）。
 */
export function computePrefixSubtotal(
  formValues: EvaluationFormDataMap,
  target: ScoreTarget
): number {
  let subtotal = 0
  const excludePattern = target.role === 'employee' ? /.*report*./ : /.*explanation*./
  for (const [key, value] of Object.entries(formValues)) {
    if (
      key.startsWith(target.prefix) &&
      value !== undefined &&
      value !== null &&
      key !== target.totalField &&
      !key.match(excludePattern)
    ) {
      subtotal += Number(value)
    }
  }
  return subtotal
}

/** 角色对应的三个小计字段名 */
const SUBTOTAL_KEYS: Record<ScoreTarget['role'], string[]> = {
  employee: ['employee_kpi_score_total', 'employee_cpi_score_total', 'employee_other_score_total'],
  leader: ['leader_kpi_score_total', 'leader_cpi_score_total', 'leader_other_score_total']
}

/**
 * 三小计合计（旧 :653-662 / :677-685）：仅累计 list 中三个 *_score_total
 * 值非 undefined 的项，Number 累加。调用方需先把最新小计写入 list 再调用
 * （旧先写 totalField 再求合计，顺序一致）。
 */
export function computeAllScoreTotal(
  list: EvaluationFormDataMap,
  role: ScoreTarget['role']
): number {
  let allCount = 0
  for (const key of SUBTOTAL_KEYS[role]) {
    const value = list[key]
    if (value !== undefined) {
      allCount += Number(value)
    }
  }
  return allCount
}

/** 是否员工侧记录字段（旧 :625，匹配含 employee 子串的模式） */
export function isEmployeeRecordField(fieldName: string): boolean {
  return Boolean(fieldName.match(/.*employee.*/))
}

/** 是否评分说明字段（旧 :627，匹配含 explanation 子串的模式，命中直接返回不再联动） */
export function isExplanationField(fieldName: string): boolean {
  return Boolean(fieldName.match(/.*explanation.*/))
}

/**
 * 已存数据里带数字后缀键的最大序号（旧 :587-594，工作计划行序上限）。
 * 注意与旧一致：扫描的是 contentFormData 全部键，不限于计划字段前缀。
 */
export function mainTasksMaxIndexFromKeys(keys: string[]): number {
  let maxIndex = 0
  keys.forEach((item) => {
    const numberMatch = item.match(/(\d+)$/)
    if (numberMatch) {
      const index = parseInt(numberMatch[1], 10)
      maxIndex = index > maxIndex ? index : maxIndex
    }
  })
  return maxIndex
}
