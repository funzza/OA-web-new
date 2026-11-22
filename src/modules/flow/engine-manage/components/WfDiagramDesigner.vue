<script setup lang="ts">
/**
 * 交互式流程图设计器（LI-081：原生 Vue 3 + SVG/DOM，零 go.js / jQuery / layer 依赖）
 * 对照旧前端 src/views/flow/base/draw/WfDraw.vue:1-397（绘制页签与 /workflow/wfdraw 复用）。
 *
 * stepType 运行时取值契约（任务卡 §4.2.2 与 LI-081 的“1/2/3/4/5”编号与运行时契约冲突，
 * 按“接口契约零改动”以旧契约为准，以下四方一致）：
 *   开始 = 0、结束 = 1、工作环节 = 2、分支 = 4、聚合 = 5
 * 佐证：旧 static/js/workflow/flow-desinger.js:6-11（WfConstants）、
 * 后端 workflow-engine Activity 常量（javap 实测 TYPE_START=0 / TYPE_END=1 /
 * TYPE_HUMAN=2 / TYPE_BRANCH=4 / TYPE_MERGE=5）、stage 2 src/flow/diagram/types.ts:11-25。
 *
 * 交互模型：左侧调色板点击添加五类节点 → 鼠标拖拽移动（更新 loc 字符串）→
 * 点击选中 → 工具栏「连线」开关后点源节点再点目标节点建立 link →
 * 双击工作节点打开 TacheSelectorDialog 绑环节 → 双击连线编辑条件（text/condition）→
 * 工具栏「删除选中」或 Delete 键删除选中节点/连线 → 保存前 checkFlowDiagramData 拓扑校验。
 */
import { computed, onBeforeUnmount, onMounted, ref, toRefs, watch } from 'vue'
import TacheSelectorDialog from '@/modules/flow/engine-manage/components/TacheSelectorDialog.vue'
import WfDrawHelpDialog from '@/modules/flow/engine-manage/components/WfDrawHelpDialog.vue'
import {
  DIAGRAM_CANVAS_HEIGHT,
  DIAGRAM_CANVAS_WIDTH,
  getLinkRenderGeometry,
  getLinkTextPoint,
  getNodeCenter,
  getNodeFillVar,
  getNodeShapePath,
  getNodeTextAttr,
  NODE_CIRCLE_RADIUS,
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
// toRefs 保证解包后的选中态在响应式更新后依然同步（reactive 属性直接解构会丢失响应性）
const { selectedNodeKey, selectedLinkId, linkSourceKey } = toRefs(diagram)

/** 左侧调色板五类节点（对齐旧 flow-desinger.js:50-66 initToolbar 节点集合） */
const paletteItems = [
  { stepType: WfStepType.START, label: '开始' },
  { stepType: WfStepType.TASK, label: '工作环节' },
  { stepType: WfStepType.BRANCH, label: '分支' },
  { stepType: WfStepType.MERGE, label: '聚合' },
  { stepType: WfStepType.END, label: '结束' }
]

/** 标题：有模板名用【模板名】流程绘制，否则用默认文案（对齐旧 WfDraw.vue:101-111） */
const caption = computed(() => {
  const modName = props.processMod?.modName
  return modName && String(modName).trim() ? `【${modName}】流程绘制` : '流程模板绘制'
})

const helpVisible = ref(false)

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

/** 预计算可渲染连线（脏数据连线在此过滤，模板经 v-if 窄化后不再出现可空访问） */
const renderedLinks = computed(() =>
  diagram.links
    .map((link) => ({ link, geometry: linkRender(link) }))
    .filter(
      (item): item is { link: ModFlowLink; geometry: NonNullable<ReturnType<typeof linkRender>> } =>
        Boolean(item.geometry)
    )
)

/** 加载：监听 processMod 变化并在挂载后初始化（对齐旧 WfDraw.vue:94-119） */
watch(
  () => props.processMod,
  () => {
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

/** Delete 键删除选中（输入框内不拦截，对齐旧“按键盘 Delete 键删除”操作说明） */
function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  const tagName = target?.tagName
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || target?.isContentEditable) return
  if (event.key === 'Delete' || event.key === 'Backspace') {
    diagram.removeSelected()
  }
}

/** 保存：拓扑校验通过后序列化五字段载荷（对齐旧 WfDraw.vue:297-347） */
async function handleSave() {
  const ok = await diagram.saveDiagram(props.processMod?.modId)
  if (ok) {
    emit('saved')
  }
}

/** 加载：监听 processMod 变化并在挂载后初始化（对齐旧 WfDraw.vue:94-119） */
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
        <el-button type="primary" :loading="diagram.saving" @click="handleSave"
          >保存流程设计图</el-button
        >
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
          class="palette-item"
          :style="{ '--palette-fill': getNodeFillVar(item.stepType) }"
          @click="diagram.addNode(item.stepType)"
        >
          <i class="palette-swatch" />
          <span>{{ item.label }}</span>
        </button>
        <p class="palette-hint">点击按钮在画布添加节点</p>
        <p v-if="diagram.linking" class="palette-linking">
          {{ linkSourceKey ? '连线中：请点击目标节点' : '连线中：请点击起始节点' }}
        </p>
      </div>

      <!-- 设计画布 -->
      <div class="designer-canvas-scroll">
        <svg
          class="designer-canvas"
          :width="DIAGRAM_CANVAS_WIDTH"
          :height="DIAGRAM_CANVAS_HEIGHT"
          @click="diagram.handleCanvasClick()"
        >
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
            @mousedown.stop="diagram.handleNodeMouseDown(node.key, $event)"
            @click.stop="diagram.handleNodeClick(node.key)"
            @dblclick.stop="diagram.handleNodeDblClick(node.key)"
          >
            <circle
              v-if="getNodeFigure(node.stepType) === 'Circle'"
              class="wf-node-shape"
              :r="NODE_CIRCLE_RADIUS"
              :fill="getNodeFillVar(node.stepType)"
            />
            <path
              v-else
              class="wf-node-shape"
              :d="getNodeShapePath(node.stepType)"
              :fill="getNodeFillVar(node.stepType)"
            />
            <text class="wf-node-text" v-bind="getNodeTextAttr(node.stepType)">
              {{ node.text }}
            </text>
          </g>
        </svg>
      </div>
    </div>

    <!-- 工作节点环节选择器（worker-tache 交付，契约见协同记录） -->
    <TacheSelectorDialog
      v-model="diagram.tacheSelectorVisible"
      @confirm="diagram.handleTacheSelected"
      @cancel="diagram.closeTacheSelector()"
    />

    <!-- 绘制指南（移植旧 DrawHelp.vue，组件拆出以满足 D18 单文件行数门禁） -->
    <WfDrawHelpDialog v-model="helpVisible" />
  </div>
</template>

<style scoped lang="scss">
.designer-header,
.designer-body {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}

.designer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
  padding: 14px 16px;
}

.designer-caption,
.help-title {
  margin: 0;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.help-title {
  margin-bottom: 8px;
}

.designer-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.designer-body {
  display: flex;
  gap: 16px;
  padding: 16px;
}

.designer-palette {
  display: flex;
  flex-direction: column;
  flex: 0 0 130px;
  gap: 8px;
}

.palette-title {
  margin: 0;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--muted);
}

.palette-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  font-size: var(--font-size-small);

  &:hover {
    border-color: var(--blue);
    color: var(--blue);
  }
}

.palette-swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 2px;
  background: var(--palette-fill, var(--flow-node-wait));
}

.palette-hint,
.palette-linking {
  margin: 0;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.palette-linking {
  color: var(--blue);
}

.designer-canvas-scroll {
  flex: 1;
  min-width: 0;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
}

.wf-node {
  cursor: pointer;

  .wf-node-shape {
    stroke: var(--flow-node-stroke);
    stroke-width: 1;
  }

  .wf-node-text {
    font-size: var(--font-size-mini);
    text-anchor: middle;
    dominant-baseline: middle;
  }

  &.is-selected .wf-node-shape {
    stroke: var(--blue);
    stroke-width: 2;
  }

  &.is-link-source .wf-node-shape {
    stroke: var(--blue);
    stroke-dasharray: 4 2;
  }
}

.wf-link-line {
  stroke: var(--flow-edge-stroke);
  stroke-width: 1.5;
}

.wf-link-arrow {
  fill: var(--flow-edge-stroke);
}

.wf-link-hit {
  stroke: transparent;
  stroke-width: 10;
}

.wf-link-text {
  fill: var(--flow-edge-text);
  font-size: var(--font-size-mini);
  text-anchor: middle;
}

.wf-link.is-selected .wf-link-line {
  stroke: var(--blue);
  stroke-width: 2.5;
}

.wf-link.is-selected .wf-link-arrow {
  fill: var(--blue);
}
</style>
