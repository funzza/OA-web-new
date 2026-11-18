<template>
  <!-- 模板主内容区（旧 Templates.vue:66-281） -->
  <div class="main-content">
    <!-- 未决生命周期命令：跨弹窗关闭与周期切换存活，只允许重放（旧 :69-79，
         冻结告警在生命周期弹窗可见时不重复呈现，旧 :70 的 !lifecycleModal.visible） -->
    <el-alert
      v-if="pageFrozen && !lifecycleModalVisible"
      type="warning"
      :closable="false"
      show-icon
      class="error-alert"
      title="存在未决操作（结果未知），已冻结"
    >
      <p class="frozen-hint">
        请重试提交，或取消后重新操作。重试不会重复提交；关闭与切换周期不会解除这次未完成的操作。
      </p>
      <el-button size="small" type="primary" plain @click="$emit('retryFrozen')"
        >重试提交</el-button
      >
    </el-alert>

    <template-filter-bar
      :can-write-selected-period="canWriteSelectedPeriod"
      :list-error="listError"
      :status="filters.status"
      :staff-name="filters.staffName"
      @create="$emit('create')"
      @refresh="$emit('refresh')"
      @status-change="$emit('statusChange', $event)"
      @staff-search="$emit('staffSearch', $event)"
      @staff-name-update="$emit('staffNameUpdate', $event)"
    ></template-filter-bar>

    <!-- 冻结期提示（旧 :121-129） -->
    <el-alert
      v-if="frozenPeriodNewVersionHint"
      type="warning"
      :closable="false"
      show-icon
      class="error-alert"
      title="当前考核周期不可写入，无法启用草稿新版本"
      description="该考核周期已冻结或已开始，请切换到可写的考核周期后再「启用新版本」；「推送到本期」不受影响。"
    ></el-alert>

    <!-- 列表错误态：陈旧行绝不可在错误周期/状态下被写（旧 :131-141） -->
    <el-alert
      v-if="listError"
      :title="listError"
      type="error"
      :closable="false"
      show-icon
      class="error-alert"
    >
      <el-button size="small" @click="$emit('refresh')">重试</el-button>
    </el-alert>

    <template-table
      v-else
      :items="items"
      :loading="listLoading"
      :pagination="pagination"
      :can-write="canWrite"
      :can-write-selected-period="canWriteSelectedPeriod"
      :row-more-visible="rowMoreVisible"
      :row-config-write-visible="rowConfigWriteVisible"
      :row-new-version-enable-visible="rowNewVersionEnableVisible"
      @view="$emit('view', $event)"
      @copy="$emit('copy', $event)"
      @command="onCommand"
      @page-change="$emit('pageChange', $event)"
      @size-change="$emit('sizeChange', $event)"
    ></template-table>
  </div>
</template>

<script setup lang="ts">
/**
 * 模板主内容区（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue:66-281` 的模板模式
 * 主内容拆出（只读参照 76d3468 基准），与周期三态/母版区/抽屉/弹窗分离以
 * 满足 D18 单文件 ≤400 行。冻结告警、筛选栏、冻结期提示、列表错误态与表格
 * 逐字对齐旧实现。
 */
import type { TemplateListItem } from '@/api/performance-v2-settings'
import TemplateFilterBar from './TemplateFilterBar.vue'
import TemplateTable from './TemplateTable.vue'

defineProps<{
  pageFrozen: unknown
  /** 生命周期弹窗可见性：为真时冻结告警让位弹窗（旧 :70） */
  lifecycleModalVisible: boolean
  canWriteSelectedPeriod: boolean
  canWrite: boolean
  listError: string | null
  filters: { status: string; staffName: string }
  items: TemplateListItem[]
  listLoading: boolean
  pagination: { current: number; pageSize: number; total: number }
  frozenPeriodNewVersionHint: boolean
  rowMoreVisible: (row: unknown) => boolean
  rowConfigWriteVisible: (row: unknown) => boolean
  rowNewVersionEnableVisible: (row: unknown) => boolean
}>()

const emit = defineEmits<{
  (e: 'retryFrozen'): void
  (e: 'create'): void
  (e: 'refresh'): void
  (e: 'statusChange', value: string): void
  (e: 'staffSearch', value: string): void
  /** 键入实时回显：只写过滤器值，不触发重载（旧 v-model="filters.staffName"） */
  (e: 'staffNameUpdate', value: string): void
  (e: 'view', row: TemplateListItem): void
  (e: 'copy', row: TemplateListItem): void
  (e: 'command', command: string, row: TemplateListItem): void
  (e: 'pageChange', page: number): void
  (e: 'sizeChange', size: number): void
}>()

/** 行命令转发（旧 handleCommand 的入口面） */
function onCommand(command: string, row: TemplateListItem): void {
  emit('command', command, row)
}
</script>

<style scoped>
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
