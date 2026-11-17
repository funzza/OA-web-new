<script setup lang="ts">
/**
 * 新建流程模板页（/flow/newmod）
 * 对照旧前端：src/views/flow/new/NewMod.vue:1-146
 */

import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  listModCateWfApi,
  type FlowModCateWfGroup,
  type FlowWfInfoItem,
  type FlowModWfInfoItem
} from '@/api/flow/center'
import FlowCategoryLaunchGrid from '../components/FlowCategoryLaunchGrid.vue'
import { buildFlowLaunchPath } from '../utils/flowCenterPure'

const router = useRouter()
const activeType = ref<number>(0)
const loading = ref<boolean>(false)
const categoryList = ref<FlowModCateWfGroup[]>([])

async function loadData(wfFlag: number = 0) {
  loading.value = true
  try {
    const res = await listModCateWfApi({ wfFlag })
    categoryList.value = Array.isArray(res) ? res : []
  } catch {
    categoryList.value = []
  } finally {
    loading.value = false
  }
}

function handleSelectType(typeNum: number) {
  activeType.value = typeNum
  loadData(typeNum)
}

function handleLaunch(item: FlowWfInfoItem | FlowModWfInfoItem) {
  const rawId = 'wfModId' in item ? item.wfModId : undefined
  const wfModId = typeof rawId === 'string' || typeof rawId === 'number' ? rawId : ''
  const targetPath = buildFlowLaunchPath(item.baseUrl || '', wfModId, true)
  if (targetPath) {
    router.push(targetPath)
  }
}

onMounted(() => {
  loadData(0)
})
</script>

<template>
  <div class="flow-new-mod-view">
    <FlowCategoryLaunchGrid
      :active-type="activeType"
      :category-list="categoryList"
      :loading="loading"
      :is-mod="true"
      @select-type="handleSelectType"
      @launch="handleLaunch"
    />
  </div>
</template>

<style scoped lang="scss">
.flow-new-mod-view {
  padding: 0;
}
</style>
