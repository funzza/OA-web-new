<script setup lang="ts">
/**
 * 标准业务数据表格与分页器封装（方向 ① 澄空视觉升级）
 * 依据：PageResult<T> 规范 (list, total, pageNo, pageSize) 及 opus-design-system-spec.md §5.7
 * 约束：行数据不做入场动画；新增可选 density ('comfortable' | 'compact')，100% 向后兼容。
 */
import { computed, ref } from 'vue'
import type { TableInstance, TableProps } from 'element-plus'

export type OaTableDensity = 'comfortable' | 'compact'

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
    /** 表格行高密度：comfortable (48px 默认) | compact (40px) */
    density?: OaTableDensity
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
    emptyText: '暂无相关数据',
    rowKey: 'id',
    stripe: false,
    border: true,
    height: undefined,
    maxHeight: undefined,
    density: 'comfortable'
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
  <div class="oa-table card" :class="`density-${props.density}`">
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
              <div class="empty-illustration" aria-hidden="true">
                <svg viewBox="0 0 64 52" fill="none" stroke="currentColor" stroke-width="1.6">
                  <rect x="8" y="8" width="48" height="36" rx="6" />
                  <line x1="8" y1="18" x2="56" y2="18" />
                  <line x1="18" y1="27" x2="36" y2="27" stroke-linecap="round" />
                  <line x1="18" y1="34" x2="46" y2="34" stroke-linecap="round" />
                </svg>
              </div>
              <span class="empty-title">{{ props.emptyText }}</span>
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
  /* DEF-P3-004：宽表仅在 .table-body 内独立横向滚动，不撑破父级布局与主文档 */
  min-width: 0;
  max-width: 100%;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
  padding: 18px 20px;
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
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
  animation: oa-fade var(--motion-fast) var(--ease-standard) both;
}

.oa-el-table {
  width: 100%;
  border-radius: var(--radius-button);
  overflow: hidden;

  :deep(.el-table__header-wrapper) {
    position: sticky;
    top: 0;
    z-index: 2;
  }

  :deep(.el-table__header-wrapper th) {
    background-color: var(--table-header-bg);
    color: var(--text-2);
    font-weight: 600;
    font-size: var(--font-size-caption);
    border-bottom: 1px solid var(--line);
  }

  :deep(.el-table__row) {
    font-size: var(--font-size-small);
    color: var(--text);
    transition: background-color var(--motion-fast) var(--ease-standard);

    &:hover > td.el-table__cell {
      background-color: var(--table-hover-bg);
    }

    .el-button.is-link {
      opacity: 0.84;
      transition: opacity var(--motion-fast) var(--ease-standard);
    }

    &:hover .el-button.is-link {
      opacity: 1;
    }
  }

  :deep(.el-table__cell) {
    border-bottom: 1px solid var(--table-border);
    border-right: 1px solid var(--table-border);
  }
}

.density-comfortable {
  .oa-el-table :deep(.el-table__body td.el-table__cell) {
    padding-top: 12px;
    padding-bottom: 12px;
  }
}

.density-compact {
  .oa-el-table :deep(.el-table__body td.el-table__cell) {
    padding-top: 7px;
    padding-bottom: 7px;
  }
}

.oa-table-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 40px 16px;
  text-align: center;
  color: var(--muted);

  .empty-illustration {
    width: 64px;
    height: 52px;
    color: var(--dot-color);

    svg {
      width: 100%;
      height: 100%;
      display: block;
    }
  }

  .empty-title {
    font-size: var(--font-size-caption);
    color: var(--muted);
  }
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--table-border);

  :deep(.el-pagination) {
    font-size: var(--font-size-caption);
    font-variant-numeric: tabular-nums;
  }
}
</style>
