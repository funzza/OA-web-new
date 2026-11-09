<script setup lang="ts">
/**
 * 培训管理-左栏培训安排面板（T-0022：/crm/training）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/training/Training.vue:3-34（左卡片：工具栏 + 表格 + 分页）
 */
import { ref } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import { formatDateSafe } from '../composables/crmHrPure'
import type { TrainPlanItem } from '@/api/crm/hr'

defineProps<{
  loading: boolean
  list: TrainPlanItem[]
  total: number
  pageNo: number
  pageSize: number
  selectedPlanId: number | string
}>()

const emit = defineEmits<{
  (e: 'row-click', row: TrainPlanItem): void
  (e: 'add'): void
  (e: 'edit', row: TrainPlanItem): void
  (e: 'delete', row: TrainPlanItem): void
  (e: 'pagination-change', params: { pageNo: number; pageSize: number }): void
}>()

const tableRef = ref<{ setCurrentRow: (row?: unknown) => void } | null>(null)

defineExpose({ tableRef })
</script>

<template>
  <div class="training-panel">
    <div class="panel-toolbar">
      <span class="panel-title">培训安排表</span>
      <div class="toolbar-actions">
        <el-button type="success" :icon="Plus" size="small" @click="emit('add')">添加</el-button>
      </div>
    </div>

    <OaTable
      ref="tableRef"
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="pageNo"
      :page-size="pageSize"
      row-key="seqId"
      highlight-current-row
      @pagination-change="emit('pagination-change', $event)"
      @row-click="emit('row-click', $event as TrainPlanItem)"
    >
      <el-table-column
        prop="trainName"
        label="培训安排名称"
        min-width="150"
        show-overflow-tooltip
      />
      <el-table-column prop="orgManName" label="组织人" min-width="110" show-overflow-tooltip />
      <el-table-column label="开始时间" min-width="120" align="center">
        <template #default="{ row }">
          {{ formatDateSafe(row.beginDate) }}
        </template>
      </el-table-column>
      <el-table-column label="结束时间" min-width="120" align="center">
        <template #default="{ row }">
          {{ formatDateSafe(row.endDate) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="emit('edit', row as TrainPlanItem)"
            >编辑</el-button
          >
          <el-button link type="danger" size="small" @click="emit('delete', row as TrainPlanItem)"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.training-panel {
  height: 100%;
}

.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;

  .panel-title {
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text);
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}
</style>
