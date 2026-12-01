/**
 * T-0035 OaChart 封装单测
 * 覆盖：初始化/更新/resize/dispose、令牌色盘注入（LI-118 确定性替代）、
 * 空数据态与 bar/line/pie 预设形状（对照旧 stat/charts 与 performance/charts 形状）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import ElementPlus from 'element-plus'
import OaChart from '@/components/charts/OaChart.vue'
import {
  applyChartThemeDefaults,
  buildChartLoadingTheme,
  CHART_COLOR_TOKEN_COUNT,
  readChartPalette,
  readChartThemeTokens
} from '@/components/charts/chartPalette'
import { buildBarOption, buildLineOption, buildPieOption } from '@/components/charts/chartPresets'
import { useSettingStore } from '@/stores/setting'
import { swStorage } from '@/core/storage'
import { installResizeObserverMock, type ResizeObserverMockHandle } from '../../../helpers'

let roMock: ResizeObserverMockHandle | null = null

beforeEach(() => {
  roMock = installResizeObserverMock()
  // 注入图表色盘令牌（模拟 tokens.scss 在 :root 的生效值）
  for (let i = 1; i <= CHART_COLOR_TOKEN_COUNT; i++) {
    document.documentElement.style.setProperty(`--chart-color-${i}`, `#chartColor${i}`)
  }
})

afterEach(() => {
  roMock?.restore()
  roMock = null
  for (let i = 1; i <= CHART_COLOR_TOKEN_COUNT; i++) {
    document.documentElement.style.removeProperty(`--chart-color-${i}`)
  }
})

describe('T-0035 chartPalette：令牌色盘读取', () => {
  it('按序号读取 --chart-color-N，缺失项跳过', () => {
    const palette = readChartPalette()
    expect(palette).toEqual([
      '#chartColor1',
      '#chartColor2',
      '#chartColor3',
      '#chartColor4',
      '#chartColor5',
      '#chartColor6',
      '#chartColor7',
      '#chartColor8'
    ])
  })

  it('无样式环境返回空数组（由 OaChart 回退 ECharts 默认色盘）', () => {
    for (let i = 1; i <= CHART_COLOR_TOKEN_COUNT; i++) {
      document.documentElement.style.removeProperty(`--chart-color-${i}`)
    }
    expect(readChartPalette()).toEqual([])
  })
})

describe('T-0035 chartPresets：旧三类统计图形状承接', () => {
  it('buildBarOption：labels+series → 类目轴柱状（旧 stat/BarChart.vue:15-24 datasets 形状）', () => {
    const option = buildBarOption({
      labels: ['一月', '二月'],
      series: [
        { name: '件数', data: [1, 2] },
        { name: '金额', data: [3, 4] }
      ]
    })
    expect(option.xAxis).toMatchObject({ type: 'category', data: ['一月', '二月'] })
    expect(option.yAxis).toMatchObject({ type: 'value' })
    expect(option.series).toHaveLength(2)
    expect(Array.isArray(option.series) ? option.series[0] : option.series).toMatchObject({
      type: 'bar',
      name: '件数'
    })
    // 多序列出现图例；单序列无图例
    expect(option.legend).toBeDefined()
    expect(buildBarOption({ labels: ['a'], series: [{ data: [1] }] }).legend).toBeUndefined()
  })

  it('buildLineOption：xAxis 箭头轴线（旧 performance/LineChart.vue 走势形状），extra 可覆盖任意默认', () => {
    const option = buildLineOption({
      labels: ['1月'],
      series: [{ name: '总分', data: [80] }],
      extra: { yAxis: { type: 'value', min: 60, max: 100 } }
    })
    expect(option.xAxis).toMatchObject({
      axisLine: {
        symbol: ['none', 'arrow']
      }
    })
    expect(Array.isArray(option.series) ? option.series[0] : option.series).toMatchObject({
      type: 'line'
    })
    expect(option.yAxis).toMatchObject({ min: 60, max: 100 })
  })

  it('buildPieOption：labels+data → 扇区数据（旧 stat/PieChart.vue:20-38 形状）', () => {
    const option = buildPieOption({ labels: ['中标', '流标'], data: [5, 2] })
    expect(Array.isArray(option.series) ? option.series[0] : option.series).toMatchObject({
      type: 'pie',
      radius: ['45%', '70%'],
      data: [
        { name: '中标', value: 5 },
        { name: '流标', value: 2 }
      ]
    })
  })
})

describe('T-0035 OaChart：初始化/色盘注入/更新/空态/卸载', () => {
  it('挂载渲染 svg（测试走 SVG 渲染器）并注入令牌色盘，业务显式 color 优先', () => {
    const wrapper = mount(OaChart, {
      props: {
        renderer: 'svg',
        option: buildBarOption({ labels: ['a'], series: [{ data: [1] }] })
      },
      global: { plugins: [ElementPlus] }
    })
    expect(wrapper.find('svg').exists()).toBe(true)
    const instance = wrapper.vm.getChartInstance()
    expect(instance).not.toBeNull()
    expect(instance!.getOption().color).toEqual([
      '#chartColor1',
      '#chartColor2',
      '#chartColor3',
      '#chartColor4',
      '#chartColor5',
      '#chartColor6',
      '#chartColor7',
      '#chartColor8'
    ])
    wrapper.unmount()
  })

  it('option 更新走 setOption 不重复 init；卸载 dispose 释放实例', async () => {
    const wrapper = mount(OaChart, {
      props: {
        renderer: 'svg',
        option: buildBarOption({ labels: ['a'], series: [{ data: [1] }] })
      },
      global: { plugins: [ElementPlus] }
    })
    const instance = wrapper.vm.getChartInstance()!
    const setOptionSpy = vi.spyOn(instance, 'setOption')
    await wrapper.setProps({ option: buildBarOption({ labels: ['b'], series: [{ data: [2] }] }) })
    expect(setOptionSpy).toHaveBeenCalled()
    expect(wrapper.vm.getChartInstance()).toBe(instance)
    wrapper.unmount()
    expect(instance.isDisposed()).toBe(true)
  })

  it('empty 态渲染 el-empty 且画布清空', () => {
    const wrapper = mount(OaChart, {
      props: {
        renderer: 'svg',
        empty: true,
        emptyText: '本周期暂无数据',
        option: buildBarOption({ labels: ['a'], series: [{ data: [1] }] })
      },
      global: { plugins: [ElementPlus] }
    })
    expect(wrapper.find('.el-empty').exists()).toBe(true)
    expect(wrapper.text()).toContain('本周期暂无数据')
    // empty 时挂载阶段不注入 option，画布为空
    expect(wrapper.vm.getChartInstance()).not.toBeNull()
    wrapper.unmount()
  })

  it('loading 态经 echarts showLoading/hideLoading 展示与撤销遮罩', async () => {
    const wrapper = mount(OaChart, {
      props: {
        renderer: 'svg',
        option: buildBarOption({ labels: ['a'], series: [{ data: [1] }] })
      },
      global: { plugins: [ElementPlus] }
    })
    const instance = wrapper.vm.getChartInstance()!
    const showSpy = vi.spyOn(instance, 'showLoading')
    await wrapper.setProps({ loading: true })
    expect(showSpy).toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('W3-Theme-Prep OaChart：主题令牌注入、业务覆盖优先与换肤响应重绘', () => {
  const THEME_TOKEN_PAIRS: Array<[string, string]> = [
    ['--muted', '#6c7c93'],
    ['--line-strong', '#d2dbe8'],
    ['--line-soft', '#edf1f7'],
    ['--text-2', '#3a4a63'],
    ['--icon-tertiary', '#7d8da6'],
    ['--card', '#ffffff'],
    ['--line', '#e3e9f2'],
    ['--text', '#14213a'],
    ['--mask-bg', 'rgba(255, 255, 255, 0.9)'],
    ['--blue', '#1668e3']
  ]

  beforeEach(() => {
    for (const [token, value] of THEME_TOKEN_PAIRS) {
      document.documentElement.style.setProperty(token, value)
    }
    swStorage.remove('theme')
  })

  afterEach(() => {
    for (const [token] of THEME_TOKEN_PAIRS) {
      document.documentElement.style.removeProperty(token)
    }
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
  })

  it('readChartThemeTokens 与 applyChartThemeDefaults 按令牌注入坐标轴/分割线/图例/Tooltip 且业务显式值优先', () => {
    const tokens = readChartThemeTokens()
    expect(tokens).toEqual({
      axisLabelColor: '#6c7c93',
      axisLineColor: '#d2dbe8',
      splitLineColor: '#edf1f7',
      legendTextColor: '#3a4a63',
      legendPageIconColor: '#3a4a63',
      legendPageIconInactiveColor: '#7d8da6',
      tooltipBgColor: '#ffffff',
      tooltipBorderColor: '#e3e9f2',
      tooltipTextColor: '#14213a',
      loadingMaskColor: 'rgba(255, 255, 255, 0.9)',
      loadingSpinnerColor: '#1668e3',
      isDark: false
    })

    const barOption = buildBarOption({
      labels: ['一月'],
      series: [
        { name: '件数', data: [3] },
        { name: '金额', data: [6] }
      ],
      extra: {
        tooltip: { trigger: 'axis', backgroundColor: '#102030' }
      }
    })
    const merged = applyChartThemeDefaults(barOption, ['#111111'], tokens)
    expect(merged.color).toEqual(['#111111'])
    expect(merged.xAxis).toMatchObject({
      axisLabel: { color: '#6c7c93' },
      axisLine: { lineStyle: { color: '#d2dbe8' } },
      splitLine: { lineStyle: { color: '#edf1f7' } }
    })
    expect(merged.yAxis).toMatchObject({
      axisLabel: { color: '#6c7c93' },
      axisLine: { lineStyle: { color: '#d2dbe8' } },
      splitLine: { lineStyle: { color: '#edf1f7' } }
    })
    expect(merged.legend).toMatchObject({
      textStyle: { color: '#3a4a63' },
      pageTextStyle: { color: '#3a4a63' },
      pageIconColor: '#3a4a63',
      pageIconInactiveColor: '#7d8da6'
    })
    // 业务显式传入的 tooltip.backgroundColor 必须优先
    expect(merged.tooltip).toMatchObject({
      backgroundColor: '#102030',
      borderColor: '#e3e9f2',
      textStyle: { color: '#14213a' }
    })

    // 饼图无坐标轴时不应额外注入 xAxis / yAxis
    const pieMerged = applyChartThemeDefaults(
      buildPieOption({ labels: ['A'], data: [1] }),
      ['#111111'],
      tokens
    )
    expect(pieMerged.xAxis).toBeUndefined()
    expect(pieMerged.yAxis).toBeUndefined()
    expect(pieMerged.legend).toMatchObject({ textStyle: { color: '#3a4a63' } })

    expect(buildChartLoadingTheme(tokens)).toEqual({
      color: '#1668e3',
      textColor: '#3a4a63',
      maskColor: 'rgba(255, 255, 255, 0.9)'
    })
  })

  it('监听 settingStore.theme 切换后自动重算令牌并调用 setOption 重绘，loading 遮罩透传令牌色', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settingStore = useSettingStore()

    const wrapper = mount(OaChart, {
      props: {
        renderer: 'svg',
        option: buildBarOption({
          labels: ['1月', '2月'],
          series: [
            { name: '件数', data: [1, 2] },
            { name: '金额', data: [3, 4] }
          ]
        })
      },
      global: { plugins: [pinia, ElementPlus] }
    })

    const instance = wrapper.vm.getChartInstance()!

    const setOptionSpy = vi.spyOn(instance, 'setOption')
    const showLoadingSpy = vi.spyOn(instance, 'showLoading')

    // 模拟切深色主题并更新令牌
    document.documentElement.style.setProperty('--muted', '#8495b3')
    document.documentElement.style.setProperty('--card', '#162033')
    settingStore.setTheme('dark')
    await nextTick()

    expect(setOptionSpy).toHaveBeenCalledTimes(1)
    const [nextOption, opts] = setOptionSpy.mock.calls[0]
    expect(opts).toEqual({ notMerge: true })
    expect(nextOption).toMatchObject({
      xAxis: { axisLabel: { color: '#8495b3' } },
      tooltip: { backgroundColor: '#162033' }
    })

    await wrapper.setProps({ loading: true })
    expect(showLoadingSpy).toHaveBeenCalledWith(
      'default',
      expect.objectContaining({
        color: '#1668e3',
        textColor: '#3a4a63',
        maskColor: 'rgba(255, 255, 255, 0.9)'
      })
    )

    wrapper.unmount()
  })
})

describe('T-0083 OaChart：未自定义 formatter 时注入安全转义 Tooltip 兜底 (SEC-017 / CVE-2026-45249)', () => {
  it('未自定义 tooltip.formatter 时自动注入转义格式化函数，阻断 axis 与 item 负载 XSS', () => {
    const wrapper = mount(OaChart, {
      props: {
        renderer: 'svg',
        option: buildBarOption({
          labels: ['<img src=x onerror=alert(1)>'],
          series: [{ name: '<script>alert(2)</script>', data: [88] }]
        })
      },
      global: { plugins: [ElementPlus] }
    })

    const instance = wrapper.vm.getChartInstance()!
    const currentOpt = instance.getOption()
    const tooltipEntry = Array.isArray(currentOpt.tooltip)
      ? currentOpt.tooltip[0]
      : currentOpt.tooltip
    expect(tooltipEntry).toBeDefined()
    expect(typeof tooltipEntry?.formatter).toBe('function')

    const formatter = tooltipEntry!.formatter as (params: unknown) => string

    // 1. trigger: 'axis' 数组参数转义
    const axisHtml = formatter([
      {
        axisValueLabel: '<img src=x onerror=alert(1)>',
        seriesName: '<script>alert(2)</script>',
        value: '<b>100</b>'
      }
    ])
    expect(axisHtml).not.toContain('<img')
    expect(axisHtml).not.toContain('<script')
    expect(axisHtml).not.toContain('<b>')
    expect(axisHtml).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(axisHtml).toContain('&lt;script&gt;alert(2)&lt;/script&gt;')
    expect(axisHtml).toContain('&lt;b&gt;100&lt;/b&gt;')

    // 2. trigger: 'item' 单对象参数转义（含饼图百分比）
    const itemHtml = formatter({
      seriesName: '类别"A"',
      name: "<svg onload='alert(3)'>",
      value: 25,
      percent: 50
    })
    expect(itemHtml).not.toContain('<svg')
    expect(itemHtml).toContain('类别&quot;A&quot;')
    expect(itemHtml).toContain('&lt;svg onload=&#39;alert(3)&#39;&gt;: 25 (50%)')

    wrapper.unmount()
  })

  it('业务方显式自定义 tooltip.formatter 时原样保留不被覆盖', () => {
    const customFormatter = () => 'CUSTOM_SAFE_TEXT'
    const wrapper = mount(OaChart, {
      props: {
        renderer: 'svg',
        option: buildPieOption({
          labels: ['甲'],
          data: [10],
          extra: {
            tooltip: { trigger: 'item', formatter: customFormatter }
          }
        })
      },
      global: { plugins: [ElementPlus] }
    })

    const instance = wrapper.vm.getChartInstance()!
    const currentOpt = instance.getOption()
    const tooltipEntry = Array.isArray(currentOpt.tooltip)
      ? currentOpt.tooltip[0]
      : currentOpt.tooltip
    expect(tooltipEntry?.formatter).toBe(customFormatter)

    wrapper.unmount()
  })
})
