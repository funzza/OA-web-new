/**
 * 统计报表图表数据装配纯函数（任务卡 T-0036 · LI-118④）
 *
 * 把各报表接口的走势（trend）/占比（stat）响应装配为 T-0035 公共图表预设
 * `buildBarOption` / `buildPieOption` 的入参形状（src/components/charts/chartPresets.ts）：
 * - bar：`{ labels, series: [{ name, data }] }`（旧 BarChart 的 labels + datasets 形状）
 * - pie：`{ labels, data }`（旧 PieChart 的 labels + 数值数组形状）
 *
 * 旧行为对照（核对表各页「图表」小节）：
 * - 走势 labels 多数页直接取 `item.xAxis`；licenceback（死代码不承接）、bidResult、
 *   depositBack 取 `item.xAxis || '未知'`——经 options.unknownLabel 显式开启。
 * - 占比 labels 恒 `item.<labelField> || '未知'`；数值取 times/num/金额等字段。
 * - 空数组/空值数据点旧页以 v-if 长度判断整图不渲染，装配函数只负责形状转换，
 *   null 值点按 chartPresets 契约以 null 占位。
 * 全部为纯函数：不注入颜色（色盘由 OaChart 按令牌统一注入），无副作用，可单测。
 */

import type { ChartSeriesItem } from '@/components/charts/chartPresets'

/** buildBarOption 入参形状（对齐 ChartAxisPresetOptions 的 labels + series 两字段） */
export interface TrendBarInput {
  labels: string[]
  series: ChartSeriesItem[]
}

/** buildPieOption 入参形状（对齐 ChartPiePresetOptions 的 labels + data 两字段） */
export interface StatPieInput {
  labels: string[]
  data: Array<number | null>
}

/** 走势序列定义：响应行字段名 + 序列名（进入图例，如「公章使用次数(次)」） */
export interface TrendSeriesDef<T> {
  field: keyof T & string
  name: string
}

/** 数值规整：字符串/数字 → number；空值与 NaN → null（图表缺项占位） */
function toNumberOrNull(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

/**
 * 走势响应 → buildBarOption 入参（单/多序列通用）
 * @param items 接口响应数组（如 `{xAxis, yAxis}`、`{xAxis, yAxisTimes, yAxisTotalDays}`）
 * @param seriesDefs 序列定义列表（单序列柱图传一项，休假双序列传两项）
 * @param options.unknownLabel 传入时 labels 取 `xAxis || unknownLabel`（bidResult 等
 *   页行为）；缺省直接取 xAxis（sealUse/attenAllege/holiday/bid/depositPay 页行为）
 */
export function buildTrendBarInput<T extends Record<string, unknown>>(
  items: T[] | null | undefined,
  seriesDefs: Array<TrendSeriesDef<T>>,
  options?: { unknownLabel?: string }
): TrendBarInput {
  const rows = items ?? []
  const xAxisOf = (item: T): string => {
    const raw = item.xAxis
    const text = raw === null || raw === undefined ? '' : String(raw)
    return text === '' && options?.unknownLabel ? options.unknownLabel : text
  }
  return {
    labels: rows.map(xAxisOf),
    series: seriesDefs.map((def) => ({
      name: def.name,
      data: rows.map((item) => toNumberOrNull(item[def.field]))
    }))
  }
}

/**
 * 占比/分类统计响应 → buildPieOption 入参
 * @param items 接口响应数组（如 `{orgName, times}`、`{bidOpenManName, num}`）
 * @param labelField 维度名（orgName/sealName/depositTypeName/bidOpenManName 等）
 * @param valueField 数值（times/num/deposit/backAmount/bidPrice 等）
 * labels 恒 `item[labelField] || '未知'`（旧行为统一兜底）
 */
export function buildStatPieInput<T extends Record<string, unknown>>(
  items: T[] | null | undefined,
  labelField: keyof T & string,
  valueField: keyof T & string
): StatPieInput {
  const rows = items ?? []
  return {
    labels: rows.map((item) => {
      const raw = item[labelField]
      const text = raw === null || raw === undefined ? '' : String(raw)
      return text === '' ? '未知' : text
    }),
    data: rows.map((item) => toNumberOrNull(item[valueField]))
  }
}

/**
 * 分类统计响应 → 表格/下拉可直接消费的 `{label, value}` 选项列表
 * （供 statType 维度切换、休假日类别统计表等场景复用；纯形状转换）
 */
export function toStatOptionList<T extends Record<string, unknown>>(
  items: T[] | null | undefined,
  labelField: keyof T & string,
  valueField: keyof T & string
): Array<{ label: string; value: number | string | null }> {
  const rows = items ?? []
  return rows.map((item) => ({
    label: String(item[labelField] ?? ''),
    value: (item[valueField] ?? null) as number | string | null
  }))
}
