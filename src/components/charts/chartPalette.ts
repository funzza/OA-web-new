/**
 * OaChart 图表色盘与主题令牌运行时读取（T-0035 / W3-Theme-Prep）
 *
 * 色值一律来自设计令牌 `src/styles/tokens.scss`（`--chart-color-1..8`、`--muted`、
 * `--line-strong`、`--line-soft`、`--text-2`、`--card`、`--line`、`--text`、`--mask-bg`、`--blue`），
 * 遵守 D18 门禁严禁组件内硬编码色值；canvas/svg 无法直接引用 CSS 变量，
 * 因此在挂载及主题切换时经 getComputedStyle 读取令牌实际值注入 ECharts option。
 *
 * 替代旧前端随机色盘（LI-118：stat/charts/BarChart.vue:26-30、
 * PieChart.vue:39-47 的 Math.random 颜色），保证同一数据每次渲染色相一致。
 */
import type {
  EChartsOption,
  LegendComponentOption,
  SeriesOption,
  TooltipComponentOption,
  XAXisComponentOption,
  YAXisComponentOption
} from 'echarts'

/** 与 tokens.scss 中 --chart-color-N 的数量保持一致 */
export const CHART_COLOR_TOKEN_COUNT = 8

/** ECharts 运行时主题颜色令牌集合（均从 :root / html[data-theme] 读取） */
export interface ChartThemeTokens {
  /** 坐标轴标签文字色（--muted） */
  axisLabelColor: string
  /** 坐标轴轴线色（--line-strong） */
  axisLineColor: string
  /** 网格分割线色（--line-soft） */
  splitLineColor: string
  /** 图例文字与加载文案色（--text-2） */
  legendTextColor: string
  /** 滚动图例翻页按钮激活色（--text-2，缺省回退 legendTextColor） */
  legendPageIconColor?: string
  /** 滚动图例翻页按钮禁用色（--icon-tertiary，深色高可见度次级图标色） */
  legendPageIconInactiveColor?: string
  /** Tooltip 浮层背景色（--card） */
  tooltipBgColor: string
  /** Tooltip 浮层边框色（--line） */
  tooltipBorderColor: string
  /** Tooltip 与全局默认文字色（--text） */
  tooltipTextColor: string
  /** Loading 遮罩底色（--mask-bg） */
  loadingMaskColor: string
  /** Loading 指示器主色（--blue） */
  loadingSpinnerColor: string
  /** 当前是否为暗色主题（dark / obsidian-blue / obsidian-copper）；缺省视为浅色 */
  isDark?: boolean
}

/** ECharts showLoading 令牌化配置 */
export interface ChartLoadingThemeOption {
  color?: string
  textColor?: string
  maskColor?: string
}

const EMPTY_THEME_TOKENS: ChartThemeTokens = {
  axisLabelColor: '',
  axisLineColor: '',
  splitLineColor: '',
  legendTextColor: '',
  legendPageIconColor: '',
  legendPageIconInactiveColor: '',
  tooltipBgColor: '',
  tooltipBorderColor: '',
  tooltipTextColor: '',
  loadingMaskColor: '',
  loadingSpinnerColor: '',
  isDark: false
}

/** 暗色主题标识集合（与 stores/setting 的 DARK_THEME_IDS 一致；此处内联常量，避免图表底座依赖 Pinia store） */
const DARK_THEME_ATTRS: ReadonlySet<string> = new Set(['dark', 'obsidian-blue', 'obsidian-copper'])

function readCssToken(styles: CSSStyleDeclaration, name: string): string {
  return styles.getPropertyValue(name).trim()
}

/**
 * 读取图表色盘令牌（按序号升序，缺失项跳过）
 * 无窗口环境（SSR/纯 jsdom 无样式）返回空数组，由调用方回退 ECharts 内置默认色盘
 */
export function readChartPalette(): string[] {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return []
  }
  const styles = window.getComputedStyle(document.documentElement)
  const palette: string[] = []
  for (let index = 1; index <= CHART_COLOR_TOKEN_COUNT; index += 1) {
    const value = readCssToken(styles, `--chart-color-${index}`)
    if (value) palette.push(value)
  }
  return palette
}

/**
 * 读取 ECharts 主题辅助色令牌（坐标轴、网格分割线、图例、Tooltip、Loading 遮罩）
 */
export function readChartThemeTokens(): ChartThemeTokens {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { ...EMPTY_THEME_TOKENS }
  }
  const styles = window.getComputedStyle(document.documentElement)
  const legendTextColor = readCssToken(styles, '--text-2')
  return {
    axisLabelColor: readCssToken(styles, '--muted'),
    axisLineColor: readCssToken(styles, '--line-strong'),
    splitLineColor: readCssToken(styles, '--line-soft'),
    legendTextColor,
    legendPageIconColor: legendTextColor,
    legendPageIconInactiveColor: readCssToken(styles, '--icon-tertiary'),
    tooltipBgColor: readCssToken(styles, '--card'),
    tooltipBorderColor: readCssToken(styles, '--line'),
    tooltipTextColor: readCssToken(styles, '--text'),
    loadingMaskColor: readCssToken(styles, '--mask-bg'),
    loadingSpinnerColor: readCssToken(styles, '--blue'),
    isDark: DARK_THEME_ATTRS.has((document.documentElement.dataset.theme ?? '').trim())
  }
}

/** 构造 showLoading 遮罩令牌配置（空令牌跳过，保持 ECharts 内置兜底） */
export function buildChartLoadingTheme(tokens: ChartThemeTokens): ChartLoadingThemeOption {
  const result: ChartLoadingThemeOption = {}
  if (tokens.loadingSpinnerColor) result.color = tokens.loadingSpinnerColor
  if (tokens.legendTextColor) result.textColor = tokens.legendTextColor
  if (tokens.loadingMaskColor) result.maskColor = tokens.loadingMaskColor
  return result
}

function applyAxisTheme<T extends XAXisComponentOption | YAXisComponentOption>(
  axis: T,
  tokens: ChartThemeTokens
): T {
  const next: T = { ...axis }
  if (tokens.axisLabelColor) {
    next.axisLabel = {
      color: tokens.axisLabelColor,
      ...(next.axisLabel ?? {})
    }
  }
  if (tokens.axisLineColor) {
    next.axisLine = {
      ...(next.axisLine ?? {}),
      lineStyle: {
        color: tokens.axisLineColor,
        ...(next.axisLine?.lineStyle ?? {})
      }
    }
  }
  if (tokens.splitLineColor) {
    next.splitLine = {
      ...(next.splitLine ?? {}),
      lineStyle: {
        color: tokens.splitLineColor,
        ...(next.splitLine?.lineStyle ?? {})
      }
    }
  }
  return next
}

function applyTooltipTheme(
  tooltip: TooltipComponentOption,
  tokens: ChartThemeTokens
): TooltipComponentOption {
  const next: TooltipComponentOption = { ...tooltip }
  if (tokens.tooltipBgColor && next.backgroundColor === undefined) {
    next.backgroundColor = tokens.tooltipBgColor
  }
  if (tokens.tooltipBorderColor && next.borderColor === undefined) {
    next.borderColor = tokens.tooltipBorderColor
  }
  if (tokens.tooltipTextColor) {
    next.textStyle = {
      color: tokens.tooltipTextColor,
      ...(next.textStyle ?? {})
    }
  }
  return next
}

type PickScrollableLegend<T> = T extends object
  ? 'pageIconColor' extends keyof T
    ? T
    : never
  : never

type ScrollableLegendComponentOption = PickScrollableLegend<LegendComponentOption>

function applyLegendTheme(
  legend: LegendComponentOption,
  tokens: ChartThemeTokens
): LegendComponentOption {
  const next: ScrollableLegendComponentOption = { ...legend }
  if (tokens.legendTextColor) {
    next.textStyle = {
      color: tokens.legendTextColor,
      ...(next.textStyle ?? {})
    }
    next.pageTextStyle = {
      color: tokens.legendTextColor,
      ...(next.pageTextStyle ?? {})
    }
  }
  const activePageIconColor = tokens.legendPageIconColor || tokens.legendTextColor
  if (activePageIconColor && next.pageIconColor === undefined) {
    next.pageIconColor = activePageIconColor
  }
  const inactivePageIconColor = tokens.legendPageIconInactiveColor || tokens.axisLabelColor
  if (inactivePageIconColor && next.pageIconInactiveColor === undefined) {
    next.pageIconInactiveColor = inactivePageIconColor
  }
  return next
}

/**
 * 饼图外部标注暗色令牌化（DEF-P3-006）：仅在暗色主题（tokens.isDark === true）下，为未显式指定颜色的
 * 饼图外部标注注入 --text-2 文字色，并显式关闭文本描边（textBorderWidth: 0 / textBorderColor: --card），
 * 提升暗底可读性；浅色主题原封不动返回 series，保持 ECharts 原生扇区继承色不变；业务显式 label 字段永远优先。
 */
function applyPieLabelTheme(series: SeriesOption, tokens: ChartThemeTokens): SeriesOption {
  if (series.type !== 'pie' || tokens.isDark !== true) return series
  const label = series.label ?? {}
  return {
    ...series,
    label: {
      ...(tokens.legendTextColor ? { color: tokens.legendTextColor } : {}),
      ...(tokens.tooltipBgColor ? { textBorderColor: tokens.tooltipBgColor } : {}),
      textBorderWidth: 0,
      ...label
    }
  }
}

/**
 * 按设计令牌为 ECharts option 注入默认色盘及坐标轴 / 分割线 / 图例 / Tooltip 底色：
 * - 不修改入参对象（纯函数，返回浅拷贝后的新 option）；
 * - 业务显式传入的任何属性（color、axisLabel.color、tooltip.backgroundColor 等）永远优先；
 * - 未声明 xAxis/yAxis（如饼图）或 tooltip/legend 时不额外新增对应配置块。
 */
export function applyChartThemeDefaults(
  option: EChartsOption,
  palette: string[],
  tokens: ChartThemeTokens
): EChartsOption {
  const next: EChartsOption = { ...option }

  if (next.color == null && palette.length > 0) {
    next.color = palette
  }

  if (tokens.tooltipTextColor) {
    next.textStyle = {
      color: tokens.tooltipTextColor,
      ...(next.textStyle ?? {})
    }
  }

  if (next.tooltip) {
    next.tooltip = Array.isArray(next.tooltip)
      ? next.tooltip.map((item) => applyTooltipTheme(item, tokens))
      : applyTooltipTheme(next.tooltip, tokens)
  }

  if (next.legend) {
    next.legend = Array.isArray(next.legend)
      ? next.legend.map((item) => applyLegendTheme(item, tokens))
      : applyLegendTheme(next.legend, tokens)
  }

  if (next.series) {
    next.series = Array.isArray(next.series)
      ? next.series.map((item) => applyPieLabelTheme(item, tokens))
      : applyPieLabelTheme(next.series, tokens)
  }

  if (next.xAxis) {
    next.xAxis = Array.isArray(next.xAxis)
      ? next.xAxis.map((item) => applyAxisTheme(item, tokens))
      : applyAxisTheme(next.xAxis, tokens)
  }

  if (next.yAxis) {
    next.yAxis = Array.isArray(next.yAxis)
      ? next.yAxis.map((item) => applyAxisTheme(item, tokens))
      : applyAxisTheme(next.yAxis, tokens)
  }

  return next
}
