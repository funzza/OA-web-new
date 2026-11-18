/**
 * T-0035 assessmentRule + scoreDisplayHelper + scorePreview 差分单测
 */
import { describe, expect, it } from 'vitest'
import {
  CARRY_FORWARD,
  CONTENT_TYPE,
  EVALUATION_TYPE,
  PERFORMANCE_CYCLE,
  canViewResultDetail,
  formatRuleDisplay,
  getResultStateText,
  getResultTableColumns,
  getSummaryColumnDefs,
  validateAssessmentRule
} from '@/modules/performance-shared/assessmentRule'
import { buildGradeAnnualItem } from '@/modules/performance-shared/scoreDisplayHelper'
import {
  computeLiveScoreTotal,
  parseScoreInteger,
  reconcileScorePreview
} from '@/modules/performance-shared/scorePreview'

describe('T-0035 validateAssessmentRule', () => {
  it('未配置考核表', () => {
    expect(validateAssessmentRule({ formId: '' })).toEqual({
      valid: false,
      message: '请先配置考核表'
    })
  })
  it('指标评分表禁续入、禁等级制', () => {
    expect(
      validateAssessmentRule({
        formId: 'f',
        contentType: CONTENT_TYPE.SCORE_TABLE,
        carryForwardEnabled: CARRY_FORWARD.ENABLED
      })
    ).toEqual({ valid: false, message: '指标评分表不能开启上期计划续入' })
    expect(
      validateAssessmentRule({
        formId: 'f',
        contentType: CONTENT_TYPE.SCORE_TABLE,
        evaluationType: EVALUATION_TYPE.GRADE
      })
    ).toEqual({ valid: false, message: '指标评分表不能设置为等级制评价' })
    expect(
      validateAssessmentRule({
        formId: 'f',
        contentType: CONTENT_TYPE.WORK_PLAN,
        evaluationType: EVALUATION_TYPE.GRADE,
        carryForwardEnabled: CARRY_FORWARD.ENABLED
      }).valid
    ).toBe(true)
  })
})

describe('T-0035 getResultStateText 优先级链', () => {
  it('配置类原因 > 语义类未完成 > 已报送 > 已评分 > 已提交 > 草稿 > 未完成，且空串不误判为已评分', () => {
    expect(getResultStateText({ voidReason: '未配置考核表' })).toBe('未配置考核表')
    expect(getResultStateText({ voidReason: '未开始' })).toBe('未完成')
    // 暂无评分：残留结果字段（已评分）优先于该 voidReason
    expect(getResultStateText({ voidReason: '暂无评分', totalScore: 10 })).toBe('已评分')
    expect(getResultStateText({ voidReason: '暂无评分' })).toBe('未完成')
    expect(getResultStateText({ assessmentFinish: true })).toBe('已报送')
    expect(getResultStateText({ totalScore: 80 })).toBe('已评分')
    expect(getResultStateText({ gradeValue: 3 })).toBe('已评分')
    expect(getResultStateText({ totalScore: '', gradeValue: '' })).toBe('未完成')
    expect(getResultStateText({ totalScore: '', employeeFormState: 1 })).toBe('已提交')
    expect(getResultStateText({ employeeFormState: 1 })).toBe('已提交')
    expect(getResultStateText({ employeeFormState: 0 })).toBe('草稿')
    expect(getResultStateText({})).toBe('未完成')
  })
})

describe('T-0035 canViewResultDetail', () => {
  it('有填报状态/考核人填写时间/报送结果即可查看，空串不可查看', () => {
    expect(canViewResultDetail({ assessmentFinish: true })).toBe(true)
    expect(canViewResultDetail({ employeeFormState: 0 })).toBe(true)
    expect(canViewResultDetail({ leaderFormFillInTime: 't' })).toBe(true)
    expect(canViewResultDetail({})).toBe(false)
    expect(canViewResultDetail({ employeeFormState: null })).toBe(false)
    expect(canViewResultDetail({ employeeFormState: '' })).toBe(false)
  })
})

describe('T-0035 getResultTableColumns', () => {
  it('指标评分表+分数制：完整明细列+考核系数', () => {
    const cols = getResultTableColumns({
      evaluationType: EVALUATION_TYPE.SCORE,
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      contentType: CONTENT_TYPE.SCORE_TABLE
    })
    const keys = cols.map((c) => c.key)
    expect(keys).toContain('kpiScore')
    expect(keys).toContain('cpiScore')
    expect(keys).toContain('totalScore')
    expect(keys).toContain('scoreLevel')
    expect(keys.filter((k) => k === 'displayCoefficient')).toHaveLength(1)
  })
  it('已选评价方式时剔除评价方式列；月度剔除季度分类列', () => {
    const cols = getResultTableColumns({
      evaluationType: EVALUATION_TYPE.SCORE,
      performanceCycle: PERFORMANCE_CYCLE.MONTHLY
    })
    const keys = cols.map((c) => c.key)
    expect(keys).not.toContain('evaluationType')
    expect(keys).not.toContain('resultCategoryName')
  })
  it('工作计划表用短列；等级制用等级列；未选评价方式用基础结果列', () => {
    const workPlan = getResultTableColumns({
      evaluationType: EVALUATION_TYPE.SCORE,
      contentType: CONTENT_TYPE.WORK_PLAN
    }).map((c) => c.key)
    expect(workPlan).not.toContain('kpiScore')
    expect(workPlan).toContain('totalScore')
    expect(
      getResultTableColumns({ evaluationType: EVALUATION_TYPE.GRADE }).map((c) => c.key)
    ).toContain('gradeName')
    const unselected = getResultTableColumns({}).map((c) => c.key)
    expect(unselected).toContain('evaluationType')
    expect(unselected).toContain('displayResult')
  })
})

describe('T-0035 getSummaryColumnDefs（AgGrid 形状原样保留，T-0037 消费）', () => {
  it('无薪酬权限剔除薪酬列；等级制换等级列', () => {
    const noSalary = getSummaryColumnDefs({ hasSalaryAuth: false })
    expect(noSalary.map((c) => c.field)).not.toContain('performancePayStandard')
    const salary = getSummaryColumnDefs({ hasSalaryAuth: true }).map((c) => c.field)
    expect(salary).toContain('performancePayReal')
    expect(salary.filter((f) => f === 'performanceCoefficient')).toHaveLength(1)
    const grade = getSummaryColumnDefs({ evaluationType: EVALUATION_TYPE.GRADE }).map(
      (c) => c.field
    )
    expect(grade).toContain('gradeName')
    expect(grade).not.toContain('kpiScore')
  })
})

describe('T-0035 formatRuleDisplay', () => {
  it('按常量表出文案，未知值显示 -', () => {
    expect(
      formatRuleDisplay({
        contentType: CONTENT_TYPE.SCORE_TABLE,
        evaluationType: EVALUATION_TYPE.SCORE,
        carryForwardEnabled: CARRY_FORWARD.DISABLED
      })
    ).toEqual({
      contentTypeText: '指标评分表',
      evaluationTypeText: '分数制',
      carryForwardText: '不续入'
    })
    expect(formatRuleDisplay({ contentType: 99 }).contentTypeText).toBe('-')
  })
})

describe('T-0035 buildGradeAnnualItem', () => {
  it('索引 0 占位、月度 等级(系数) 拼接与年度 A(1.1)×3 汇总', () => {
    const item = buildGradeAnnualItem(
      {
        monthlyGradeNames: [null, 'A', 'B', 'A', null, '', 'C'],
        monthlyGradeCoefficients: [null, '1.1', '1.0', '1.1', '1.2', null, '0.9'],
        staffName: '张三',
        staffId: 7
      },
      ['January', 'February', 'March', 'April', 'May', 'June', 'July']
    )
    expect(item.staffName).toBe('张三')
    expect(item.January).toBe('A(1.1)')
    expect(item.February).toBe('B(1.0)')
    expect(item.March).toBe('A(1.1)')
    expect(item.April).toBe('-')
    expect(item.May).toBe('-') // 等级为空字符串按缺显示 -
    expect(item.June).toBe('C(0.9)')
    expect(item.July).toBe('-') // 超出 slice(1,13) 数据长度按缺显示 -
    expect(item.annualGradeSummary).toBe('A(1.1)×2 B(1.0)×1 C(0.9)×1')
  })
  it('缺系数只显等级；全空汇总显示 -', () => {
    const item = buildGradeAnnualItem(
      { monthlyGradeNames: [null, 'A'], monthlyGradeCoefficients: [null, null] },
      ['January']
    )
    expect(item.January).toBe('A')
    const empty = buildGradeAnnualItem({ monthlyGradeNames: [], monthlyGradeCoefficients: [] }, [
      'January',
      'February'
    ])
    expect(empty.annualGradeSummary).toBe('-')
  })
  it('Jackson2Object 空串系数防御：monthlyGradeCoefficients 为 "" 时不拼出 A() / A()×1', () => {
    const item = buildGradeAnnualItem(
      { monthlyGradeNames: ['', 'A'], monthlyGradeCoefficients: ['', ''] },
      ['January']
    )
    expect(item.January).toBe('A')
    expect(item.annualGradeSummary).toBe('A×1')
  })
})

describe('T-0035 computeLiveScoreTotal 冻结算式', () => {
  const keys = ['self_kpi_1_score', 'self_kpi_2_score']

  it('OK：total = max(0, kpi + bonus - deduction)', () => {
    expect(
      computeLiveScoreTotal({
        scoreKeys: keys,
        keyPrefix: 'self_',
        formData: {
          self_kpi_1_score: '60',
          self_kpi_2_score: 40,
          self_bonus_score: 5,
          self_deduction_score: 0
        }
      })
    ).toEqual({ status: 'OK', total: 105, message: null, kpiTotal: 100, adjustment: 5 })
    // 负总分钳 0
    const clamped = computeLiveScoreTotal({
      scoreKeys: keys,
      keyPrefix: 'self_',
      formData: {
        self_kpi_1_score: 10,
        self_kpi_2_score: 5,
        self_bonus_score: 0,
        self_deduction_score: 20
      }
    })
    expect(clamped).toMatchObject({ status: 'OK', total: 0, kpiTotal: 15, adjustment: -20 })
  })

  it('INCOMPLETE：任一必填缺失（total null，不回显算式）', () => {
    expect(
      computeLiveScoreTotal({
        scoreKeys: keys,
        keyPrefix: 'self_',
        formData: { self_kpi_1_score: 50, self_bonus_score: 1, self_deduction_score: 0 }
      }).status
    ).toBe('INCOMPLETE')
    expect(
      computeLiveScoreTotal({
        scoreKeys: keys,
        keyPrefix: 'self_',
        formData: { self_kpi_1_score: 50, self_kpi_2_score: 10, self_deduction_score: 0 }
      })
    ).toEqual({ status: 'INCOMPLETE', total: null, message: null })
  })

  it('INVALID：负数 / KPI 合计超 100 / 加分超 20 / 减分为负', () => {
    expect(
      computeLiveScoreTotal({
        scoreKeys: keys,
        keyPrefix: 'self_',
        formData: {
          self_kpi_1_score: -1,
          self_kpi_2_score: 0,
          self_bonus_score: 0,
          self_deduction_score: 0
        }
      }).message
    ).toBe('各项分数不能为负数')
    expect(
      computeLiveScoreTotal({
        scoreKeys: keys,
        keyPrefix: 'self_',
        formData: {
          self_kpi_1_score: 60,
          self_kpi_2_score: 50,
          self_bonus_score: 0,
          self_deduction_score: 0
        }
      }).message
    ).toBe('各项分数合计不能超过 100')
    expect(
      computeLiveScoreTotal({
        scoreKeys: keys,
        keyPrefix: 'self_',
        formData: {
          self_kpi_1_score: 10,
          self_kpi_2_score: 10,
          self_bonus_score: 21,
          self_deduction_score: 0
        }
      }).message
    ).toBe('加分需为 0 ~ 20 的整数')
    expect(
      computeLiveScoreTotal({
        scoreKeys: keys,
        keyPrefix: 'self_',
        formData: {
          self_kpi_1_score: 10,
          self_kpi_2_score: 10,
          self_bonus_score: 0,
          self_deduction_score: -2
        }
      }).message
    ).toBe('减分不能为负数')
  })

  it('parseScoreInteger 冻结整数解析与 reconcileScorePreview', () => {
    expect(parseScoreInteger('88')).toBe(88)
    expect(parseScoreInteger(88.5)).toBeNull()
    expect(parseScoreInteger('')).toBeNull()
    expect(parseScoreInteger(null)).toBeNull()
    expect(reconcileScorePreview(90, 88)).toBe(
      '当前总分与已保存的总分不一致（当前 90，已保存 88）。请核对后再继续。'
    )
    expect(reconcileScorePreview(90, 90)).toBe('')
    expect(reconcileScorePreview(null, 88)).toBe('')
  })
})
