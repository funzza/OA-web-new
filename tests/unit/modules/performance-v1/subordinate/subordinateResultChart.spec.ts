/**
 * T-0037 subordinate 组 —— Result 页图表 option 装配单元测试
 * 覆盖：月度柱状图 option（yAxis min0 max120 interval5、markLine「平均分」、tooltip 按
 * dataIndex 反查与转义、行缺失空串）、年度折线图 option（min60、中文月份箭头轴、
 * 「{value} 分」、无 tooltip、色盘透传）。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - charts/BarChart.vue:46-114、charts/LineChart.vue:40-104
 * 依赖说明：无真实后端（D19）；不挂载 echarts 实例，仅断言 option 形状。
 */

import { describe, expect, it } from 'vitest'
import {
  buildAnnualLineOption,
  buildMonthlyBarOption,
  type MonthlyBarOptionInput
} from '@/modules/performance-v1/composables/subordinateResultChart'
import {
  buildAnnualLineSeries,
  type MonthlyBarDatum
} from '@/modules/performance-v1/composables/subordinateResultPure'
import { MONTH_OPTIONS } from '@/modules/performance-v1/composables/subordinateResultPure'

const PALETTE = ['#c1', '#c2', '#c3', '#c4', '#c5', '#c6', '#c7', '#c8']

function barInput(row: Record<string, unknown> | undefined): MonthlyBarOptionInput {
  const seriesData: MonthlyBarDatum[] = [
    { value: 90, itemStyle: { color: PALETTE[1] } },
    { value: 70, itemStyle: { color: PALETTE[3] } }
  ]
  return {
    xAxisData: ['张三', '李四'],
    seriesData,
    avgScore: 80,
    getTooltipRow: () => row
  }
}

describe('buildMonthlyBarOption：月度柱状图 option（旧 BarChart.vue:46-114）', () => {
  it('标题、yAxis min0 max120 interval5、柱顶 label 与背景条、saveAsImage、markLine 平均分', () => {
    const option = buildMonthlyBarOption(barInput({ staffName: '张三' }))
    expect(option.title).toMatchObject({ left: '2%', top: '1%', text: '员工月度绩效成绩图' })

    const yAxis = option.yAxis as { name: string; min: number; max: number; interval: number }
    expect(yAxis).toMatchObject({ name: '分数', type: 'value', min: 0, max: 120, interval: 5 })

    const series = option.series as Array<{
      type: string
      label: { show: boolean; position: string; fontSize: number }
      showBackground: boolean
      markLine: { data: Array<{ type: string; label: { formatter: string } }> }
    }>
    expect(series).toHaveLength(1)
    expect(series[0].type).toBe('bar')
    expect(series[0].label).toMatchObject({ show: true, position: 'top', fontSize: 20 })
    expect(series[0].showBackground).toBe(true)
    // markLine label 文案「平均分」+ avgScore（旧 :107-109）
    expect(series[0].markLine.data[0]).toMatchObject({ type: 'average' })
    expect(series[0].markLine.data[0].label.formatter).toBe('平均分80')

    expect(option.toolbox).toBeDefined()
    expect(option.xAxis).toMatchObject({ data: ['张三', '李四'] })
  })

  it('tooltip 按 dataIndex 反查行数据，字段文案与旧一致且经转义', () => {
    const row = {
      orgName: '工程部',
      staffName: '张三',
      stationName: '监理',
      kpiScoreTotal: 50,
      cpiScoreTotal: 30,
      otherScoreTotal: 10,
      allScoreTotal: 90,
      scoreLevel: '优秀',
      evaluationCoefficient: '1.2'
    }
    const option = buildMonthlyBarOption(barInput(row))
    const tooltip = option.tooltip as {
      show: boolean
      formatter: (params: { dataIndex: number }) => string
    }
    expect(tooltip.show).toBe(true)
    const html = tooltip.formatter({ dataIndex: 0 })
    expect(html).toContain('部门: 工程部')
    expect(html).toContain('姓名: 张三')
    expect(html).toContain('岗位: 监理')
    expect(html).toContain('KPI分数: 50')
    expect(html).toContain('CPI分数: 30')
    expect(html).toContain('其他分数: 10')
    expect(html).toContain('总分: 90')
    expect(html).toContain('考核等级: 优秀')
    expect(html).toContain('考核系数: 1.2')
  })

  it('含 HTML 特殊字符的值被转义（不注入标签）', () => {
    const row = { orgName: '<b>部</b>', staffName: '张三' }
    const option = buildMonthlyBarOption(barInput(row))
    const tooltip = option.tooltip as { formatter: (params: { dataIndex: number }) => string }
    const html = tooltip.formatter({ dataIndex: 0 })
    expect(html).toContain('&lt;b&gt;部&lt;/b&gt;')
    expect(html).not.toContain('<b>部</b>')
  })

  it('行缺失（下标越界）返回空串：echarts innerHTML 判空隐藏 tooltip（旧抛错不显示等价）', () => {
    const option = buildMonthlyBarOption(barInput(undefined))
    const tooltip = option.tooltip as { formatter: (params: { dataIndex: number }) => string }
    expect(tooltip.formatter({ dataIndex: 5 })).toBe('')
  })
})

describe('buildAnnualLineOption：年度折线图 option（旧 LineChart.vue:40-104）', () => {
  const drawSeries = [
    buildAnnualLineSeries(
      { staffName: '张三', orgName: '工程部', stationName: '监理', monthlyScores: [0, 90, 85] },
      0,
      PALETTE
    )
  ]
  const option = buildAnnualLineOption({ monthOptions: MONTH_OPTIONS, drawSeries, colors: PALETTE })

  it('标题与中文月份箭头 x 轴', () => {
    expect(option.title).toMatchObject({ text: '员工绩效年度走势图' })
    const xAxis = option.xAxis as {
      name: string
      data: string[]
      axisLine: { show: boolean; symbol: string[] }
    }
    expect(xAxis.name).toBe('月份')
    expect(xAxis.data).toEqual(MONTH_OPTIONS)
    expect(xAxis.axisLine).toMatchObject({ show: true, symbol: ['none', 'arrow'] })
  })

  it('yAxis min60 interval5、minorTick、「{value} 分」、箭头轴、错位 animationEasing 原样保留', () => {
    const yAxis = option.yAxis as {
      name: string
      min: number
      interval: number
      minorTick: { show: boolean }
      axisLabel: { formatter: string }
      axisLine: { symbol: string[] }
      animationEasing: string
    }
    expect(yAxis).toMatchObject({
      name: '分数',
      type: 'value',
      min: 60,
      interval: 5,
      minorTick: { show: true },
      axisLabel: { formatter: '{value} 分' },
      axisLine: { symbol: ['none', 'arrow'] },
      animationEasing: 'quarticInOut'
    })
  })

  it('无 tooltip（旧行为整段注释，保持无 tooltip）、series/color 透传', () => {
    expect(option.tooltip).toBeUndefined()
    expect(option.series).toEqual(drawSeries as never)
    expect(option.color).toEqual(PALETTE)
    expect(option.toolbox).toBeDefined()
  })
})
