<script setup lang="ts">
/**
 * 流程日志面板
 * 对照旧前端：src/views/flow/base/log/FlowLog.vue:1-136
 * 基于 OaTable 展示 7 列日志明细
 */

import { ref, watch, onMounted } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import { ensureArray } from '@/core/utils/safeArray'
import { pageProcTaskLogApi, type FlowTaskLogItem } from '@/api/flow/inst'

const props = withDefaults(
  defineProps<{
    procInstId?: number | string | null
  }>(),
  {
    procInstId: undefined
  }
)

const loading = ref(false)
const list = ref<FlowTaskLogItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)

async function loadData() {
  const pid = props.procInstId
  if (pid === undefined || pid === null || String(pid).trim() === '' || Number(pid) <= 0) {
    list.value = []
    total.value = 0
    return
  }

  loading.value = true
  try {
    const res = await pageProcTaskLogApi({
      procInstId: pid,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    })
    list.value = ensureArray<FlowTaskLogItem>(res?.list)
    total.value = res?.total ?? 0
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

watch(
  () => props.procInstId,
  () => {
    pageNo.value = 1
    loadData()
  }
)

onMounted(() => {
  loadData()
})

defineExpose({
  loadData,
  list,
  total
})
</script>

<template>
  <div class="flow-log-panel">
    <OaTable
      v-model:page-no="pageNo"
      v-model:page-size="pageSize"
      :list="list"
      :total="total"
      :loading="loading"
      empty-text="暂无流程日志"
      @pagination-change="loadData"
    >
      <el-table-column prop="actName" label="活动节点" min-width="140" />
      <el-table-column prop="dealUserName" label="操作人" min-width="110" />
      <el-table-column prop="actionName" label="操作状态" min-width="100" />
      <el-table-column prop="createTime" label="接收时间" min-width="160" />
      <el-table-column prop="dealTime" label="操作时间" min-width="160" />
      <el-table-column prop="useTime" label="操作耗时" min-width="120" />
      <el-table-column prop="suggest" label="操作建议" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.suggest || '无' }}
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.flow-log-panel {
  min-width: 0;

  :deep(.oa-table) {
    border: none;
    box-shadow: none;
  }
}
</style>
