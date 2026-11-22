<script setup lang="ts">
/**
 * 培训管理-左栏培训安排面板（T-0022：/crm/training）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/training/Training.vue:3-34（左卡片：工具栏 + 表格 + 分页）
 * LI-094：选中行渲染「当前筛选」标记列（驱动右栏按 trainName 联动过滤的那一行）
 */
import { ref } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import { formatDateSafe } from '../composables/crmHrPure'
import type { TrainPlanItem } from '@/api/crm/hr'

const props = defineProps<{
  loading: boolean
  list: TrainPlanItem[]
  total: number
  pageNo: number
  pageSize: number
  /** 当前选中（驱动右栏联动过滤）的培训安排 seqId，空串表示未选中 */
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

/** 该行是否为当前驱动右栏联动的选中行（Jackson 空串防御：未选中时不得误匹配空 seqId 行） */
function isSelectedRow(row: TrainPlanItem): boolean {
  return props.selectedPlanId !== '' && String(row.seqId) === String(props.selectedPlanId)
}
</script>

<template>
  <div class="training-panel">
    <div class="panel-toolbar">
      <span class="panel-title">培训安排表</span>
      <div class="toolbar-actions">
        <el-button type="primary" :icon="Plus" size="small" @click="emit('add')">添加</el-button>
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
      @pagination-change="emit('pagination-change', $event)"
      @row-click="emit('row-click', $event as TrainPlanItem)"
    >
      <el-table-column label="" width="46" align="center">
        <template #default="{ row }">
          <span v-if="isSelectedRow(row as TrainPlanItem)" class="row-selected-dot" />
        </template>
      </el-table-column>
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
          <!-- @click.stop：行内按钮不得冒泡触发 OaTable 的 @row-click，否则会反选/取消右栏联动过滤 -->
          <el-button
            link
            type="primary"
            size="small"
            @click.stop="emit('edit', row as TrainPlanItem)"
            >编辑</el-button
          >
          <el-button
            link
            type="danger"
            size="small"
            @click.stop="emit('delete', row as TrainPlanItem)"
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
  min-width: 0;

  :deep(.table-pagination .el-pagination) {
    flex-wrap: wrap;
    justify-content: flex-end;
    row-gap: 8px;
  }
}

.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 12px;

  .panel-title {
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text);
    white-space: nowrap;
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
}

.row-selected-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: var(--blue);
}
</style>
