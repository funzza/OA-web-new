<script setup lang="ts">
/**
 * 职务管理-左栏职务类型面板（T-0022：/crm/duty）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/duty_manage/Duty.vue:5-43（左卡片：工具栏 + 表格 + 分页）
 */
import { ref } from 'vue'
import { Plus, Delete } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import type { PostCateItem } from '@/api/crm/hr'

defineProps<{
  loading: boolean
  list: PostCateItem[]
  total: number
  pageNo: number
  pageSize: number
  selectedCateId: number | string
  selectedRows: PostCateItem[]
}>()

const emit = defineEmits<{
  (e: 'row-click', row: PostCateItem): void
  (e: 'add'): void
  (e: 'edit', row: PostCateItem): void
  (e: 'delete', row: PostCateItem): void
  (e: 'batch-delete'): void
  (e: 'selection-change', rows: unknown[]): void
  (e: 'pagination-change', params: { pageNo: number; pageSize: number }): void
}>()

/** 表格实例引用（供父级批量操作后清除勾选态） */
const tableRef = ref<{ clearSelection: () => void } | null>(null)

defineExpose({ tableRef })
</script>

<template>
  <div class="duty-panel">
    <div class="panel-toolbar">
      <span class="panel-title">职务类型</span>
      <div class="toolbar-actions">
        <el-button type="primary" :icon="Plus" size="small" @click="emit('add')">添加</el-button>
        <el-button
          type="danger"
          plain
          :icon="Delete"
          size="small"
          :disabled="selectedRows.length === 0"
          @click="emit('batch-delete')"
        >
          批量删除
        </el-button>
      </div>
    </div>

    <OaTable
      ref="tableRef"
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="pageNo"
      :page-size="pageSize"
      row-key="postCateId"
      highlight-current-row
      @selection-change="emit('selection-change', $event)"
      @pagination-change="emit('pagination-change', $event)"
      @row-click="emit('row-click', $event as PostCateItem)"
    >
      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="shortName" label="简称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="fullName" label="全称" min-width="160" show-overflow-tooltip />
      <el-table-column prop="sort" label="排序" width="90" align="center" />
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <!-- LI-094：行内操作显式传行数据，@click.stop 阻断冒泡触发表格 @row-click
               （避免误切左栏选中职务类型并联动右栏查询） -->
          <el-button
            link
            type="primary"
            size="small"
            @click.stop="emit('edit', row as PostCateItem)"
            >编辑</el-button
          >
          <el-button
            link
            type="danger"
            size="small"
            @click.stop="emit('delete', row as PostCateItem)"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.duty-panel {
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

    :deep(.el-button + .el-button) {
      margin-left: 0;
    }
  }
}
</style>
