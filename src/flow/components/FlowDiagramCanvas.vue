<script setup lang="ts">
/**
 * LogicFlow 流程图只读渲染画布（T-0104 居中适配 + 缩放工具条升级）
 * 依据：WfInstShow.vue、WfModShow.vue 与 D28
 * 严守 D18 颜色门禁：本文件零硬编码色值，统一使用 CSS 变量。
 */

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import LogicFlow from '@logicflow/core'
import '@logicflow/core/dist/index.css'
import type { LfGraphData, LfNode } from '../diagram/types'

const FIT_PADDING_PX = 48
const MAX_FIT_SCALE = 1.15
const MIN_ZOOM_SCALE = 0.4
const MAX_ZOOM_SCALE = 2
const AUTO_HEIGHT_EMPTY = 340
const AUTO_HEIGHT_MIN = 300
const AUTO_HEIGHT_MAX = 480
const AUTO_HEIGHT_VERTICAL_PADDING = 180

const props = withDefaults(
  defineProps<{
    graphData: LfGraphData
    height?: number
    showLegend?: boolean
    hint?: string
  }>(),
  {
    height: undefined,
    showLegend: true,
    hint: ''
  }
)

const resolvedHeight = computed<number>(() => {
  if (typeof props.height === 'number' && Number.isFinite(props.height) && props.height > 0) {
    return props.height
  }
  const nodes = props.graphData.nodes
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return AUTO_HEIGHT_EMPTY
  }
  let minY = Infinity
  let maxY = -Infinity
  for (const node of nodes) {
    if (typeof node.y === 'number' && Number.isFinite(node.y)) {
      if (node.y < minY) minY = node.y
      if (node.y > maxY) maxY = node.y
    }
  }
  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
    return AUTO_HEIGHT_EMPTY
  }
  const ySpan = Math.max(0, maxY - minY)
  return Math.min(
    AUTO_HEIGHT_MAX,
    Math.max(AUTO_HEIGHT_MIN, Math.round(ySpan + AUTO_HEIGHT_VERTICAL_PADDING))
  )
})

const emit = defineEmits<{
  (e: 'nodeClick', node: LfNode): void
}>()

const containerRef = ref<HTMLDivElement>()
const zoomPercent = ref<number>(100)
let lf: LogicFlow | null = null
let resizeObserver: ResizeObserver | null = null

function syncZoomPercent(): void {
  if (!lf || typeof lf.getTransform !== 'function') {
    zoomPercent.value = 100
    return
  }
  const transform = lf.getTransform()
  const scale = transform?.SCALE_X
  if (typeof scale === 'number' && Number.isFinite(scale) && scale > 0) {
    zoomPercent.value = Math.round(scale * 100)
  }
}

/** 适配视图并钳制最大缩放上限，随后垂直/水平居中，消除上半屏留空贴底问题 */
function fitAndCenterGraph(): void {
  if (!lf) return
  lf.fitView(FIT_PADDING_PX, FIT_PADDING_PX)

  if (typeof lf.getTransform === 'function') {
    const scale = lf.getTransform()?.SCALE_X
    if (typeof scale === 'number' && Number.isFinite(scale) && scale > MAX_FIT_SCALE) {
      if (typeof lf.zoom === 'function') {
        lf.zoom(MAX_FIT_SCALE)
      } else if (typeof lf.resetZoom === 'function') {
        lf.resetZoom()
      }
    }
  }

  if (typeof lf.translateCenter === 'function') {
    lf.translateCenter()
  }
  syncZoomPercent()
}

function handleZoomIn(): void {
  if (!lf || typeof lf.zoom !== 'function') return
  lf.zoom(true)
  syncZoomPercent()
}

function handleZoomOut(): void {
  if (!lf || typeof lf.zoom !== 'function') return
  lf.zoom(false)
  syncZoomPercent()
}

function handleFitView(): void {
  fitAndCenterGraph()
}

function renderGraph(): void {
  if (!lf || !containerRef.value) return
  const { clientWidth, clientHeight } = containerRef.value
  if (clientWidth === 0 || clientHeight === 0) return

  lf.render({
    nodes: props.graphData.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      x: n.x,
      y: n.y,
      text: { value: n.text.value, x: n.x, y: n.y },
      properties: n.properties ?? {}
    })),
    edges: props.graphData.edges.map((e) => ({
      id: e.id,
      type: e.type || 'polyline',
      sourceNodeId: e.sourceNodeId,
      targetNodeId: e.targetNodeId,
      text: e.text ?? '',
      properties: e.properties ?? {}
    }))
  })

  fitAndCenterGraph()
}

onMounted(() => {
  if (!containerRef.value) return

  lf = new LogicFlow({
    container: containerRef.value,
    edgeType: 'polyline',
    isSilentMode: true,
    stopMoveGraph: false,
    grid: false,
    adjustNodePosition: false,
    keyboard: { enabled: false }
  })

  if (typeof lf.setZoomMiniSize === 'function') {
    lf.setZoomMiniSize(MIN_ZOOM_SCALE)
  }
  if (typeof lf.setZoomMaxSize === 'function') {
    lf.setZoomMaxSize(MAX_ZOOM_SCALE)
  }

  lf.setTheme({
    rect: {
      width: 150,
      height: 40,
      fill: 'var(--flow-node-wait)',
      stroke: 'var(--flow-node-stroke)'
    },
    circle: { r: 26, fill: 'var(--flow-node-wait)', stroke: 'var(--flow-node-stroke)' },
    diamond: { rx: 30, ry: 30, fill: 'var(--flow-mod-branch)', stroke: 'var(--flow-node-stroke)' },
    nodeText: { color: 'var(--flow-node-text)', fontSize: 12 },
    edgeText: { fontSize: 12, textWidth: 60, color: 'var(--flow-edge-text)' },
    baseEdge: { stroke: 'var(--flow-edge-stroke)', strokeWidth: 2 },
    polyline: { stroke: 'var(--flow-edge-stroke)', strokeWidth: 2 }
  })

  lf.on('node:click', (data: unknown) => {
    emit('nodeClick', data as LfNode)
  })

  renderGraph()

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          renderGraph()
        }
      }
    })
    resizeObserver.observe(containerRef.value)
  }
})

watch(
  () => props.graphData,
  () => {
    renderGraph()
  },
  { deep: true }
)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  lf?.destroy()
  lf = null
})
</script>

<template>
  <div class="flow-diagram-canvas">
    <!-- 顶部图例栏 -->
    <div v-if="props.showLegend" class="diagram-legend">
      <div class="legend-items">
        <span class="legend-item">
          <i class="swatch swatch-passed" />
          <span>已完成步骤</span>
        </span>
        <span class="legend-item">
          <i class="swatch swatch-current" />
          <span>待处理步骤</span>
        </span>
        <span class="legend-item">
          <i class="swatch swatch-wait" />
          <span>未经过步骤</span>
        </span>
      </div>
      <div class="legend-extra">
        <slot name="extra">
          <span v-if="props.hint" class="hint-text">
            <el-icon class="hint-icon"
              ><svg viewBox="0 0 1024 1024">
                <path
                  fill="currentColor"
                  d="M512 64a448 448 0 1 1 0 896 448 448 0 0 1 0-896m0 832a384 384 0 1 0 0-768 384 384 0 0 0 0 768m-48-288h96v96h-96zm0-352h96v288h-96z"
                /></svg
            ></el-icon>
            {{ props.hint }}
          </span>
        </slot>
      </div>
    </div>

    <!-- LogicFlow 流程图画布容器 + 右上角浮点缩放工具条（彻底避开底部吸底操作栏） -->
    <div class="lf-canvas-stage">
      <div
        ref="containerRef"
        class="lf-canvas-container"
        :style="{ height: `${resolvedHeight}px` }"
      />

      <div class="diagram-zoom-toolbar no-print" role="toolbar" aria-label="流程图缩放控制">
        <button
          type="button"
          class="zoom-btn"
          title="缩小"
          aria-label="缩小流程图"
          @click="handleZoomOut"
        >
          −
        </button>
        <span class="zoom-level oa-num" aria-live="polite">{{ zoomPercent }}%</span>
        <button
          type="button"
          class="zoom-btn"
          title="放大"
          aria-label="放大流程图"
          @click="handleZoomIn"
        >
          +
        </button>
        <span class="zoom-sep" aria-hidden="true" />
        <button
          type="button"
          class="zoom-btn zoom-fit-btn"
          title="居中适配"
          aria-label="居中适配流程图"
          @click="handleFitView"
        >
          适配
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.flow-diagram-canvas {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--card);
  overflow: hidden;
}

.diagram-legend {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
  font-size: var(--font-size-small);
  color: var(--text);
  flex-wrap: wrap;
  gap: 12px;
}

.legend-items {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 2px;

  &.swatch-passed {
    background: var(--flow-node-passed);
  }

  &.swatch-current {
    background: var(--flow-node-current);
  }

  &.swatch-wait {
    background: var(--flow-node-wait);
  }
}

.legend-extra {
  display: inline-flex;
  align-items: center;
  font-size: var(--font-size-small);
}

.hint-text {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--blue);
}

.hint-icon {
  font-size: var(--font-size-small);
}

.lf-canvas-stage {
  position: relative;
  width: 100%;
}

.lf-canvas-container {
  width: 100%;
  overflow: auto;
  background: var(--card);
}

.diagram-zoom-toolbar {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  border-radius: var(--radius-button);
  background: var(--bg-overlay);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-2);
}

.zoom-btn {
  height: 26px;
  min-width: 26px;
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-2);
  font-size: var(--font-size-caption);
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition:
    background var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--blue-pale);
    color: var(--blue);
  }
}

.zoom-fit-btn {
  padding: 0 8px;
  font-size: var(--font-size-mini);
  font-weight: 500;
}

.zoom-level {
  min-width: 40px;
  text-align: center;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.zoom-sep {
  width: 1px;
  height: 14px;
  background: var(--line);
  margin: 0 2px;
}
</style>
