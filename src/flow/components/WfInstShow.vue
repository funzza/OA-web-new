<script setup lang="ts">
/**
 * 实例流程图查看组件
 * 对照旧前端：src/views/flow/base/show/WfInstShow.vue:1-182
 * 依据 LI-028 裁定：严格按真实渲染注释与节点状态拦截日志弹窗
 */

import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getProcInstDetailApi } from '@/api/flow/inst'
import { instFlowToGraphData } from '../diagram/convert'
import { ActState, ActType, type LfGraphData, type LfNode } from '../diagram/types'
import FlowDiagramCanvas from './FlowDiagramCanvas.vue'
import TaskLogDialog from './TaskLogDialog.vue'

const props = withDefaults(
  defineProps<{
    wfInstId?: number | string | null
    wfName?: string
    caption?: string
    height?: number
  }>(),
  {
    wfInstId: undefined,
    wfName: '',
    caption: '',
    height: undefined
  }
)

const loading = ref(false)
const procInstId = ref<number | string | null>(null)
const selectedActId = ref<number | string | null>(null)
const showLogDialog = ref(false)
const graphData = ref<LfGraphData>({ nodes: [], edges: [] })

const displayCaption = computed(() => {
  if (props.wfName && props.wfName.trim().length > 0) {
    return `【${props.wfName}】实例流程图`
  }
  return props.caption || '实例流程图'
})

async function loadInstData() {
  const idNum = Number(props.wfInstId)
  if (!props.wfInstId || Number.isNaN(idNum) || idNum <= 0) {
    ElMessage.error('未找到您要查看的流程图信息。')
    graphData.value = { nodes: [], edges: [] }
    return
  }

  loading.value = true
  try {
    const res = await getProcInstDetailApi({ wfInstId: props.wfInstId })
    if (res) {
      procInstId.value = res.procInstId ?? null
      graphData.value = instFlowToGraphData(res)
    }
  } catch {
    ElMessage.error('加载流程实例数据失败，请重试。')
  } finally {
    loading.value = false
  }
}

/**
 * 环节节点点击查看日志（严格对齐旧版 WfInstShow.vue:149-174 与 LI-028）
 */
function handleNodeClick(node: LfNode) {
  const actType = String(node.properties?.actType ?? '')
  const actState = Number(node.properties?.actState)
  const actId = String(node.id)

  if (actType === ActType.START) {
    ElMessage.info('流程开始任务系统自动处理，无日志可查阅。')
    return
  }

  if (actType === ActType.END) {
    ElMessage.info('流程结束任务系统自动处理，无日志可查阅。')
    return
  }

  if (actState === ActState.CURRENT) {
    ElMessage.info('流程活动正在处理，无日志可查阅。')
    return
  }

  if (actState === ActState.WAIT || actState === ActState.FREEWAIT) {
    ElMessage.info('流程活动尚未抵达该环节，无日志可查阅。')
    return
  }

  selectedActId.value = actId
  showLogDialog.value = true
}

watch(
  () => props.wfInstId,
  () => {
    loadInstData()
  }
)

onMounted(() => {
  loadInstData()
})
</script>

<template>
  <div v-loading="loading" class="wf-inst-show">
    <div v-if="props.caption" class="inst-show-header">
      <el-icon class="header-icon"
        ><svg viewBox="0 0 1024 1024">
          <path
            fill="currentColor"
            d="M752 448a144 144 0 1 0-144-144 144 144 0 0 0 144 144m0 64a208 208 0 1 1 208-208 208 208 0 0 1-208 208m-480 96a144 144 0 1 0-144-144 144 144 0 0 0 144 144m0 64a208 208 0 1 1 208-208 208 208 0 0 1-208 208"
          /></svg
      ></el-icon>
      <h3>{{ displayCaption }}</h3>
    </div>

    <FlowDiagramCanvas
      :graph-data="graphData"
      :height="props.height"
      hint="点击环节查阅日志"
      @node-click="handleNodeClick"
    />

    <TaskLogDialog
      v-model="showLogDialog"
      :proc-inst-id="procInstId"
      :act-id="selectedActId"
      @closed="showLogDialog = false"
    />
  </div>
</template>

<style scoped lang="scss">
.wf-inst-show {
  width: 100%;
}

.inst-show-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 4px 12px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);

  h3 {
    margin: 0;
    font-size: var(--font-size-base);
  }

  .header-icon {
    color: var(--blue);
  }
}
</style>
