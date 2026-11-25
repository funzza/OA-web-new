<template>
  <!-- 标准母版管理区（旧 Templates.vue:286-397） -->
  <div class="main-content">
    <!-- 未决母版命令（结果未知）：跨弹窗关闭存活，只允许重放（旧 :289-299，
         冻结告警在停用弹窗可见时不重复呈现，旧 :290 的 !presetDisableModal.visible） -->
    <el-alert
      v-if="pageFrozen && !presetModalVisible"
      type="warning"
      :closable="false"
      show-icon
      class="error-alert"
      title="存在未决操作（结果未知），已冻结"
    >
      <p class="frozen-hint">
        请重试提交，或取消后重新操作。重试不会重复提交；关闭本页不会解除这次未完成的操作。
      </p>
      <el-button size="small" type="primary" plain @click="$emit('retryFrozen')"
        >重试提交</el-button
      >
    </el-alert>

    <div class="filter-bar">
      <el-select
        :model-value="filters.status"
        placeholder="状态筛选"
        clearable
        size="small"
        class="status-select"
        :disabled="!!error"
        @change="onStatusChange"
        @clear="onStatusClear"
      >
        <el-option label="已启用" value="ENABLED"></el-option>
        <el-option label="已停用" value="DISABLED"></el-option>
      </el-select>
      <!-- 名称搜索：作用于同一个母版列表 GET（可选 name）；Enter、搜索按钮或
           清空才重载，键入只回写过滤器值（旧 :314-325 的 v-model 语义） -->
      <el-input
        :model-value="filters.name"
        placeholder="按名称搜索"
        clearable
        size="small"
        class="staff-search-input"
        :disabled="!!error"
        @keyup.enter="onSearch"
        @clear="onClear"
        @update:model-value="onNameInput"
      >
        <template #append>
          <el-button :icon="Search" :disabled="!!error" @click="onSearch"></el-button>
        </template>
      </el-input>
      <el-button
        v-if="canWrite"
        type="primary"
        :icon="Plus"
        size="small"
        :disabled="!!error"
        @click="$emit('create')"
      >
        新建标准母版
      </el-button>
      <el-button :icon="Refresh" size="small" @click="$emit('refresh')">刷新</el-button>
    </div>

    <el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false"
      show-icon
      class="error-alert"
    >
      <el-button size="small" @click="$emit('refresh')">重试</el-button>
    </el-alert>

    <el-table
      v-else
      v-loading="loading"
      :data="items"
      border
      stripe
      class="oa-w-full"
      empty-text="暂无标准母版"
    >
      <el-table-column prop="name" label="名称" min-width="220"></el-table-column>
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="创建/更新" min-width="150">
        <template #default="{ row }">
          <div class="audit-cell">
            <div v-if="row.updatedByName || row.updatedAt">
              更新：{{ row.updatedByName || '-' }}
              <span v-if="row.updatedAt"> · {{ formatAuditTime(row.updatedAt) }}</span>
            </div>
            <div v-else-if="row.createdByName || row.createdAt">
              创建：{{ row.createdByName || '-' }}
              <span v-if="row.createdAt"> · {{ formatAuditTime(row.createdAt) }}</span>
            </div>
            <div v-else>-</div>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <template v-if="row.status === 'ENABLED' && canWrite">
            <el-button link type="primary" size="small" @click="$emit('edit', row)">编辑</el-button>
            <el-button link type="primary" size="small" @click="$emit('copy', row)">复制</el-button>
            <el-button link type="primary" size="small" @click="$emit('disable', row)"
              >停用</el-button
            >
          </template>
          <span v-else-if="row.status === 'DISABLED'" class="staff-cell-muted"
            >已停用，仅供查看</span
          >
          <span v-else>-</span>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-if="pagination.total > 0"
      class="pagination"
      :current-page="pagination.current"
      :page-size="pagination.pageSize"
      :page-sizes="[10, 20, 50, 100]"
      layout="total, sizes, prev, pager, next, jumper"
      :total="pagination.total"
      @current-change="(page) => $emit('pageChange', page)"
      @size-change="(size) => $emit('sizeChange', size)"
    ></el-pagination>
  </div>
</template>

<script setup lang="ts">
/**
 * 标准母版管理区（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue:286-397` 等价改写
 * （只读参照 76d3468 基准）。母版跨周期（无周期选择器）；写入口只受
 * `perf:template:save` 门控（无独立预设权限码，旧 :326/:375）；审计投影为
 * 扁平 `updatedByName`/`createdByName` 字符串（与模板区对象投影不同，旧 :363-368）。
 *
 * 受控面（B1 返工）：EP 2.14.7 的 el-select/el-input 只声明受控 prop
 * `modelValue`（select.mjs:26、input.mjs:36），故一律 `:model-value` 绑定；
 * 名称键入只回写过滤器值（旧 v-model 语义），重载只由 Enter / 清空 / 搜索
 * 按钮触发（旧 :314-325 无逐键重载路径）。
 */
import { Plus, Refresh, Search } from '@element-plus/icons-vue'
import type { TemplatePresetListItem } from '@/api/performance-v2-settings'

const props = defineProps<{
  items: TemplatePresetListItem[]
  loading: boolean
  error: string | null
  pagination: { current: number; pageSize: number; total: number }
  canWrite: boolean
  filters: { status: string; name: string }
  pageFrozen: unknown
  /** 母版停用弹窗可见性：为真时冻结告警让位弹窗（旧 :290） */
  presetModalVisible: boolean
  statusType: (status: string | undefined) => 'success' | 'danger' | 'info'
  statusLabel: (status: string | undefined) => string
}>()

const emit = defineEmits<{
  (e: 'create'): void
  (e: 'edit', row: TemplatePresetListItem): void
  (e: 'copy', row: TemplatePresetListItem): void
  (e: 'disable', row: TemplatePresetListItem): void
  (e: 'retryFrozen'): void
  (e: 'refresh'): void
  (e: 'filterChange', value?: string): void
  (e: 'nameSearch', value?: string): void
  /** 键入实时回显：只写过滤器值，不触发重载（旧 v-model="presetFilters.name"） */
  (e: 'nameUpdate', value: string): void
  (e: 'pageChange', page: number): void
  (e: 'sizeChange', size: number): void
}>()

/** 键入只回写过滤器值（旧 v-model 语义），不触发重载 */
function onNameInput(value: string): void {
  emit('nameUpdate', value)
}

/**
 * 选中项变化（带值）。el-select 清空时会先发一次 change(undefined)
 * （useSelect.mjs:319-323 的 valueOnClear 缺省 undefined），由 @clear 负责
 * 清空重载，故此处只处理有值选中，避免一次清空触发两次重载。
 */
function onStatusChange(value: string | undefined): void {
  if (value === undefined || value === null || value === '') return
  emit('filterChange', value)
}

/** 清空状态筛选：el-select 的 clear 事件无载荷（useSelect.mjs:323），显式以空值重载 */
function onStatusClear(): void {
  emit('filterChange', '')
}

/** Enter / 点击搜索按钮：以当前受控值重载（trim 由 composable 负责） */
function onSearch(): void {
  emit('nameSearch', props.filters.name)
}

/**
 * 清空输入：EP 2.14.7 el-input 的 clear 先 emit update:modelValue('') 再
 * emit clear（input.vue :328-334），空值已由受控面回写，此处显式以空值重载。
 */
function onClear(): void {
  emit('nameSearch', '')
}

function formatAuditTime(time: unknown): string {
  if (!time) return ''
  return String(time).replace('T', ' ').substring(0, 16)
}
</script>

<style scoped>
.status-select {
  width: 150px;
  max-width: 100%;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.staff-search-input {
  width: 220px;
}
.audit-cell {
  font-size: var(--font-size-mini);
  color: var(--el-text-color-secondary);
  line-height: 1.5;
}
.pagination {
  margin-top: 16px;
  text-align: right;
}
.staff-cell-muted {
  color: var(--el-text-color-placeholder);
  font-size: var(--font-size-mini);
}
.error-alert {
  margin-bottom: 16px;
}
.frozen-hint {
  color: var(--el-text-color-secondary);
  font-size: var(--font-size-mini);
  line-height: 1.6;
  margin: 6px 0 0;
}
</style>
