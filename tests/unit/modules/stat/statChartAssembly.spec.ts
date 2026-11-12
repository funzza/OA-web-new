/**
 * 统计报表图表数据装配纯函数单元测试（任务卡 T-0036 · LI-118④）
 * 覆盖 buildTrendBarInput / buildStatPieInput / toStatOptionList 的形状转换与边界：
 * - 单序列（公章/考勤走势 `{xAxis, yAxis}`）与双序列（休假 `{yAxisTimes, yAxisTotalDays}`）
 * - '未知' 兜底（bidResult/depositBack 走势与全部占比 labels，旧行为 `|| '未知'`）
 * - 空数组 / null 响应、空值与非法数值点 → null 占位、字符串数字强转
 * 对照旧前端（文件:行 相对旧仓 D:/hf-project/oa/frontend/src/）：
 * projectSealUse/Index.vue:325-348、holiday/Index.vue:315-333、bidResult/Index.vue:423-461
 */

import { describe, it, expect } from 'vitest'
import {
  buildTrendBarInput,
  buildStatPieInput,
  toStatOptionList
} from '@/modules/stat/composables/statChartAssembly'

describe('buildTrendBarInput 走势装配（→ buildBarOption 入参形状）', () => {
  it('单序列：公章走势 {xAxis, yAxis} → labels + 单 series（序列名进图例）', () => {
    const input = buildTrendBarInput(
      [
        { xAxis: '2026-01', yAxis: 3 },
        { xAxis: '2026-02', yAxis: 5 }
      ],
      [{ field: 'yAxis', name: '公章使用次数(次)' }]
    )
    expect(input.labels).toEqual(['2026-01', '2026-02'])
    expect(input.series).toHaveLength(1)
    expect(input.series[0]).toEqual({ name: '公章使用次数(次)', data: [3, 5] })
  })

  it('双序列：休假走势 {yAxisTimes, yAxisTotalDays} → 两 series 并行', () => {
    const input = buildTrendBarInput(
      [{ xAxis: '2026-01', yAxisTimes: 2, yAxisTotalDays: 6 }],
      [
        { field: 'yAxisTimes', name: '休假次数(次)' },
        { field: 'yAxisTotalDays', name: '休假天数(天)' }
      ]
    )
    expect(input.series).toEqual([
      { name: '休假次数(次)', data: [2] },
      { name: '休假天数(天)', data: [6] }
    ])
  })

  it('unknownLabel 开启时空 xAxis 兜底「未知」（bidResult/depositBack 页行为）', () => {
    const input = buildTrendBarInput(
      [
        { xAxis: '', yAxisNum: 1 },
        { xAxis: '2026-01', yAxisNum: 2 }
      ],
      [{ field: 'yAxisNum', name: '中标项目数量' }],
      { unknownLabel: '未知' }
    )
    expect(input.labels).toEqual(['未知', '2026-01'])
  })

  it('缺省不兜底：空 xAxis 原样空串（sealUse/attenAllege/holiday/bid/depositPay 页行为）', () => {
    const input = buildTrendBarInput([{ xAxis: '', yAxis: 1 }], [{ field: 'yAxis', name: 'n' }])
    expect(input.labels).toEqual([''])
  })

  it('空数组与 null/undefined 响应 → 空 labels 与空 data（旧 v-if 整图不渲染前置态）', () => {
    for (const items of [[], null, undefined]) {
      const input = buildTrendBarInput(items, [{ field: 'yAxis', name: 'n' }])
      expect(input.labels).toEqual([])
      expect(input.series[0].data).toEqual([])
    }
  })

  it('空值/非法数值点 → null 占位；字符串数字强转为 number', () => {
    const input = buildTrendBarInput(
      [
        { xAxis: 'a', yAxis: '' },
        { xAxis: 'b', yAxis: null },
        { xAxis: 'c', yAxis: '7' },
        { xAxis: 'd', yAxis: 'abc' }
      ],
      [{ field: 'yAxis', name: 'n' }]
    )
    expect(input.series[0].data).toEqual([null, null, 7, null])
  })

  it('labels 与各序列 data 等长（对齐旧 labels + datasets 契约）', () => {
    const input = buildTrendBarInput(
      [
        { xAxis: 'a', yAxisTimes: 1, yAxisTotalDays: 2 },
        { xAxis: 'b', yAxisTimes: 3, yAxisTotalDays: 4 }
      ],
      [
        { field: 'yAxisTimes', name: 'x' },
        { field: 'yAxisTotalDays', name: 'y' }
      ]
    )
    expect(input.labels.length).toBe(input.series[0].data.length)
    expect(input.labels.length).toBe(input.series[1].data.length)
  })
})

describe('buildStatPieInput 占比装配（→ buildPieOption 入参形状）', () => {
  it('部门占比 {orgName, times}：labels 兜底「未知」（旧行为统一）', () => {
    const input = buildStatPieInput(
      [
        { orgName: '工程部', times: 4 },
        { orgName: '', times: 1 },
        { orgName: null, times: 2 }
      ] as Array<Record<string, unknown>>,
      'orgName',
      'times'
    )
    expect(input.labels).toEqual(['工程部', '未知', '未知'])
    expect(input.data).toEqual([4, 1, 2])
  })

  it('开标人员占比 {bidOpenManName, num}（bidResult 页形状）', () => {
    const input = buildStatPieInput(
      [{ bidOpenManName: '张三', num: '9' }] as Array<Record<string, unknown>>,
      'bidOpenManName',
      'num'
    )
    expect(input).toEqual({ labels: ['张三'], data: [9] })
  })

  it('空数组/null 响应 → 空 labels 与空 data', () => {
    for (const items of [[], null, undefined]) {
      const input = buildStatPieInput(items, 'orgName', 'times')
      expect(input.labels).toEqual([])
      expect(input.data).toEqual([])
    }
  })

  it('空值数值点 → null 占位', () => {
    const input = buildStatPieInput(
      [{ orgName: 'a', times: undefined }] as Array<Record<string, unknown>>,
      'orgName',
      'times'
    )
    expect(input.data).toEqual([null])
  })
})

describe('toStatOptionList 分类统计选项列表', () => {
  it('休假日类别统计 → {label, value} 列表', () => {
    const list = toStatOptionList(
      [
        { holidayTypeName: '年假', times: 3, totalDays: 5 },
        { holidayTypeName: '调休', times: 1, totalDays: 1 }
      ] as Array<Record<string, unknown>>,
      'holidayTypeName',
      'times'
    )
    expect(list).toEqual([
      { label: '年假', value: 3 },
      { label: '调休', value: 1 }
    ])
  })

  it('空字段值兜底空串/null，不抛错', () => {
    const list = toStatOptionList([{}] as Array<Record<string, unknown>>, 'name', 'num')
    expect(list).toEqual([{ label: '', value: null }])
  })
})
