<script setup lang="ts">
/**
 * 流程模板图只读查看组件（LI-081 / D28 P0-4）
 * 对照旧前端 src/views/flow/base/show/WfModShow.vue:1-219，供 /workflow/wfshow
 * 与 /flow/apply 查看流程图复用；与设计器共享自适应节点宽、点阵网格与缩放复位基座。
 */
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getProcModDetailApi, getProcModDetailByWfIdApi } from '@/api/flow/engineManage'
import { getNodeFigure, parseGraphLinksModel } from '../composables/wfDiagramPure'
import {
  DIAGRAM_ZOOM_MAX,
  DIAGRAM_ZOOM_MIN,
  DIAGRAM_ZOOM_STEP,
  NODE_CIRCLE_RADIUS,
  clampDiagramZoom,
  computeDiagramBounds,
  formatNodeDisplayText,
  getLinkRenderGeometry,
  getLinkTextPoint,
  getNodeCenter,
  getNodeFillVar,
  getNodeShapePath,
  getNodeTextAttr
} from '../composables/useWfDiagram'
import type { ModFlowLink, ModFlowNode } from '@/api/flow/engineManage'

const props = withDefaults(
  defineProps<{
    /** 模板 ID（加载方式一，优先级高于 wfId） */
    modId?: number | string | null
    /** 流程应用 ID（加载方式二） */
    wfId?: number | string | null
    /** 流程名称（用于标题） */
    wfName?: string
    /** 默认标题 */
    caption?: string
    /** 画布高度 */
    height?: number
  }>(),
  {
    modId: null,
    wfId: null,
    wfName: '',
    caption: '',
    height: 520
  }
)

const gridPatternId = `wf-preview-grid-${useId()}`
const previewScrollRef = ref<HTMLDivElement | null>(null)
const loading = ref(false)
const nodes = ref<ModFlowNode[]>([])
const links = ref<ModFlowLink[]>([])
const zoom = ref<number>(1)

const displayCaption = computed(() => {
  const wfName = String(props.wfName ?? '').trim()
  if (wfName) return `【${wfName}】模板流程图`
  return props.caption || '模板流程图'
})

const canvasBounds = computed(() => computeDiagramBounds(nodes.value))
const canvasViewBox = computed(
  () =>
    `${canvasBounds.value.minX} ${canvasBounds.value.minY} ${canvasBounds.value.width} ${canvasBounds.value.height}`
)
const svgWidth = computed(() => Math.round(canvasBounds.value.width * zoom.value))
const svgHeight = computed(() => Math.round(canvasBounds.value.height * zoom.value))
const zoomPercent = computed(() => `${Math.round(zoom.value * 100)}%`)

function handleZoomIn() {
  zoom.value = clampDiagramZoom(zoom.value + DIAGRAM_ZOOM_STEP)
}

function handleZoomOut() {
  zoom.value = clampDiagramZoom(zoom.value - DIAGRAM_ZOOM_STEP)
}

function handleResetView() {
  zoom.value = 1
  void nextTick(() => {
    const el = previewScrollRef.value
    if (!el) return
    const bounds = canvasBounds.value
    const centerPxX = (bounds.contentCenterX - bounds.minX) * zoom.value
    const centerPxY = (bounds.contentCenterY - bounds.minY) * zoom.value
    el.scrollLeft = Math.max(0, Math.round(centerPxX - el.clientWidth / 2))
    el.scrollTop = Math.max(0, Math.round(centerPxY - el.clientHeight / 2))
  })
}

function toPositiveNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? num : 0
}

async function loadModData() {
  const modId = toPositiveNumber(props.modId)
  const wfId = toPositiveNumber(props.wfId)
  zoom.value = 1

  if (modId <= 0 && wfId <= 0) {
    ElMessage.error('未找到您所配置的流程模板')
    nodes.value = []
    links.value = []
    return
  }

  loading.value = true
  try {
    const detail =
      modId > 0 ? await getProcModDetailApi(modId) : await getProcModDetailByWfIdApi(wfId)
    const model = parseGraphLinksModel(detail)
    nodes.value = model.nodes
    links.value = model.links
    if (model.nodes.length <= 0) {
      ElMessage.error('未找到您所配置的流程模板')
    }
  } catch {
    nodes.value = []
    links.value = []
    ElMessage.error('加载流程模板数据失败，请重试。')
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.modId, props.wfId],
  () => {
    loadModData()
  }
)

onMounted(() => {
  loadModData()
})

function nodeTextAttr(stepType: unknown): { y: number; fill: string } {
  return getNodeTextAttr(stepType)
}

function nodeTransform(node: ModFlowNode): string {
  const center = getNodeCenter(node)
  return `translate(${center.x} ${center.y})`
}

function findLinkNodes(link: ModFlowLink): [ModFlowNode, ModFlowNode] | null {
  const from = nodes.value.find((item) => item.key === link.from)
  const to = nodes.value.find((item) => item.key === link.to)
  return from && to ? [from, to] : null
}

function linkLineAttr(link: ModFlowLink) {
  const pair = findLinkNodes(link)
  if (!pair) return null
  const { x1, y1, x2, y2 } = getLinkRenderGeometry(pair[0], pair[1])
  return { x1, y1, x2, y2 }
}

function linkArrowPath(link: ModFlowLink): string {
  const pair = findLinkNodes(link)
  return pair ? getLinkRenderGeometry(pair[0], pair[1]).arrow : ''
}

function linkTextPoint(link: ModFlowLink) {
  const pair = findLinkNodes(link)
  return pair ? getLinkTextPoint(pair[0], pair[1]) : { x: 0, y: 0 }
}
</script>

<template>
  <div v-loading="loading" class="wf-diagram-preview">
    <div class="preview-header">
      <h3 class="preview-caption">{{ displayCaption }}</h3>
    </div>

    <div class="preview-legend">
      <span class="legend-item">
        <i class="legend-swatch legend-passed" />
        <span>已完成步骤</span>
      </span>
      <span class="legend-item">
        <i class="legend-swatch legend-current" />
        <span>待处理步骤</span>
      </span>
      <span class="legend-item">
        <i class="legend-swatch legend-wait" />
        <span>未经过步骤</span>
      </span>
    </div>

    <div class="preview-canvas-wrap">
      <div
        v-if="nodes.length > 0"
        class="preview-controls"
        role="toolbar"
        aria-label="流程图视图控制"
      >
        <button
          type="button"
          class="preview-ctrl-btn"
          aria-label="缩小画布"
          :disabled="zoom <= DIAGRAM_ZOOM_MIN"
          @click="handleZoomOut"
        >
          −
        </button>
        <span class="preview-zoom-label oa-num">{{ zoomPercent }}</span>
        <button
          type="button"
          class="preview-ctrl-btn"
          aria-label="放大画布"
          :disabled="zoom >= DIAGRAM_ZOOM_MAX"
          @click="handleZoomIn"
        >
          +
        </button>
        <button
          type="button"
          class="preview-ctrl-btn"
          aria-label="居中复位"
          @click="handleResetView"
        >
          居中复位
        </button>
      </div>

      <div ref="previewScrollRef" class="preview-canvas-scroll" :style="{ height: `${height}px` }">
        <svg
          v-if="nodes.length > 0"
          class="preview-canvas"
          :width="svgWidth"
          :height="svgHeight"
          :viewBox="canvasViewBox"
        >
          <defs>
            <pattern :id="gridPatternId" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" class="preview-grid-dot" />
            </pattern>
          </defs>
          <rect
            class="preview-grid-bg"
            :x="canvasBounds.minX"
            :y="canvasBounds.minY"
            :width="canvasBounds.width"
            :height="canvasBounds.height"
            :fill="`url(#${gridPatternId})`"
          />

          <template v-for="link in links" :key="link.lineId">
            <g v-if="linkLineAttr(link)" class="preview-link">
              <line v-bind="linkLineAttr(link)" class="preview-link-line" />
              <path class="preview-link-arrow" :d="linkArrowPath(link)" />
              <text
                v-if="link.text"
                class="preview-link-text"
                :x="linkTextPoint(link).x"
                :y="linkTextPoint(link).y"
              >
                {{ link.text }}
              </text>
            </g>
          </template>

          <g
            v-for="node in nodes"
            :key="node.key"
            class="preview-node"
            :transform="nodeTransform(node)"
          >
            <title>{{ node.text }}</title>
            <circle
              v-if="getNodeFigure(node.stepType) === 'Circle'"
              class="preview-node-shape"
              :r="NODE_CIRCLE_RADIUS"
              :fill="getNodeFillVar(node.stepType)"
            />
            <path
              v-else
              class="preview-node-shape"
              :d="getNodeShapePath(node.stepType, node.text)"
              :fill="getNodeFillVar(node.stepType)"
            />
            <text class="preview-node-text" v-bind="nodeTextAttr(node.stepType)">
              {{ formatNodeDisplayText(node.text, node.stepType) }}
            </text>
          </g>
        </svg>

        <div v-else class="preview-empty">
          <p class="preview-empty-text">暂无流程图数据</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./wf-diagram-preview.scss"></style>
