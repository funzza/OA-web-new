/**
 * W3-10A P1-2：下属绩效管理页（useSubordinateResult）主题切换色盘响应单元测试
 * 验证：
 * - recolorAnnualLineSeries 按新色盘重着色同时保留原 label/endLabel 显示态；
 * - 切换 settingStore.theme 时，monthlyBarOption 同步刷新柱色与 --line 背景条；
 * - 切换 settingStore.theme 时，annualLineOption 刷新 option.color 与折线色，
 *   且在全选初始态保持 showAnnualDrawSeries === annualDrawSeries 引用同一性，
 *   在局部勾选态保留勾选过滤与 showScore/showName 开关。
 * 依赖说明：无真实后端（D19），仅本地 Pinia 与 DOM CSS 变量模拟。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import {
  getEmployeeMonthlyPerformanceByExaminer,
  getEmployeeYearPerformanceByExaminer,
  type MonthlyPerformanceResult
} from '@/api/performance-v1'
import { useSettingStore } from '@/stores/setting'

vi.mock('@/api/performance-v1', () => ({
  getEmployeeMonthlyPerformanceByExaminer: vi.fn().mockResolvedValue(''),
  getEmployeeYearPerformanceByExaminer: vi.fn().mockResolvedValue([]),
  downloadEmployeeMonthlyPerformance: vi.fn().mockResolvedValue(undefined),
  downloadEmployeeAnnualPerformance: vi.fn().mockResolvedValue(undefined)
}))

import { recolorAnnualLineSeries } from '@/modules/performance-v1/composables/subordinateResultChart'
import { useSubordinateResult } from '@/modules/performance-v1/composables/useSubordinateResult'

const monthlyMock = vi.mocked(getEmployeeMonthlyPerformanceByExaminer)
const annualMock = vi.mocked(getEmployeeYearPerformanceByExaminer)

function applyCssTokens(tokens: Record<string, string>): void {
  Object.entries(tokens).forEach(([key, value]) => {
    document.documentElement.style.setProperty(key, value)
  })
}

function clearCssTokens(keys: string[]): void {
  keys.forEach((key) => {
    document.documentElement.style.removeProperty(key)
  })
}

const TOKEN_KEYS = [
  '--line',
  '--chart-color-1',
  '--chart-color-2',
  '--chart-color-3',
  '--chart-color-4',
  '--chart-color-5',
  '--chart-color-6',
  '--chart-color-7',
  '--chart-color-8'
]

describe('P1-2：useSubordinateResult 主题切换图表色盘联动', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    applyCssTokens({
      '--line': 'rgb(220, 224, 230)',
      '--chart-color-1': 'rgb(10, 20, 30)',
      '--chart-color-2': 'rgb(20, 30, 40)',
      '--chart-color-3': 'rgb(30, 40, 50)',
      '--chart-color-4': 'rgb(40, 50, 60)',
      '--chart-color-5': 'rgb(50, 60, 70)',
      '--chart-color-6': 'rgb(60, 70, 80)',
      '--chart-color-7': 'rgb(70, 80, 90)',
      '--chart-color-8': 'rgb(80, 90, 100)'
    })
    monthlyMock.mockResolvedValue({
      avgScore: 85,
      maxScore: 95,
      medianScore: 88,
      minScore: 60,
      staffNumber: 2,
      employeePerformances: [
        { staffName: '张三', orgName: '工程部', stationName: '监理', allScoreTotal: 95 },
        { staffName: '李四', orgName: '工程部', stationName: '监理', allScoreTotal: 60 }
      ]
    } as MonthlyPerformanceResult)
    annualMock.mockResolvedValue([
      {
        staffId: 1,
        staffName: '张三',
        orgName: '工程部',
        stationName: '监理',
        evaluationType: 0,
        disableAssessment: 0,
        monthlyScores: [0, 92, 94]
      },
      {
        staffId: 2,
        staffName: '李四',
        orgName: '工程部',
        stationName: '监理',
        evaluationType: 0,
        disableAssessment: 0,
        monthlyScores: [0, 80, 85]
      }
    ])
  })

  afterEach(() => {
    clearCssTokens(TOKEN_KEYS)
  })

  it('recolorAnnualLineSeries 按新色盘重着色并保留原 label/endLabel show 状态', () => {
    const result = recolorAnnualLineSeries(
      [
        {
          type: 'line',
          data: [90],
          name: 'A',
          label: { show: true, position: 'bottom', fontSize: 20, color: 'old1' },
          endLabel: { show: false, color: 'old1' },
          lineStyle: { color: 'old1' }
        },
        {
          type: 'line',
          data: [80],
          name: 'B',
          label: { show: false, position: 'bottom', fontSize: 20, color: 'old2' },
          endLabel: { show: true, color: 'old2' },
          lineStyle: { color: 'old2' }
        }
      ],
      ['c1', 'c2']
    )

    expect(result[0].lineStyle.color).toBe('c1')
    expect(result[0].label).toMatchObject({ show: true, color: 'c1' })
    expect(result[0].endLabel).toMatchObject({ show: false, color: 'c1' })
    expect(result[1].lineStyle.color).toBe('c2')
    expect(result[1].label).toMatchObject({ show: false, color: 'c2' })
    expect(result[1].endLabel).toMatchObject({ show: true, color: 'c2' })
  })

  it('切换主题后月度柱图重算柱色与 --line 背景条，年度折线图保持同引用并重着色', async () => {
    const settingStore = useSettingStore()
    const scope = effectScope()
    const view = scope.run(() => useSubordinateResult())!

    view.initPage()
    await flushPromises()
    view.changeViewMode(1)
    await flushPromises()

    const initialBarSeries = view.monthlyBarOption.value.series as Array<{
      data: Array<{ itemStyle?: { color?: string } }>
      backgroundStyle?: { color?: string }
    }>
    expect(initialBarSeries[0].backgroundStyle?.color).toBe('rgb(220, 224, 230)')
    expect(initialBarSeries[0].data[0].itemStyle?.color).toBe('rgb(30, 40, 50)')

    view.isAnnualDateMode.value = true
    view.viewMode.value = 0
    await view.changeDate()
    await flushPromises()
    expect(view.showAnnualDrawSeries.value).toBe(view.annualDrawSeries.value)
    expect(view.annualDrawSeries.value[0].lineStyle.color).toBe('rgb(10, 20, 30)')

    // 切换主题并更新 CSS 变量
    applyCssTokens({
      '--line': 'rgb(50, 55, 65)',
      '--chart-color-1': 'rgb(111, 112, 113)',
      '--chart-color-2': 'rgb(121, 122, 123)',
      '--chart-color-3': 'rgb(131, 132, 133)',
      '--chart-color-4': 'rgb(141, 142, 143)'
    })
    settingStore.setTheme('dark')
    await nextTick()

    const nextBarSeries = view.monthlyBarOption.value.series as Array<{
      data: Array<{ itemStyle?: { color?: string } }>
      backgroundStyle?: { color?: string }
    }>
    expect(nextBarSeries[0].backgroundStyle?.color).toBe('rgb(50, 55, 65)')
    expect(nextBarSeries[0].data[0].itemStyle?.color).toBe('rgb(131, 132, 133)')

    // 全选直取态保持 showAnnualDrawSeries === annualDrawSeries 引用同一性
    expect(view.showAnnualDrawSeries.value).toBe(view.annualDrawSeries.value)
    expect(view.annualDrawSeries.value[0].lineStyle.color).toBe('rgb(111, 112, 113)')
    expect((view.annualLineOption.value.color as string[])[0]).toBe('rgb(111, 112, 113)')

    // 局部勾选 + 开关开启后再切肤，保留勾选过滤与 label/endLabel show 状态
    view.toggleEmployeePerformance(view.annualList.value[0])
    view.checkAnnualDrawShowScore()
    await flushPromises()
    expect(view.showAnnualDrawSeries.value).not.toBe(view.annualDrawSeries.value)
    expect(view.showAnnualDrawSeries.value).toHaveLength(1)

    applyCssTokens({
      '--chart-color-1': 'rgb(201, 202, 203)',
      '--chart-color-2': 'rgb(211, 212, 213)'
    })
    settingStore.setTheme('chengkong')
    await nextTick()

    expect(view.showAnnualDrawSeries.value).toHaveLength(1)
    expect(view.showAnnualDrawSeries.value[0].name).toBe('工程部_监理-李四')
    expect(view.showAnnualDrawSeries.value[0].lineStyle.color).toBe('rgb(211, 212, 213)')
    expect(view.showAnnualDrawSeries.value[0].label).toMatchObject({
      show: true,
      color: 'rgb(211, 212, 213)'
    })
    scope.stop()
  })
})
