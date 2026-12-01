<script setup lang="ts">
/**
 * 交互式流程图设计器（LI-081 / D28 P0-4：原生 Vue 3 + SVG/DOM，零 go.js / jQuery / layer 依赖）
 * 对照旧前端 src/views/flow/base/draw/WfDraw.vue:1-397（绘制页签与 /workflow/wfdraw 复用）。
 *
 * stepType 运行时取值契约（与旧前端、后端 workflow-engine Activity 常量四方一致）：
 *   开始 = 0、结束 = 1、工作环节 = 2、分支 = 4、聚合 = 5
 *
 * D28 / P0-4 升级要点：
 * - 工作节点宽度按文本字数自适应（getNodeRectWidth），兼容旧 GoJS 存量紧凑 loc 坐标且零叠压；
 * - 画布新增点阵参考网格、右上角缩放/居中复位控制条与非破坏性「一键整理布局」按钮；
 * - 左侧调色板扩至 152px，按钮显式白底与色块描边根治分支/聚合隐身。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, toRefs, useId, watch } from 'vue'
import TacheSelectorDialog from '@/modules/flow/engine-manage/components/TacheSelectorDialog.vue'
import WfDrawHelpDialog from '@/modules/flow/engine-manage/components/WfDrawHelpDialog.vue'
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
  getNodeTextAttr,
  useWfDiagram
} from '../composables/useWfDiagram'
import type { ModFlowLink, ModFlowNode } from '@/api/flow/engineManage'
import { getNodeFigure, WfStepType } from '../composables/wfDiagramPure'

const props = withDefaults(
  defineProps<{
    /** 当前流程模板（{ modId, modName }），对齐旧 WfDraw.vue processMod */
    processMod?: { modId?: number | string; modName?: string } | null
  }>(),
  { processMod: null }
)

const emit = defineEmits<{ (e: 'saved'): void }>()

const diagram = useWfDiagram()
const { selectedNodeKey, selectedLinkId, linkSourceKey } = toRefs(diagram)

const gridPatternId = `wf-designer-grid-${useId()}`
const canvasScrollRef = ref<HTMLDivElement | null>(null)
const zoom = ref<number>(1)
const helpVisible = ref(false)

/** 左侧调色板五类节点（对齐旧 flow-desinger.js:50-66 initToolbar 节点集合） */
const paletteItems = [
  { stepType: WfStepType.START, label: '开始', shapeClass: 'is-circle' },
  { stepType: WfStepType.TASK, label: '工作环节', shapeClass: 'is-rect' },
  { stepType: WfStepType.BRANCH, label: '分支', shapeClass: 'is-diamond' },
  { stepType: WfStepType.MERGE, label: '聚合', shapeClass: 'is-diamond' },
  { stepType: WfStepType.END, label: '结束', shapeClass: 'is-circle' }
]

const caption = computed(() => {
  const modName = props.processMod?.modName
  return modName && String(modName).trim() ? `【${modName}】流程绘制` : '流程模板绘制'
})

const canvasBounds = computed(() => computeDiagramBounds(diagram.nodes))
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

function scrollToContentCenter() {
  void nextTick(() => {
    const el = canvasScrollRef.value
    if (!el) return
    const bounds = canvasBounds.value
    const centerPxX = (bounds.contentCenterX - bounds.minX) * zoom.value
    const centerPxY = (bounds.contentCenterY - bounds.minY) * zoom.value
    const targetLeft = Math.max(0, Math.round(centerPxX - el.clientWidth / 2))
    const targetTop = Math.max(0, Math.round(centerPxY - el.clientHeight / 2))
    el.scrollLeft = targetLeft
    el.scrollTop = targetTop
  })
}

function handleResetView() {
  zoom.value = 1
  scrollToContentCenter()
}

function handleAutoLayout() {
  const ok = diagram.autoLayout()
  if (ok) {
    handleResetView()
  }
}

/** 节点位移变换（loc 为图形中心坐标） */
function nodeTransform(node: ModFlowNode): string {
  const center = getNodeCenter(node)
  return `translate(${center.x} ${center.y})`
}

/** 取连线两端节点，任一缺失返回 null（脏数据保护） */
function linkRender(link: ModFlowLink) {
  const from = diagram.nodes.find((item) => item.key === link.from)
  const to = diagram.nodes.find((item) => item.key === link.to)
  if (!from || !to) return null
  const geometry = getLinkRenderGeometry(from, to)
  const text = getLinkTextPoint(from, to)
  return {
    line: { x1: geometry.x1, y1: geometry.y1, x2: geometry.x2, y2: geometry.y2 },
    ...geometry,
    text
  }
}

const renderedLinks = computed(() =>
  diagram.links
    .map((link) => ({ link, geometry: linkRender(link) }))
    .filter(
      (item): item is { link: ModFlowLink; geometry: NonNullable<ReturnType<typeof linkRender>> } =>
        Boolean(item.geometry)
    )
)

watch(
  () => props.processMod,
  () => {
    zoom.value = 1
    diagram.loadDiagram(props.processMod?.modId)
  }
)

onMounted(() => {
  diagram.loadDiagram(props.processMod?.modId)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})

function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  const tagName = target?.tagName
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || target?.isContentEditable) return
  if (event.key === 'Delete' || event.key === 'Backspace') {
    diagram.removeSelected()
  }
}

async function handleSave() {
  const ok = await diagram.saveDiagram(props.processMod?.modId)
  if (ok) {
    emit('saved')
  }
}
</script>

<template>
  <div v-loading="diagram.loading" class="wf-diagram-designer">
    <div class="designer-header card">
      <h3 class="designer-caption">{{ caption }}</h3>
      <div class="designer-actions">
        <el-button :type="diagram.linking ? 'warning' : 'default'" @click="diagram.toggleLinking()">
          {{ diagram.linking ? '退出连线' : '连线' }}
        </el-button>
        <el-button @click="diagram.removeSelected()">删除选中</el-button>
        <el-button :disabled="diagram.nodes.length === 0" @click="handleAutoLayout">
          一键整理布局
        </el-button>
        <el-button type="primary" :loading="diagram.saving" @click="handleSave">
          保存流程设计图
        </el-button>
        <el-button @click="helpVisible = true">绘制指南</el-button>
      </div>
    </div>

    <div class="designer-body card">
      <!-- 左侧节点工具箱 -->
      <div class="designer-palette">
        <p class="palette-title">节点工具箱</p>
        <button
          v-for="item in paletteItems"
          :key="item.stepType"
          type="button"
          class="palette-item"
          @click="diagram.addNode(item.stepType)"
        >
          <i
            class="palette-swatch"
            :class="item.shapeClass"
            :style="{ background: getNodeFillVar(item.stepType) }"
          />
          <span>{{ item.label }}</span>
        </button>
        <p class="palette-hint">点击按钮在画布添加节点</p>
        <p v-if="diagram.linking" class="palette-linking">
          {{ linkSourceKey ? '连线中：请点击目标节点' : '连线中：请点击起始节点' }}
        </p>
      </div>

      <!-- 设计画布与右上角缩放/居中复位控制条 -->
      <div class="designer-canvas-wrap">
        <div class="canvas-controls" role="toolbar" aria-label="画布视图控制">
          <button
            type="button"
            class="canvas-ctrl-btn"
            aria-label="缩小画布"
            title="缩小画布"
            :disabled="zoom <= DIAGRAM_ZOOM_MIN"
            @click="handleZoomOut"
          >
            −
          </button>
          <span class="canvas-zoom-label oa-num">{{ zoomPercent }}</span>
          <button
            type="button"
            class="canvas-ctrl-btn"
            aria-label="放大画布"
            title="放大画布"
            :disabled="zoom >= DIAGRAM_ZOOM_MAX"
            @click="handleZoomIn"
          >
            +
          </button>
          <span class="canvas-ctrl-divider" aria-hidden="true" />
          <button
            type="button"
            class="canvas-ctrl-btn"
            aria-label="居中复位"
            title="重置缩放并居中显示"
            @click="handleResetView"
          >
            居中复位
          </button>
        </div>

        <div ref="canvasScrollRef" class="designer-canvas-scroll">
          <svg
            class="designer-canvas"
            :width="svgWidth"
            :height="svgHeight"
            :viewBox="canvasViewBox"
            @click="diagram.handleCanvasClick()"
          >
            <defs>
              <pattern :id="gridPatternId" width="20" height="20" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" class="canvas-grid-dot" />
              </pattern>
            </defs>

            <rect
              class="canvas-grid-bg"
              :x="canvasBounds.minX"
              :y="canvasBounds.minY"
              :width="canvasBounds.width"
              :height="canvasBounds.height"
              :fill="`url(#${gridPatternId})`"
            />

            <!-- 连线层 -->
            <template v-for="item in renderedLinks" :key="item.link.lineId">
              <g
                v-if="item.geometry"
                class="wf-link"
                :class="{ 'is-selected': item.link.lineId === selectedLinkId }"
              >
                <line v-bind="item.geometry.line" class="wf-link-line" />
                <path class="wf-link-arrow" :d="item.geometry.arrow" />
                <line
                  v-bind="item.geometry.line"
                  class="wf-link-hit"
                  @click.stop="diagram.handleLinkClick(item.link.lineId)"
                  @dblclick.stop="diagram.handleLinkDblClick(item.link.lineId)"
                />
                <text v-if="item.link.text" class="wf-link-text" v-bind="item.geometry.text">
                  {{ item.link.text }}
                </text>
              </g>
            </template>

            <!-- 节点层 -->
            <g
              v-for="node in diagram.nodes"
              :key="node.key"
              class="wf-node"
              :class="{
                'is-selected': node.key === selectedNodeKey,
                'is-link-source': node.key === linkSourceKey
              }"
              :transform="nodeTransform(node)"
              @mousedown.stop="diagram.handleNodeMouseDown(node.key, $event, zoom)"
              @click.stop="diagram.handleNodeClick(node.key)"
              @dblclick.stop="diagram.handleNodeDblClick(node.key)"
            >
              <title>{{ node.text }}</title>
              <circle
                v-if="getNodeFigure(node.stepType) === 'Circle'"
                class="wf-node-shape"
                :r="NODE_CIRCLE_RADIUS"
                :fill="getNodeFillVar(node.stepType)"
              />
              <path
                v-else
                class="wf-node-shape"
                :d="getNodeShapePath(node.stepType, node.text)"
                :fill="getNodeFillVar(node.stepType)"
              />
              <text class="wf-node-text" v-bind="getNodeTextAttr(node.stepType)">
                {{ formatNodeDisplayText(node.text, node.stepType) }}
              </text>
            </g>
          </svg>
        </div>
      </div>
    </div>

    <TacheSelectorDialog
      v-model="diagram.tacheSelectorVisible"
      @confirm="diagram.handleTacheSelected"
      @cancel="diagram.closeTacheSelector()"
    />

    <WfDrawHelpDialog v-model="helpVisible" />
  </div>
</template>

<style scoped lang="scss" src="./wf-diagram-designer.scss"></style>
