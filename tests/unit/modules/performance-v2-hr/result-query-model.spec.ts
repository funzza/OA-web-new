/**
 * T-0040 员工考核结果查询纯函数 model 单测
 *
 * 对照旧 src/views/performance/v2/resultQuery/resultQueryModel.js（只读参照
 * 76d3468 基准，318 行）：信封严格校验（page 一致、hasNext 不空转、详情须
 * 正整数 resultId）、行分类（INVALIDATED 缺席、published 判定 PUBLISHED）、
 * 未发布行诚实字段集与互评键剥离、mappedScore 丢弃、展示辅助函数。
 */
import { describe, it, expect } from 'vitest'
import type {
  ResultQueryDepartment,
  ResultQueryEvaluatorScore,
  ResultQueryRow
} from '@/api/performance-v2-hr/result-query'
import {
  RESULT_QUERY_SORT,
  RESULT_QUERY_SORT_OPTIONS,
  RESULT_QUERY_STATUS,
  RESULT_QUERY_STATUS_FILTER_OPTIONS,
  ROW_VIEWS,
  absentDisplay,
  classifyResultRow,
  displayOrDash,
  formatPeriodLabel,
  isAbsentResultRow,
  normalizeGradeInput,
  parseResultQueryDetailEnvelope,
  parseResultQueryListEnvelope,
  publishedAtDisplay,
  publishedRowDisplay,
  resultQueryStatusLabel,
  resultQueryStatusTagType,
  resultRowDisplay,
  staffNameDisplay,
  unpublishedRowDisplay
} from '@/modules/performance-v2-hr/composables/resultQueryModel'

function validList(page = 1) {
  return { items: [{ resultId: 1 }], total: 1, page, hasNext: false }
}

describe('T-0040 result-query model：列表信封严格校验（旧 :134-160）', () => {
  it('合法信封原样返回 items/total/page/hasNext', () => {
    const data = validList()
    expect(parseResultQueryListEnvelope(data, 1)).toEqual(data)
  })

  it('data 缺失 / 非 object / 缺 items → 响应无效或缺少 items', () => {
    expect(() => parseResultQueryListEnvelope(null, 1)).toThrow('员工考核结果列表响应无效')
    expect(() => parseResultQueryListEnvelope([], 1)).toThrow('员工考核结果列表响应无效')
    expect(() => parseResultQueryListEnvelope({ total: 0, page: 1, hasNext: false }, 1)).toThrow(
      '员工考核结果列表缺少 items'
    )
  })

  it('total 非非负整数 / page 非正整数或与请求不一致 → fail closed', () => {
    expect(() => parseResultQueryListEnvelope({ ...validList(), total: -1 }, 1)).toThrow(
      '员工考核结果列表总数无效'
    )
    expect(() => parseResultQueryListEnvelope({ ...validList(), total: '3' }, 1)).toThrow(
      '员工考核结果列表总数无效'
    )
    expect(() => parseResultQueryListEnvelope({ ...validList(), page: 0 }, 1)).toThrow(
      '员工考核结果列表分页与请求不一致'
    )
    expect(() => parseResultQueryListEnvelope({ ...validList(), page: 2 }, 1)).toThrow(
      '员工考核结果列表分页与请求不一致'
    )
  })

  it('hasNext 非布尔或 hasNext 且空 items（分页不再推进）→ 拒绝', () => {
    expect(() => parseResultQueryListEnvelope({ ...validList(), hasNext: 'yes' }, 1)).toThrow(
      '员工考核结果列表分页标记无效'
    )
    expect(() =>
      parseResultQueryListEnvelope({ items: [], total: 10, page: 1, hasNext: true }, 1)
    ).toThrow('员工考核结果列表分页不再推进')
  })

  it('解析失败错误携带 PERF_INTERNAL_ERROR 码（旧 invalidEnvelope）', () => {
    try {
      parseResultQueryListEnvelope(null, 1)
      expect.unreachable('应当抛出')
    } catch (error) {
      expect((error as { name?: string; code?: string }).name).toBe('ResultQueryResponseError')
      expect((error as { code?: string }).code).toBe('PERF_INTERNAL_ERROR')
    }
  })
})

describe('T-0040 result-query model：详情信封须正整数 resultId（旧 :166-175）', () => {
  it('合法详情透传服务端投影', () => {
    const row = { resultId: 9, staffName: '张三', status: 'PUBLISHED' }
    expect(parseResultQueryDetailEnvelope(row)).toBe(row)
  })

  it('data 缺失或 resultId 非正整数 → fail closed', () => {
    expect(() => parseResultQueryDetailEnvelope(null)).toThrow('员工考核结果详情响应无效')
    expect(() => parseResultQueryDetailEnvelope({ staffName: '张三' })).toThrow(
      '员工考核结果详情缺少 resultId'
    )
    expect(() => parseResultQueryDetailEnvelope({ resultId: 0 })).toThrow(
      '员工考核结果详情缺少 resultId'
    )
  })
})

describe('T-0040 result-query model：行分类与诚实字段集', () => {
  const baseRow = {
    resultId: 7,
    staffId: 1001,
    staffName: '李四',
    orgId: 3,
    orgName: '工程部',
    period: { periodType: 'MONTHLY', periodKey: '2026-09' },
    status: 'CALCULATED_PENDING_PUBLICATION',
    resultVersion: 2,
    resultRowVersion: 5,
    weightedRawScore: 88.5,
    weightedKpiScore: 90,
    weightedAppliedAdjustment: -1.5,
    personalGrade: 'B',
    personalCoefficient: { value: 1, displayValue: '1.0' }
  }

  it('INVALIDATED 是缺席行：永不渲染（旧 :181-183,263-268）', () => {
    expect(isAbsentResultRow(null)).toBe(true)
    expect(isAbsentResultRow({ status: RESULT_QUERY_STATUS.INVALIDATED })).toBe(true)
    expect(resultRowDisplay({ ...baseRow, status: RESULT_QUERY_STATUS.INVALIDATED })).toBeNull()
  })

  it('published !== true 判为 UNPUBLISHED：仅身份/周期/状态/版本/已持久化计算分（旧 :206-226）', () => {
    const row = {
      ...baseRow,
      published: false,
      evaluators: [{ displayName: '王五', weight: 0.6, totalScore: 90 }],
      department: { linked: true },
      publishedAt: '2026-10-01',
      mappedScore: 66
    }
    const display = unpublishedRowDisplay(row)
    expect(display?.view).toBe(ROW_VIEWS.UNPUBLISHED)
    expect(display?.published).toBe(false)
    expect(display).not.toHaveProperty('evaluators')
    expect(display).not.toHaveProperty('department')
    expect(display).not.toHaveProperty('publishedAt')
    expect(display).not.toHaveProperty('mappedScore')
    expect(display?.weightedRawScore).toBe(88.5)
    expect(display?.personalCoefficient).toEqual({ value: 1, displayValue: '1.0' })
    expect(classifyResultRow(row)).toBe(ROW_VIEWS.UNPUBLISHED)
  })

  it('published === true 判为 PUBLISHED：含考核人评分/部门联动/综合参考/publishedAt（旧 :234-260）', () => {
    const row = {
      ...baseRow,
      status: 'PUBLISHED',
      published: true,
      publishedAt: '2026-10-08 10:00:00',
      evaluators: [{ displayName: '王五', weight: 0.6, totalScore: 92 }],
      department: {
        linked: true,
        orgName: '工程部',
        finalGrade: 'A',
        coefficient: { value: 1.1 },
        mutualComments: '互评备注',
        mutualEvaluations: [{ comment: 'x' }]
      },
      comprehensiveReference: { value: 1.05, displayValue: '1.05', formula: '个人×部门' }
    }
    const display = publishedRowDisplay(row)
    expect(display?.view).toBe(ROW_VIEWS.PUBLISHED)
    expect(display?.published).toBe(true)
    expect(display?.publishedAt).toBe('2026-10-08 10:00:00')
    expect(display?.evaluators).toEqual([{ displayName: '王五', weight: 0.6, totalScore: 92 }])
    // 互评键剥离（MUTUAL_KEYS），业务字段保留
    expect(display?.department).not.toHaveProperty('mutualComments')
    expect(display?.department).not.toHaveProperty('mutualEvaluations')
    expect((display?.department as { finalGrade?: string })?.finalGrade).toBe('A')
    expect(display?.comprehensiveReference).toEqual({
      value: 1.05,
      displayValue: '1.05',
      formula: '个人×部门'
    })
    // 服务端 mappedScore 兼容字段丢弃
    expect(display).not.toHaveProperty('mappedScore')
  })

  it('publishedAt 以自有属性判定：缺键归一 null，显式 undefined 键原样保留（旧 :256-258）', () => {
    const missing = publishedRowDisplay({ ...baseRow, published: true })
    expect(missing?.publishedAt).toBeNull()
    // 旧 hasOwnProperty 判定：显式 undefined 键返回 undefined（非 null），
    // 展示层 publishedAtDisplay 对两者都归一为 暂无
    const explicit = publishedRowDisplay({ ...baseRow, published: true, publishedAt: undefined })
    expect(explicit?.publishedAt).toBeUndefined()
    expect(publishedAtDisplay(explicit?.publishedAt)).toBe('暂无')
  })

  it('period 非法时 period 归一 null，字段不虚构（旧 isPeriodIdentity）', () => {
    const display = unpublishedRowDisplay({ ...baseRow, period: '2026-09' })
    expect(display?.period).toBeNull()
  })

  it('空串计算分及 Jackson2Object 空串字段归一为 null，兼容包装信封', () => {
    const display = unpublishedRowDisplay({
      ...baseRow,
      resultId: '',
      resultVersion: '',
      resultRowVersion: '',
      weightedRawScore: ''
    })
    expect(display?.resultId).toBeNull()
    expect(display?.resultVersion).toBeNull()
    expect(display?.resultRowVersion).toBeNull()
    expect(display?.weightedRawScore).toBeNull()

    const pubDisplay = publishedRowDisplay({
      ...baseRow,
      published: true,
      department: '',
      comprehensiveReference: '',
      publishedAt: ''
    })
    expect(pubDisplay?.department).toBeNull()
    expect(pubDisplay?.comprehensiveReference).toBeNull()
    expect(pubDisplay?.publishedAt).toBeNull()

    expect(parseResultQueryListEnvelope({ code: 0, data: validList() }, 1)).toEqual(validList())
    expect(parseResultQueryDetailEnvelope({ code: 0, data: { resultId: 9 } })).toEqual({
      resultId: 9
    })
  })

  it('ResultQueryDepartment：四互评键全剥离，orgId/calculationCoefficient/reason 保留', () => {
    const department: ResultQueryDepartment = {
      linked: false,
      orgId: 12,
      orgName: '研发部',
      finalGrade: 'A',
      coefficient: { value: 1, displayValue: '1.0' },
      calculationCoefficient: '1.0000',
      reason: '未关联部门默认中性',
      mutualComments: '互评1',
      namedMutualComments: '互评2',
      departmentMutualComments: '互评3',
      mutualEvaluations: [{ comment: '互评4' }]
    }
    const display = publishedRowDisplay({
      ...baseRow,
      status: 'PUBLISHED',
      published: true,
      department
    })
    expect(display?.department).toEqual({
      linked: false,
      orgId: 12,
      orgName: '研发部',
      finalGrade: 'A',
      coefficient: { value: 1, displayValue: '1.0' },
      calculationCoefficient: '1.0000',
      reason: '未关联部门默认中性'
    })
    expect(display?.department).not.toHaveProperty('mutualComments')
    expect(display?.department).not.toHaveProperty('namedMutualComments')
    expect(display?.department).not.toHaveProperty('departmentMutualComments')
    expect(display?.department).not.toHaveProperty('mutualEvaluations')
  })

  it('ResultQueryEvaluatorScore 与 ResultQueryRow：考核人评分详情及 personalScheme/calculationBasis/confirmation/objection 兼容', () => {
    const evaluators: ResultQueryEvaluatorScore[] = [
      {
        evaluatorId: 201,
        displayName: '王五',
        weight: 0.6,
        totalScore: 92,
        status: 'SUBMITTED',
        kpiItems: [{ key: 'evaluator_kpi_1_score', score: 90, remark: '表现优异' }],
        bonus: 5,
        bonusReason: '专项加分',
        deduction: 3,
        deductionReason: '轻微扣分',
        remark: '综合评语'
      },
      {
        evaluatorId: '',
        displayName: '赵六',
        weight: 0.4,
        totalScore: 86,
        status: '',
        kpiItems: '',
        bonus: '',
        bonusReason: '',
        deduction: '',
        deductionReason: '',
        remark: ''
      }
    ]
    const row: ResultQueryRow = {
      ...baseRow,
      status: 'PUBLISHED',
      published: true,
      evaluators,
      personalScheme: {
        schemeName: '研发方案',
        schemeVersion: 3,
        rangeMin: 0,
        rangeMax: 100
      },
      calculationBasis: '1.0000 + 1.0000 - 2',
      confirmation: null,
      objection: null
    }
    const parsedDetail = parseResultQueryDetailEnvelope(row)
    expect(parsedDetail.personalScheme).toEqual({
      schemeName: '研发方案',
      schemeVersion: 3,
      rangeMin: 0,
      rangeMax: 100
    })
    expect(parsedDetail.calculationBasis).toBe('1.0000 + 1.0000 - 2')
    expect(parsedDetail.confirmation).toBeNull()
    expect(parsedDetail.objection).toBeNull()

    const pubDisplay = publishedRowDisplay(row)
    expect(pubDisplay?.evaluators).toEqual(evaluators)
    expect(pubDisplay?.evaluators?.[0]?.status).toBe('SUBMITTED')
    expect(pubDisplay?.evaluators?.[0]?.kpiItems).toEqual([
      { key: 'evaluator_kpi_1_score', score: 90, remark: '表现优异' }
    ])
    expect(pubDisplay?.evaluators?.[0]?.bonusReason).toBe('专项加分')
    expect(pubDisplay?.evaluators?.[0]?.deductionReason).toBe('轻微扣分')
    expect(pubDisplay?.evaluators?.[0]?.remark).toBe('综合评语')

    const unpubDisplay = unpublishedRowDisplay({
      ...row,
      published: false,
      status: 'CALCULATED_PENDING_PUBLICATION'
    })
    expect(unpubDisplay?.view).toBe(ROW_VIEWS.UNPUBLISHED)
    expect(unpubDisplay).not.toHaveProperty('evaluators')
    expect(unpubDisplay).not.toHaveProperty('confirmation')
    expect(unpubDisplay).not.toHaveProperty('objection')
  })
})

describe('T-0040 result-query model：枚举与展示辅助', () => {
  it('排序枚举 3 值，DEFAULT 表达后端部门+姓名序（旧 :65-75）', () => {
    expect(Object.values(RESULT_QUERY_SORT)).toEqual([
      'DEFAULT',
      'WEIGHTED_RAW_SCORE_ASC',
      'WEIGHTED_RAW_SCORE_DESC'
    ])
    expect(RESULT_QUERY_SORT_OPTIONS.map((o) => o.label)).toEqual([
      '默认排序（部门+姓名）',
      '总分从低到高',
      '总分从高到低'
    ])
  })

  it('状态筛选选项剔除 INVALIDATED，10 项与标签表一致（旧 :83-87）', () => {
    expect(RESULT_QUERY_STATUS_FILTER_OPTIONS).toHaveLength(10)
    expect(RESULT_QUERY_STATUS_FILTER_OPTIONS.map((o) => o.value)).not.toContain(
      RESULT_QUERY_STATUS.INVALIDATED
    )
    expect(
      RESULT_QUERY_STATUS_FILTER_OPTIONS.find((o) => o.value === 'CALCULATED_PENDING_PUBLICATION')
        ?.label
    ).toBe('已计算待发布')
  })

  it('状态标签与 tag 类型未知态兜底（旧 :306-313）', () => {
    expect(resultQueryStatusLabel('CALCULATED_PENDING_PUBLICATION')).toBe('已计算待发布')
    expect(resultQueryStatusLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW')
    expect(resultQueryStatusLabel(null)).toBe('未知状态')
    expect(resultQueryStatusTagType('CONFIRMED')).toBe('success')
    expect(resultQueryStatusTagType('SOMETHING_NEW')).toBe('info')
  })

  it('absentDisplay：displayValue 优先、value 兜底、缺省 /（旧 :271-279）', () => {
    expect(absentDisplay({ displayValue: '1.2', value: 1 })).toBe('1.2')
    expect(absentDisplay({ value: 1 })).toBe(1)
    expect(absentDisplay(null)).toBe('/')
    expect(absentDisplay({ displayValue: '' })).toBe('/')
  })

  it('staffNameDisplay：仅业务名，绝不用 staffId 兜底（旧 :286-289）', () => {
    expect(staffNameDisplay({ staffName: '张三', staffId: 1 })).toBe('张三')
    expect(staffNameDisplay({ staffId: 1 })).toBe('暂无')
    expect(staffNameDisplay(null)).toBe('暂无')
  })

  it('normalizeGradeInput：trim，空白归一空串（旧 :301-304）', () => {
    expect(normalizeGradeInput('  B ')).toBe('B')
    expect(normalizeGradeInput('   ')).toBe('')
    expect(normalizeGradeInput(null)).toBe('')
  })

  it('publishedAtDisplay / displayOrDash / formatPeriodLabel（旧 :315-318, :493-503）', () => {
    expect(publishedAtDisplay('2026-10-08 10:00:00')).toBe('2026-10-08 10:00:00')
    expect(publishedAtDisplay(null)).toBe('暂无')
    expect(displayOrDash('')).toBe('暂无')
    expect(displayOrDash(88.5)).toBe(88.5)
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-09' })).toBe(
      '2026-09 (月度)'
    )
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026-Q3 (季度)'
    )
    expect(
      formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-09', label: '自定义' })
    ).toBe('自定义')
    expect(formatPeriodLabel({ periodType: 'MONTHLY' })).toBe('')
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '' })).toBe('')
    expect(formatPeriodLabel({})).toBe('')
    expect(formatPeriodLabel(null)).toBe('')
  })
})
