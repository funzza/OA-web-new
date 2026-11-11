/**
 * OaChart 图表色盘运行时读取（T-0035）
 *
 * 色值一律来自设计令牌 `src/styles/tokens.scss` 的 `--chart-color-1..8`
 * （D18 门禁：组件内严禁硬编码色值）；canvas/svg 无法直接引用 CSS 变量，
 * 因此在挂载时经 getComputedStyle 读取令牌实际值注入 ECharts option。
 *
 * 替代旧前端随机色盘（LI-118：stat/charts/BarChart.vue:26-30、
 * PieChart.vue:39-47 的 Math.random 颜色），保证同一数据每次渲染色相一致。
 */

/** 与 tokens.scss 中 --chart-color-N 的数量保持一致 */
export const CHART_COLOR_TOKEN_COUNT = 8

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
    const value = styles.getPropertyValue(`--chart-color-${index}`).trim()
    if (value) palette.push(value)
  }
  return palette
}
