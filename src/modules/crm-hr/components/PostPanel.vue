<script setup lang="ts">
/**
 * 职务管理-右栏职务面板（T-0022：/crm/duty）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/duty_manage/Duty.vue:45-86（右卡片：工具栏 + 表格 + 分页；
 * 「添加」在未选中左栏行时禁用，旧 :disabled="cateId==0"）
 */
import { ref } from 'vue'
import { Plus, Delete, Check, Close } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import type { PostItem } from '@/api/crm/hr'

defineProps<{
  loading: boolean
  list: PostItem[]
  total: number
  pageNo: number
  pageSize: number
  selectedRows: PostItem[]
  /** 是否已选中左栏职务类型（未选中时禁用「添加」） */
  hasSelectedCate: boolean
}>()

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', row: PostItem): void
  (e: 'delete', row: PostItem): void
  (e: 'enable', row: PostItem): void
  (e: 'disable', row: PostItem): void
  (e: 'batch-delete'): void
  (e: 'batch-enable'): void
  (e: 'batch-disable'): void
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
      <span class="panel-title">职务</span>
      <div class="toolbar-actions">
        <el-button
          type="primary"
          :icon="Plus"
          size="small"
          :disabled="!hasSelectedCate"
          @click="emit('add')"
        >
          添加
        </el-button>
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
        <el-button
          type="success"
          plain
          :icon="Check"
          size="small"
          :disabled="selectedRows.length === 0"
          @click="emit('batch-enable')"
        >
          批量启用
        </el-button>
        <el-button
          type="warning"
          plain
          :icon="Close"
          size="small"
          :disabled="selectedRows.length === 0"
          @click="emit('batch-disable')"
        >
          批量停用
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
      row-key="postId"
      @selection-change="emit('selection-change', $event)"
      @pagination-change="emit('pagination-change', $event)"
    >
      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="shortName" label="简称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="fullName" label="全称" min-width="160" show-overflow-tooltip />
      <el-table-column prop="postCateName" label="职务类型" min-width="140" show-overflow-tooltip />
      <el-table-column prop="sort" label="排序" width="80" align="center" />
      <el-table-column label="操作" width="180" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="emit('edit', row as PostItem)"
            >编辑</el-button
          >
          <el-button link type="danger" size="small" @click="emit('delete', row as PostItem)"
            >删除</el-button
          >
          <el-button
            v-if="String(row.state) === '1'"
            link
            type="warning"
            size="small"
            @click="emit('disable', row as PostItem)"
          >
            停用
          </el-button>
          <el-button
            v-else
            link
            type="success"
            size="small"
            @click="emit('enable', row as PostItem)"
          >
            启用
          </el-button>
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
