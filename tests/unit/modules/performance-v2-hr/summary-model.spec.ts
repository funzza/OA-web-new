/**
 * T-0040 当期汇总行模型差分单测
 * 对照旧 src/views/performance/v2/summary/summaryModel.js（76d3468 基准）
 * 与旧 Summary.vue:473-531 页内展示方法、:129-215 列模板。
 */
import { describe, expect, it } from 'vitest'
import { SUMMARY_TABLE_COLUMNS } from '@/modules/performance-v2-hr/composables/summaryDisplay'
import {
  absentDisplay,
  classifySummaryRow,
  hasEvaluatorCommentEntries,
  isAbsentSummaryRow,
  parseEvaluatorComments,
  parseSummaryListEnvelope,
  publishedSummaryRowDisplay,
  summaryRowDisplay,
  summaryStatusLabel,
  summaryStatusTagType,
  SUMMARY_ROW_VIEWS,
  SUMMARY_STATUS,
  SUMMARY_STATUS_LABELS,
  SUMMARY_STATUS_TAG_TYPES,
  unpublishedSummaryRowDisplay,
  type SummaryDepartmentFact,
  type SummaryEvaluatorFact,
  type SummaryRowWire
} from '@/modules/performance-v2-hr/composables/summaryModel'

describe('T-0040 汇总状态映射（旧 summaryModel.js:34-72）', () => {
  it('11 态枚举与旧口径一致', () => {
    expect(Object.keys(SUMMARY_STATUS)).toHaveLength(11)
    expect(SUMMARY_STATUS.CALCULATED_PENDING_PUBLICATION).toBe('CALCULATED_PENDING_PUBLICATION')
  })

  it('状态标签逐项一致（CALCULATED_PENDING_PUBLICATION→已计算待发布 等）', () => {
    expect(SUMMARY_STATUS_LABELS.PENDING_DEPARTMENT_RESULT).toBe('待部门结果')
    expect(SUMMARY_STATUS_LABELS.CALCULATED_PENDING_PUBLICATION).toBe('已计算待发布')
    expect(SUMMARY_STATUS_LABELS.PUBLISHED).toBe('已发布')
    expect(SUMMARY_STATUS_LABELS.PUBLISHED_PENDING_CONFIRMATION).toBe('已发布待确认')
    expect(SUMMARY_STATUS_LABELS.CONFIRMED).toBe('已确认')
    expect(SUMMARY_STATUS_LABELS.CONFIRMED_LOCKED).toBe('已确认并锁定')
    expect(SUMMARY_STATUS_LABELS.OVERDUE_CONFIRMATION_LOCKED).toBe('逾期未确认已锁定')
    expect(SUMMARY_STATUS_LABELS.OBJECTION_PROCESSING).toBe('异议处理中')
    expect(SUMMARY_STATUS_LABELS.OBJECTION_OVERDUE_UNRESOLVED_LOCKED).toBe('异议逾期未决已锁定')
    expect(SUMMARY_STATUS_LABELS.OVERDUE_AFTER_OBJECTION_LOCKED).toBe('异议后逾期已锁定')
  })

  it('未知态兜底：标签回退原值 / 未知状态，tag 回退 info（旧 :318-325）', () => {
    expect(summaryStatusLabel('SOMETHING_ELSE')).toBe('SOMETHING_ELSE')
    expect(summaryStatusLabel(null)).toBe('未知状态')
    expect(summaryStatusTagType('SOMETHING_ELSE')).toBe('info')
    // INVALIDATED 不在 tag 表内（缺席行），兜底 info
    expect(SUMMARY_STATUS_TAG_TYPES.INVALIDATED).toBeUndefined()
  })

  it('absentDisplay：displayValue 为权威 → value → /（绝不本地代换 1，旧 :307-316）', () => {
    expect(absentDisplay({ displayValue: '0.9', value: 1 })).toBe('0.9')
    expect(absentDisplay({ value: '1.2' })).toBe('1.2')
    expect(absentDisplay({})).toBe('/')
    expect(absentDisplay(null)).toBe('/')
  })
})

describe('T-0040 行分类（旧 summaryModel.js:220-305）', () => {
  const baseRow = {
    resultId: 11,
    staffId: 3001,
    staffName: '张三',
    period: { periodType: 'MONTHLY', periodKey: '2026-09' },
    status: 'PUBLISHED',
    resultVersion: 3,
    resultRowVersion: 7
  }

  it('published===true 才是 PUBLISHED，否则 UNPUBLISHED', () => {
    expect(classifySummaryRow({ published: true })).toBe(SUMMARY_ROW_VIEWS.PUBLISHED)
    expect(classifySummaryRow({ published: false })).toBe(SUMMARY_ROW_VIEWS.UNPUBLISHED)
    expect(classifySummaryRow({})).toBe(SUMMARY_ROW_VIEWS.UNPUBLISHED)
    expect(classifySummaryRow(null)).toBe(SUMMARY_ROW_VIEWS.UNPUBLISHED)
  })

  it('INVALIDATED 为缺席行：isAbsent 为真且 display 返回 null', () => {
    expect(isAbsentSummaryRow({ status: 'INVALIDATED' })).toBe(true)
    expect(isAbsentSummaryRow(null)).toBe(true)
    expect(isAbsentSummaryRow({ status: 'PUBLISHED' })).toBe(false)
    expect(summaryRowDisplay({ ...baseRow, status: 'INVALIDATED' })).toBeNull()
  })

  it('未发布行：身份/周期/状态/版本/计算分 + 评语，无考核人明细与部门联动（旧 :246-263）', () => {
    const row = unpublishedSummaryRowDisplay({
      ...baseRow,
      status: 'CALCULATED_PENDING_PUBLICATION',
      published: false,
      evaluators: [{ displayName: '李四' }],
      department: { orgName: '工程部' },
      calculationBasis: 'x',
      evaluatorComments: [{ evaluatorId: 9, evaluatorName: '李四', submitted: false, entries: [] }],
      weightedRawScore: 88
    })
    expect(row?.view).toBe(SUMMARY_ROW_VIEWS.UNPUBLISHED)
    expect(row?.published).toBe(false)
    expect(row?.evaluatorComments).toHaveLength(1)
    expect(row?.weightedRawScore).toBe(88)
    expect(row && 'evaluators' in row).toBe(false)
    expect(row && 'personalScheme' in row).toBe(false)
    expect(row && 'department' in row).toBe(false)
    expect(row && 'calculationBasis' in row).toBe(false)
  })

  it('发布行：含考核人评分副本/方案/部门联动/发布时间，剥离互评键（旧 :272-297）', () => {
    const row = publishedSummaryRowDisplay({
      ...baseRow,
      published: true,
      evaluators: [{ displayName: '李四', weight: 0.6, totalScore: 90 }],
      personalScheme: { schemeName: '方案A', schemeVersion: 2, rangeMin: 0, rangeMax: 100 },
      department: { orgName: '工程部', linked: true, finalGrade: 'B', mutualEvaluations: 'Y' },
      comprehensiveReference: { displayValue: '0.95' },
      calculationBasis: '部门联动',
      publishedAt: '2026-10-01',
      mappedScore: 100
    })
    expect(row?.view).toBe(SUMMARY_ROW_VIEWS.PUBLISHED)
    expect(row?.evaluators).toEqual([{ displayName: '李四', weight: 0.6, totalScore: 90 }])
    expect(row?.personalScheme?.schemeName).toBe('方案A')
    expect(row?.personalScheme?.schemeVersion).toBe(2)
    expect(row?.personalScheme?.rangeMin).toBe(0)
    expect(row?.personalScheme?.rangeMax).toBe(100)
    expect(row?.department?.mutualEvaluations).toBeUndefined()
    expect(row?.department?.finalGrade).toBe('B')
    expect(row?.publishedAt).toBe('2026-10-01')
    // mappedScore 兼容字段一律丢弃（旧 :202-204,232）
    expect(row && 'mappedScore' in row).toBe(false)
  })

  it('SummaryDepartmentFact copyWithoutMutual：四互评键全部剥离，orgId/calculationCoefficient/reason 保留', () => {
    const department: SummaryDepartmentFact = {
      orgId: 10,
      orgName: '工程部',
      linked: false,
      finalGrade: 'B',
      coefficient: { value: 1.0, displayValue: '1.0' },
      calculationCoefficient: '1.0000',
      reason: '未关联部门默认中性',
      mutualComments: '互评1',
      namedMutualComments: '互评2',
      departmentMutualComments: '互评3',
      mutualEvaluations: '互评4'
    }
    const row = publishedSummaryRowDisplay({
      ...baseRow,
      published: true,
      department
    })
    expect(row?.department).toEqual({
      orgId: 10,
      orgName: '工程部',
      linked: false,
      finalGrade: 'B',
      coefficient: { value: 1.0, displayValue: '1.0' },
      calculationCoefficient: '1.0000',
      reason: '未关联部门默认中性'
    })
    expect(row?.department?.mutualComments).toBeUndefined()
    expect(row?.department?.namedMutualComments).toBeUndefined()
    expect(row?.department?.departmentMutualComments).toBeUndefined()
    expect(row?.department?.mutualEvaluations).toBeUndefined()
    expect(row?.department && 'mutualComments' in row.department).toBe(false)
    expect(row?.department && 'namedMutualComments' in row.department).toBe(false)
    expect(row?.department && 'departmentMutualComments' in row.department).toBe(false)
    expect(row?.department && 'mutualEvaluations' in row.department).toBe(false)
  })

  it('SummaryEvaluatorFact 详情字段与 SummaryRowWire confirmation/objection 兼容', () => {
    const evaluators: SummaryEvaluatorFact[] = [
      {
        evaluatorId: 9,
        displayName: '李四',
        weight: 0.6,
        totalScore: 90,
        status: 'SUBMITTED',
        kpiItems: [{ key: 'evaluator_kpi_1_score', score: 88, remark: '达成' }],
        bonus: 4,
        bonusReason: '专项加分',
        deduction: 2,
        deductionReason: '轻微扣分',
        remark: '综合评价'
      },
      {
        evaluatorId: '',
        displayName: '王五',
        weight: 0.4,
        totalScore: 85,
        status: '',
        kpiItems: '',
        bonus: '',
        bonusReason: '',
        deduction: '',
        deductionReason: '',
        remark: ''
      }
    ]
    const wire: SummaryRowWire = {
      ...baseRow,
      published: true,
      evaluators,
      confirmation: null,
      objection: ''
    }
    const pubRow = publishedSummaryRowDisplay(wire)
    expect(pubRow?.evaluators).toEqual(evaluators)
    expect(pubRow?.evaluators?.[0]?.kpiItems).toEqual([
      { key: 'evaluator_kpi_1_score', score: 88, remark: '达成' }
    ])
    expect(pubRow && 'confirmation' in pubRow).toBe(false)
    expect(pubRow && 'objection' in pubRow).toBe(false)

    const unpubWire: SummaryRowWire = {
      ...baseRow,
      published: false,
      status: 'CALCULATED_PENDING_PUBLICATION',
      confirmation: null,
      objection: null
    }
    const unpubRow = unpublishedSummaryRowDisplay(unpubWire)
    expect(unpubRow?.view).toBe(SUMMARY_ROW_VIEWS.UNPUBLISHED)
    expect(unpubRow && 'confirmation' in unpubRow).toBe(false)
    expect(unpubRow && 'objection' in unpubRow).toBe(false)
  })

  it('evaluators 为原始数组副本：改源不污染展示对象（旧 :284 slice）', () => {
    const source = {
      ...baseRow,
      published: true,
      evaluators: [{ displayName: '李四', weight: 0.6, totalScore: 90 }]
    }
    const row = publishedSummaryRowDisplay(source)
    // 故意推入缺权重/总分的残缺条目，验证展示对象是快照副本不受污染
    source.evaluators.push({ displayName: '王五' } as {
      displayName: string
      weight: number
      totalScore: number
    })
    expect(row?.evaluators).toHaveLength(1)
  })

  it('publishedAt 键缺失或 Jackson2Object 空串时为 null，数值版本/参考空串归一为 null', () => {
    const row = publishedSummaryRowDisplay({
      ...baseRow,
      published: true,
      resultId: '',
      resultVersion: '',
      resultRowVersion: '',
      comprehensiveReference: '',
      publishedAt: ''
    })
    expect(row?.resultId).toBeNull()
    expect(row?.resultVersion).toBeNull()
    expect(row?.resultRowVersion).toBeNull()
    expect(row?.comprehensiveReference).toBeNull()
    expect(row?.publishedAt).toBeNull()
  })
})

describe('T-0040 领导评语解析（旧 summaryModel.js:114-178）', () => {
  it('缺失/畸形渲染为空态，畸形分组跳过，只留非空 text', () => {
    expect(parseEvaluatorComments(null)).toEqual([])
    expect(parseEvaluatorComments('bad')).toEqual([])
    const comments = parseEvaluatorComments([
      null,
      'bad',
      {
        evaluatorId: '9',
        evaluatorName: '',
        submitted: 1,
        entries: [
          { type: 'KPI', label: '', text: '保持' },
          { type: 'OTHER', label: '备注', text: 'x' },
          { type: 'KPI', label: 'KPI', text: '' }
        ]
      }
    ])
    expect(comments).toHaveLength(1)
    expect(comments[0].evaluatorId).toBeNull()
    expect(comments[0].evaluatorName).toBeNull()
    expect(comments[0].submitted).toBe(false)
    expect(comments[0].entries).toEqual([
      { type: 'KPI', label: '考核意见', text: '保持' },
      { type: null, label: '备注', text: 'x' }
    ])
  })

  it('hasEvaluatorCommentEntries 按条目判空而非分组数（旧 :139-149）', () => {
    expect(hasEvaluatorCommentEntries([{ entries: [] }, { entries: [] }])).toBe(false)
    expect(
      hasEvaluatorCommentEntries([{ entries: [{ type: 'KPI', label: 'KPI', text: 'a' }] }])
    ).toBe(true)
    expect(hasEvaluatorCommentEntries(null)).toBe(false)
  })
})

describe('T-0040 列表信封校验（旧 summaryModel.js:188-214）', () => {
  const ok = (over = {}) => ({
    code: 0,
    data: { items: [{ staffId: 1 }], total: 1, page: 1, hasNext: false, ...over }
  })

  it('合法信封原样返回', () => {
    expect(parseSummaryListEnvelope(ok(), 1)).toEqual({
      items: [{ staffId: 1 }],
      total: 1,
      page: 1,
      hasNext: false
    })
  })

  it('畸形信封 fail closed', () => {
    expect(() => parseSummaryListEnvelope(null, 1)).toThrowError('当期结果汇总响应无效，请稍后重试')
    expect(() =>
      parseSummaryListEnvelope({ data: { total: 1, page: 1, hasNext: false } }, 1)
    ).toThrowError('当期结果汇总响应缺少 items')
    expect(() => parseSummaryListEnvelope(ok({ total: -1 }), 1)).toThrowError(
      '当期结果汇总总数无效'
    )
    expect(() => parseSummaryListEnvelope(ok({ page: 2 }), 1)).toThrowError(
      '当期结果汇总分页与请求不一致'
    )
    expect(() => parseSummaryListEnvelope(ok({ hasNext: 'yes' }), 1)).toThrowError(
      '当期结果汇总分页标记无效'
    )
    expect(() => parseSummaryListEnvelope(ok({ items: [], hasNext: true }), 1)).toThrowError(
      '当期结果汇总分页不再推进'
    )
  })
})

describe('T-0040 汇总口径：列清单与旧模板一致（旧 Summary.vue:182-215）', () => {
  it('列序与表头文案逐列一致', () => {
    expect(SUMMARY_TABLE_COLUMNS.map((col) => col.label)).toEqual([
      '员工',
      '部门',
      '结果状态',
      '加权原始分',
      '个人等级',
      '个人系数',
      '部门最终等级',
      '适用系数',
      '综合参考',
      '计算依据'
    ])
    expect(SUMMARY_TABLE_COLUMNS).toHaveLength(10)
    // 展开列之外的第一列是员工（本页自有配置，不复用 V1 AgGrid 列定义）
    expect(SUMMARY_TABLE_COLUMNS[0].key).toBe('staff')
    expect(SUMMARY_TABLE_COLUMNS[2].key).toBe('status')
  })
})
