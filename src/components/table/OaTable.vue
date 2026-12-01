<script setup lang="ts">
/**
 * 标准业务数据表格与分页器封装（D28 / T-0102 升级）
 * 依据：PageResult<T> 规范 (list, total, pageNo, pageSize) 及 D28 体验裁决
 * 约束：
 * - 表头防孤字折行 + 左右固定列滚动态柔和投影；
 * - error 异常降级态委托 OaErrorState，严禁将后端异常伪装为“暂无数据”假空态；
 * - 首次加载延迟 300ms 后显示轻量骨架屏（卸载/完成必清 timer）；翻页加载保留旧数据并展示顶部 2px 细进度条；
 * - 行数据不做错峰入场动画；100% 向后兼容既有调用方。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { TableInstance, TableProps } from 'element-plus'
import OaErrorState from '@/components/error-state/OaErrorState.vue'

export type OaTableDensity = 'comfortable' | 'compact'

const SKELETON_DELAY_MS = 300
const SKELETON_ROW_COUNT = 5

const props = withDefaults(
  defineProps<{
    list?: unknown[]
    data?: unknown[]
    total?: number
    loading?: boolean
    /** 接口异常态：传 true 使用默认说明，传非空字符串则展示该错误说明并渲染 OaErrorState */
    error?: string | boolean
    /** 异常态标题 */
    errorTitle?: string
    /** 透传给 OaErrorState 一键报错的上下文摘要 */
    errorContextHint?: string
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
    error: false,
    errorTitle: '数据加载失败',
    errorContextHint: '',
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
  (e: 'retry'): void
}>()

const elTableRef = ref<TableInstance | null>(null)
const showSkeleton = ref<boolean>(false)
let skeletonTimer: ReturnType<typeof setTimeout> | null = null

const tableData = computed<NonNullable<TableProps['data']>>(() => {
  if (Array.isArray(props.data)) return props.data as NonNullable<TableProps['data']>
  return Array.isArray(props.list) ? (props.list as NonNullable<TableProps['data']>) : []
})

const hasError = computed<boolean>(() => Boolean(props.error) && !props.loading)

const errorDescription = computed<string | undefined>(() => {
  if (typeof props.error === 'string' && props.error.trim() !== '') {
    return props.error.trim()
  }
  return undefined
})

const resolvedErrorContextHint = computed<string>(() => {
  return props.errorContextHint.trim() || errorDescription.value || ''
})

const isInitialLoading = computed<boolean>(() => props.loading && tableData.value.length === 0)
const isRefreshLoading = computed<boolean>(() => props.loading && tableData.value.length > 0)

function clearSkeletonTimer(): void {
  if (skeletonTimer !== null) {
    clearTimeout(skeletonTimer)
    skeletonTimer = null
  }
}

watch(
  isInitialLoading,
  (active) => {
    clearSkeletonTimer()
    if (!active) {
      showSkeleton.value = false
      return
    }
    skeletonTimer = setTimeout(() => {
      showSkeleton.value = true
      skeletonTimer = null
    }, SKELETON_DELAY_MS)
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  clearSkeletonTimer()
})

const resolvedRowKey = computed<TableProps['rowKey']>(() => {
  if (typeof props.rowKey === 'function') {
    const fn = props.rowKey
    return ((row: Record<string, unknown>) => String(fn(row))) as NonNullable<TableProps['rowKey']>
  }
  return props.rowKey
})

function onCurrentPageChange(val: number): void {
  emit('update:pageNo', val)
  emit('pagination-change', { pageNo: val, pageSize: props.pageSize })
}

function onPageSizeChange(val: number): void {
  emit('update:pageSize', val)
  emit('pagination-change', { pageNo: props.pageNo, pageSize: val })
}

function onSelectionChange(selection: unknown[]): void {
  emit('selection-change', selection)
}

function onRowClick(row: unknown, column: unknown, event: Event): void {
  emit('row-click', row, column, event)
}

function onRetry(): void {
  emit('retry')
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

    <div class="table-body" :aria-busy="props.loading">
      <div
        v-if="isRefreshLoading"
        class="oa-table-progress"
        role="progressbar"
        aria-label="列表数据加载中"
      >
        <span class="oa-table-progress-bar" />
      </div>

      <OaErrorState
        v-if="hasError"
        variant="error"
        :title="props.errorTitle"
        :description="errorDescription"
        :context-hint="resolvedErrorContextHint"
        @retry="onRetry"
      />

      <div v-else-if="showSkeleton" class="oa-table-skeleton" role="status" aria-label="数据加载中">
        <div class="skeleton-header">
          <span class="skeleton-bar is-short" />
          <span class="skeleton-bar is-wide" />
          <span class="skeleton-bar" />
          <span class="skeleton-bar is-short" />
          <span class="skeleton-bar is-short" />
        </div>
        <div v-for="idx in SKELETON_ROW_COUNT" :key="idx" class="skeleton-row">
          <span class="skeleton-bar is-short" />
          <span class="skeleton-bar is-wide" />
          <span class="skeleton-bar" />
          <span class="skeleton-bar is-short" />
          <span class="skeleton-bar is-short" />
        </div>
      </div>

      <el-table
        v-else
        ref="elTableRef"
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
          <div v-if="isInitialLoading" class="oa-table-loading-hold" />
          <slot v-else name="empty">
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

    <div v-if="props.showPagination && props.total > 0 && !hasError" class="table-pagination">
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
@use './oa-table.scss';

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
  position: relative;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
}

.oa-el-table {
  width: 100%;
  border-radius: var(--radius-button);
  overflow: hidden;
}
</style>
