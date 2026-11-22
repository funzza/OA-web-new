<script setup lang="ts">
/**
 * 培训管理-右栏培训记录面板（T-0022：/crm/training）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/training/Training.vue:36-67（右卡片：工具栏 + 表格 + 分页）
 * LI-094：标题区展示当前联动过滤条件，支持一键清除
 */
import { Plus, Close } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import { formatDateSafe } from '../composables/crmHrPure'
import type { TrainRecordItem } from '@/api/crm/hr'

defineProps<{
  loading: boolean
  list: TrainRecordItem[]
  total: number
  pageNo: number
  pageSize: number
  /** 当前联动过滤的培训安排名称（空串表示全量） */
  trainNameFilter: string
}>()

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', row: TrainRecordItem): void
  (e: 'delete', row: TrainRecordItem): void
  (e: 'clear-filter'): void
  (e: 'pagination-change', params: { pageNo: number; pageSize: number }): void
}>()
</script>

<template>
  <div class="training-panel">
    <div class="panel-toolbar">
      <span class="panel-title">培训记录</span>
      <div class="toolbar-actions">
        <span v-if="trainNameFilter" class="filter-tip">
          已按「{{ trainNameFilter }}」筛选
          <el-button link type="primary" size="small" :icon="Close" @click="emit('clear-filter')">
            清除筛选
          </el-button>
        </span>
        <el-button type="primary" :icon="Plus" size="small" @click="emit('add')">添加</el-button>
      </div>
    </div>

    <OaTable
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="pageNo"
      :page-size="pageSize"
      row-key="seqId"
      @pagination-change="emit('pagination-change', $event)"
    >
      <el-table-column
        prop="trainName"
        label="培训活动名称"
        min-width="150"
        show-overflow-tooltip
      />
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
      <el-table-column prop="checkResult" label="考核情况" min-width="130" show-overflow-tooltip />
      <el-table-column
        prop="appraisalResult"
        label="考评情况"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="emit('edit', row as TrainRecordItem)"
            >编辑</el-button
          >
          <el-button link type="danger" size="small" @click="emit('delete', row as TrainRecordItem)"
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

.filter-tip {
  font-size: var(--font-size-mini);
  color: var(--muted);
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
</style>
