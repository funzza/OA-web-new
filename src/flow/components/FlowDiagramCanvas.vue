<script setup lang="ts">
/**
 * LogicFlow 流程图只读渲染画布
 * 依据：WfInstShow.vue:8-21、WfModShow.vue:8-20 与 phase0 小样 FlowChartView.vue
 * 严守 D18 颜色门禁：本文件零硬编码色值，统一使用 CSS 变量
 */

import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import LogicFlow from '@logicflow/core'
import '@logicflow/core/dist/index.css'
import type { LfGraphData, LfNode } from '../diagram/types'

const props = withDefaults(
  defineProps<{
    graphData: LfGraphData
    height?: number
    showLegend?: boolean
    hint?: string
  }>(),
  {
    height: 520,
    showLegend: true,
    hint: ''
  }
)

const emit = defineEmits<{
  (e: 'nodeClick', node: LfNode): void
}>()

const containerRef = ref<HTMLDivElement>()
let lf: LogicFlow | null = null
let resizeObserver: ResizeObserver | null = null

function renderGraph() {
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

  lf.fitView()
}

onMounted(() => {
  if (!containerRef.value) return

  lf = new LogicFlow({
    container: containerRef.value,
    edgeType: 'polyline',
    isSilentMode: true,
    stopMoveGraph: true,
    grid: false,
    adjustNodePosition: false,
    keyboard: { enabled: false }
  })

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

    <!-- LogicFlow 流程图画布容器 -->
    <div ref="containerRef" class="lf-canvas-container" :style="{ height: `${props.height}px` }" />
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

.lf-canvas-container {
  width: 100%;
  overflow: auto;
  background: var(--card);
}
</style>
