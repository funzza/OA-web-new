/**
 * DEF-P3-006：OaChart 饼图外部标注令牌化单测
 * - 仅暗色主题（tokens.isDark === true）注入 label 文字色与关闭描边；
 * - 浅色主题（isDark: false / 未传）原封不动，保留 ECharts 原生扇区继承色。
 */
import { afterEach, describe, expect, it } from 'vitest'
import type { EChartsOption } from 'echarts'
import {
  applyChartThemeDefaults,
  readChartThemeTokens,
  type ChartThemeTokens
} from '@/components/charts/chartPalette'

const baseTokens: ChartThemeTokens = {
  axisLabelColor: 'axis-label',
  axisLineColor: 'axis-line',
  splitLineColor: 'split-line',
  legendTextColor: 'legend-text',
  tooltipBgColor: 'card-bg',
  tooltipBorderColor: 'card-border',
  tooltipTextColor: 'base-text',
  loadingMaskColor: 'mask',
  loadingSpinnerColor: 'spinner'
}
const darkTokens: ChartThemeTokens = { ...baseTokens, isDark: true }
const lightTokens: ChartThemeTokens = { ...baseTokens, isDark: false }

function firstSeries(option: EChartsOption) {
  return Array.isArray(option.series) ? option.series[0] : option.series
}

function firstSeriesLabel(option: EChartsOption): unknown {
  const series = firstSeries(option)
  return series && 'label' in series ? series.label : undefined
}

afterEach(() => {
  delete document.documentElement.dataset.theme
})

describe('applyChartThemeDefaults 饼图标签：浅色主题保持 ECharts 原生继承色', () => {
  it.each([
    ['isDark: false', lightTokens],
    ['未传 isDark', baseTokens]
  ])('%s：pie 系列不注入 label，series 原样返回', (_name, tokens) => {
    const input: EChartsOption = {
      series: [{ type: 'pie', data: [{ name: 'A', value: 1 }] }]
    }
    const merged = applyChartThemeDefaults(input, [], tokens)
    expect(firstSeriesLabel(merged)).toBeUndefined()
    expect(firstSeries(merged)).toBe(firstSeries(input))
  })

  it('浅色主题下业务显式 label 原样保留，不被追加描边字段', () => {
    const merged = applyChartThemeDefaults(
      { series: [{ type: 'pie', label: { color: 'biz' }, data: [] }] },
      [],
      lightTokens
    )
    expect(firstSeriesLabel(merged)).toEqual({ color: 'biz' })
  })
})

describe('applyChartThemeDefaults 饼图标签：暗色主题注入令牌色并关闭描边', () => {
  it('pie 系列默认注入图例文字色、卡片底描边色与 0 描边宽度', () => {
    const merged = applyChartThemeDefaults(
      { series: [{ type: 'pie', data: [{ name: 'A', value: 1 }] }] },
      [],
      darkTokens
    )
    expect(firstSeriesLabel(merged)).toEqual({
      color: 'legend-text',
      textBorderColor: 'card-bg',
      textBorderWidth: 0
    })
  })

  it('业务显式 label 配置优先，且不修改入参', () => {
    const input: EChartsOption = {
      series: [{ type: 'pie', label: { color: 'biz', textBorderWidth: 2 }, data: [] }]
    }
    const merged = applyChartThemeDefaults(input, [], darkTokens)
    expect(firstSeriesLabel(merged)).toEqual({
      color: 'biz',
      textBorderColor: 'card-bg',
      textBorderWidth: 2
    })
    expect(firstSeriesLabel(input)).toEqual({ color: 'biz', textBorderWidth: 2 })
  })

  it('非 pie 系列保持原样；空令牌时仅关闭描边宽度', () => {
    const bar = applyChartThemeDefaults({ series: { type: 'bar', data: [1] } }, [], darkTokens)
    expect(firstSeriesLabel(bar)).toBeUndefined()
    const empty = applyChartThemeDefaults({ series: [{ type: 'pie', data: [] }] }, [], {
      ...darkTokens,
      legendTextColor: '',
      tooltipBgColor: ''
    })
    expect(firstSeriesLabel(empty)).toEqual({ textBorderWidth: 0 })
  })
})

describe('readChartThemeTokens isDark 标识', () => {
  it.each(['dark', 'obsidian-blue', 'obsidian-copper'])(
    'html[data-theme="%s"] 返回 isDark: true',
    (themeId) => {
      document.documentElement.dataset.theme = themeId
      expect(readChartThemeTokens().isDark).toBe(true)
    }
  )

  it.each(['xuanzhi-blue', 'ivory-blue', 'xuanzhi-copper', 'chengkong'])(
    '浅色主题 html[data-theme="%s"] 返回 isDark: false',
    (themeId) => {
      document.documentElement.dataset.theme = themeId
      expect(readChartThemeTokens().isDark).toBe(false)
    }
  )

  it('未设置主题时返回 isDark: false', () => {
    delete document.documentElement.dataset.theme
    expect(readChartThemeTokens().isDark).toBe(false)
  })
})
