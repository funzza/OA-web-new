<script setup lang="ts">
/**
 * 标准业务数据表格与分页器封装
 * 契约严格对齐 src/types/api.ts 的 PageResult<T> 规范 (list, total, pageNo, pageSize)
 */
import { computed, ref } from 'vue'
import type { TableInstance, TableProps } from 'element-plus'

const props = withDefaults(
  defineProps<{
    list?: unknown[]
    data?: unknown[]
    total?: number
    loading?: boolean
    pageNo?: number
    pageSize?: number
    pageSizes?: number[]
    showPagination?: boolean
    emptyText?: string
    rowKey?: string | ((row: Record<string, unknown>) => string | number)
    stripe?: boolean
    border?: boolean
    height?: string | number
    maxHeight?: string | number
  }>(),
  {
    list: () => [],
    data: undefined,
    total: 0,
    loading: false,
    pageNo: 1,
    pageSize: 10,
    pageSizes: () => [10, 20, 50, 100],
    showPagination: true,
    emptyText: '暂无数据',
    rowKey: 'id',
    stripe: false,
    border: true,
    height: undefined,
    maxHeight: undefined
  }
)

const emit = defineEmits<{
  (e: 'update:pageNo', val: number): void
  (e: 'update:pageSize', val: number): void
  (e: 'pagination-change', params: { pageNo: number; pageSize: number }): void
  (e: 'selection-change', selection: unknown[]): void
  (e: 'row-click', row: unknown, column: unknown, event: Event): void
}>()

const elTableRef = ref<TableInstance | null>(null)

const tableData = computed<NonNullable<TableProps['data']>>(() => {
  if (Array.isArray(props.data)) return props.data as NonNullable<TableProps['data']>
  return Array.isArray(props.list) ? (props.list as NonNullable<TableProps['data']>) : []
})

const resolvedRowKey = computed<TableProps['rowKey']>(() => {
  if (typeof props.rowKey === 'function') {
    const fn = props.rowKey
    return ((row: Record<string, unknown>) => String(fn(row))) as NonNullable<TableProps['rowKey']>
  }
  return props.rowKey
})

function onCurrentPageChange(val: number) {
  emit('update:pageNo', val)
  emit('pagination-change', { pageNo: val, pageSize: props.pageSize })
}

function onPageSizeChange(val: number) {
  emit('update:pageSize', val)
  emit('pagination-change', { pageNo: props.pageNo, pageSize: val })
}

function onSelectionChange(selection: unknown[]) {
  emit('selection-change', selection)
}

function onRowClick(row: unknown, column: unknown, event: Event) {
  emit('row-click', row, column, event)
}

defineExpose({
  elTableRef,
  clearSelection: () => elTableRef.value?.clearSelection(),
  toggleRowSelection: (
    row: Parameters<TableInstance['toggleRowSelection']>[0],
    selected?: boolean
  ) => elTableRef.value?.toggleRowSelection(row, selected),
  setCurrentRow: (row?: Parameters<TableInstance['setCurrentRow']>[0]) =>
    elTableRef.value?.setCurrentRow(row)
})
</script>

<template>
  <div class="oa-table card">
    <div v-if="$slots['toolbar-left'] || $slots['toolbar-right']" class="table-toolbar">
      <div class="toolbar-left">
        <slot name="toolbar-left" />
      </div>
      <div class="toolbar-right">
        <slot name="toolbar-right" />
      </div>
    </div>

    <div class="table-body">
      <el-table
        ref="elTableRef"
        v-loading="props.loading"
        :data="tableData"
        :row-key="resolvedRowKey"
        :stripe="props.stripe"
        :border="props.border"
        :height="props.height"
        :max-height="props.maxHeight"
        class="oa-el-table"
        @selection-change="onSelectionChange"
        @row-click="onRowClick"
      >
        <template #empty>
          <slot name="empty">
            <div class="oa-table-empty">
              <span>{{ props.emptyText }}</span>
            </div>
          </slot>
        </template>
        <slot />
      </el-table>
    </div>

    <div v-if="props.showPagination && props.total > 0" class="table-pagination">
      <el-pagination
        :current-page="props.pageNo"
        :page-size="props.pageSize"
        :page-sizes="props.pageSizes"
        :total="props.total"
        layout="total, sizes, prev, pager, next, jumper"
        background
        @current-change="onCurrentPageChange"
        @size-change="onPageSizeChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.oa-table {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.table-body {
  width: 100%;
  overflow-x: auto;
}

.oa-el-table {
  width: 100%;

  :deep(.el-table__header-wrapper th) {
    background-color: var(--table-header-bg);
    color: var(--text);
    font-weight: 600;
    font-size: var(--font-size-small);
    border-bottom: 1px solid var(--table-border);
  }

  :deep(.el-table__row) {
    font-size: var(--font-size-small);
    color: var(--text);

    &:hover > td.el-table__cell {
      background-color: var(--table-hover-bg);
    }
  }

  :deep(.el-table__cell) {
    border-bottom: 1px solid var(--table-border);
    border-right: 1px solid var(--table-border);
  }
}

.oa-table-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-small);
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--table-border);

  :deep(.el-pagination) {
    font-size: var(--font-size-small);
  }
}
</style>
