<template>
  <div class="result-panel">
    <el-table
      :data="rows"
      border
      size="small"
      class="summary-table"
      empty-text="当前周期暂无考核结果汇总"
    >
      <el-table-column type="expand">
        <template #default="scope">
          <SummaryExpandPanel
            :row="scope.row as SummaryRowDisplay"
            :form-view-loading="formViewLoading"
            @open-form-view="(row) => emit('open-form-view', row)"
          />
        </template>
      </el-table-column>
      <el-table-column
        v-for="col in SUMMARY_TABLE_COLUMNS"
        :key="col.key"
        :label="col.label"
        :width="col.width"
        :min-width="col.minWidth"
        :show-overflow-tooltip="col.key !== 'status' && col.key !== 'staff'"
      >
        <template #default="scope">
          <template v-if="col.key === 'staff'">
            <el-tooltip
              v-if="hasStaffId(scope.row as SummaryRowDisplay)"
              :content="`员工编号：${(scope.row as SummaryRowDisplay).staffId}`"
              placement="top"
            >
              <span class="staff-primary-name">{{
                staffPrimaryName(scope.row as SummaryRowDisplay)
              }}</span>
            </el-tooltip>
            <span v-else>{{ staffPrimaryName(scope.row as SummaryRowDisplay) }}</span>
          </template>
          <el-tag
            v-else-if="col.key === 'status'"
            :type="summaryStatusTagType(scope.row.status)"
            size="small"
          >
            {{ summaryStatusLabel(scope.row.status) }}
          </el-tag>
          <template v-else>{{ summaryCellText(col.key, scope.row as SummaryRowDisplay) }}</template>
        </template>
      </el-table-column>
    </el-table>
    <div v-if="total > 0" class="pager-bar">
      <el-pagination
        layout="total, prev, pager, next"
        :total="total"
        :page-size="pageSize"
        :current-page="currentPage"
        :disabled="loading"
        @current-change="(page: number) => emit('page-change', page)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 当期考核结果汇总表格与分页子组件（D28 统一白卡 + 15 位雪花主键收进 tooltip）
 */
import SummaryExpandPanel from './SummaryExpandPanel.vue'
import { summaryCellText, SUMMARY_TABLE_COLUMNS } from '../composables/summaryDisplay'
import {
  summaryStatusLabel,
  summaryStatusTagType,
  type SummaryRowDisplay
} from '../composables/summaryModel'

defineProps<{
  rows: SummaryRowDisplay[]
  total: number
  pageSize: number
  currentPage: number
  loading: boolean
  formViewLoading: boolean
}>()

const emit = defineEmits<{
  (e: 'open-form-view', row: SummaryRowDisplay): void
  (e: 'page-change', page: number): void
}>()

function hasStaffId(row: SummaryRowDisplay | null): boolean {
  return Boolean(row && row.staffId != null && String(row.staffId).trim() !== '')
}

function staffPrimaryName(row: SummaryRowDisplay | null): string {
  if (!row) return '暂无'
  if (row.staffName && String(row.staffName).trim() !== '') return String(row.staffName)
  return hasStaffId(row) ? '姓名未维护' : '暂无'
}
</script>

<style scoped lang="scss">
.result-panel {
  padding: 18px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.summary-table :deep(.el-table__header .cell) {
  white-space: nowrap;
}

.staff-primary-name {
  border-bottom: 1px dashed var(--line-strong);
  cursor: help;
}

.pager-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>
