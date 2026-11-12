/**
 * T-0037 subordinate 组 —— Result 页纯函数单元测试
 * 覆盖：过滤五态（含 below 用 < 非 <=）、着色语义类映射、月度/年度/等级单元格展示、
 * 年度分数行与折线序列装配、图例过滤（下标错位跳过）、柱色语义策略、
 * changeDate 年月解析怪异行为、b-table 数值感知排序等价、批次等级制一刀切。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - Result.vue:352-367、:381-453、:490-516、:566-614、:696-773、:775-847、:520-525
 * 依赖说明：无真实后端（D19），全部为纯函数本地 fixture；色盘传 mock 值。
 */

import { describe, expect, it } from 'vitest'
import {
  FILTER_MODE_TO_DRAW_MODE,
  GRADE_YEAR_FIELDS,
  MONTH_KEYS,
  MONTH_OPTIONS,
  SCORE_MONTH_FIELDS,
  YEAR_FIELDS,
  YEAR_OPTIONS,
  bTableSortCompare,
  buildAnnualListItem,
  buildAnnualLineSeries,
  buildMonthlyBarData,
  escapeDisplayText,
  filterMonthlyItems,
  getAnnualCellDisplay,
  getAnnualGradeCellDisplay,
  getGradeMonthCellText,
  getMonthCellDisplay,
  getMonthScoreClasses,
  isGradeModeBatch,
  resolveScoreColor,
  resolveSelectedYearMonth,
  SCORE_SEVERITY_CLASS,
  selectAnnualDrawSeries,
  SEMANTIC_PALETTE_INDEX,
  type MonthlyItem
} from '@/modules/performance-v1/composables/subordinateResultPure'

const STATS = { avgScore: 85, maxScore: 95, minScore: 60 }
const PALETTE = ['#c1', '#c2', '#c3', '#c4', '#c5', '#c6', '#c7', '#c8']

function scoreRow(allScoreTotal: unknown, staffName = '张三'): MonthlyItem {
  return { staffName, orgName: '工程部', stationName: '监理', allScoreTotal }
}

describe('字段表与常量（旧 :219-276、:300、:374-376）', () => {
  it('四套列定义列数与列头', () => {
    expect(SCORE_MONTH_FIELDS).toHaveLength(10)
    expect(SCORE_MONTH_FIELDS[0]).toEqual({ key: 'index', label: '总分排名' })
    expect(SCORE_MONTH_FIELDS.filter((f) => f.sortable)).toHaveLength(6)

    expect(YEAR_FIELDS).toHaveLength(15)
    expect(YEAR_FIELDS[2]).toEqual({ key: 'January', label: '一月', sortable: true })
    expect(YEAR_FIELDS[14]).toEqual({ key: 'annualAverageScore', label: '平均', sortable: true })

    expect(GRADE_YEAR_FIELDS).toHaveLength(15)
    expect(GRADE_YEAR_FIELDS[14]).toEqual({ key: 'annualGradeSummary', label: '年度汇总' })
    expect(GRADE_YEAR_FIELDS.filter((f) => f.sortable)).toHaveLength(0)
  })

  it('中文月份、年份区间 2024..2050', () => {
    expect(MONTH_OPTIONS[0]).toBe('一月')
    expect(MONTH_OPTIONS).toHaveLength(12)
    expect(MONTH_KEYS[0]).toBe('January')
    expect(YEAR_OPTIONS[0]).toBe(2024)
    expect(YEAR_OPTIONS[YEAR_OPTIONS.length - 1]).toBe(2050)
    expect(YEAR_OPTIONS).toHaveLength(27)
  })
})

describe('isGradeModeBatch：整批 some 一刀切（旧 :352-359）', () => {
  it('混合批次整批归等级制；空批次为分数制', () => {
    const mixed = [{ evaluationType: 0 }, { evaluationType: 1 }]
    expect(isGradeModeBatch(mixed)).toBe(true)
    expect(isGradeModeBatch([{ evaluationType: 0 }])).toBe(false)
    expect(isGradeModeBatch([{ templateType: 3 }])).toBe(true)
    expect(isGradeModeBatch([])).toBe(false)
  })

  it("含 '/' 行（缺 evaluationType）不影响判定", () => {
    expect(isGradeModeBatch([scoreRow(90), scoreRow('/')])).toBe(false)
  })
})

describe('filterMonthlyItems：过滤五态（旧 :566-614）', () => {
  const list = [
    scoreRow(95, '最高'),
    scoreRow(60, '最低'),
    scoreRow(90, '高于'),
    scoreRow(85, '等于平均'),
    scoreRow(70, '低于')
  ]

  it('全部：返回副本', () => {
    const all = filterMonthlyItems(list, 'all', STATS)
    expect(all).toHaveLength(5)
    expect(all).not.toBe(list)
  })

  it('最高分/最低分：宽松 == 匹配', () => {
    expect(filterMonthlyItems(list, 'max', STATS).map((i) => i.staffName)).toEqual(['最高'])
    expect(filterMonthlyItems(list, 'min', STATS).map((i) => i.staffName)).toEqual(['最低'])
  })

  it('高于平均值用 >=（等于平均命中），低于平均值用 <（等于平均不命中，旧 :598-599）', () => {
    expect(filterMonthlyItems(list, 'aboveAverage', STATS).map((i) => i.staffName)).toEqual([
      '最高',
      '高于',
      '等于平均'
    ])
    expect(filterMonthlyItems(list, 'belowAverage', STATS).map((i) => i.staffName)).toEqual([
      '最低',
      '低于'
    ])
  })

  it('明细态过滤模式 → 图表态 drawMode 0-4 映射', () => {
    expect(FILTER_MODE_TO_DRAW_MODE).toEqual({
      all: 0,
      max: 1,
      min: 2,
      aboveAverage: 3,
      belowAverage: 4
    })
  })
})

describe('getMonthScoreClasses：着色语义类（旧 :445-453）', () => {
  it('最高→绿类、最低→红类', () => {
    expect(getMonthScoreClasses(95, 85, 95, 60)).toEqual([SCORE_SEVERITY_CLASS.HIGH_SCORE])
    expect(getMonthScoreClasses(60, 85, 95, 60)).toEqual([SCORE_SEVERITY_CLASS.LOW_SCORE])
  })

  it('≥平均且非最高→琥珀类；低于平均且非最低→紫类', () => {
    expect(getMonthScoreClasses(90, 85, 95, 60)).toEqual([SCORE_SEVERITY_CLASS.ABOVE_AVERAGE])
    expect(getMonthScoreClasses(70, 85, 95, 60)).toEqual([SCORE_SEVERITY_CLASS.BELOW_AVERAGE])
  })

  it("'/' 行恒灰类（DISABLE）", () => {
    expect(getMonthScoreClasses('/', 85, 95, 60)).toEqual([SCORE_SEVERITY_CLASS.DISABLE])
  })

  it('max==min（单人）时 HIGH+LOW 同挂，类顺序与旧 CSS 一致（后定义覆盖→显示红）', () => {
    const classes = getMonthScoreClasses(88, 85, 88, 88)
    expect(classes).toEqual([SCORE_SEVERITY_CLASS.HIGH_SCORE, SCORE_SEVERITY_CLASS.LOW_SCORE])
  })
})

describe('getMonthCellDisplay：月度单元格展示（旧 :402-411）', () => {
  it('整行单元格按 allScoreTotal 着色，文本经 escapeDisplayText（null→-）', () => {
    const row = { ...scoreRow(90), kpiScoreTotal: null }
    const total = getMonthCellDisplay(row, 'allScoreTotal', STATS, false)
    expect(total.classes).toEqual([SCORE_SEVERITY_CLASS.ABOVE_AVERAGE])
    expect(total.text).toBe('90')
    expect(getMonthCellDisplay(row, 'kpiScoreTotal', STATS, false).text).toBe('-')
    expect(getMonthCellDisplay(row, 'kpiScoreTotal', STATS, false).difference).toBe('')
  })

  it('showDifference：总分附 ± 与平均差值（toFixed(2)，大于均值为 +，等于均值为 -）', () => {
    const row = scoreRow(90)
    expect(getMonthCellDisplay(row, 'allScoreTotal', STATS, true).difference).toBe(' (+5.00)')
    expect(getMonthCellDisplay(scoreRow(84), 'allScoreTotal', STATS, true).difference).toBe(
      ' (-1.00)'
    )
    expect(getMonthCellDisplay(scoreRow(85), 'allScoreTotal', STATS, true).difference).toBe(
      ' (-0.00)'
    )
  })

  it('非总分列不附加差值', () => {
    expect(getMonthCellDisplay(scoreRow(90), 'kpiScoreTotal', STATS, true).difference).toBe('')
  })
})

describe('getGradeMonthCellText：等级制月度单元格（旧 :384-398）', () => {
  it('等级列按 resolveGradeDisplay 优先级展示（displayResult > gradeName > gradeValue 查表）', () => {
    expect(
      getGradeMonthCellText({ displayResult: 'A', gradeName: 'B', gradeValue: 3 }, 'gradeName')
    ).toBe('A')
    expect(
      getGradeMonthCellText({ displayResult: '', gradeName: 'B', gradeValue: 3 }, 'gradeName')
    ).toBe('B')
    expect(getGradeMonthCellText({ gradeValue: 2 }, 'gradeName')).toBe('B')
    expect(getGradeMonthCellText({}, 'gradeName')).toBe('-')
  })

  it('等级值回退 allScoreTotal（旧 :390 gradeValue != null ? ... : allScoreTotal）', () => {
    expect(getGradeMonthCellText({ allScoreTotal: 2 }, 'gradeName')).toBe('B')
  })

  it('其余字段直接渲染（escapeHtml 语义：null→-）', () => {
    expect(getGradeMonthCellText({ evaluationCoefficient: '1.1' }, 'evaluationCoefficient')).toBe(
      '1.1'
    )
    expect(getGradeMonthCellText({ evaluationCoefficient: null }, 'evaluationCoefficient')).toBe(
      '-'
    )
  })
})

describe('getAnnualCellDisplay：年度分数单元格（旧 :415-426）', () => {
  it("value==0（宽松，0/'0'/'' 均命中）显示「/」；undefined 显示「-」", () => {
    expect(getAnnualCellDisplay({ January: 0 }, 'January').text).toBe('/')
    expect(getAnnualCellDisplay({ January: '0' }, 'January').text).toBe('/')
    expect(getAnnualCellDisplay({ January: '' }, 'January').text).toBe('/')
    expect(getAnnualCellDisplay({ January: undefined }, 'January').text).toBe('-')
    expect(getAnnualCellDisplay({ January: 88 }, 'January').text).toBe('88')
  })

  it('disableAssessment==1 时全行灰类；年均列显示「已禁用绩效考核」（优先级最高）', () => {
    const row = { disableAssessment: '1', January: 0, annualAverageScore: 55 }
    expect(getAnnualCellDisplay(row, 'January').classes).toEqual([SCORE_SEVERITY_CLASS.DISABLE])
    expect(getAnnualCellDisplay(row, 'January').text).toBe('/')
    expect(getAnnualCellDisplay(row, 'annualAverageScore').text).toBe('已禁用绩效考核')
  })

  it("disableAssessment=='1' 宽松判定：数字 1 与字符串 '1' 均命中（1 == '1'，旧 :441）", () => {
    expect(getAnnualCellDisplay({ disableAssessment: 1, January: 88 }, 'January').classes).toEqual([
      SCORE_SEVERITY_CLASS.DISABLE
    ])
    expect(getAnnualCellDisplay({ disableAssessment: 0, January: 88 }, 'January').classes).toEqual(
      []
    )
  })
})

describe('getAnnualGradeCellDisplay：年度等级单元格（旧 :429-436）', () => {
  it('年度汇总列+禁用显示灰文案，其余直接渲染', () => {
    const disabled = { disableAssessment: 1, annualGradeSummary: 'A(1.1)×3' }
    expect(getAnnualGradeCellDisplay(disabled, 'annualGradeSummary')).toEqual({
      text: '已禁用绩效考核',
      classes: [SCORE_SEVERITY_CLASS.DISABLE]
    })
    expect(getAnnualGradeCellDisplay(disabled, 'January').text).toBe('-')
    expect(getAnnualGradeCellDisplay({ January: 'B(1.0)' }, 'January')).toEqual({
      text: 'B(1.0)',
      classes: []
    })
  })
})

describe('escapeDisplayText：escapeHtml 语义保留（新文本插值天然安全）', () => {
  it('null/undefined→-，其余 String 化', () => {
    expect(escapeDisplayText(null)).toBe('-')
    expect(escapeDisplayText(undefined)).toBe('-')
    expect(escapeDisplayText(88.5)).toBe('88.5')
    expect(escapeDisplayText('')).toBe('')
    expect(escapeDisplayText('<b>x</b>')).toBe('<b>x</b>')
  })
})

describe('buildAnnualListItem：年度分数行装配（旧 :696-713）', () => {
  it('monthlyScores.slice(1) 去占位映射月份，固定字段与 checked=true', () => {
    const item = {
      staffId: 7,
      staffName: '张三',
      orgName: '工程部',
      stationName: '监理',
      annualAverageScore: 80,
      disableAssessment: 0,
      monthlyScores: [0, 90, 85]
    }
    const row = buildAnnualListItem(item, MONTH_KEYS)
    expect(row.January).toBe(90)
    expect(row.February).toBe(85)
    expect(row.March).toBeUndefined()
    expect(row.staffId).toBe(7)
    expect(row.checked).toBe(true)
    expect(row.disableAssessment).toBe(0)
    expect(row.annualAverageScore).toBe(80)
  })
})

describe('buildAnnualLineSeries：年度折线序列（旧 :718-742）', () => {
  const item = {
    staffName: '张三',
    orgName: '工程部',
    stationName: '监理',
    monthlyScores: [0, 90, 85]
  }

  it('name 拼接、data 为 slice(1)、色按员工序号循环色盘', () => {
    const s0 = buildAnnualLineSeries(item, 0, PALETTE)
    expect(s0.type).toBe('line')
    expect(s0.data).toEqual([90, 85])
    expect(s0.name).toBe('工程部_监理-张三')
    expect(s0.lineStyle).toEqual({ color: '#c1' })

    const s9 = buildAnnualLineSeries(item, 9, PALETTE)
    expect(s9.lineStyle).toEqual({ color: '#c2' })
  })

  it('label/endLabel 初始 show=false，endLabel.formatter 回显序列名', () => {
    const s = buildAnnualLineSeries(item, 0, PALETTE)
    expect(s.label).toMatchObject({ show: false, position: 'bottom', fontSize: 20 })
    expect(s.endLabel).toMatchObject({ show: false })
    expect(
      (s.endLabel.formatter as (p: { seriesName: unknown }) => string)({ seriesName: 'x' })
    ).toBe('x')
  })

  it('空色盘时颜色为 undefined（echarts 回退内置色盘）', () => {
    const s = buildAnnualLineSeries(item, 0, [])
    expect(s.lineStyle.color).toBeUndefined()
  })
})

describe('selectAnnualDrawSeries：图例过滤（旧 :750-773）', () => {
  const series = [
    buildAnnualLineSeries({ staffName: '甲', monthlyScores: [0, 1, 2] }, 0, PALETTE),
    buildAnnualLineSeries({ staffName: '乙', monthlyScores: [0, 3, 4] }, 1, PALETTE)
  ]
  const list = [
    { checked: true, staffName: '甲' },
    { checked: true, staffName: '乙' },
    { checked: true, staffName: '丙' }
  ]

  it('按勾选行过滤并按开关设置 label/endLabel show', () => {
    const shown = selectAnnualDrawSeries(list, series, true, true)
    expect(shown).toHaveLength(2)
    expect(shown[0].label).toMatchObject({ show: true })
    expect(shown[0].endLabel).toMatchObject({ show: true })
    expect(selectAnnualDrawSeries(list, series, false, false)[0].label).toMatchObject({
      show: false
    })
  })

  it('未勾选的行不进结果', () => {
    const partial = [
      { checked: true, staffName: '甲' },
      { checked: false, staffName: '乙' },
      { checked: true, staffName: '丙' }
    ]
    const shown = selectAnnualDrawSeries(partial, series, false, false)
    expect(shown).toHaveLength(1)
    expect(shown[0].name).toBe(series[0].name)
  })

  it('下标越界（无分数员工致错位）跳过不抛错（旧越界抛 TypeError 中断，后续项均越界等价）', () => {
    const onlyOneSeries = [series[0]]
    const shown = selectAnnualDrawSeries(list, onlyOneSeries, false, false)
    expect(shown).toHaveLength(1)
  })
})

describe('resolveScoreColor / buildMonthlyBarData：柱色语义策略（旧 :798-847）', () => {
  it('严格 === 判 max/min，>=avg 琥珀，否则紫；未命中柱用默认灰', () => {
    expect(resolveScoreColor(95, STATS, PALETTE)).toBe(PALETTE[SEMANTIC_PALETTE_INDEX.HIGH_SCORE])
    expect(resolveScoreColor(60, STATS, PALETTE)).toBe(PALETTE[SEMANTIC_PALETTE_INDEX.LOW_SCORE])
    expect(resolveScoreColor(90, STATS, PALETTE)).toBe(
      PALETTE[SEMANTIC_PALETTE_INDEX.ABOVE_AVERAGE]
    )
    expect(resolveScoreColor(70, STATS, PALETTE)).toBe(
      PALETTE[SEMANTIC_PALETTE_INDEX.BELOW_AVERAGE]
    )
    expect(resolveScoreColor(85, STATS, PALETTE)).toBe(
      PALETTE[SEMANTIC_PALETTE_INDEX.ABOVE_AVERAGE]
    )
  })

  it('mode 0 全量：柱数据含全部行、色按语义', () => {
    const data = buildMonthlyBarData([scoreRow(95), scoreRow(70)], 0, STATS, PALETTE)
    expect(data.xAxisData).toEqual(['张三', '张三'])
    expect(data.seriesData).toHaveLength(2)
    expect(data.seriesData[0]).toEqual({ value: 95, itemStyle: { color: PALETTE[1] } })
    expect(data.seriesData[1]).toEqual({ value: 70, itemStyle: { color: PALETTE[3] } })
  })

  it('mode 1-4：未命中过滤条件的柱一律默认灰（列表 [95,70] 无 minScore=60 的行，mode 2 全默认灰）', () => {
    const list = [scoreRow(95), scoreRow(70)]
    const maxData = buildMonthlyBarData(list, 1, STATS, PALETTE)
    expect(maxData.seriesData[0].itemStyle.color).toBe(PALETTE[1])
    expect(maxData.seriesData[1].itemStyle.color).toBe(PALETTE[SEMANTIC_PALETTE_INDEX.DEFAULT])

    const minData = buildMonthlyBarData(list, 2, STATS, PALETTE)
    expect(minData.seriesData[0].itemStyle.color).toBe(PALETTE[SEMANTIC_PALETTE_INDEX.DEFAULT])
    expect(minData.seriesData[1].itemStyle.color).toBe(PALETTE[SEMANTIC_PALETTE_INDEX.DEFAULT])

    const aboveData = buildMonthlyBarData(list, 3, STATS, PALETTE)
    // 命中条件柱的色仍按语义策略优先级：95 为 max → 绿（旧 getColorStrategy 优先判 max，同构）
    expect(aboveData.seriesData[0].itemStyle.color).toBe(PALETTE[1])
    expect(aboveData.seriesData[1].itemStyle.color).toBe(PALETTE[SEMANTIC_PALETTE_INDEX.DEFAULT])

    const belowData = buildMonthlyBarData(list, 4, STATS, PALETTE)
    expect(belowData.seriesData[0].itemStyle.color).toBe(PALETTE[SEMANTIC_PALETTE_INDEX.DEFAULT])
    expect(belowData.seriesData[1].itemStyle.color).toBe(PALETTE[3])
  })

  it('空色盘时柱色为 undefined（echarts 回退）', () => {
    const data = buildMonthlyBarData([scoreRow(95)], 0, STATS, [])
    expect(data.seriesData[0].itemStyle.color).toBeUndefined()
  })
})

describe('resolveSelectedYearMonth：changeDate 年月解析怪异行为（旧 :520-525）', () => {
  it('选月份：month=indexOf+1；选年份更新 year', () => {
    expect(resolveSelectedYearMonth(2027, '三月', MONTH_OPTIONS, 2026)).toEqual({
      year: 2027,
      month: 3
    })
  })

  it("未选月份（''）：month=0 发给后端（旧怪异行为保留）", () => {
    expect(resolveSelectedYearMonth(2027, '', MONTH_OPTIONS, 2026)).toEqual({
      year: 2027,
      month: 0
    })
  })

  it("选回「请选择年份」（''）：保持上次年份", () => {
    expect(resolveSelectedYearMonth('', '五月', MONTH_OPTIONS, 2026)).toEqual({
      year: 2026,
      month: 5
    })
  })
})

describe('bTableSortCompare：b-table 数值感知排序等价（bootstrap-vue 1.0.2 defaultSortCompare）', () => {
  it("字符串数字按数值序（'100' > '95'，localeCompare numeric）", () => {
    const a = { allScoreTotal: '100' }
    const b = { allScoreTotal: '95' }
    expect(bTableSortCompare(a, b, 'allScoreTotal')).toBeGreaterThan(0)
    expect(bTableSortCompare(b, a, 'allScoreTotal')).toBeLessThan(0)
    expect(bTableSortCompare(a, { allScoreTotal: '100' }, 'allScoreTotal')).toBe(0)
  })

  it('数字按数值比较', () => {
    expect(bTableSortCompare({ v: 2 }, { v: 10 }, 'v')).toBe(-1)
    expect(bTableSortCompare({ v: 10 }, { v: 2 }, 'v')).toBe(1)
    expect(bTableSortCompare({ v: 2 }, { v: 2 }, 'v')).toBe(0)
  })

  it('null/undefined 串化为空串参与比较', () => {
    expect(bTableSortCompare({}, { v: 'abc' }, 'v')).toBeLessThanOrEqual(-1)
  })
})
