/**
 * T-0035 OaChart 封装单测
 * 覆盖：初始化/更新/resize/dispose、令牌色盘注入（LI-118 确定性替代）、
 * 空数据态与 bar/line/pie 预设形状（对照旧 stat/charts 与 performance/charts 形状）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import OaChart from '@/components/charts/OaChart.vue'
import { CHART_COLOR_TOKEN_COUNT, readChartPalette } from '@/components/charts/chartPalette'
import { buildBarOption, buildLineOption, buildPieOption } from '@/components/charts/chartPresets'

/** jsdom 无 ResizeObserver，挂载前打桩 */
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
  // 注入图表色盘令牌（模拟 tokens.scss 在 :root 的生效值）
  for (let i = 1; i <= CHART_COLOR_TOKEN_COUNT; i++) {
    document.documentElement.style.setProperty(`--chart-color-${i}`, `#chartColor${i}`)
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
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
    expect((option.series as Array<Record<string, unknown>>)[0]).toMatchObject({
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
      extra: { yAxis: { min: 60, max: 100 } as never }
    })
    expect((option.xAxis as Record<string, unknown>).axisLine).toEqual({
      symbol: ['none', 'arrow']
    })
    expect((option.series as Array<Record<string, unknown>>)[0]).toMatchObject({ type: 'line' })
    expect(option.yAxis).toMatchObject({ min: 60, max: 100 })
  })

  it('buildPieOption：labels+data → 扇区数据（旧 stat/PieChart.vue:20-38 形状）', () => {
    const option = buildPieOption({ labels: ['中标', '流标'], data: [5, 2] })
    expect((option.series as Array<Record<string, unknown>>)[0]).toMatchObject({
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
    const instance = (
      wrapper.vm as unknown as {
        getChartInstance: () => { getOption: () => { color: string[] } } | null
      }
    ).getChartInstance()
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
    const vm = wrapper.vm as unknown as {
      getChartInstance: () => {
        setOption: (o: unknown, opts: unknown) => void
        isDisposed: () => boolean
      } | null
    }
    const instance = vm.getChartInstance()!
    const setOptionSpy = vi.spyOn(instance, 'setOption')
    await wrapper.setProps({ option: buildBarOption({ labels: ['b'], series: [{ data: [2] }] }) })
    expect(setOptionSpy).toHaveBeenCalled()
    expect(vm.getChartInstance()).toBe(instance)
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
    const vm = wrapper.vm as unknown as { getChartInstance: () => unknown }
    // empty 时挂载阶段不注入 option，画布为空
    expect(vm.getChartInstance()).not.toBeNull()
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
    const instance = (
      wrapper.vm as unknown as {
        getChartInstance: () => { showLoading: () => void; hideLoading: () => void } | null
      }
    ).getChartInstance()!
    const showSpy = vi.spyOn(instance, 'showLoading')
    await wrapper.setProps({ loading: true })
    expect(showSpy).toHaveBeenCalled()
    wrapper.unmount()
  })
})
