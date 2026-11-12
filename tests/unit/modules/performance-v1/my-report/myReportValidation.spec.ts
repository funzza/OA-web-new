/**
 * 我的绩效考核表——提交校验纯函数单测（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:1023-1107`
 * （validateFormData）、`:1224-1238`（意见必填/等级合法性）、`:791-932`
 * （checkFormData）。等级方案为 normalizeGradeOptions(null) fallback
 * （后端 options 接口未就绪，与旧一致）：B(value=2) 免填意见。
 */
import { describe, expect, it } from 'vitest'
import { LEGACY_PLAN_FIELDS, normalizeGradeOptions } from '@/modules/performance-shared'
import {
  checkRegularFormData,
  checkWorkPlanFormData,
  computeWorkPlanIndexes,
  isCommentRequiredForGrade,
  isValidGradeValue,
  validateGradeSubmission,
  validateScoreSubmission
} from '@/modules/performance-v1/composables/my-report/myReportValidation'

const gradeOptions = normalizeGradeOptions(null)

describe('等级方案辅助（旧 :1224-1238）', () => {
  it('commentRequired：B(value=2) 免填，A/C~F 必填，未知等级默认必填', () => {
    expect(isCommentRequiredForGrade(2, gradeOptions)).toBe(false)
    expect(isCommentRequiredForGrade('2', gradeOptions)).toBe(false)
    expect(isCommentRequiredForGrade(1, gradeOptions)).toBe(true)
    expect(isCommentRequiredForGrade(3, gradeOptions)).toBe(true)
    expect(isCommentRequiredForGrade(99, gradeOptions)).toBe(true)
  })

  it('isValidGradeValue：1~6 合法（含字符串数值化），其余非法', () => {
    expect(isValidGradeValue('2', gradeOptions)).toBe(true)
    expect(isValidGradeValue(6, gradeOptions)).toBe(true)
    expect(isValidGradeValue(0, gradeOptions)).toBe(false)
    expect(isValidGradeValue(99, gradeOptions)).toBe(false)
  })
})

describe('validateGradeSubmission（等级制打分，旧 :1025-1049）', () => {
  it('未选/空/非数值 → 「必须勾选考评等级!」', () => {
    expect(validateGradeSubmission({}, gradeOptions).message).toBe('必须勾选考评等级!')
    expect(
      validateGradeSubmission({ performance_evaluation_grade: '' }, gradeOptions).message
    ).toBe('必须勾选考评等级!')
    expect(
      validateGradeSubmission({ performance_evaluation_grade: 'abc' }, gradeOptions).message
    ).toBe('必须勾选考评等级!')
  })

  it('所选等级不在方案选项 → 「所选等级不在当前等级方案选项中!」', () => {
    expect(
      validateGradeSubmission({ performance_evaluation_grade: 99 }, gradeOptions).message
    ).toBe('所选等级不在当前等级方案选项中!')
  })

  it('必填等级未填意见 → 「请填写考评意见!」（A 必填）', () => {
    expect(
      validateGradeSubmission({ performance_evaluation_grade: '1' }, gradeOptions).message
    ).toBe('请填写考评意见!')
    expect(
      validateGradeSubmission(
        { performance_evaluation_grade: '1', performance_evaluation_comments: '' },
        gradeOptions
      ).message
    ).toBe('请填写考评意见!')
  })

  it('LI-046 出栈锁定：B(value=2) 免填意见且提交 Number(grade)（旧 :1046）', () => {
    const result = validateGradeSubmission({ performance_evaluation_grade: '2' }, gradeOptions)
    expect(result.isValid).toBe(true)
    expect(result.cleanedFormData.performance_evaluation_grade).toBe(2)
    expect(typeof result.cleanedFormData.performance_evaluation_grade).toBe('number')

    const withComment = validateGradeSubmission(
      { performance_evaluation_grade: '1', performance_evaluation_comments: '表现优异' },
      gradeOptions
    )
    expect(withComment.isValid).toBe(true)
    expect(withComment.cleanedFormData.performance_evaluation_comments).toBe('表现优异')
  })
})

describe('validateScoreSubmission（分数制打分，旧 :1051-1104）', () => {
  const normalForm = {
    employee_kpi_score_1: 90,
    leader_all_score_total: 92,
    leader_kpi_score_1: 60,
    leader_cpi_score_1: 20,
    leader_other_score_1: '12',
    leader_kpi_score_1_explanation: ''
  }

  it('90~95 区间免评分说明，数值化提交且跳过 employee_ 前缀、保留 explanation 原值', () => {
    const result = validateScoreSubmission(normalForm)
    expect(result.isValid).toBe(true)
    expect(result.cleanedFormData.leader_kpi_score_1).toBe(60)
    expect(result.cleanedFormData.leader_other_score_1).toBe(12)
    expect(result.cleanedFormData.leader_kpi_score_1_explanation).toBe('')
    expect(result.cleanedFormData.employee_kpi_score_1).toBeUndefined()
  })

  it('边界：<90 或 ≥95 必须有非空 explanation（90 与 94.9 免、89/95 必）', () => {
    const withoutNote = (total: number) => ({ ...normalForm, leader_all_score_total: total })
    const withNote = (total: number) => ({
      ...withoutNote(total),
      leader_kpi_score_1_explanation: '表现波动说明'
    })

    expect(validateScoreSubmission(withoutNote(90)).isValid).toBe(true)
    expect(validateScoreSubmission(withoutNote(94.9)).isValid).toBe(true)
    expect(validateScoreSubmission(withoutNote(89)).message).toBe(
      '低于90分或高于95分需填写评分说明!'
    )
    expect(validateScoreSubmission(withoutNote(95)).message).toBe(
      '低于90分或高于95分需填写评分说明!'
    )
    expect(validateScoreSubmission(withNote(89)).isValid).toBe(true)
    expect(validateScoreSubmission(withNote(95)).isValid).toBe(true)
  })

  it('leader_other_score 前缀空值补 0，其余空值 → 「考核分数不得为空」并关确认弹窗', () => {
    const otherEmpty = validateScoreSubmission({
      ...normalForm,
      leader_other_score_1: ''
    })
    expect(otherEmpty.isValid).toBe(true)
    expect(otherEmpty.cleanedFormData.leader_other_score_1).toBe(0)

    const kpiEmpty = validateScoreSubmission({ ...normalForm, leader_kpi_score_1: '' })
    expect(kpiEmpty.isValid).toBe(false)
    expect(kpiEmpty.message).toBe('考核分数不得为空')
    expect(kpiEmpty.closeConfirmDialog).toBe(true)
  })

  it('score_数字 结尾越界/非数值 → 「考核分数应为有效数字，请检查!」', () => {
    expect(validateScoreSubmission({ ...normalForm, leader_kpi_score_1: 999 }).message).toBe(
      '考核分数应为有效数字，请检查!'
    )
    expect(validateScoreSubmission({ ...normalForm, leader_cpi_score_1: 'abc' }).message).toBe(
      '考核分数应为有效数字，请检查!'
    )
    expect(validateScoreSubmission({ ...normalForm, leader_kpi_score_1: -20 }).isValid).toBe(true)
  })

  it('leader_all_score_total 缺失（NaN）不触发评分说明门槛（与旧 NaN 比较一致）', () => {
    const result = validateScoreSubmission({ leader_kpi_score_1: 50 })
    expect(result.isValid).toBe(true)
  })
})

describe('computeWorkPlanIndexes（行序上限，旧 :809-842）', () => {
  it('仅统计值非 null/undefined 的行，取最大数字后缀', () => {
    const fields = LEGACY_PLAN_FIELDS
    expect(
      computeWorkPlanIndexes({
        [fields.currentTask + '1']: '任务1',
        [fields.currentTask + '3']: '任务3',
        [fields.currentTask + '4']: null,
        [fields.adhocTask + '2']: '临时',
        [fields.nextTask + '5']: '下季'
      })
    ).toEqual({ mainTasksIndex: 3, adhocMainTasksIndex: 2, mainTasksNextQtrIndex: 5 })
  })
})

describe('checkWorkPlanFormData（工作计划提交校验，旧 :806-904）', () => {
  const fields = LEGACY_PLAN_FIELDS

  it('下季度计划为空 → 首条违规「下季度计划完成工作不得为空，请检查！」', () => {
    expect(checkWorkPlanFormData({ [fields.currentTask + '1']: 'x' }).message).toBe(
      '下季度计划完成工作不得为空，请检查！'
    )
  })

  it('本季完成情况未勾 → 「本季度计划工作完成情况必须勾选，请检查！」', () => {
    expect(
      checkWorkPlanFormData({
        [fields.currentTask + '1']: '任务',
        [fields.nextTask + '1']: '下季'
      }).message
    ).toBe('本季度计划工作完成情况必须勾选，请检查！')
  })

  it('临时增项缺完成时间/完成情况 → 对应文案', () => {
    expect(
      checkWorkPlanFormData({
        [fields.adhocTask + '1']: '临时',
        [fields.nextTask + '1']: '下季'
      }).message
    ).toBe('临时增项工作完成时间必须选择，请检查！')
    expect(
      checkWorkPlanFormData({
        [fields.adhocTask + '1']: '临时',
        [fields.adhocDate + '1']: '2026-08-01',
        [fields.nextTask + '1']: '下季'
      }).message
    ).toBe('临时增项工作完成情况必须勾选，请检查！')
  })

  it('下季完成时间未选 → 「下季度工作计划完成时间必须选择，请检查！」', () => {
    expect(
      checkWorkPlanFormData({
        [fields.currentTask + '1']: '任务',
        [fields.currentStatus + '1']: 1,
        [fields.nextTask + '2']: '下季2'
      }).message
    ).toBe('下季度工作计划完成时间必须选择，请检查！')
  })

  it('全部齐备 → 通过', () => {
    const result = checkWorkPlanFormData({
      [fields.currentTask + '1']: '任务',
      [fields.currentStatus + '1']: 1,
      [fields.adhocTask + '1']: '临时',
      [fields.adhocDate + '1']: '2026-08-01',
      [fields.adhocStatus + '1']: 0,
      [fields.nextTask + '1']: '下季',
      [fields.nextDate + '1']: '2026-12-31'
    })
    expect(result.isValid).toBe(true)
  })
})

describe('checkRegularFormData（评分表自评校验，旧 :906-931）', () => {
  it('任意 employee 前缀字段 null/空串 → 「自评部分不得为空，请检查！」', () => {
    expect(checkRegularFormData({ employee_kpi_score_1: '' }).message).toBe(
      '自评部分不得为空，请检查！'
    )
    expect(checkRegularFormData({ employee_comment: null }).message).toBe(
      '自评部分不得为空，请检查！'
    )
  })

  it('仅领导字段为空不触发（只查 employee 前缀）', () => {
    expect(checkRegularFormData({ employee_kpi_score_1: 5, leader_kpi_score_1: '' }).isValid).toBe(
      true
    )
  })
})
