/**
 * 下属绩效管理页（Result）图表 option 装配（T-0037 subordinate 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 月度柱状图：charts/BarChart.vue:46-114（yAxis min0 max120 interval5、markLine「平均分」、
 *   tooltip 按 dataIndex 反查行数据、柱顶 label、saveAsImage、showBackground）
 * - 年度折线图：charts/LineChart.vue:40-104（yAxis min60 interval5、xAxis 中文月份箭头轴、
 *   axisLabel「{value} 分」、无 tooltip（旧整段注释，保持无 tooltip）、color 色盘）
 * 色值一律经令牌：柱色/线色由调用方传入 readChartPalette() 结果映射（subordinateResultPure），
 * 柱背景条运行时读取 --line 令牌（替代旧 rgba(220,220,220,0.8) 硬编码）。
 * 图表刷新旧用 :key 递增重建，本实现由 draw 动作更新的快照状态驱动 option 经 OaChart
 * notMerge setOption 等价更新（陈旧性一致，见核对表差异说明 4）。
 */
import type { EChartsOption } from 'echarts'
import type { AnnualPerformanceItem } from '@/api/performance-v1'
import {
  SEMANTIC_PALETTE_INDEX,
  looseGte,
  looseLt,
  type AnnualTableRow,
  type DisplayScalarValue,
  type MonthStats,
  type MonthlyItem,
  type ScoreInputValue
} from './subordinateResultPure'

/** 年度折线图标签配置 */
export interface AnnualLineSeriesLabel {
  show: boolean
  position?: 'bottom' | 'top' | 'left' | 'right' | 'inside'
  fontSize?: number
  color?: string
}

/** 年度折线图末端标签配置 */
export interface AnnualLineSeriesEndLabel {
  show: boolean
  color?: string
  formatter?: (params: { seriesName: string | number | null | undefined }) => string
}

/** 年度折线序列项（echarts line series 形状，旧 :718-742） */
export interface AnnualLineSeries {
  type: 'line'
  data: Array<number | string | null>
  name: string
  label: AnnualLineSeriesLabel
  endLabel: AnnualLineSeriesEndLabel
  lineStyle: { color?: string }
}

/** 按下标循环取色盘色（空色盘返回 undefined，echarts 回退内置默认色） */
export function paletteColorAt(palette: string[], index: number): string | undefined {
  if (palette.length === 0) return undefined
  return palette[index % palette.length]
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
  const monthlyScoresWithoutFirst = [
    ...(item.monthlyScores as Array<number | string | null>)
  ].slice(1)
  const color = paletteColorAt(palette, staffPerformanceIndex)
  return {
    type: 'line',
    data: monthlyScoresWithoutFirst,
    name: `${item.orgName}_${item.stationName}-${item.staffName}`,
    label: { show: false, position: 'bottom', fontSize: 20, color },
    endLabel: {
      show: false,
      color,
      formatter: (params: { seriesName: string | number | null | undefined }) =>
        `${params.seriesName}`
    },
    lineStyle: { color }
  }
}

/**
 * 主题切换时按新令牌色盘重着色年度折线序列（保持原员工序号与 label/endLabel 显示态不变）
 */
export function recolorAnnualLineSeries(
  series: AnnualLineSeries[],
  palette: string[]
): AnnualLineSeries[] {
  return series.map((item, index) => {
    const color = paletteColorAt(palette, index)
    return {
      ...item,
      label: { ...item.label, color },
      endLabel: { ...item.endLabel, color },
      lineStyle: { ...item.lineStyle, color }
    }
  })
}

/**
 * 年度图例过滤（旧 :750-773 setShowAnnualDrawSeries）：按勾选行取 annualDrawSeries[index]
 * 并按开关设置 label/endLabel show。
 */
export function selectAnnualDrawSeries(
  annualList: AnnualTableRow[],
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
  value: ScoreInputValue
  itemStyle: { color?: string }
}

/** 柱状图数据（x 轴 staffName 列表 + 柱集合，旧 :809-817 generateChartData） */
export interface MonthlyBarData {
  xAxisData: Array<string | null | undefined>
  seriesData: MonthlyBarDatum[]
}

/** 柱色语义策略（旧 :798-803 getColorStrategy：严格 === 判 max/min，再 >=avg 分琥珀/紫） */
export function resolveScoreColor(
  allScoreTotal: ScoreInputValue,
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

/** 严格 HTML 转义（String 化后转义，null → 'null'，与旧模板字符串插值显示一致；仅防注入） */
function escapeHtmlStrict(value: DisplayScalarValue): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 运行时读取设计令牌实际值（canvas 无法引用 CSS 变量；无窗口环境返回 undefined） */
function readCssToken(tokenName: string): string | undefined {
  if (typeof window === 'undefined' || typeof document === 'undefined') return undefined
  const value = window.getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim()
  return value || undefined
}

export interface MonthlyBarOptionInput {
  xAxisData: Array<string | null | undefined>
  seriesData: MonthlyBarDatum[]
  /** markLine 标签文案「平均分」+ avgScore（旧 BarChart.vue:107-109） */
  avgScore: ScoreInputValue
  /**
   * tooltip 按 dataIndex 反查行数据（旧 BarChart.vue:56-71 活引用 this.dataList=monthlyList，
   * 受明细过滤影响——旧行为错位/越界时 hover 抛 TypeError 不显示 tooltip；新实现返回空串、
   * 经 echarts TooltipHTMLContent.show 的 innerHTML 判空同样不显示，可观察等价）。
   */
  getTooltipRow: (index: number) => MonthlyItem | undefined
}

/** 月度柱状图 option（旧 BarChart.vue:46-114 逐项对应；字段值经转义拼接，文案逐字保留） */
export function buildMonthlyBarOption(input: MonthlyBarOptionInput): EChartsOption {
  return {
    title: {
      left: '2%',
      top: '1%',
      text: '员工月度绩效成绩图'
    },
    tooltip: {
      show: true,
      formatter: (params) => {
        // ECharts tooltip formatter 入参类型为单项或数组联合（单 series 实传单对象），
        // 取首项 dataIndex 与旧 BarChart.vue 直取 params.dataIndex 等价
        const first = Array.isArray(params) ? params[0] : params
        const index = first.dataIndex
        const obj = input.getTooltipRow(index)
        // 行缺失（monthlyList 受明细过滤后下标越界）：旧抛 TypeError 不显示，空串同样不显示
        if (!obj) return ''
        const rows: Array<[string, DisplayScalarValue]> = [
          ['部门', obj.orgName],
          ['姓名', obj.staffName],
          ['岗位', obj.stationName],
          ['KPI分数', obj.kpiScoreTotal],
          ['CPI分数', obj.cpiScoreTotal],
          ['其他分数', obj.otherScoreTotal],
          ['总分', obj.allScoreTotal],
          ['考核等级', obj.scoreLevel],
          ['考核系数', obj.evaluationCoefficient]
        ]
        // 旧模板串为多行 HTML（\n 折叠为一个空格），逐行 join('\n') 保持渲染形态一致
        return rows.map(([label, value]) => `${label}: ${escapeHtmlStrict(value)}<br/>`).join('\n')
      }
    },
    toolbox: {
      feature: {
        saveAsImage: {} // 保存为图片（旧 :74-78）
      }
    },
    xAxis: {
      data: input.xAxisData as string[]
    },
    yAxis: {
      name: '分数',
      type: 'value',
      min: 0,
      max: 120,
      interval: 5
    },
    series: [
      {
        type: 'bar',
        data: input.seriesData as Array<{ value: number | string; itemStyle?: { color?: string } }>,
        label: {
          show: true,
          position: 'top',
          fontSize: 20
        },
        showBackground: true,
        // 旧 rgba(220,220,220,0.8) 硬编码 → --line 令牌运行时读取（D18）
        backgroundStyle: {
          color: readCssToken('--line')
        },
        markLine: {
          data: [
            {
              type: 'average',
              label: { formatter: '平均分' + input.avgScore }
            }
          ]
        }
      }
    ]
  }
}

export interface AnnualLineOptionInput {
  monthOptions: string[]
  drawSeries: AnnualLineSeries[]
  /** option.color 色盘（旧 LineChart.vue:102 color: this.colors；新为令牌色盘循环） */
  colors: string[]
}

/** 年度折线图 option（旧 LineChart.vue:40-104；无 tooltip 保持旧行为；label.textStyle 改 echarts5 等价写法） */
export function buildAnnualLineOption(input: AnnualLineOptionInput): EChartsOption {
  return {
    title: {
      left: '2%',
      top: '1%',
      text: '员工绩效年度走势图'
    },
    // 旧 tooltip 整段被注释（:47-57），保持无 tooltip
    xAxis: {
      name: '月份',
      nameTextStyle: {
        fontWeight: 'lighter',
        fontSize: 16
      },
      data: input.monthOptions,
      axisLine: {
        show: true,
        symbol: ['none', 'arrow']
      }
    },
    yAxis: {
      name: '分数',
      nameTextStyle: {
        fontWeight: 'lighter',
        fontSize: 16
      },
      type: 'value',
      min: 60,
      interval: 5,
      minorTick: {
        show: true
      },
      axisLabel: {
        show: true,
        formatter: '{value} 分'
      },
      axisLine: {
        show: true,
        symbol: ['none', 'arrow']
      },
      // 旧 yAxis.animationEasing: 'quarticInOut' 原样保留（错位配置为已登记旧问题）
      animationEasing: 'quarticInOut'
    },
    toolbox: {
      feature: {
        saveAsImage: {}
      }
    },
    series: input.drawSeries as NonNullable<EChartsOption['series']>,
    color: input.colors
  }
}
