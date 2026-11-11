/**
 * OaChart 常用图表预设纯函数（T-0035）
 *
 * 以 ECharts option 形状承接旧前端三类统计图，供业务卡经 OaChart 渲染：
 * - bar：旧 stat/charts/BarChart.vue:15-24（labels + datasets，每 dataset 一根柱）
 * - pie：旧 stat/charts/PieChart.vue:20-38（labels + data，每数据点一个扇区）
 * - line：旧 performance/charts/LineChart.vue:40-104（月度趋势，含标题/箭头轴线/
 *   Y 轴单位/缩放工具箱；旧 yAxis min:60 硬编码与 animationEasing 错位配置为
 *   已登记旧问题（核对表六-5），预设不再复刻，由业务方经 extra 显式传入）
 *
 * 全部为纯函数：只组装结构，不注入颜色（色盘由 OaChart 统一按令牌注入），
 * 不发起任何副作用；`extra` 永远最后合并，业务方可覆盖任意默认项。
 */
import type { EChartsOption } from 'echarts'

/** bar/line 通用序列项（对齐旧 chart.js datasets 的 label+data 形状） */
export interface ChartSeriesItem {
  /** 序列名（进入图例与 tooltip；单序列可省略） */
  name?: string
  /** 数据点，与 labels 等长；空缺位用 null 表示 */
  data: Array<number | null>
}

/** bar/line 预设入参 */
export interface ChartAxisPresetOptions {
  /** X/Y 轴类目（旧 props.labels） */
  labels: string[]
  /** 序列集合（旧 props.datasets） */
  series: ChartSeriesItem[]
  /** 追加/覆盖的 option 片段（最后合并，优先级最高） */
  extra?: EChartsOption
}

/** pie 预设入参（对齐旧 props.labels + props.data） */
export interface ChartPiePresetOptions {
  labels: string[]
  data: Array<number | null>
  /** 扇区半径，默认 ['45%', '70%'] 环形；传 '70%' 则为实心饼 */
  radius?: string | string[]
  extra?: EChartsOption
}

/** 组装 bar/line 共用的类目轴与网格骨架 */
function buildAxisSkeleton(
  labels: string[],
  series: ChartSeriesItem[],
  seriesType: 'bar' | 'line'
): EChartsOption {
  return {
    tooltip: { trigger: 'axis' },
    legend: series.length > 1 ? {} : undefined,
    grid: { left: 48, right: 24, top: 40, bottom: 32, containLabel: true },
    xAxis: { type: 'category', data: labels },
    yAxis: { type: 'value' },
    series: series.map((item) => ({
      name: item.name,
      type: seriesType,
      data: item.data
    }))
  }
}

/**
 * bar 预设：类目轴柱状图（横向布局业务方经 extra 自行覆盖 xAxis/yAxis）
 */
export function buildBarOption(options: ChartAxisPresetOptions): EChartsOption {
  return {
    ...buildAxisSkeleton(options.labels, options.series, 'bar'),
    ...(options.extra ?? {})
  }
}

/**
 * line 预设：类目轴折线趋势图（旧年度走势图形状：默认平滑、不带 min 硬编码）
 */
export function buildLineOption(options: ChartAxisPresetOptions): EChartsOption {
  const skeleton = buildAxisSkeleton(options.labels, options.series, 'line') as Record<
    string,
    unknown
  >
  skeleton.xAxis = {
    ...(skeleton.xAxis as Record<string, unknown>),
    axisLine: { symbol: ['none', 'arrow'] }
  }
  return {
    ...skeleton,
    ...(options.extra ?? {})
  }
}

/**
 * pie 预设：labels/data 组装扇区数据（旧 PieChart 每数据点一色的确定性替代）。
 * null 值点在 ECharts 数值轴语义中同样表示缺项，经 unknown 断言透传。
 */
export function buildPieOption(options: ChartPiePresetOptions): EChartsOption {
  return {
    tooltip: { trigger: 'item' },
    legend: {},
    series: [
      {
        type: 'pie',
        radius: options.radius ?? ['45%', '70%'],
        data: options.labels.map((name, index) => ({
          name,
          value: options.data[index] ?? null
        })) as unknown as Array<{ name: string; value: number }>
      }
    ],
    ...(options.extra ?? {})
  }
}
