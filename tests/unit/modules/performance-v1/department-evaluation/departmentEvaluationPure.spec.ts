/**
 * T-0037 department-eval 组纯函数单元测试
 * 覆盖：互评/打分汇总装配（fillData 语义）、必填宽松判空、confirm 文案拼接、
 * 打分等级文案映射（含数字 0 显示「待考核」的旧行为）、启用守卫判定。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - MutualEvaluation.vue:237-255 / Scoring.vue:284-308（汇总装配）
 * - MutualEvaluation.vue:199-217（判空与 confirm 文案）
 * - Scoring.vue:37-44、221-226（等级文案与本地选项）
 * 依赖说明：无真实后端（D19），纯函数无接口依赖。
 */

import { describe, expect, it } from 'vitest'
import {
  assembleMutualSummary,
  assembleScoreSummary,
  buildMutualConfirmMessage,
  DEPARTMENT_SCORE_LEVEL_OPTIONS,
  getDepartmentScoreLevelText,
  hasEvaluationText,
  isDepartmentEvalEnabled,
  normalizeDepartmentScoreRow,
  parseMarkLevelForRadio,
  type MutualSummary,
  type ScoreSummary
} from '@/modules/performance-v1/composables/departmentEvaluationPure'
import type {
  CompleteContentItem,
  DepartmentScoreRow,
  EvaluatedOrgItem
} from '@/api/performance-v1'

describe('互评汇总装配（旧 MutualEvaluation.vue fillData :237-255）', () => {
  it('需考核=未考核+已完成数量之和，名称按 evaluatedOrgName 空格拼接（尾随空格与旧一致）', () => {
    const evaluated: EvaluatedOrgItem[] = [
      { relationId: 11, evaluatedOrgId: 1, evaluatedOrgName: '综合部' },
      { relationId: 12, evaluatedOrgId: 2, evaluatedOrgName: '财务部' }
    ]
    const complete: CompleteContentItem[] = [
      { evaluationId: 31, relationId: 13, evaluatedOrgId: 3, evaluatedOrgName: '技术部' }
    ]

    const summary: MutualSummary = assembleMutualSummary(evaluated, complete)

    expect(summary.evaluatedOrgSize).toBe(3)
    expect(summary.unCompleteEvaluatedOrgSize).toBe(2)
    expect(summary.completeEvaluatedOrgSize).toBe(1)
    expect(summary.evaluatedOrgNames).toBe('综合部 财务部 技术部 ')
    expect(summary.unCompleteEvaluatedOrgNames).toBe('综合部 财务部 ')
    expect(summary.completeEvaluatedOrgNames).toBe('技术部 ')
  })

  it('空列表时名称与数量均为空/0（对照旧 fillData 先置空的初始化）', () => {
    const summary = assembleMutualSummary([], [])
    expect(summary.evaluatedOrgNames).toBe('')
    expect(summary.evaluatedOrgSize).toBe(0)
    expect(summary.unCompleteEvaluatedOrgNames).toBe('')
    expect(summary.completeEvaluatedOrgNames).toBe('')
  })

  it('行缺失 evaluatedOrgName 时按旧拼接语义产出 undefined 字样（旧 :252-253 原样保留）', () => {
    const summary = assembleMutualSummary([{}], [])
    expect(summary.evaluatedOrgNames).toBe('undefined ')
  })
})

describe('打分汇总装配（旧 Scoring.vue getAllEvaluatedOrgList :284-308）', () => {
  it('总数量=行数，逐行按 markScoreId 真值分流已完成/未完成', () => {
    const rows: DepartmentScoreRow[] = [
      { orgId: 1, orgName: '综合部', markScoreId: 'score-1' },
      { orgId: 2, orgName: '财务部' },
      { orgId: 3, orgName: '技术部', markScoreId: '' },
      { orgId: 4, orgName: '市场部', markScoreId: 0 }
    ]

    const summary: ScoreSummary = assembleScoreSummary(rows)

    expect(summary.allOrgSize).toBe(4)
    expect(summary.allOrgNames).toBe('综合部 财务部 技术部 市场部 ')
    expect(summary.completeMarkOrgSize).toBe(1)
    expect(summary.completeMarkOrgNames).toBe('综合部 ')
    expect(summary.unCompleteMarkOrgSize).toBe(3)
    expect(summary.unCompleteMarkOrgNames).toBe('财务部 技术部 市场部 ')
  })

  it('normalizeDepartmentScoreRow 原地归一可空 markLevel/note 并保留引用一致', () => {
    const raw: DepartmentScoreRow = {
      orgId: 9,
      orgName: '质控部',
      markLevel: null,
      note: null,
      markDate: null,
      markStaffId: null
    }
    const normalized = normalizeDepartmentScoreRow(raw)
    expect(normalized).toBe(raw)
    expect(normalized.markLevel).toBeUndefined()
    expect(normalized.note).toBe('')
  })
})

describe('打分等级文案映射（旧 Scoring.vue:37-44）', () => {
  it('本地等级选项 0-3 不带系数（与 performance-shared 带系数选项两套并存）', () => {
    expect(DEPARTMENT_SCORE_LEVEL_OPTIONS).toEqual([
      { value: 0, text: '优秀' },
      { value: 1, text: '良好' },
      { value: 2, text: '合格' },
      { value: 3, text: '需改进' }
    ])
  })

  it('markLevel 假值显示「待考核」；数字 0 因旧 v-if 真值判断同样显示「待考核」', () => {
    expect(getDepartmentScoreLevelText(undefined)).toBe('待考核')
    expect(getDepartmentScoreLevelText(null)).toBe('待考核')
    expect(getDepartmentScoreLevelText('')).toBe('待考核')
    expect(getDepartmentScoreLevelText(0)).toBe('待考核')
  })

  it('字符串等级按 Number 比对取文案；无匹配显示空串', () => {
    expect(getDepartmentScoreLevelText('0')).toBe('优秀')
    expect(getDepartmentScoreLevelText(1)).toBe('良好')
    expect(getDepartmentScoreLevelText(2)).toBe('合格')
    expect(getDepartmentScoreLevelText(3)).toBe('需改进')
    expect(getDepartmentScoreLevelText('2')).toBe('合格')
    expect(getDepartmentScoreLevelText(9)).toBe('')
  })

  it('parseMarkLevelForRadio：字符串与数字等级正常解析；空串/空白/null/undefined/非法串返回 undefined（禁止误转 0）', () => {
    expect(parseMarkLevelForRadio('0')).toBe(0)
    expect(parseMarkLevelForRadio('1')).toBe(1)
    expect(parseMarkLevelForRadio('3')).toBe(3)
    expect(parseMarkLevelForRadio(0)).toBe(0)
    expect(parseMarkLevelForRadio('')).toBeUndefined()
    expect(parseMarkLevelForRadio('  ')).toBeUndefined()
    expect(parseMarkLevelForRadio(null)).toBeUndefined()
    expect(parseMarkLevelForRadio(undefined)).toBeUndefined()
    expect(parseMarkLevelForRadio('abc')).toBeUndefined()
  })
})

describe('互评必填判空与 confirm 文案（旧 MutualEvaluation.vue:199-217）', () => {
  it('仅 undefined/null/空串视为未填，空白字符不算（旧 == 宽松判断）', () => {
    expect(hasEvaluationText(undefined)).toBe(false)
    expect(hasEvaluationText(null)).toBe(false)
    expect(hasEvaluationText('')).toBe(false)
    expect(hasEvaluationText(' ')).toBe(true)
    expect(hasEvaluationText('按期完成')).toBe(true)
  })

  it('confirm 文案 join(" ") 拼接，标点与双空格原样保留', () => {
    const message = buildMutualConfirmMessage('综合部', '按期交付', '质量良好')
    expect(message).toBe(
      '您当前所考核的部门为： 综合部 ,  考核指标为： 按期交付 ,  考核结果为： 质量良好 。  请确认无误后提交。提交后将不可修改！'
    )
  })
})

describe('启用守卫判定（旧 MutualEvaluation.vue:2 / SelfEvaluation.vue:2 / Scoring.vue:2）', () => {
  it('设置未返回（null）时按启用展示（旧 data 默认 true）', () => {
    expect(isDepartmentEvalEnabled(null, ['enableDepartmentPerformance'])).toBe(true)
    expect(
      isDepartmentEvalEnabled(null, [
        'enableDepartmentPerformance',
        'enableDepartmentMutualEvaluation'
      ])
    ).toBe(true)
  })

  it('互评要求部门考核与互评开关同时为真', () => {
    expect(
      isDepartmentEvalEnabled(
        { enableDepartmentPerformance: true, enableDepartmentMutualEvaluation: true },
        ['enableDepartmentPerformance', 'enableDepartmentMutualEvaluation']
      )
    ).toBe(true)
    expect(
      isDepartmentEvalEnabled(
        { enableDepartmentPerformance: true, enableDepartmentMutualEvaluation: false },
        ['enableDepartmentPerformance', 'enableDepartmentMutualEvaluation']
      )
    ).toBe(false)
    expect(
      isDepartmentEvalEnabled(
        { enableDepartmentPerformance: false, enableDepartmentMutualEvaluation: true },
        ['enableDepartmentPerformance', 'enableDepartmentMutualEvaluation']
      )
    ).toBe(false)
  })

  it('自评要求部门考核与自评开关同时为真', () => {
    expect(
      isDepartmentEvalEnabled(
        { enableDepartmentPerformance: true, enableDepartmentSelfEvaluation: true },
        ['enableDepartmentPerformance', 'enableDepartmentSelfEvaluation']
      )
    ).toBe(true)
    expect(
      isDepartmentEvalEnabled(
        { enableDepartmentPerformance: true, enableDepartmentSelfEvaluation: false },
        ['enableDepartmentPerformance', 'enableDepartmentSelfEvaluation']
      )
    ).toBe(false)
  })

  it('打分仅按部门考核开关判定', () => {
    expect(
      isDepartmentEvalEnabled({ enableDepartmentPerformance: true }, [
        'enableDepartmentPerformance'
      ])
    ).toBe(true)
    expect(
      isDepartmentEvalEnabled({ enableDepartmentPerformance: false }, [
        'enableDepartmentPerformance'
      ])
    ).toBe(false)
  })
})
