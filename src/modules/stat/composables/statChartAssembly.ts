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
 *
 * 空串 data 归一（T-0057 · DEFECT-01 真机消缺）：后端 `Result.success()` 无 data 时
 * 序列化为 `data: ""`（空字符串，T-0056 fetch 矩阵实证），旧 `items ?? []` 兜底不拦截
 * 空串（`"" ?? []` 仍为 `""`），致 `rows.map is not a function` TypeError——sealUse/
 * attenAllege/holiday 为 computed 同步抛（中断 DOM patch），bid/bidResult/depositPay/
 * depositBack 为 loadTrend/loadPie 异步抛（未捕获 pageerror）。三个装配函数统一以
 * `Array.isArray(items) ? items : []` 归一，入参类型同步放宽兼容空串。
 */

import type { EChartsOption, PieSeriesOption } from 'echarts'
import {
  buildPieOption,
  type ChartPiePresetOptions,
  type ChartSeriesItem
} from '@/components/charts/chartPresets'

/**
 * 后端无数据响应的空串形态（DEFECT-01）：`Result.success()` 序列化出 `data: ""`。
 * `string & Record<never, never>` 在允许任意字符串通过类型面的同时不破坏联合类型中
 * 数组入参的泛型推断（T 仍由 items 实参推导）。
 */
type EmptyDataString = string & Record<never, never>

/** 图表装配入参：数组 / null / undefined / 后端空串 data（归一后一律按空序列处理） */
type ChartAssemblyItems<T> = T[] | null | undefined | EmptyDataString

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
export function buildTrendBarInput<T extends object>(
  items: ChartAssemblyItems<T>,
  seriesDefs: Array<TrendSeriesDef<T>>,
  options?: { unknownLabel?: string }
): TrendBarInput {
  // DEFECT-01 归一：空串/非数组 data 一律按安全空序列处理
  const rows: T[] = Array.isArray(items) ? items : []
  // 泛型升级为 T extends object 后不再要求具名 interface 带字符串索引签名，
  // 以 Reflect.get 受控读取公共类目字段 xAxis（避免直接属性访问触发索引签名约束）
  const xAxisOf = (item: T): string => {
    const raw = Reflect.get(item, 'xAxis')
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
export function buildStatPieInput<T extends object>(
  items: ChartAssemblyItems<T>,
  labelField: keyof T & string,
  valueField: keyof T & string
): StatPieInput {
  // DEFECT-01 归一：空串/非数组 data 一律按安全空序列处理
  const rows: T[] = Array.isArray(items) ? items : []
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
 * 统计报表占比饼图统一 option 装配（W3-09 P1-2，零触碰公共层）：
 * - 基于 `buildPieOption` 组装扇区数据，完整保留 `series[0].data`
 * - 注入顶部居中可滚动图例 `legend: { type: 'scroll', top: 0, left: 'center' }`
 *   （OaChart 换肤合并时自动继承主题文字色，彻底解决 2~4 行多类目图例压盖环形图）
 * - 下移圆心至 `['50%', '58%']`、开启 `avoidLabelOverlap` 与标签截断防重叠
 */
export function buildStatPieOption(
  input: StatPieInput,
  radius: ChartPiePresetOptions['radius'] = ['38%', '62%']
): EChartsOption {
  const base = buildPieOption({ ...input, radius })
  const baseSeries = Array.isArray(base.series) ? base.series : base.series ? [base.series] : []
  const pieSeries: PieSeriesOption =
    baseSeries[0] && baseSeries[0].type === 'pie' ? baseSeries[0] : { type: 'pie', data: [] }
  return {
    ...base,
    legend: {
      type: 'scroll',
      top: 0,
      left: 'center'
    },
    series: [
      {
        ...pieSeries,
        center: ['50%', '58%'],
        avoidLabelOverlap: true,
        label: {
          overflow: 'truncate',
          width: 96
        }
      }
    ]
  }
}

/** 统计占比明细总次数（空串/非数字安全忽略） */
export function sumStatPieTimes<T extends object>(
  items: ChartAssemblyItems<T>,
  valueField: keyof T & string
): number {
  const rows: T[] = Array.isArray(items) ? items : []
  return rows.reduce((sum, item) => {
    const num = toNumberOrNull(item[valueField])
    return num !== null ? sum + num : sum
  }, 0)
}

/**
 * 后端计数安全解析：Jackson2Object 会把 null 序列化为 ""，空串/null/非数字/负数一律返回 null，
 * 由调用方决定兜底（严禁 Number("") 误算为 0）
 */
export function parseStatCount(raw: unknown): number | null {
  if (raw === '' || raw == null) return null
  const num = Number(raw)
  return Number.isFinite(num) && num >= 0 ? num : null
}

/** 印章统计占比环图 option（留宽滚动图例边距防末项 2px 裁切、防标签指引线重叠） */
export function buildSealStatDonutOption(input: StatPieInput): EChartsOption {
  const base = buildStatPieOption(input, ['46%', '68%'])
  const baseSeries = Array.isArray(base.series) ? base.series : base.series ? [base.series] : []
  const pieSeries: PieSeriesOption =
    baseSeries[0] && baseSeries[0].type === 'pie' ? baseSeries[0] : { type: 'pie', data: [] }
  return {
    ...base,
    legend: {
      type: 'scroll',
      top: 4,
      left: 16,
      right: 16,
      itemGap: 12,
      pageButtonItemGap: 6
    },
    series: [
      {
        ...pieSeries,
        center: ['50%', '58%'],
        avoidLabelOverlap: true,
        labelLayout: { hideOverlap: true },
        label: {
          overflow: 'truncate',
          width: 92
        },
        labelLine: {
          length: 10,
          length2: 8
        }
      }
    ]
  }
}

/**
 * 分类统计响应 → 表格/下拉可直接消费的 `{label, value}` 选项列表
 * （供 statType 维度切换、休假日类别统计表等场景复用；纯形状转换）
 */
export function toStatOptionList<T extends object>(
  items: ChartAssemblyItems<T>,
  labelField: keyof T & string,
  valueField: keyof T & string
): Array<{ label: string; value: number | string | null }> {
  // DEFECT-01 归一：空串/非数组 data 一律按安全空序列处理
  const rows: T[] = Array.isArray(items) ? items : []
  return rows.map((item) => ({
    label: String(item[labelField] ?? ''),
    value: (item[valueField] ?? null) as number | string | null
  }))
}
