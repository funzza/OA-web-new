<script setup lang="ts">
/**
 * 合同管理-右栏合同种类面板（T-0022：/crm/contract）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/contract_manage/Contract.vue:51-75（右卡片：工具栏 + 表格，无分页；
 * 「添加」在未选中左栏模板时禁用，旧 :disabled="tplId==0"）
 */
import { ref } from 'vue'
import { Plus, Delete } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import { formatBoolFlag } from '../composables/crmHrPure'
import type { ContractCateItem } from '@/api/crm/hr'

defineProps<{
  loading: boolean
  list: ContractCateItem[]
  selectedRows: ContractCateItem[]
  /** 是否已选中左栏合同模板（未选中时禁用「添加」） */
  hasSelectedTpl: boolean
}>()

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', row: ContractCateItem): void
  (e: 'delete', row: ContractCateItem): void
  (e: 'batch-delete'): void
  (e: 'selection-change', rows: unknown[]): void
}>()

/** 表格实例引用（供父级批量操作后清除勾选态） */
const tableRef = ref<{ clearSelection: () => void } | null>(null)

defineExpose({ tableRef })
</script>

<template>
  <div class="contract-panel">
    <div class="panel-toolbar">
      <span class="panel-title">合同种类</span>
      <div class="toolbar-actions">
        <el-button
          type="primary"
          :icon="Plus"
          size="small"
          :disabled="!hasSelectedTpl"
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
      </div>
    </div>

    <OaTable
      ref="tableRef"
      :list="list"
      :total="list.length"
      :loading="loading"
      :show-pagination="false"
      row-key="contractCateId"
      @selection-change="emit('selection-change', $event)"
    >
      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="cateName" label="种类名称" min-width="150" show-overflow-tooltip />
      <el-table-column label="是否为入职合同" min-width="130" align="center">
        <template #default="{ row }">
          {{ formatBoolFlag(row.isJoin) }}
        </template>
      </el-table-column>
      <el-table-column prop="remindDay" label="到期提前提醒天数" min-width="150" align="center" />
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="emit('edit', row as ContractCateItem)"
            >编辑</el-button
          >
          <el-button
            link
            type="danger"
            size="small"
            @click="emit('delete', row as ContractCateItem)"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.contract-panel {
  height: 100%;
  min-width: 0;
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
