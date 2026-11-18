/**
 * T-0035 performanceStatus 差分单测
 * 对照旧 src/views/performance/shared/performanceStatus.js（76d3468 基准）。
 */
import { describe, expect, it } from 'vitest'
import {
  PERFORMANCE_STATUS,
  STATUS_DISPLAY_TEXT,
  STATUS_TAG_TYPE,
  TEMPLATE_TYPE,
  EMPLOYEE_FORM_STATE,
  determinePerformanceStatus,
  escapeHtml,
  getOrgPerformanceLevelText,
  getScoreDisplay,
  getSubordinateStatus,
  isGradeEvaluationType,
  isSubordinateNotAssessable,
  normalizeGradeOptions,
  resolveGradeDisplay,
  resolveGradeScaleName
} from '@/modules/performance-shared/performanceStatus'
import { PERFORMANCE_CYCLE } from '@/modules/performance-shared/assessmentRule'

describe('T-0035 determinePerformanceStatus 决策表', () => {
  const base = {
    settingsExtend: { enableEmployeePerformance: true },
    personalSetting: { ratingFormId: 'f1' },
    formData: {}
  }

  it('全局未启用（按周期选启用字段：月度 enableEmployeePerformance）→ DISABLED_GLOBAL', () => {
    expect(
      determinePerformanceStatus({
        ...base,
        settingsExtend: { enableEmployeePerformance: false },
        isEmployeeMode: true
      })
    ).toBe(PERFORMANCE_STATUS.DISABLED_GLOBAL)
    // 季度走 enableManagerPerformance
    expect(
      determinePerformanceStatus({
        ...base,
        settingsExtend: { enableManagerPerformance: false },
        personalSetting: { ratingFormId: 'f1', performanceCycle: PERFORMANCE_CYCLE.QUARTERLY },
        isEmployeeMode: true
      })
    ).toBe(PERFORMANCE_STATUS.DISABLED_GLOBAL)
  })

  it('员工禁用 / 未配置表单', () => {
    expect(
      determinePerformanceStatus({
        ...base,
        personalSetting: { ratingFormId: 'f1', disableAssessment: 1 }
      })
    ).toBe(PERFORMANCE_STATUS.DISABLED_STAFF)
    expect(determinePerformanceStatus({ ...base, personalSetting: null })).toBe(
      PERFORMANCE_STATUS.NOT_CONFIGURED_FORM
    )
  })

  it('员工模式：已报送 > 驳回 > 已提交 > 草稿', () => {
    expect(determinePerformanceStatus({ ...base, formData: { assessment_finish: true } })).toBe(
      PERFORMANCE_STATUS.SUBMITTED_PERIOD
    )
    expect(
      determinePerformanceStatus({
        ...base,
        formData: { refusal_note: '驳回意见', employee_form_state: EMPLOYEE_FORM_STATE.DRAFT }
      })
    ).toBe(PERFORMANCE_STATUS.REJECTED)
    // 已提交后驳回意见不构成驳回
    expect(
      determinePerformanceStatus({
        ...base,
        formData: { refusal_note: '驳回意见', employee_form_state: EMPLOYEE_FORM_STATE.SUBMITTED }
      })
    ).toBe(PERFORMANCE_STATUS.SUBMITTED)
    expect(
      determinePerformanceStatus({ ...base, formData: { employee_form_fill_in_time: 't' } })
    ).toBe(PERFORMANCE_STATUS.DRAFT)
  })

  it('领导模式：已评分 > 待评分，兜底 NOT_STARTED', () => {
    expect(
      determinePerformanceStatus({
        ...base,
        formData: { leader_form_fill_in_time: 't' },
        isEmployeeMode: false
      })
    ).toBe(PERFORMANCE_STATUS.SCORED)
    expect(
      determinePerformanceStatus({
        ...base,
        formData: { employee_form_state: EMPLOYEE_FORM_STATE.SUBMITTED },
        isEmployeeMode: false
      })
    ).toBe(PERFORMANCE_STATUS.WAITING_SCORE)
    expect(determinePerformanceStatus({ ...base, formData: {}, isEmployeeMode: false })).toBe(
      PERFORMANCE_STATUS.NOT_STARTED
    )
    // 员工模式默认开：已提交即 SUBMITTED
    expect(
      determinePerformanceStatus({
        ...base,
        formData: { employee_form_state: EMPLOYEE_FORM_STATE.SUBMITTED }
      })
    ).toBe(PERFORMANCE_STATUS.SUBMITTED)
    expect(determinePerformanceStatus(base)).toBe(PERFORMANCE_STATUS.NOT_STARTED)
  })
})

describe('T-0035 getSubordinateStatus 与 isSubordinateNotAssessable', () => {
  it('禁用 > 未配置 > 已评分 > 待评分 > 草稿 > 未开始', () => {
    expect(getSubordinateStatus({ disableAssessment: 1 })).toBe(PERFORMANCE_STATUS.DISABLED_STAFF)
    expect(getSubordinateStatus({ formId: '' })).toBe(PERFORMANCE_STATUS.NOT_CONFIGURED_FORM)
    expect(getSubordinateStatus({ formId: 'f', leaderFormFillInTime: 't' })).toBe(
      PERFORMANCE_STATUS.SCORED
    )
    expect(getSubordinateStatus({ formId: 'f', employeeFormState: 1 })).toBe(
      PERFORMANCE_STATUS.WAITING_SCORE
    )
    expect(getSubordinateStatus({ formId: 'f', employeeFormState: 0 })).toBe(
      PERFORMANCE_STATUS.DRAFT
    )
    expect(getSubordinateStatus({ formId: 'f' })).toBe(PERFORMANCE_STATUS.NOT_STARTED)
  })

  it('不可评分判定：已报送/无表单/禁用/自评为空（按周期取对应跳过开关）', () => {
    expect(isSubordinateNotAssessable({ haveSubmitted: true, formId: 'f' })).toBe(true)
    expect(isSubordinateNotAssessable({ formId: null })).toBe(true)
    expect(isSubordinateNotAssessable({ formId: 'f', disableAssessment: 1 })).toBe(true)
    // 月度未开跳过开关且自评为空 → 不可评分
    expect(
      isSubordinateNotAssessable({
        formId: 'f',
        selfEvaluation: '',
        performanceCycle: PERFORMANCE_CYCLE.MONTHLY
      })
    ).toBe(true)
    // 开启月度跳过开关后放行
    expect(
      isSubordinateNotAssessable({
        formId: 'f',
        selfEvaluation: '',
        performanceCycle: PERFORMANCE_CYCLE.MONTHLY,
        enableSkipSelfEvaluationEmployee: true
      })
    ).toBe(false)
    // 季度用管理端开关
    expect(
      isSubordinateNotAssessable({
        formId: 'f',
        selfEvaluation: null,
        performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
        enableSkipSelfEvaluationManager: true
      })
    ).toBe(false)
  })
})

describe('T-0035 等级制展示与转义', () => {
  it('isGradeEvaluationType：evaluationType 优先，fallback templateType===3，空串不吞回退', () => {
    expect(isGradeEvaluationType({ evaluationType: 1 })).toBe(true)
    expect(isGradeEvaluationType({ evaluationType: 0 })).toBe(false)
    expect(isGradeEvaluationType({ templateType: TEMPLATE_TYPE.OWNED_GRASSROOTS })).toBe(true)
    expect(
      isGradeEvaluationType({ evaluationType: '', templateType: TEMPLATE_TYPE.OWNED_GRASSROOTS })
    ).toBe(true)
    expect(isGradeEvaluationType({})).toBe(false)
  })

  it('resolveGradeDisplay：displayResult > gradeName > gradeValue 查表 > 原值，空串视为空', () => {
    expect(resolveGradeDisplay({ displayResult: 'A', gradeName: 'B', gradeValue: 1 })).toBe('A')
    expect(resolveGradeDisplay({ gradeName: 'B', gradeValue: 2 })).toBe('B')
    expect(resolveGradeDisplay({ gradeValue: 1 })).toBe('A')
    expect(resolveGradeDisplay({ gradeValue: 99 })).toBe(99)
    expect(resolveGradeDisplay({ gradeValue: '' })).toBeUndefined()
    expect(resolveGradeDisplay({})).toBeUndefined()
  })

  it('getScoreDisplay：等级制/分数制统一展示，空串兜底 -', () => {
    expect(getScoreDisplay({ evaluationType: 1, gradeValue: 2 })).toBe('B')
    expect(getScoreDisplay({ evaluationType: 1, gradeValue: '', totalScore: 2 })).toBe('B')
    expect(getScoreDisplay({ evaluationType: 1, gradeValue: '' })).toBe('-')
    expect(getScoreDisplay({ evaluationType: 0, totalScore: 88.5 })).toBe(88.5)
    expect(getScoreDisplay({ evaluationType: 0, totalScore: '' })).toBe('-')
    expect(getScoreDisplay({ evaluationType: 0 })).toBe('-')
    expect(getScoreDisplay({ templateType: 3 })).toBe('-')
  })

  it('escapeHtml 转义五类字符，null 显示 -', () => {
    expect(escapeHtml('<b class="x">&\'test\'</b>')).toBe(
      '&lt;b class=&quot;x&quot;&gt;&amp;&#39;test&#39;&lt;/b&gt;'
    )
    expect(escapeHtml(null)).toBe('-')
  })

  it('resolveGradeScaleName：后端选项优先，fallback 常量表与括号形态', () => {
    expect(resolveGradeScaleName('DEFAULT_GRADE')).toBe('默认等级方案')
    expect(resolveGradeScaleName('X', [{ scaleCode: 'X', scaleName: '自定义方案' }])).toBe(
      '自定义方案'
    )
    expect(resolveGradeScaleName('UNKNOWN')).toBe('等级方案(UNKNOWN)')
    expect(resolveGradeScaleName('')).toBe('-')
  })

  it('normalizeGradeOptions：空回退 GRADE_OPTIONS（value=2 免填保留），非空按 name/text 归一', () => {
    const fallback = normalizeGradeOptions([])
    expect(fallback).toHaveLength(6)
    expect(fallback.find((g) => g.value === 2)?.commentRequired).toBe(false)
    expect(fallback.find((g) => g.value === 1)?.commentRequired).toBe(true)
    const normalized = normalizeGradeOptions([{ value: 9, name: 'S' }])
    expect(normalized).toEqual([
      { value: 9, text: 'S', coefficient: undefined, commentRequired: true }
    ])
  })

  it('getOrgPerformanceLevelText：等级文案与空值兜底', () => {
    expect(getOrgPerformanceLevelText(0)).toBe('优秀')
    expect(getOrgPerformanceLevelText('2')).toBe('合格')
    expect(getOrgPerformanceLevelText('')).toBe('部门未考核')
    expect(getOrgPerformanceLevelText(null)).toBe('部门未考核')
    expect(getOrgPerformanceLevelText(99)).toBe('')
  })

  it('状态文案与 tag type 映射齐备（12 态）', () => {
    expect(Object.keys(STATUS_DISPLAY_TEXT)).toHaveLength(12)
    expect(STATUS_DISPLAY_TEXT[PERFORMANCE_STATUS.SUBMITTED_PERIOD]).toBe('已报送')
    expect(STATUS_TAG_TYPE[PERFORMANCE_STATUS.EXPIRED]).toBe('danger')
    expect(STATUS_TAG_TYPE[PERFORMANCE_STATUS.SCORED]).toBe('success')
  })
})
