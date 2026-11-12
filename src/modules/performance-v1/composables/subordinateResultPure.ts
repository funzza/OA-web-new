/**
 * 下属绩效管理页（Result）纯函数（T-0037 subordinate 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/subordinatePerformanceMangement/Result.vue（901 行）：
 * - 四套列定义（:219-276）、批次等级制一刀切判定（:352-359）
 * - 过滤五态（:566-614 showMax/Min/Above/Below/All，含 :598-599 的 < 非 <=）
 * - 着色语义类（:445-453 getMonthScoreClasses、:439-443 getAnnualScoreClasses、
 *   :860-895 CSS 类顺序语义：后定义覆盖，max==min 时显示最低分红）
 * - 单元格展示（:381-411 月度、:415-426 年度、:429-436 等级年度）
 * - 年度行与折线序列装配（:696-742）、图例过滤（:750-773）
 * - 柱状数据与柱色策略（:809-817 generateChartData、:798-807 getColorStrategy）
 * - changeDate 年月解析（:520-525）、b-table 数值感知排序等价比较
 * D18：旧硬编码色值（#4CAF50/#F44336/#FFC107/#9C27B0/#C0C0C0 与 30 色表）一律映射
 * tokens.scss 图表色盘令牌序号（语义对照见 SEMANTIC_PALETTE_INDEX 注释）。
 */
import { isGradeEvaluationType, resolveGradeDisplay } from '@/modules/performance-shared'
import type { AnnualPerformanceItem } from '@/api/performance-v1'

/** 年度月份英文键（旧 :687 monthKeys） */
export const MONTH_KEYS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
]

/** 中文月份下拉选项（旧 :300 monthOptions） */
export const MONTH_OPTIONS = [
  '一月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '十一月',
  '十二月'
]

/** 年份下拉区间：2024..2050 旧硬编码保留（旧 :374-376） */
export const YEAR_OPTIONS: number[] = Array.from({ length: 2050 - 2024 + 1 }, (_, i) => 2024 + i)

/** 月度绩效行（宽松口径：字段名动态访问） */
export type MonthlyItem = Record<string, unknown>

/** 表格列定义（旧 fields 形状） */
export interface ResultTableField {
  key: string
  label: string
  sortable?: boolean
}

/** 分数制月度列（旧 :219-230） */
export const SCORE_MONTH_FIELDS: ResultTableField[] = [
  { key: 'index', label: '总分排名' },
  { key: 'orgName', label: '部门' },
  { key: 'stationName', label: '岗位' },
  { key: 'staffName', label: '姓名' },
  { key: 'kpiScoreTotal', label: 'KPI指标分数', sortable: true },
  { key: 'cpiScoreTotal', label: 'CPI指标分数', sortable: true },
  { key: 'otherScoreTotal', label: '其他指标分数', sortable: true },
  { key: 'allScoreTotal', label: '总分', sortable: true },
  { key: 'scoreLevel', label: '考核等级', sortable: true },
  { key: 'evaluationCoefficient', label: '考核系数', sortable: true }
]

/** 等级制月度列（旧 :232-239） */
export const GRADE_MONTH_FIELDS: ResultTableField[] = [
  { key: 'index', label: '排名' },
  { key: 'orgName', label: '部门' },
  { key: 'stationName', label: '岗位' },
  { key: 'staffName', label: '姓名' },
  { key: 'gradeName', label: '等级', sortable: true },
  { key: 'evaluationCoefficient', label: '考核系数', sortable: true }
]

/** 分数制年度列（旧 :241-257） */
export const YEAR_FIELDS: ResultTableField[] = [
  { key: 'stationName', label: '岗位' },
  { key: 'staffName', label: '姓名' },
  ...MONTH_KEYS.map((key, index) => ({ key, label: MONTH_OPTIONS[index] ?? '', sortable: true })),
  { key: 'annualAverageScore', label: '平均', sortable: true }
]

/** 等级制年度列（旧 :259-276，均不可排序） */
export const GRADE_YEAR_FIELDS: ResultTableField[] = [
  { key: 'stationName', label: '岗位' },
  { key: 'staffName', label: '姓名' },
  ...MONTH_KEYS.map((key, index) => ({ key, label: MONTH_OPTIONS[index] ?? '' })),
  { key: 'annualGradeSummary', label: '年度汇总' }
]

/** 着色语义 CSS 类（旧 :278-284 CLASS_NAMES / :869-895 样式类；令牌色见视图 scoped 样式注释） */
export const SCORE_SEVERITY_CLASS = {
  HIGH_SCORE: 'perf-color-high-score',
  LOW_SCORE: 'perf-color-low-score',
  ABOVE_AVERAGE: 'perf-color-above-average',
  BELOW_AVERAGE: 'perf-color-below-average',
  DISABLE: 'perf-color-disable'
} as const

/**
 * 着色语义 → tokens.scss 图表色盘序号（--chart-color-N，第 N-1 下标）：
 * - 最高分（旧 #4CAF50 绿）→ --chart-color-2（锚定语义绿 --green）
 * - 最低分（旧 #F44336 红）→ --chart-color-6（锚定语义红 --red）
 * - ≥平均（旧 #FFC107 琥珀）→ --chart-color-3（琥珀）
 * - 低于平均（旧 #9C27B0 紫）→ --chart-color-4（紫）
 * - 柱状图默认/未命中（旧 #C0C0C0 灰）→ --chart-color-8（灰蓝）
 */
export const SEMANTIC_PALETTE_INDEX = {
  HIGH_SCORE: 1,
  LOW_SCORE: 5,
  ABOVE_AVERAGE: 2,
  BELOW_AVERAGE: 3,
  DEFAULT: 7
} as const

/** 月度统计口径（旧 avgScore/maxScore/minScore，可能为后端数字或字符串） */
export interface MonthStats {
  avgScore: unknown
  maxScore: unknown
  minScore: unknown
}

/** 保留旧页隐式数值转换语义的比较（含字符串字典序分支，与旧 `>=`/`<` 行为逐位一致） */
function looseGte(a: unknown, b: unknown): boolean {
  return (a as number) >= (b as number)
}

function looseLt(a: unknown, b: unknown): boolean {
  return (a as number) < (b as number)
}

function looseGt(a: unknown, b: unknown): boolean {
  return (a as number) > (b as number)
}

/** 单元格展示文本：null/undefined → '-'（performance-shared escapeHtml 语义），其余 String 化 */
export function escapeDisplayText(value: unknown): string {
  if (value == null) return '-'
  return String(value)
}

/** 批次等级制判定（旧 :352-359）：按整批 some 一刀切，混合批次一并归等级制（保留遗留行为） */
export function isGradeModeBatch(items: MonthlyItem[]): boolean {
  if (items.length === 0) return false
  return items.some((item) => isGradeEvaluationType(item))
}

/** 过滤快捷链接五态（明细态与图表态共用口径，旧 :566-614） */
export type MonthlyFilterMode = 'all' | 'max' | 'min' | 'aboveAverage' | 'belowAverage'

/** 过滤明细列表（入参为已滤 '/' 行副本；above 用 >=、below 用 <，旧 :598-599 保留） */
export function filterMonthlyItems(
  list: MonthlyItem[],
  mode: MonthlyFilterMode,
  stats: MonthStats
): MonthlyItem[] {
  switch (mode) {
    case 'max':
      return list.filter((item) => item.allScoreTotal == stats.maxScore)
    case 'min':
      return list.filter((item) => item.allScoreTotal == stats.minScore)
    case 'aboveAverage':
      return list.filter((item) => looseGte(item.allScoreTotal, stats.avgScore))
    case 'belowAverage':
      return list.filter((item) => looseLt(item.allScoreTotal, stats.avgScore))
    default:
      return [...list]
  }
}

/** 明细态过滤模式 → 图表态 monthlyDrawMode 0-4（旧 :566-614 与 :778-795 的对应关系） */
export const FILTER_MODE_TO_DRAW_MODE: Record<MonthlyFilterMode, number> = {
  all: 0,
  max: 1,
  min: 2,
  aboveAverage: 3,
  belowAverage: 4
}

/**
 * 月度分数制着色类（旧 :445-453）：判定结果可叠加（max==min 时 HIGH+LOW 同挂，
 * 视图 CSS 按旧样式类顺序「后定义覆盖」呈现最低分红）。'/' 行恒灰。
 */
export function getMonthScoreClasses(
  allScoreTotal: unknown,
  avgScore: unknown,
  maxScore: unknown,
  minScore: unknown
): string[] {
  return [
    allScoreTotal == maxScore ? SCORE_SEVERITY_CLASS.HIGH_SCORE : '',
    allScoreTotal == minScore ? SCORE_SEVERITY_CLASS.LOW_SCORE : '',
    looseGte(allScoreTotal, avgScore) && allScoreTotal != maxScore && allScoreTotal !== '/'
      ? SCORE_SEVERITY_CLASS.ABOVE_AVERAGE
      : '',
    looseLt(allScoreTotal, avgScore) && allScoreTotal != minScore && allScoreTotal !== '/'
      ? SCORE_SEVERITY_CLASS.BELOW_AVERAGE
      : '',
    allScoreTotal === '/' ? SCORE_SEVERITY_CLASS.DISABLE : ''
  ].filter(Boolean)
}

/** 月度单元格展示（分数制：整行按 allScoreTotal 着色；showDifference 时总分附 ±差值，旧 :402-411） */
export interface MonthCellDisplay {
  text: string
  classes: string[]
  /** 总分列差值后缀（span 外文本，形如 " (+0.50)" / " (-0.50)"） */
  difference: string
}

export function getMonthCellDisplay(
  row: MonthlyItem,
  field: string,
  stats: MonthStats,
  showDifference: boolean
): MonthCellDisplay {
  const allScoreTotal = row.allScoreTotal
  const result: MonthCellDisplay = {
    text: escapeDisplayText(row[field]),
    classes: getMonthScoreClasses(allScoreTotal, stats.avgScore, stats.maxScore, stats.minScore),
    difference: ''
  }
  if (field === 'allScoreTotal' && showDifference) {
    const difference = Math.abs((allScoreTotal as number) - (stats.avgScore as number)).toFixed(2)
    result.difference = looseGt(allScoreTotal, stats.avgScore)
      ? ` (+${difference})`
      : ` (-${difference})`
  }
  return result
}

/** 月度单元格展示（等级制：不应用颜色策略直接渲染，等级列经 resolveGradeDisplay，旧 :384-398） */
export function getGradeMonthCellText(row: MonthlyItem, field: string): string {
  if (field === 'gradeName') {
    const display = resolveGradeDisplay({
      displayResult: row.displayResult,
      gradeName: row.gradeName,
      gradeValue: row.gradeValue != null ? row.gradeValue : row.allScoreTotal
    })
    return escapeDisplayText(display)
  }
  return escapeDisplayText(row[field])
}

/** 年度禁用灰类（旧 :439-443：disableAssessment == '1' 宽松判定） */
export function getAnnualScoreClasses(disableAssessment: unknown): string[] {
  return disableAssessment == '1' ? [SCORE_SEVERITY_CLASS.DISABLE] : []
}

/** 年度单元格展示（旧 :415-426）：value==0（宽松，''/'0'/0 均命中）显示「/」；年均列+禁用显示文案 */
export interface AnnualCellDisplay {
  text: string
  classes: string[]
}

export function getAnnualCellDisplay(
  row: Record<string, unknown>,
  field: string
): AnnualCellDisplay {
  const { disableAssessment, [field]: value } = row
  const classes = getAnnualScoreClasses(disableAssessment)
  let text = escapeDisplayText(value)
  if (value == 0) {
    text = '/'
  }
  if (field === 'annualAverageScore' && disableAssessment == 1) {
    text = '已禁用绩效考核'
  }
  return { text, classes }
}

/** 年度等级表单元格展示（旧 :429-436）：年度汇总列+禁用显示灰文案，其余直接渲染 */
export function getAnnualGradeCellDisplay(
  row: Record<string, unknown>,
  field: string
): AnnualCellDisplay {
  if (row.disableAssessment == 1 && field === 'annualGradeSummary') {
    return { text: '已禁用绩效考核', classes: [SCORE_SEVERITY_CLASS.DISABLE] }
  }
  return { text: escapeDisplayText(row[field]), classes: [] }
}

/**
 * 分数制年度行装配（旧 :698-713）：monthlyScores.slice(1) 去占位映射月份，checked=true。
 * monthlyScores 缺失时 spread 抛 TypeError（旧同构，仅畸形数据场景）。
 */
export function buildAnnualListItem(
  item: AnnualPerformanceItem,
  monthKeys: string[]
): Record<string, unknown> {
  const monthlyScoresWithoutFirst = [...(item.monthlyScores as unknown[])].slice(1)
  const annualListItem = monthKeys.reduce<Record<string, unknown>>((acc, monthName, index) => {
    if (index < monthlyScoresWithoutFirst.length) {
      acc[monthName] = monthlyScoresWithoutFirst[index]
    }
    return acc
  }, {})
  annualListItem.orgName = item.orgName
  annualListItem.stationName = item.stationName
  annualListItem.staffName = item.staffName
  annualListItem.annualAverageScore = item.annualAverageScore
  annualListItem.staffId = item.staffId
  annualListItem.checked = true
  annualListItem.disableAssessment = item.disableAssessment
  return annualListItem
}

/** 年度折线序列项（echarts line series 形状，旧 :718-742） */
export interface AnnualLineSeries {
  type: 'line'
  data: unknown[]
  name: string
  label: Record<string, unknown>
  endLabel: Record<string, unknown>
  lineStyle: Record<string, unknown>
}

/**
 * 年度折线序列（旧 :718-742）：name=orgName_stationName-staffName（undefined 拼入字符串，
 * 与旧 `+` 行为一致）；lineStyle/label/endLabel 色按员工序号令牌色盘循环（替代旧 30 色表）；
 * label.fontSize 20 与颜色上提为 echarts 5 等价写法（旧 label.textStyle 层级写法）。
 */
export function buildAnnualLineSeries(
  item: AnnualPerformanceItem,
  staffPerformanceIndex: number,
  palette: string[]
): AnnualLineSeries {
  const monthlyScoresWithoutFirst = [...(item.monthlyScores as unknown[])].slice(1)
  const color = paletteColorAt(palette, staffPerformanceIndex)
  return {
    type: 'line',
    data: monthlyScoresWithoutFirst,
    name: `${item.orgName}_${item.stationName}-${item.staffName}`,
    label: { show: false, position: 'bottom', fontSize: 20, color },
    endLabel: {
      show: false,
      color,
      formatter: (params: { seriesName: unknown }) => `${params.seriesName}`
    },
    lineStyle: { color }
  }
}

/** 按下标循环取色盘色（空色盘返回 undefined，echarts 回退内置默认色） */
export function paletteColorAt(palette: string[], index: number): string | undefined {
  if (palette.length === 0) return undefined
  return palette[index % palette.length]
}

/**
 * 年度图例过滤（旧 :750-773 setShowAnnualDrawSeries）：按勾选行取 annualDrawSeries[index]
 * 并按开关设置 label/endLabel show。旧直取下标在「无月度分数员工」处错位/越界（越界时旧
 * forEach 中途抛 TypeError；越界后序号必然均越界，跳过与之等价，见核对表差异说明）。
 */
export function selectAnnualDrawSeries(
  annualList: Record<string, unknown>[],
  annualDrawSeries: AnnualLineSeries[],
  showScore: boolean,
  showName: boolean
): AnnualLineSeries[] {
  const result: AnnualLineSeries[] = []
  annualList.forEach((item, index) => {
    if (!item.checked) return
    const pushItem = annualDrawSeries[index]
    if (!pushItem) return
    result.push({
      ...pushItem,
      label: { ...pushItem.label, show: showScore },
      endLabel: { ...pushItem.endLabel, show: showName }
    })
  })
  return result
}

/** 柱状图单柱数据（含语义着色 itemStyle，旧 :810-814 seriesData 形状） */
export interface MonthlyBarDatum {
  value: unknown
  itemStyle: { color?: string }
}

/** 柱状图数据（x 轴 staffName 列表 + 柱集合，旧 :809-817 generateChartData） */
export interface MonthlyBarData {
  xAxisData: unknown[]
  seriesData: MonthlyBarDatum[]
}

/** 柱色语义策略（旧 :798-803 getColorStrategy：严格 === 判 max/min，再 >=avg 分琥珀/紫） */
export function resolveScoreColor(
  allScoreTotal: unknown,
  stats: MonthStats,
  palette: string[]
): string | undefined {
  if (allScoreTotal === stats.maxScore) {
    return paletteColorAt(palette, SEMANTIC_PALETTE_INDEX.HIGH_SCORE)
  }
  if (allScoreTotal === stats.minScore) {
    return paletteColorAt(palette, SEMANTIC_PALETTE_INDEX.LOW_SCORE)
  }
  if (looseGte(allScoreTotal, stats.avgScore)) {
    return paletteColorAt(palette, SEMANTIC_PALETTE_INDEX.ABOVE_AVERAGE)
  }
  return paletteColorAt(palette, SEMANTIC_PALETTE_INDEX.BELOW_AVERAGE)
}

/** 柱状图数据装配（condition 未命中的柱用默认灰，旧 :809-817） */
export function generateChartData(
  list: MonthlyItem[],
  stats: MonthStats,
  palette: string[],
  condition: (item: MonthlyItem) => boolean = () => true
): MonthlyBarData {
  const xAxisData = list.map((item) => item.staffName)
  const seriesData = list.map((item) => ({
    value: item.allScoreTotal,
    itemStyle: condition(item)
      ? { color: resolveScoreColor(item.allScoreTotal, stats, palette) }
      : { color: paletteColorAt(palette, SEMANTIC_PALETTE_INDEX.DEFAULT) }
  }))
  return { xAxisData, seriesData }
}

/** monthlyDrawMode 0-4 分支装配（旧 :775-847 setMonthlyDrawData 五分支） */
export function buildMonthlyBarData(
  list: MonthlyItem[],
  mode: number,
  stats: MonthStats,
  palette: string[]
): MonthlyBarData {
  switch (mode) {
    case 1:
      return generateChartData(
        list,
        stats,
        palette,
        (item) => item.allScoreTotal === stats.maxScore
      )
    case 2:
      return generateChartData(
        list,
        stats,
        palette,
        (item) => item.allScoreTotal === stats.minScore
      )
    case 3:
      return generateChartData(list, stats, palette, (item) =>
        looseGte(item.allScoreTotal, stats.avgScore)
      )
    case 4:
      return generateChartData(list, stats, palette, (item) =>
        looseLt(item.allScoreTotal, stats.avgScore)
      )
    default:
      return generateChartData(list, stats, palette)
  }
}

/**
 * changeDate 年月解析（旧 :520-525 怪异行为原样保留）：
 * month = 中文月份下拉 indexOf + 1，未选（''）时为 0 发给后端；
 * 年份仅在 selectedYear != '' 时更新，选回「请选择年份」保持上次年份。
 */
export function resolveSelectedYearMonth(
  selectedYear: unknown,
  selectedMonth: string,
  monthOptions: string[],
  prevYear: unknown
): { year: number | string; month: number } {
  const month = monthOptions.indexOf(selectedMonth) + 1
  // 年份取值来源为年份下拉（number|string），入参宽收 unknown 保运行时透传
  const year = (selectedYear != '' ? selectedYear : prevYear) as number | string
  return { year, month }
}

/**
 * b-table defaultSortCompare 数值感知排序的等价比较（bootstrap-vue 1.0.2）：
 * 数字按数值比较，其余按 localeCompare(numeric: true)（字符串数字同为数值序）。
 * 旧实现的 Date 分支在绩效数据（数字/字符串数字）中不可达，未复刻。
 */
export function bTableSortCompare(
  rowA: Record<string, unknown>,
  rowB: Record<string, unknown>,
  key: string
): number {
  const aa = rowA[key] ?? null
  const bb = rowB[key] ?? null
  if (typeof aa === 'number' && typeof bb === 'number') {
    return aa < bb ? -1 : aa > bb ? 1 : 0
  }
  return stringifySortValue(aa).localeCompare(stringifySortValue(bb), undefined, { numeric: true })
}

function stringifySortValue(value: unknown): string {
  if (value == null) return ''
  return String(value)
}
