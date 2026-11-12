<template>
  <div>
    <div
      v-if="itemsLoading && items.length === 0"
      v-loading="true"
      class="state-block"
      element-loading-text="加载异议处理项..."
    ></div>

    <div v-else-if="itemsDenied" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有读取该周期异议处理项的权限">
        <template #extra>
          <el-button type="primary" @click="$router.go(-1)">返回</el-button>
        </template>
      </el-result>
    </div>

    <el-alert
      v-else-if="itemsError"
      :title="itemsError"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="emit('reload')">重试</el-button>
    </el-alert>

    <div v-else-if="items.length === 0" class="state-block">
      <el-empty description="当前周期没有指向您的异议处理项">
        <p class="empty-hint">这里只显示需要您处理的异议。</p>
      </el-empty>
    </div>

    <div v-else class="result-panel">
      <div class="status-band">
        <div class="status-main">
          <span class="status-meta">共 {{ itemsTotal }} 项（仅本人处理项）</span>
        </div>
        <el-button size="small" :disabled="itemsLoading || writeSubmitting" @click="emit('reload')"
          >刷新</el-button
        >
      </div>

      <el-table :data="items" size="small" border>
        <el-table-column label="员工" min-width="120">
          <template #default="scope">{{ employeeIdentityLabel(scope.row) }}</template>
        </el-table-column>
        <el-table-column label="异议主状态" width="150">
          <template #default="scope">
            <el-tag
              size="small"
              :type="scope.row.objectionStatus === 'OBJECTION_PROCESSING' ? 'warning' : 'info'"
            >
              {{ masterStatusLabel(scope.row.objectionStatus) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="处理项状态" width="120">
          <template #default="scope">
            <el-tag size="small" :type="itemStatusTagType(scope.row.status)">
              {{ itemStatusLabel(scope.row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="处理说明" width="100">
          <template #default="scope">
            {{ scope.row.resolutionNoteWritten ? '已填写' : '—' }}
          </template>
        </el-table-column>
        <el-table-column label="说明">
          <template #default="scope">
            <span v-if="canOfferItemHandle(scope.row)"
              >可维持原评分或更正本人 KPI/加分/减分/备注</span
            >
            <span v-else-if="canOfferLateNote(scope.row)"
              >逾期未处理：仅登记线下处理，不可更正锁定结果</span
            >
            <span v-else-if="scope.row.status === 'OVERDUE_UNRESOLVED'"
              >逾期未处理：已补录线下处理说明（不可变更）</span
            >
            <span v-else-if="isItemReadOnly(scope.row)">已处理，只读</span>
          </template>
        </el-table-column>
        <el-table-column v-if="handleWritesAvailable" label="操作" width="200">
          <template #default="scope">
            <el-button
              v-if="canOfferItemHandle(scope.row)"
              size="small"
              type="primary"
              :disabled="writeSubmitting || hasPendingWrite || !evaluatorStaffIdValid"
              @click="emit('openHandle', rowOf(scope.row))"
              >处理</el-button
            >
            <el-button
              v-if="canOfferLateNote(scope.row)"
              size="small"
              type="warning"
              :disabled="writeSubmitting || hasPendingWrite || !evaluatorStaffIdValid"
              @click="emit('openLate', rowOf(scope.row))"
              >补录线下处理说明</el-button
            >
          </template>
        </el-table-column>
      </el-table>

      <div v-if="itemsHasNext" class="load-more">
        <el-button
          size="small"
          :disabled="itemsLoading || writeSubmitting"
          @click="emit('loadMore')"
          >加载更多</el-button
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 异议处理项列表面板（T-0039，承接旧 ObjectionHandle.vue:108-197 的列表区）。
 * 状态机显隐直接消费 composables/objectionHandleModel 纯函数；写按钮可用性
 * 由 handleWritesAvailable（=canHandle）单独控制操作列，disabled 叠加
 * 写提交中/保留命令/考核人编号三重拦截。
 */
import {
  canOfferItemHandle,
  canOfferLateNote,
  employeeIdentityLabel,
  isItemReadOnly,
  itemStatusLabel,
  itemStatusTagType,
  masterStatusLabel,
  type ParsedHandlingItemRow
} from '../../composables/objectionHandleModel'

defineProps<{
  items: ParsedHandlingItemRow[]
  itemsTotal: number
  itemsLoading: boolean
  itemsError: string | null
  itemsDenied: boolean
  itemsHasNext: boolean
  writeSubmitting: boolean
  handleWritesAvailable: boolean
  evaluatorStaffIdValid: boolean
  hasPendingWrite: boolean
}>()

const emit = defineEmits<{
  reload: []
  loadMore: []
  openHandle: [row: ParsedHandlingItemRow]
  openLate: [row: ParsedHandlingItemRow]
}>()

// el-table 作用域插槽的 row 为宽类型（DefaultRow）；按行契约断言后上抛
// （写法同 EvaluatorScoreAssignmentsPanel 的目录项收敛口径）。
function rowOf(row: unknown): ParsedHandlingItemRow {
  return row as ParsedHandlingItemRow
}
</script>

<style scoped>
.state-block {
  min-height: 120px;
}
.result-panel {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 12px;
}
.status-band {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.status-meta {
  color: var(--text);
  font-size: var(--font-size-small);
}
.load-more {
  text-align: center;
  margin-top: 8px;
}
.empty-hint {
  color: var(--muted);
  font-size: var(--font-size-mini);
}
.page-alert {
  margin-bottom: 8px;
}
</style>
