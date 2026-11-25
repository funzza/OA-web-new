<template>
  <div class="result-panel">
    <el-table :data="rows" border size="small" empty-text="当前周期暂无考核结果汇总">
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
      >
        <template #default="scope">
          <el-tag
            v-if="col.key === 'status'"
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
 * 当期考核结果汇总表格与分页子组件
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
</script>

<style scoped lang="scss">
.result-panel {
  background: var(--card);
}

.pager-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
