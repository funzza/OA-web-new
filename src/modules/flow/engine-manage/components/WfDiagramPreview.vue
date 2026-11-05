<script setup lang="ts">
/**
 * 流程模板图只读查看组件（LI-081）
 * 对照旧前端 src/views/flow/base/show/WfModShow.vue:1-219，供 /workflow/wfshow
 * 与 /flow/apply 查看流程图复用；渲染同样基于共享基座纯函数与 CSS 设计令牌。
 *
 * 修复旧前端 WfModShow.vue:109 运算符优先级缺陷：
 *   旧写法 `if (!modId && !wfId || wfId <= 0)` 因 && 优先级高于 ||，
 *   实际等价于 `(!modId && !wfId) || (wfId <= 0)`，仅传 modId 时会被误判为空参。
 *   本组件按“有 modId 走 modId、否则走 wfId”的显式优先级判断，不再复现该缺陷。
 */
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getProcModDetailApi, getProcModDetailByWfIdApi } from '@/api/flow/engineManage'
import { parseGraphLinksModel } from '../composables/wfDiagramPure'
import {
  DIAGRAM_CANVAS_HEIGHT,
  DIAGRAM_CANVAS_WIDTH,
  getLinkRenderGeometry,
  getLinkTextPoint,
  getNodeCenter,
  getNodeFillVar,
  getNodeShapePath,
  getNodeTextAttr,
  NODE_CIRCLE_RADIUS
} from '../composables/useWfDiagram'
import type { ModFlowLink, ModFlowNode } from '@/api/flow/engineManage'
import { getNodeFigure } from '../composables/wfDiagramPure'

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

const loading = ref(false)
const nodes = ref<ModFlowNode[]>([])
const links = ref<ModFlowLink[]>([])

/** 标题（对齐旧 WfModShow.vue:73-81） */
const displayCaption = computed(() => {
  const wfName = String(props.wfName ?? '').trim()
  if (wfName) return `【${wfName}】模板流程图`
  return props.caption || '模板流程图'
})

/** 判断入参是否有效（规避旧版运算符优先级缺陷） */
function toPositiveNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? num : 0
}

async function loadModData() {
  const modId = toPositiveNumber(props.modId)
  const wfId = toPositiveNumber(props.wfId)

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

/** 节点文本定位与配色（菱形文本置于图形下方，避免挤压） */
function nodeTextAttr(stepType: unknown): { y: number; fill: string } {
  return getNodeTextAttr(stepType)
}

/** 节点位移变换（loc 为图形中心坐标） */
function nodeTransform(node: ModFlowNode): string {
  const center = getNodeCenter(node)
  return `translate(${center.x} ${center.y})`
}

/** 取连线两端节点，任一缺失返回 null（脏数据保护） */
function findLinkNodes(link: ModFlowLink): [ModFlowNode, ModFlowNode] | null {
  const from = nodes.value.find((item) => item.key === link.from)
  const to = nodes.value.find((item) => item.key === link.to)
  return from && to ? [from, to] : null
}

/** 连线起止坐标（末端已按箭头长度回缩） */
function linkLineAttr(link: ModFlowLink) {
  const pair = findLinkNodes(link)
  if (!pair) return null
  const { x1, y1, x2, y2 } = getLinkRenderGeometry(pair[0], pair[1])
  return { x1, y1, x2, y2 }
}

/** 连线箭头三角路径 */
function linkArrowPath(link: ModFlowLink): string {
  const pair = findLinkNodes(link)
  return pair ? getLinkRenderGeometry(pair[0], pair[1]).arrow : ''
}

/** 连线条件文本锚点 */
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

    <!-- 图例（对齐旧 WfModShow.vue:8-15） -->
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

    <div class="preview-canvas-scroll" :style="{ height: `${height}px` }">
      <svg
        v-if="nodes.length > 0"
        class="preview-canvas"
        :width="DIAGRAM_CANVAS_WIDTH"
        :height="DIAGRAM_CANVAS_HEIGHT"
      >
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
          <circle
            v-if="getNodeFigure(node.stepType) === 'Circle'"
            class="preview-node-shape"
            :r="NODE_CIRCLE_RADIUS"
            :fill="getNodeFillVar(node.stepType)"
          />
          <path
            v-else
            class="preview-node-shape"
            :d="getNodeShapePath(node.stepType)"
            :fill="getNodeFillVar(node.stepType)"
          />
          <text class="preview-node-text" v-bind="nodeTextAttr(node.stepType)">
            {{ node.text }}
          </text>
        </g>
      </svg>

      <div v-else class="preview-empty">
        <p class="preview-empty-text">暂无流程图数据</p>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.wf-diagram-preview {
  width: 100%;
}

.preview-header {
  padding: 8px 4px 12px;
}

.preview-caption {
  margin: 0;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.preview-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-bottom: none;
  border-radius: var(--radius-card) var(--radius-card) 0 0;
  background-color: var(--bg);
  font-size: var(--font-size-small);
  color: var(--text);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legend-swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 2px;
}

.legend-passed {
  background: var(--flow-node-passed);
}

.legend-current {
  background: var(--flow-node-current);
}

.legend-wait {
  background: var(--flow-node-wait);
}

.preview-canvas-scroll {
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 0 0 var(--radius-card) var(--radius-card);
  background-color: var(--card);
}

.preview-canvas {
  display: block;
}

.preview-link-line {
  stroke: var(--flow-edge-stroke);
  stroke-width: 1.5;
}

.preview-link-arrow {
  fill: var(--flow-edge-stroke);
}

.preview-link-text {
  fill: var(--flow-edge-text);
  font-size: var(--font-size-mini);
  text-anchor: middle;
}

.preview-node-shape {
  stroke: var(--flow-node-stroke);
  stroke-width: 1;
}

.preview-node-text {
  font-size: var(--font-size-mini);
  text-anchor: middle;
  dominant-baseline: middle;
}

.preview-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.preview-empty-text {
  margin: 0;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
