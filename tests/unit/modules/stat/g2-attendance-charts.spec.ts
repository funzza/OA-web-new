/**
 * 考勤外出组（g2）图表装配单测：走势柱图（单/双序列）与部门占比饼图
 * 对照旧源码（相对旧仓 D:/hf-project/oa/frontend/src/views/stat/）：
 * - attenAllege/Index.vue:113-123,304-316：走势单序列「异常次数(次)」labels=xAxis；
 *   占比饼图 labels=orgName||'未知' data=times
 * - holiday/Index.vue:108-113,315-323：走势双序列「休假次数(次)」yAxisTimes /
 *   「休假天数(天)」yAxisTotalDays
 * - 空数据旧页以 v-if 长度判断整图不渲染 → 装配函数返回 undefined 走空态
 * - LI-118④：option 不注入 color（色盘由 OaChart 按设计令牌统一注入）
 */

import { describe, expect, it } from 'vitest'
import {
  buildAttenAllegeOrgPieOption,
  buildAttenAllegeTrendOption,
  buildHolidayTrendOption
} from '@/modules/stat/composables/attenAllegeReportShared'
import type { AttenAllegeTimesItem, AttenAllegeTrendItem, HolidayTrendItem } from '@/api/stat'

describe('考勤异常走势柱图（旧 attenAllege/Index.vue:113-118,304-309）', () => {
  it('单序列：labels 取 xAxis，序列名「异常次数(次)」，数值取 yAxis', () => {
    const items: AttenAllegeTrendItem[] = [
      { xAxis: '2026-01', yAxis: 3 },
      { xAxis: '2026-02', yAxis: '5' }
    ]
    const option = buildAttenAllegeTrendOption(items)!
    const xAxis = option.xAxis as { data?: string[] }
    expect(xAxis.data).toEqual(['2026-01', '2026-02'])
    const series = option.series as Array<{ name?: string; type?: string; data?: unknown[] }>
    expect(series).toHaveLength(1)
    expect(series[0]).toMatchObject({ name: '异常次数(次)', type: 'bar', data: [3, 5] })
  })

  it('空值数据点以 null 占位；空数组/空入参返回 undefined（旧 v-if 长度判断）', () => {
    const withNull = buildAttenAllegeTrendOption([{ xAxis: '2026-01' }])!
    const series = withNull.series as Array<{ data?: unknown[] }>
    expect(series[0].data).toEqual([null])
    expect(buildAttenAllegeTrendOption([])).toBeUndefined()
    expect(buildAttenAllegeTrendOption(null)).toBeUndefined()
    expect(buildAttenAllegeTrendOption(undefined)).toBeUndefined()
  })

  it('不注入颜色（LI-118④：色盘由 OaChart 按令牌注入）', () => {
    const option = buildAttenAllegeTrendOption([{ xAxis: 'x', yAxis: 1 }])!
    expect(option.color).toBeUndefined()
  })
})

describe('考勤异常部门占比饼图（旧 attenAllege/Index.vue:119-123,311-316）', () => {
  it('labels 取 orgName 空值兜底「未知」，data 取 times', () => {
    const items: AttenAllegeTimesItem[] = [
      { orgName: '工程部', times: 4 },
      { orgName: '', times: 1 },
      { orgName: '综合部', times: '2' }
    ]
    const option = buildAttenAllegeOrgPieOption(items)!
    expect(option.legend).toEqual({ type: 'scroll', top: 0, left: 'center' })
    const series = option.series as Array<{
      type?: string
      center?: string[]
      avoidLabelOverlap?: boolean
      data?: Array<{ name?: string; value?: unknown }>
    }>
    expect(series[0].type).toBe('pie')
    expect(series[0].center).toEqual(['50%', '58%'])
    expect(series[0].avoidLabelOverlap).toBe(true)
    expect(series[0].data).toEqual([
      { name: '工程部', value: 4 },
      { name: '未知', value: 1 },
      { name: '综合部', value: 2 }
    ])
  })

  it('空数组返回 undefined（整图不渲染）', () => {
    expect(buildAttenAllegeOrgPieOption([])).toBeUndefined()
    expect(buildAttenAllegeOrgPieOption(null)).toBeUndefined()
  })
})

describe('休假走势柱图（旧 holiday/Index.vue:108-113,315-323 双序列）', () => {
  it('双序列：休假次数(次)=yAxisTimes、休假天数(天)=yAxisTotalDays', () => {
    const items: HolidayTrendItem[] = [
      { xAxis: '2026-01', yAxisTimes: 2, yAxisTotalDays: 6 },
      { xAxis: '2026-02', yAxisTimes: '3', yAxisTotalDays: '9' }
    ]
    const option = buildHolidayTrendOption(items)!
    const xAxis = option.xAxis as { data?: string[] }
    expect(xAxis.data).toEqual(['2026-01', '2026-02'])
    const series = option.series as Array<{ name?: string; data?: unknown[] }>
    expect(series).toHaveLength(2)
    expect(series[0]).toMatchObject({ name: '休假次数(次)', data: [2, 3] })
    expect(series[1]).toMatchObject({ name: '休假天数(天)', data: [6, 9] })
  })

  it('空数据返回 undefined', () => {
    expect(buildHolidayTrendOption([])).toBeUndefined()
    expect(buildHolidayTrendOption(undefined)).toBeUndefined()
  })
})
