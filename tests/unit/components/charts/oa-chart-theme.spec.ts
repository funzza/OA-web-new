/**
 * T-0084 OaChart 双主题即时切换重绘与 T-0083 安全 Tooltip 防回归单测
 * 验证：
 * 1. settingStore.toggleTheme() 切换 chengkong ↔ dark 时，OaChart 自动按最新 html[data-theme]
 *    令牌重绘色盘、坐标轴、图例、Tooltip 与 Loading 遮罩；
 * 2. 主题切换前后，未自定义 formatter 的 Tooltip 始终保留 escapeHtml 安全转义兜底（SEC-017 零回归）。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import ElementPlus from 'element-plus'
import OaChart from '@/components/charts/OaChart.vue'
import { applyChartThemeDefaults, type ChartThemeTokens } from '@/components/charts/chartPalette'
import { buildBarOption } from '@/components/charts/chartPresets'
import { DARK_THEME, DEFAULT_THEME, useSettingStore } from '@/stores/setting'
import { swStorage } from '@/core/storage'
import { installResizeObserverMock, type ResizeObserverMockHandle } from '../../../helpers'

const LIGHT_TOKENS: Record<string, string> = {
  '--chart-color-1': '#1668e3',
  '--chart-color-2': '#13a07a',
  '--chart-color-3': '#e8912d',
  '--chart-color-4': '#7a5af5',
  '--chart-color-5': '#0ea5a0',
  '--chart-color-6': '#e0483d',
  '--chart-color-7': '#d9467a',
  '--chart-color-8': '#5b6b84',
  '--muted': '#6c7c93',
  '--line-strong': '#d2dbe8',
  '--line-soft': '#edf1f7',
  '--text-2': '#3a4a63',
  '--icon-tertiary': '#7d8da6',
  '--card': '#ffffff',
  '--line': '#e3e9f2',
  '--text': '#14213a',
  '--mask-bg': 'rgba(255, 255, 255, 0.9)',
  '--blue': '#1668e3'
}

const DARK_TOKENS: Record<string, string> = {
  '--chart-color-1': '#5b9bff',
  '--chart-color-2': '#34d399',
  '--chart-color-3': '#f5b041',
  '--chart-color-4': '#a78bfa',
  '--chart-color-5': '#2dd4bf',
  '--chart-color-6': '#f87171',
  '--chart-color-7': '#f472b6',
  '--chart-color-8': '#94a3b8',
  '--muted': '#8495b3',
  '--line-strong': '#354a6e',
  '--line-soft': '#1d2b44',
  '--text-2': '#b8c6de',
  '--icon-tertiary': '#7b8aa5',
  '--card': '#162238',
  '--line': '#24344f',
  '--text': '#e6eefc',
  '--mask-bg': 'rgba(11, 18, 32, 0.86)',
  '--blue': '#60a5fa'
}

type SafeTooltipFormatter = (params: unknown) => string

function isTooltipFormatter(value: unknown): value is SafeTooltipFormatter {
  return typeof value === 'function'
}

function readTooltipFormatter(tooltip: unknown): SafeTooltipFormatter | null {
  const entry: unknown = Array.isArray(tooltip) ? tooltip[0] : tooltip
  if (typeof entry !== 'object' || entry === null) return null
  const formatter: unknown = Reflect.get(entry, 'formatter')
  return isTooltipFormatter(formatter) ? formatter : null
}

describe('T-0084 OaChart 双主题切换重绘与 escapeHtml 安全 Tooltip 零回归', () => {
  let roMock: ResizeObserverMockHandle | null = null

  beforeEach(() => {
    roMock = installResizeObserverMock()
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
    // 按真实 <html data-theme> 属性模拟 tokens.scss 双主题级联计算样式
    const originalGetComputedStyle = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((elt, pseudo) => {
      const base = originalGetComputedStyle(elt, pseudo)
      if (elt !== document.documentElement) return base
      const palette =
        document.documentElement.dataset.theme === DARK_THEME ? DARK_TOKENS : LIGHT_TOKENS
      return new Proxy(base, {
        get(target, prop, receiver) {
          if (prop === 'getPropertyValue') {
            return (name: string) => palette[name] ?? target.getPropertyValue(name)
          }
          const value = Reflect.get(target, prop, receiver)
          return typeof value === 'function' ? value.bind(target) : value
        }
      })
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    roMock?.restore()
    roMock = null
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
  })

  it('toggleTheme 在澄空浅色与星夜深色间切换时自动重绘色盘、坐标轴、Tooltip 与 Loading，且保持 escapeHtml 安全转义', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settingStore = useSettingStore()

    const wrapper = mount(OaChart, {
      props: {
        renderer: 'svg',
        loading: true,
        option: buildBarOption({
          labels: ['<img src=x onerror=alert(1)>'],
          series: [
            { name: '<script>alert(2)</script>', data: [12] },
            { name: '正常项', data: [24] }
          ]
        })
      },
      global: { plugins: [pinia, ElementPlus] }
    })

    const instance = wrapper.vm.getChartInstance()!
    expect(instance.getOption().color).toEqual([
      '#1668e3',
      '#13a07a',
      '#e8912d',
      '#7a5af5',
      '#0ea5a0',
      '#e0483d',
      '#d9467a',
      '#5b6b84'
    ])

    const setOptionSpy = vi.spyOn(instance, 'setOption')
    const showLoadingSpy = vi.spyOn(instance, 'showLoading')

    // 切换至星夜深色主题
    expect(settingStore.toggleTheme()).toBe(DARK_THEME)
    await nextTick()

    expect(setOptionSpy).toHaveBeenCalledTimes(1)
    const [darkOption, darkSetOpts] = setOptionSpy.mock.calls[0]
    expect(darkSetOpts).toEqual({ notMerge: true })
    expect(darkOption).toMatchObject({
      color: [
        '#5b9bff',
        '#34d399',
        '#f5b041',
        '#a78bfa',
        '#2dd4bf',
        '#f87171',
        '#f472b6',
        '#94a3b8'
      ],
      xAxis: {
        axisLabel: { color: '#8495b3' },
        axisLine: { lineStyle: { color: '#354a6e' } },
        splitLine: { lineStyle: { color: '#1d2b44' } }
      },
      legend: {
        textStyle: { color: '#b8c6de' },
        pageTextStyle: { color: '#b8c6de' },
        pageIconColor: '#b8c6de',
        pageIconInactiveColor: '#7b8aa5'
      },
      tooltip: {
        backgroundColor: '#162238',
        borderColor: '#24344f',
        textStyle: { color: '#e6eefc' }
      }
    })
    expect(showLoadingSpy).toHaveBeenLastCalledWith(
      'default',
      expect.objectContaining({
        color: '#60a5fa',
        textColor: '#b8c6de',
        maskColor: 'rgba(11, 18, 32, 0.86)'
      })
    )

    // 核验深色重绘后 T-0083 escapeHtml 安全 Tooltip 格式化兜底依然生效
    const rawTooltip: unknown = instance.getOption().tooltip
    const safeFormatter = readTooltipFormatter(rawTooltip)
    expect(safeFormatter).not.toBeNull()
    if (!safeFormatter) {
      throw new Error('expected safe tooltip formatter')
    }
    const escapedHtml = safeFormatter([
      {
        axisValueLabel: '<img src=x onerror=alert(1)>',
        seriesName: '<script>alert(2)</script>',
        value: '<b>12</b>'
      }
    ])
    expect(escapedHtml).not.toContain('<img')
    expect(escapedHtml).not.toContain('<script')
    expect(escapedHtml).not.toContain('<b>')
    expect(escapedHtml).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(escapedHtml).toContain('&lt;script&gt;alert(2)&lt;/script&gt;')

    // 切回澄空浅色主题，色盘与 Loading 同步恢复浅色令牌
    expect(settingStore.toggleTheme()).toBe(DEFAULT_THEME)
    await nextTick()

    expect(setOptionSpy).toHaveBeenCalledTimes(2)
    const [lightOption] = setOptionSpy.mock.calls[1]
    expect(lightOption).toMatchObject({
      color: [
        '#1668e3',
        '#13a07a',
        '#e8912d',
        '#7a5af5',
        '#0ea5a0',
        '#e0483d',
        '#d9467a',
        '#5b6b84'
      ],
      tooltip: {
        backgroundColor: '#ffffff',
        borderColor: '#e3e9f2',
        textStyle: { color: '#14213a' }
      },
      legend: {
        textStyle: { color: '#3a4a63' },
        pageTextStyle: { color: '#3a4a63' },
        pageIconColor: '#3a4a63',
        pageIconInactiveColor: '#7d8da6'
      }
    })
    expect(showLoadingSpy).toHaveBeenLastCalledWith(
      'default',
      expect.objectContaining({
        color: '#1668e3',
        textColor: '#3a4a63',
        maskColor: 'rgba(255, 255, 255, 0.9)'
      })
    )

    wrapper.unmount()
  })

  it('P0-7 滚动图例 pageTextStyle / pageIconColor / pageIconInactiveColor 跟随主题令牌且业务覆盖优先', () => {
    const darkThemeTokens: ChartThemeTokens = {
      axisLabelColor: '#8495b3',
      axisLineColor: '#354a6e',
      splitLineColor: '#1d2b44',
      legendTextColor: '#b8c6de',
      legendPageIconColor: '#b8c6de',
      legendPageIconInactiveColor: '#7b8aa5',
      tooltipBgColor: '#162238',
      tooltipBorderColor: '#24344f',
      tooltipTextColor: '#e6eefc',
      loadingMaskColor: 'rgba(11, 18, 32, 0.86)',
      loadingSpinnerColor: '#60a5fa',
      isDark: true
    }

    const input = {
      legend: [
        { type: 'scroll' as const, orient: 'vertical' as const },
        {
          type: 'scroll' as const,
          pageTextStyle: { color: '#ffffff', fontSize: 12 },
          pageIconColor: '#2563eb',
          pageIconInactiveColor: '#60a5fa'
        }
      ]
    }
    const merged = applyChartThemeDefaults(input, [], darkThemeTokens)
    expect(merged.legend).toEqual([
      {
        type: 'scroll',
        orient: 'vertical',
        textStyle: { color: '#b8c6de' },
        pageTextStyle: { color: '#b8c6de' },
        pageIconColor: '#b8c6de',
        pageIconInactiveColor: '#7b8aa5'
      },
      {
        type: 'scroll',
        textStyle: { color: '#b8c6de' },
        pageTextStyle: { color: '#ffffff', fontSize: 12 },
        pageIconColor: '#2563eb',
        pageIconInactiveColor: '#60a5fa'
      }
    ])
    // 入参保持不可变
    expect(input.legend[0]).toEqual({ type: 'scroll', orient: 'vertical' })
  })
})
