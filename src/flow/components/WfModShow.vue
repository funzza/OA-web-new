<script setup lang="ts">
/**
 * 模板流程图查看组件
 * 对照旧前端：src/views/flow/base/show/WfModShow.vue:1-219
 * 修复旧前端 :109 运算符优先级缺陷（!modId && !wfId || wfId <= 0）
 */

import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getProcModDetailApi, getProcModDetailByWfIdApi } from '@/api/flow/mod'
import { modFlowToGraphData } from '../diagram/convert'
import type { LfGraphData } from '../diagram/types'
import FlowDiagramCanvas from './FlowDiagramCanvas.vue'

const props = withDefaults(
  defineProps<{
    modId?: number | string | null
    wfId?: number | string | null
    wfName?: string
    caption?: string
    height?: number
  }>(),
  {
    modId: undefined,
    wfId: undefined,
    wfName: '',
    caption: '',
    height: undefined
  }
)

const loading = ref(false)
const graphData = ref<LfGraphData>({ nodes: [], edges: [] })

const displayCaption = computed(() => {
  if (props.wfName && props.wfName.trim().length > 0) {
    return `【${props.wfName}】模板流程图`
  }
  return props.caption || '模板流程图'
})

async function loadModData() {
  const modIdNum = Number(props.modId)
  const wfIdNum = Number(props.wfId)

  const hasModId = !Number.isNaN(modIdNum) && modIdNum > 0
  const hasWfId = !Number.isNaN(wfIdNum) && wfIdNum > 0

  if (!hasModId && !hasWfId) {
    ElMessage.error('未找到您所配置的流程模板')
    graphData.value = { nodes: [], edges: [] }
    return
  }

  loading.value = true
  try {
    const res = hasModId
      ? await getProcModDetailApi({ modId: props.modId! })
      : await getProcModDetailByWfIdApi({ wfId: props.wfId! })

    if (res) {
      graphData.value = modFlowToGraphData(res)
    }
  } catch {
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
</script>

<template>
  <div v-loading="loading" class="wf-mod-show">
    <div v-if="props.caption" class="mod-show-header">
      <el-icon class="header-icon"
        ><svg viewBox="0 0 1024 1024">
          <path
            fill="currentColor"
            d="M752 448a144 144 0 1 0-144-144 144 144 0 0 0 144 144m0 64a208 208 0 1 1 208-208 208 208 0 0 1-208 208m-480 96a144 144 0 1 0-144-144 144 144 0 0 0 144 144m0 64a208 208 0 1 1 208-208 208 208 0 0 1-208 208"
          /></svg
      ></el-icon>
      <h3>{{ displayCaption }}</h3>
    </div>

    <FlowDiagramCanvas :graph-data="graphData" :height="props.height" />
  </div>
</template>

<style scoped lang="scss">
.wf-mod-show {
  width: 100%;
}

.mod-show-header {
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
