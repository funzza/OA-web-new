<script setup lang="ts">
/**
 * 新建流程页（/flow/new）
 * 对照旧前端：src/views/flow/new/New.vue:1-150
 */

import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  listCateWfApi,
  type FlowCateWfGroup,
  type FlowWfInfoItem,
  type FlowModWfInfoItem
} from '@/api/flow/center'
import FlowCategoryLaunchGrid from '../components/FlowCategoryLaunchGrid.vue'
import { buildFlowLaunchPath } from '../utils/flowCenterPure'

const router = useRouter()
const activeType = ref<number>(0)
const loading = ref<boolean>(false)
const categoryList = ref<FlowCateWfGroup[]>([])

async function loadData(wfFlag: number = 0) {
  loading.value = true
  try {
    const res = await listCateWfApi({ wfFlag })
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
  const rawId = 'wfId' in item ? item.wfId : undefined
  const wfId = typeof rawId === 'string' || typeof rawId === 'number' ? rawId : ''
  const targetPath = buildFlowLaunchPath(item.baseUrl || '', wfId, false)
  if (targetPath) {
    router.push(targetPath)
  }
}

onMounted(() => {
  loadData(0)
})
</script>

<template>
  <div class="flow-new-view">
    <FlowCategoryLaunchGrid
      :active-type="activeType"
      :category-list="categoryList"
      :loading="loading"
      :is-mod="false"
      @select-type="handleSelectType"
      @launch="handleLaunch"
    />
  </div>
</template>

<style scoped lang="scss">
.flow-new-view {
  padding: 0;
}
</style>
