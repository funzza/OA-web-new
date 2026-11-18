/**
 * T-0037 settings 组 —— 考核总体设置模型纯函数单元测试
 * 覆盖：parseSettingsResource 解析、buildUpdatePayload 保存 payload 结构、
 * validateSettingsForm 校验、shortenedDeadlineFields 缩短检测、saveErrorText
 * 文案映射、渠道解析与回写、周期身份与标签格式化。
 *
 * 对照旧前端（基准 76d3468）：
 * src/views/performance/setting/generalSettingsModel.js:65-351、
 * src/views/performance/setting/GeneralSettings.vue:521-534。
 */

import { describe, expect, it } from 'vitest'
import type { V2SettingsPayload } from '@/api/performance-v1'
import {
  DEADLINE_FIELDS,
  SAVE_ERROR_TEXTS,
  RESULT_PUBLICATION_CHANNEL_CODES,
  VERSION_CONFLICT_REASONS,
  applyResultPublicationChannel,
  buildUpdatePayload,
  createEmptySettingsForm,
  formatPeriodLabel,
  parseSettingsResource,
  positiveInt,
  resultPublicationChannel,
  ruleN,
  ruleOf,
  samePeriodIdentity,
  saveErrorReason,
  saveErrorText,
  shortenedDeadlineFields,
  validateSettingsForm,
  type GeneralSettingsForm
} from '@/modules/performance-v1/composables/generalSettingsModel'

/** 构造 GET /settings 的 data 载荷 */
function payloadOf(overrides?: Partial<V2SettingsPayload>): V2SettingsPayload {
  return {
    settings: {
      employeeEnabled: true,
      departmentEnabled: false,
      selfReportRule: { kind: 'NTH_WORKING_DAY', n: 2, of: 'HANDLING_WINDOW' },
      evaluatorDeadlineRule: { kind: 'NTH_WORKING_DAY', n: 3, of: 'HANDLING_WINDOW' },
      mutualDeadlineRule: { kind: 'NTH_WORKING_DAY', n: 4, of: 'HANDLING_WINDOW' },
      finalDeadlineRule: { kind: 'NTH_WORKING_DAY', n: 5, of: 'HANDLING_WINDOW' },
      confirmWorkdays: null,
      displayScale: 2,
      finalEvaluatorStaffId: 7,
      finalEvaluatorName: '张三',
      inSiteRequired: true,
      externalChannels: ['email'],
      version: 3
    },
    period: { periodType: 'MONTHLY', periodKey: '2026-10' },
    effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-09' },
    version: 3,
    ...overrides
  }
}

/** 以解析结果派生表单（便于校验/组装用例） */
function formFromPayload(overrides?: Partial<GeneralSettingsForm>): GeneralSettingsForm {
  const parsed = parseSettingsResource(payloadOf())
  return { ...parsed.form, ...overrides }
}

describe('positiveInt / ruleOf / ruleN', () => {
  it('正整数判定：0/负数/小数/非数值/NaN 一律 null（旧 :65-70）', () => {
    expect(positiveInt(1)).toBe(1)
    expect(positiveInt(0)).toBeNull()
    expect(positiveInt(-2)).toBeNull()
    expect(positiveInt(1.5)).toBeNull()
    expect(positiveInt('3')).toBeNull()
    expect(positiveInt(null)).toBeNull()
    expect(positiveInt(Infinity)).toBeNull()
  })

  it('ruleOf 恒产 NTH_WORKING_DAY+HANDLING_WINDOW 形态（旧 :72-74）', () => {
    expect(ruleOf(4)).toEqual({ kind: 'NTH_WORKING_DAY', n: 4, of: 'HANDLING_WINDOW' })
  })

  it('ruleN 仅认 NTH_WORKING_DAY+HANDLING_WINDOW，其余 null（旧 :76-81）', () => {
    expect(ruleN({ kind: 'NTH_WORKING_DAY', n: 2, of: 'HANDLING_WINDOW' })).toBe(2)
    expect(ruleN({ kind: 'NTH_WORKING_DAY', n: 2, of: 'MONTH_WINDOW' })).toBeNull()
    expect(ruleN({ kind: 'DAYS', n: 2, of: 'HANDLING_WINDOW' })).toBeNull()
    expect(ruleN({ kind: 'NTH_WORKING_DAY', n: 0, of: 'HANDLING_WINDOW' })).toBeNull()
    expect(ruleN(null)).toBeNull()
  })
})

describe('resultPublicationChannel / applyResultPublicationChannel', () => {
  it('空列表或仅历史项解析为 OFF（旧 :94-103）', () => {
    expect(resultPublicationChannel([])).toBe('OFF')
    expect(resultPublicationChannel(['email'])).toBe('OFF')
    expect(resultPublicationChannel(undefined)).toBe('OFF')
  })

  it('两个渠道码分别命中；同时存在确定性解析为微信（旧 :94-103）', () => {
    expect(resultPublicationChannel(['PERF_RESULT_WECOM_APP'])).toBe('WECOM_APP')
    expect(resultPublicationChannel(['PERF_RESULT_WECHAT_TEMPLATE'])).toBe('WECHAT_TEMPLATE')
    expect(
      resultPublicationChannel(['PERF_RESULT_WECOM_APP', 'PERF_RESULT_WECHAT_TEMPLATE', 'email'])
    ).toBe('WECHAT_TEMPLATE')
  })

  it('回写保留无关项原值原序，OFF 仅移除，幂等（旧 :117-127）', () => {
    expect(
      applyResultPublicationChannel(['email', 'PERF_RESULT_WECOM_APP'], 'WECHAT_TEMPLATE')
    ).toEqual(['email', 'PERF_RESULT_WECHAT_TEMPLATE'])
    expect(applyResultPublicationChannel(['email'], 'OFF')).toEqual(['email'])
    expect(
      applyResultPublicationChannel(
        applyResultPublicationChannel(['email'], 'WECHAT_TEMPLATE'),
        'WECHAT_TEMPLATE'
      )
    ).toEqual(['email', 'PERF_RESULT_WECHAT_TEMPLATE'])
  })
})

describe('parseSettingsResource（旧 :140-175）', () => {
  it('逐字段解析：版本/周期回显/来源周期/渠道/periodFrozen/表单', () => {
    const parsed = parseSettingsResource(payloadOf())
    expect(parsed.version).toBe(3)
    expect(parsed.period).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(parsed.effectiveFromPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(parsed.externalChannels).toEqual(['email'])
    expect(parsed.periodFrozen).toBe(false)
    expect(parsed.form.employeeEnabled).toBe(true)
    expect(parsed.form.departmentEnabled).toBe(false)
    expect(parsed.form.selfReportN).toBe(2)
    expect(parsed.form.evaluatorDeadlineN).toBe(3)
    expect(parsed.form.mutualDeadlineN).toBe(4)
    expect(parsed.form.finalDeadlineN).toBe(5)
    expect(parsed.form.confirmWorkdays).toBeNull()
    expect(parsed.form.displayScale).toBe(2)
    expect(parsed.form.finalEvaluatorStaffId).toBe(7)
    expect(parsed.form.finalEvaluatorName).toBe('张三')
    expect(parsed.form.inSiteRequired).toBe(true)
    expect(parsed.form.resultPublicationChannel).toBe('OFF')
  })

  it('data.version 缺失回落 settings.version；非数值版本归 0（旧 :145-148）', () => {
    const p = payloadOf()
    delete p.version
    expect(parseSettingsResource(p).version).toBe(3)
    const malformed = { version: 'x', settings: { version: 'y' } } as Partial<V2SettingsPayload>
    expect(parseSettingsResource(malformed).version).toBe(0)
  })

  it('period 回显残缺为 null；effectiveFromPeriod 残缺为双 null（旧 :149-155）', () => {
    const parsed = parseSettingsResource(
      payloadOf({ period: { periodType: 'MONTHLY', periodKey: '' } })
    )
    expect(parsed.period).toBeNull()
    expect(
      parseSettingsResource(payloadOf({ effectiveFromPeriod: {} })).effectiveFromPeriod
    ).toEqual({ periodType: null, periodKey: null })
  })

  it('inSiteRequired !== false 恒真；confirmWorkdays 数值保留（旧 :166-171）', () => {
    const parsed = parseSettingsResource(
      payloadOf({
        settings: {
          confirmWorkdays: 6,
          displayScale: null,
          finalEvaluatorStaffId: null,
          inSiteRequired: false
        }
      })
    )
    expect(parsed.form.inSiteRequired).toBe(false)
    expect(parsed.form.confirmWorkdays).toBe(6)
    expect(parsed.form.displayScale).toBeNull()
    expect(parsed.form.finalEvaluatorStaffId).toBeNull()
  })

  it('载荷为空时 fail-closed 抛错进入错误态（旧 :145 空 data 抛 TypeError 的收敛）', () => {
    expect(() => parseSettingsResource(null)).toThrow()
    expect(() => parseSettingsResource(undefined)).toThrow()
  })
})

describe('samePeriodIdentity / formatPeriodLabel', () => {
  it('同型同键才相等；空或残缺恒 false（旧 :181-184）', () => {
    expect(
      samePeriodIdentity(
        { periodType: 'MONTHLY', periodKey: '2026-10' },
        { periodType: 'MONTHLY', periodKey: '2026-10' }
      )
    ).toBe(true)
    expect(
      samePeriodIdentity(
        { periodType: 'MONTHLY', periodKey: '2026-10' },
        { periodType: 'QUARTERLY', periodKey: '2026-10' }
      )
    ).toBe(false)
    expect(samePeriodIdentity(null, { periodType: 'MONTHLY', periodKey: '2026-10' })).toBe(false)
    expect(
      samePeriodIdentity(
        { periodType: 'MONTHLY', periodKey: null },
        { periodType: 'MONTHLY', periodKey: null }
      )
    ).toBe(false)
  })

  it('周期标签格式化（旧 GeneralSettings.vue:521-528）', () => {
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-10' })).toBe('月度 2026-10')
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q4' })).toBe(
      '季度 2026-Q4'
    )
    expect(formatPeriodLabel({ periodType: 'HALF_YEAR', periodKey: '2026-H1' })).toBe(
      'HALF_YEAR 2026-H1'
    )
    expect(formatPeriodLabel(null)).toBe('-')
  })
})

describe('validateSettingsForm（旧 :301-335）', () => {
  it('合法表单通过', () => {
    const result = validateSettingsForm(formFromPayload())
    expect(result.valid).toBe(true)
    expect(result.errors).toEqual([])
  })

  it('四个截止缺失逐项报错', () => {
    const result = validateSettingsForm(
      formFromPayload({
        selfReportN: null,
        evaluatorDeadlineN: null,
        mutualDeadlineN: null,
        finalDeadlineN: null
      })
    )
    expect(result.valid).toBe(false)
    expect(result.errors.map((item) => item.message)).toEqual([
      '员工填报截止必须为正整数',
      '报送截止必须为正整数',
      '部门互评截止必须为正整数',
      '部门最终评定截止必须为正整数'
    ])
  })

  it('顺序校验 填报≤报送≤互评≤部门最终评定（旧 :330-332）', () => {
    const result = validateSettingsForm(formFromPayload({ selfReportN: 6, evaluatorDeadlineN: 3 }))
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toEqual({
      code: 'PERF_RULE_ORDER_INVALID',
      message: '截止规则须满足 填报 ≤ 报送 ≤ 互评 ≤ 部门最终评定'
    })
  })

  it('confirmWorkdays 非空须正整数；displayScale 仅 2/4；部门考核人必填', () => {
    expect(
      validateSettingsForm(formFromPayload({ confirmWorkdays: 0 })).errors.map((item) => item.code)
    ).toEqual(['PERF_CONFIRM_DAYS_INVALID'])
    expect(validateSettingsForm(formFromPayload({ confirmWorkdays: '' })).valid).toBe(true)
    expect(validateSettingsForm(formFromPayload({ displayScale: 3 })).errors[0].code).toBe(
      'PERF_DISPLAY_SCALE_INVALID'
    )
    expect(
      validateSettingsForm(formFromPayload({ finalEvaluatorStaffId: null })).errors[0].message
    ).toBe('请选择部门考核人')
  })
})

describe('shortenedDeadlineFields（旧 :199-213）', () => {
  it('缩短项按链路顺序检出，from/to 为原始值', () => {
    const baseline = formFromPayload()
    const form = formFromPayload({ mutualDeadlineN: 3, finalDeadlineN: 2, selfReportN: 4 })
    expect(shortenedDeadlineFields(form, baseline)).toEqual([
      { key: 'mutualDeadlineN', label: '部门互评截止', from: 4, to: 3 },
      { key: 'finalDeadlineN', label: '部门最终评定截止', from: 5, to: 2 }
    ])
  })

  it('基线缺失或基线值缺失不算缩短', () => {
    expect(shortenedDeadlineFields(formFromPayload({ selfReportN: 1 }), null)).toEqual([])
    expect(
      shortenedDeadlineFields(
        formFromPayload({ selfReportN: 1 }),
        formFromPayload({ selfReportN: null })
      )
    ).toEqual([])
  })
})

describe('buildUpdatePayload（旧 :261-285，保存 payload 结构）', () => {
  it('PUT 目标=用户所选周期；规则恒 NTH_WORKING_DAY；inSiteRequired 恒 true', () => {
    const form = formFromPayload({ confirmWorkdays: '' })
    const payload = buildUpdatePayload(form, { periodType: 'MONTHLY', periodKey: '2026-10' }, 3, [
      'email'
    ])
    expect(payload.effectiveFromPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(payload.expectedVersion).toBe(3)
    expect(payload.settings.employeeEnabled).toBe(true)
    expect(payload.settings.departmentEnabled).toBe(false)
    expect(payload.settings.selfReportRule).toEqual({
      kind: 'NTH_WORKING_DAY',
      n: 2,
      of: 'HANDLING_WINDOW'
    })
    expect(payload.settings.evaluatorDeadlineRule).toEqual({
      kind: 'NTH_WORKING_DAY',
      n: 3,
      of: 'HANDLING_WINDOW'
    })
    expect(payload.settings.mutualDeadlineRule).toEqual({
      kind: 'NTH_WORKING_DAY',
      n: 4,
      of: 'HANDLING_WINDOW'
    })
    expect(payload.settings.finalDeadlineRule).toEqual({
      kind: 'NTH_WORKING_DAY',
      n: 5,
      of: 'HANDLING_WINDOW'
    })
    expect(payload.settings.confirmWorkdays).toBeNull()
    expect(payload.settings.displayScale).toBe(2)
    expect(payload.settings.finalEvaluatorStaffId).toBe(7)
    expect(payload.settings.inSiteRequired).toBe(true)
    expect(payload.settings.externalChannels).toEqual(['email'])
  })

  it('渠道选择经 applyResultPublicationChannel 回写，保留无关项（旧 :281）', () => {
    const payload = buildUpdatePayload(
      formFromPayload({ resultPublicationChannel: 'WECOM_APP' }),
      { periodType: 'MONTHLY', periodKey: '2026-10' },
      0,
      ['email']
    )
    expect(payload.settings.externalChannels).toEqual(['email', 'PERF_RESULT_WECOM_APP'])
  })
})

describe('saveErrorText / saveErrorReason（旧 :228-239 + BusinessError 形态）', () => {
  it('error.data.reasonCode（旧保留失败 Result 形态）命中映射', () => {
    expect(saveErrorText({ data: { reasonCode: 'PERF_PERIOD_FROZEN' } })).toBe(
      SAVE_ERROR_TEXTS.PERF_PERIOD_FROZEN
    )
  })

  it('BusinessError 形态（完整 Result 在 raw）同样命中', () => {
    const businessError = {
      name: 'BusinessError',
      message: '配置已被他人更新',
      raw: { code: 20001, data: { reasonCode: 'PERF_STALE_VERSION' } }
    }
    expect(saveErrorReason(businessError)).toBe('PERF_STALE_VERSION')
    expect(saveErrorText(businessError)).toBe(SAVE_ERROR_TEXTS.PERF_STALE_VERSION)
  })

  it('error.message 恰为映射键时取表；未映射回落 fallback', () => {
    expect(saveErrorText({ message: 'PERF_CONCURRENT_UPDATE' })).toBe(
      SAVE_ERROR_TEXTS.PERF_CONCURRENT_UPDATE
    )
    expect(saveErrorText(new Error('boom'), '保存失败，请稍后重试')).toBe('保存失败，请稍后重试')
    expect(saveErrorText(null)).toBe('保存失败，请稍后重试')
  })

  it('版本冲突类 reasonCode 集合（旧 GeneralSettings.vue:406）', () => {
    expect(VERSION_CONFLICT_REASONS).toEqual(['PERF_STALE_VERSION', 'PERF_CONCURRENT_UPDATE'])
  })
})

describe('常量与空表单', () => {
  it('四个截止字段与文案按链路顺序（旧 :38-43）', () => {
    expect(DEADLINE_FIELDS.map((field) => field.label)).toEqual([
      '员工填报截止',
      '考核人报送截止',
      '部门互评截止',
      '部门最终评定截止'
    ])
  })

  it('渠道码集合（旧 :58-63）', () => {
    expect(RESULT_PUBLICATION_CHANNEL_CODES).toEqual([
      'PERF_RESULT_WECHAT_TEMPLATE',
      'PERF_RESULT_WECOM_APP'
    ])
  })

  it('空表单初值与旧 data 一致（旧 GeneralSettings.vue:248-261）', () => {
    expect(createEmptySettingsForm()).toEqual({
      employeeEnabled: false,
      departmentEnabled: false,
      selfReportN: null,
      evaluatorDeadlineN: null,
      mutualDeadlineN: null,
      finalDeadlineN: null,
      confirmWorkdays: null,
      displayScale: null,
      finalEvaluatorStaffId: null,
      finalEvaluatorName: '',
      inSiteRequired: true,
      resultPublicationChannel: 'OFF'
    })
  })
})
