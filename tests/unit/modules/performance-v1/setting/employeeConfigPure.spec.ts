/**
 * T-0037 settings 组 —— 员工考核配置详情页纯函数单元测试
 * 覆盖：contentType 联动归一（normalizeState / onContentTypeChange 双路）、
 * isScoreTableRule、hasRuleChanges、isCycleDisabled、状态文案与 tag 类型。
 *
 * 对照旧前端（基准 76d3468）：
 * src/views/performance/setting/EmployeeConfigDetail.vue:21/:186/:226-271/:344-378。
 */

import { describe, expect, it } from 'vitest'
import {
  configStatusTagType,
  configStatusText,
  cycleSwitchTexts,
  hasRuleChanges,
  isCycleDisabled,
  isScoreTableRule,
  jobLevelBriefText,
  normalizeRuleState,
  type AssessmentRuleForm
} from '@/modules/performance-v1/composables/employeeConfigPure'
import { CONTENT_TYPE, CARRY_FORWARD, EVALUATION_TYPE } from '@/modules/performance-shared'

function ruleOf(overrides?: Partial<AssessmentRuleForm>): AssessmentRuleForm {
  return {
    staffId: 7,
    contentType: CONTENT_TYPE.SCORE_TABLE,
    evaluationType: EVALUATION_TYPE.SCORE,
    carryForwardEnabled: CARRY_FORWARD.DISABLED,
    ...overrides
  }
}

describe('contentType 联动 normalizeRuleState（旧 :347-359/:372-378）', () => {
  it('指标评分表强制分数制且不续入', () => {
    expect(
      normalizeRuleState({
        contentType: CONTENT_TYPE.SCORE_TABLE,
        evaluationType: EVALUATION_TYPE.GRADE,
        carryForwardEnabled: CARRY_FORWARD.ENABLED
      })
    ).toEqual({
      contentType: CONTENT_TYPE.SCORE_TABLE,
      evaluationType: EVALUATION_TYPE.SCORE,
      carryForwardEnabled: CARRY_FORWARD.DISABLED
    })
  })

  it('工作计划表保持原值不强制', () => {
    expect(
      normalizeRuleState({
        contentType: CONTENT_TYPE.WORK_PLAN,
        evaluationType: EVALUATION_TYPE.GRADE,
        carryForwardEnabled: CARRY_FORWARD.ENABLED
      })
    ).toEqual({
      contentType: CONTENT_TYPE.WORK_PLAN,
      evaluationType: EVALUATION_TYPE.GRADE,
      carryForwardEnabled: CARRY_FORWARD.ENABLED
    })
  })

  it('isScoreTableRule 仅认 SCORE_TABLE（旧 :265-267）', () => {
    expect(isScoreTableRule(CONTENT_TYPE.SCORE_TABLE)).toBe(true)
    expect(isScoreTableRule(CONTENT_TYPE.WORK_PLAN)).toBe(false)
    expect(isScoreTableRule(null)).toBe(false)
  })
})

describe('hasRuleChanges（旧 :226-231）', () => {
  it('快照为空时恒 false', () => {
    expect(hasRuleChanges(ruleOf(), null)).toBe(false)
  })

  it('任一字段与快照不一致即为 true', () => {
    const snapshot = { contentType: 0, evaluationType: 0, carryForwardEnabled: 0 }
    expect(hasRuleChanges(ruleOf(), snapshot)).toBe(false)
    expect(hasRuleChanges(ruleOf({ evaluationType: 1 }), snapshot)).toBe(true)
    expect(hasRuleChanges(ruleOf({ carryForwardEnabled: 1 }), snapshot)).toBe(true)
    expect(hasRuleChanges(ruleOf({ contentType: 1 }), snapshot)).toBe(true)
  })

  it('normalizeState 旧时序：快照先于归一采集，保存按钮即刻可用', () => {
    // 后端返回不一致数据：指标评分表却带等级制 → 归一后与快照不一致
    const loaded = {
      contentType: CONTENT_TYPE.SCORE_TABLE,
      evaluationType: EVALUATION_TYPE.GRADE,
      carryForwardEnabled: CARRY_FORWARD.DISABLED
    }
    const snapshot = { ...loaded }
    const normalized = normalizeRuleState(loaded)
    expect(hasRuleChanges(normalized, snapshot)).toBe(true)
  })
})

describe('isCycleDisabled（旧 :233-237）', () => {
  it('月度周期且全局员工考核未启用 → true', () => {
    expect(isCycleDisabled(0, false, true)).toBe(true)
    expect(isCycleDisabled(0, true, true)).toBe(false)
  })

  it('季度周期且全局管理层考核未启用 → true', () => {
    expect(isCycleDisabled(1, true, false)).toBe(true)
    expect(isCycleDisabled(1, true, true)).toBe(false)
  })

  it('宽松相等兼容数字字符串取值（旧 == 语义）', () => {
    expect(isCycleDisabled('0', false, true)).toBe(true)
    expect(isCycleDisabled('1', true, false)).toBe(true)
    expect(isCycleDisabled(null, false, true)).toBe(false)
  })
})

describe('状态文案与 tag 类型（旧 :239-251）', () => {
  const base = { disableAssessment: 0, formId: 'F1' }

  it('已停用优先', () => {
    expect(configStatusText({ disableAssessment: 1, formId: 'F1' }, false)).toBe('已停用')
    expect(configStatusTagType({ disableAssessment: 1, formId: 'F1' }, false)).toBe('info')
  })

  it('周期未启用次之', () => {
    expect(configStatusText(base, true)).toBe('周期未启用')
    expect(configStatusTagType(base, true)).toBe('info')
  })

  it('无考核表为 warning，其余已启用 success', () => {
    expect(configStatusText({ disableAssessment: 0, formId: '' }, false)).toBe('未配置考核表')
    expect(configStatusTagType({ disableAssessment: 0, formId: '' }, false)).toBe('warning')
    expect(configStatusText(base, false)).toBe('已启用')
    expect(configStatusTagType(base, false)).toBe('success')
    expect(configStatusText({ disableAssessment: 0, formId: null }, false)).toBe('未配置考核表')
  })
})

describe('摘要与周期切换文案（旧 :21/:453-459）', () => {
  it('职级 1 管理层否则基层', () => {
    expect(jobLevelBriefText(1)).toBe('管理层')
    expect(jobLevelBriefText('1')).toBe('管理层')
    expect(jobLevelBriefText(0)).toBe('基层')
    expect(jobLevelBriefText(null)).toBe('基层')
  })

  it('周期切换文案：0 月度考核，否则季度考核', () => {
    expect(cycleSwitchTexts(0)).toEqual({ confirmSuffix: '月度考核', successSuffix: '月度考核' })
    expect(cycleSwitchTexts(1)).toEqual({ confirmSuffix: '季度考核', successSuffix: '季度考核' })
    expect(cycleSwitchTexts('1')).toEqual({ confirmSuffix: '季度考核', successSuffix: '季度考核' })
  })
})
