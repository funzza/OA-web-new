<script setup lang="ts">
/**
 * 通用 ECharts 图表封装（T-0035，承接 LI-118 裁定）
 *
 * - 按需引入 echarts/core + bar/line/pie + 常用组件（控制构建体积，
 *   替代旧全量 `import * as echarts from 'echarts'`，旧 performance/charts/LineChart.vue:8）
 * - 默认色盘读取设计令牌 --chart-color-1..8（chartPalette.ts），确定性替代
 *   旧 vue-chartjs 随机色盘（旧 stat/charts/BarChart.vue:26-30、PieChart.vue:39-47）；
 *   业务方 option 显式传入 color 时以业务方为准
 * - ResizeObserver 自适应容器尺寸；组件卸载 dispose() 释放实例；
 *   option 更新走 setOption 不重复 init，杜绝内存泄漏
 * - 内置 loading（echarts.showLoading）与空数据态（el-empty）
 * - 修复旧实现缺陷：不再以固定 DOM id 初始化（旧 performance/charts/LineChart.vue:33
 *   同页多实例互绑），容器 ref 为组件实例私有
 */
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  TitleComponent,
  ToolboxComponent,
  TooltipComponent
} from 'echarts/components'
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers'
import type {
  EChartsOption,
  TooltipComponentFormatterCallbackParams,
  TooltipComponentOption
} from 'echarts'
import type { EChartsType } from 'echarts/core'
import { escapeHtml } from '@/core/utils/escapeHtml'
import { useSettingStore } from '@/stores/setting'
import {
  applyChartThemeDefaults,
  buildChartLoadingTheme,
  readChartPalette,
  readChartThemeTokens
} from './chartPalette'

// 模块级注册（幂等）：本卡交付范围内全部业务图均由 bar/line/pie 承接；
// 后续如需新增图表类型，走公共层单独任务卡扩本清单
echarts.use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  ToolboxComponent,
  MarkLineComponent,
  MarkPointComponent,
  DataZoomComponent,
  CanvasRenderer,
  SVGRenderer
])

const props = withDefaults(
  defineProps<{
    /** 完整 ECharts option（推荐经 chartPresets.ts 预设纯函数组装） */
    option?: EChartsOption
    /** 渲染器：canvas 性能优先（默认），svg 便于无 canvas 环境（单测/打印） */
    renderer?: 'canvas' | 'svg'
    /** 图表容器高度（CSS 长度值） */
    height?: string
    /** 加载态：echarts.showLoading 遮罩 */
    loading?: boolean
    /** 空数据态：显示 el-empty 并清空画布 */
    empty?: boolean
    /** 空数据文案 */
    emptyText?: string
  }>(),
  {
    option: undefined,
    renderer: 'canvas',
    height: '320px',
    loading: false,
    empty: false,
    emptyText: '暂无数据'
  }
)

const containerRef = ref<HTMLDivElement | null>(null)
const chartInstance = shallowRef<EChartsType | null>(null)
let resizeObserver: ResizeObserver | null = null

/** 兼容未挂载 Pinia 的孤立组件单测：有 Pinia 时自动响应主题切换 */
function resolveSettingStore(): ReturnType<typeof useSettingStore> | null {
  try {
    return useSettingStore()
  } catch {
    return null
  }
}

const settingStore = resolveSettingStore()

/** 从 ECharts Tooltip 单项中安全提取并转义展示值 */
function formatSafeTooltipValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-'
  if (Array.isArray(value)) {
    return value.map((item) => escapeHtml(item)).join(', ')
  }
  if (typeof value === 'object' && 'value' in value) {
    return formatSafeTooltipValue(Reflect.get(value, 'value'))
  }
  return escapeHtml(value)
}

/** 读取 ECharts Tooltip 参数对象上的可选字段 */
function readParamField(param: object, key: string): unknown {
  return key in param ? Reflect.get(param, key) : undefined
}

/**
 * 默认安全 Tooltip 格式化兜底（T-0083 / SEC-017，免疫 echarts@5.6.0 CVE-2026-45249）
 * 仅在业务未显式配置 tooltip.formatter 时注入，确保所有数据文本经 escapeHtml 转义。
 */
function formatSafeDefaultTooltip(params: TooltipComponentFormatterCallbackParams): string {
  if (Array.isArray(params)) {
    if (params.length === 0) return ''
    const first = params[0]
    const rawHeader =
      readParamField(first, 'axisValueLabel') ??
      readParamField(first, 'axisValue') ??
      first.name ??
      ''
    const header = escapeHtml(rawHeader)
    const rows = params.map((item) => {
      const label = escapeHtml(item.seriesName || item.name || '')
      const valText = formatSafeTooltipValue(item.value)
      return label ? `${label}: ${valText}` : valText
    })
    return header ? [header, ...rows].join('<br/>') : rows.join('<br/>')
  }
  const seriesTitle = escapeHtml(params.seriesName ?? '')
  const rawName =
    params.name ||
    readParamField(params, 'axisValueLabel') ||
    readParamField(params, 'axisValue') ||
    ''
  const nameText = escapeHtml(rawName)
  const valText = formatSafeTooltipValue(params.value)
  const rawPercent = readParamField(params, 'percent')
  const percentText =
    typeof rawPercent === 'number' && Number.isFinite(rawPercent) ? ` (${rawPercent}%)` : ''
  const body = nameText ? `${nameText}: ${valText}${percentText}` : `${valText}${percentText}`
  return seriesTitle ? `${seriesTitle}<br/>${body}` : body
}

function applySafeTooltipFallback(tooltip: TooltipComponentOption): TooltipComponentOption {
  if (tooltip.formatter !== undefined) return tooltip
  return {
    ...tooltip,
    formatter: formatSafeDefaultTooltip
  }
}

/** 业务 option 未显式给色值时注入令牌色盘与主题默认色，并为未自定义 formatter 的 tooltip 注入安全转义兜底 */
function buildFullOption(option: EChartsOption | undefined): EChartsOption | undefined {
  if (!option) return undefined
  const themed = applyChartThemeDefaults(option, readChartPalette(), readChartThemeTokens())
  if (!themed.tooltip) return themed
  return {
    ...themed,
    tooltip: Array.isArray(themed.tooltip)
      ? themed.tooltip.map(applySafeTooltipFallback)
      : applySafeTooltipFallback(themed.tooltip)
  }
}

/** 应用当前 option（notMerge 整体替换，序列增删不残留旧配置） */
function applyOption() {
  const instance = chartInstance.value
  const fullOption = buildFullOption(props.option)
  if (!instance || props.empty) return
  if (!fullOption) {
    instance.clear()
    return
  }
  instance.setOption(fullOption, { notMerge: true })
}

function syncLoading() {
  const instance = chartInstance.value
  if (!instance || props.empty) return
  if (props.loading) {
    const loadingTheme = buildChartLoadingTheme(readChartThemeTokens())
    if (Object.keys(loadingTheme).length > 0) {
      instance.showLoading('default', loadingTheme)
    } else {
      instance.showLoading()
    }
  } else {
    instance.hideLoading()
  }
}

function syncEmpty() {
  const instance = chartInstance.value
  if (!instance) return
  if (props.empty) {
    instance.clear()
    instance.hideLoading()
  } else {
    applyOption()
    syncLoading()
  }
}

onMounted(() => {
  if (!containerRef.value) return
  chartInstance.value = echarts.init(containerRef.value, undefined, {
    renderer: props.renderer
  })
  syncEmpty()
  syncLoading()
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      chartInstance.value?.resize()
    })
    resizeObserver.observe(containerRef.value)
  }
})

watch(
  () => props.option,
  () => {
    applyOption()
  },
  { deep: true }
)

watch(
  () => props.loading,
  () => {
    syncLoading()
  }
)

watch(
  () => props.empty,
  () => {
    syncEmpty()
  }
)

if (settingStore) {
  watch(
    () => settingStore.theme,
    () => {
      applyOption()
      syncLoading()
    }
  )
}

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  const instance = chartInstance.value
  if (instance && !instance.isDisposed()) {
    instance.dispose()
  }
  chartInstance.value = null
})

/** 暴露底层实例：供单测断言与业务方高级用法（dispatchAction 等） */
function getChartInstance(): EChartsType | null {
  return chartInstance.value
}

defineExpose({ getChartInstance })
</script>

<template>
  <div class="oa-chart" :style="{ height: props.height }">
    <div ref="containerRef" class="oa-chart-canvas" />
    <div v-if="props.empty" class="oa-chart-empty">
      <el-empty :description="props.emptyText" :image-size="72" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.oa-chart {
  position: relative;
  width: 100%;

  .oa-chart-canvas {
    width: 100%;
    height: 100%;
  }

  .oa-chart-empty {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--muted);
    background-color: var(--card);
  }
}
</style>
