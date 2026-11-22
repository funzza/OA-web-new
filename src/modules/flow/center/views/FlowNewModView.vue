<script setup lang="ts">
/**
 * 新建流程模板页（/flow/newmod）
 * 对照旧前端：src/views/flow/new/NewMod.vue:1-146
 * Wave 2：与新建流程大厅共用升级后网格并保持 isMod / wfModId 契约兼容
 */

import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  listModCateWfApi,
  type FlowModCateWfGroup,
  type FlowWfInfoItem,
  type FlowModWfInfoItem
} from '@/api/flow/center'
import FlowCategoryLaunchGrid from '../components/FlowCategoryLaunchGrid.vue'
import { buildFlowLaunchPath } from '../utils/flowCenterPure'

const route = useRoute()
const router = useRouter()

const gridRef = ref<InstanceType<typeof FlowCategoryLaunchGrid> | null>(null)
const activeType = ref<number>(0)
const loading = ref<boolean>(false)
const categoryList = ref<FlowModCateWfGroup[]>([])

function readQueryString(val: unknown): string {
  if (typeof val === 'string') return val
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0]
  return ''
}

const initialKeyword = computed(
  () => readQueryString(route.query?.q) || readQueryString(route.query?.keyword)
)

const shouldAutoFocus = computed(() => readQueryString(route.query?.focusSearch) === '1')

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
  void loadData(typeNum)
}

function handleLaunch(item: FlowWfInfoItem | FlowModWfInfoItem) {
  const rawId = 'wfModId' in item ? item.wfModId : undefined
  const wfModId = typeof rawId === 'string' || typeof rawId === 'number' ? rawId : ''
  const targetPath = buildFlowLaunchPath(item.baseUrl || '', wfModId, true)
  if (targetPath) {
    void router.push(targetPath)
  }
}

watch(
  () => route.query?.focusSearch,
  (flag) => {
    if (readQueryString(flag) === '1') {
      gridRef.value?.focusSearch()
    }
  }
)

onMounted(() => {
  void loadData(0)
})
</script>

<template>
  <div class="flow-new-mod-view">
    <FlowCategoryLaunchGrid
      ref="gridRef"
      :active-type="activeType"
      :category-list="categoryList"
      :loading="loading"
      :is-mod="true"
      :initial-keyword="initialKeyword"
      :auto-focus="shouldAutoFocus"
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
