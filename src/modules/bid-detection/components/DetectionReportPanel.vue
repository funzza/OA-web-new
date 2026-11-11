<script setup lang="ts">
/**
 * 检测报告明细面板（任务卡 T-0030）
 * 对照旧前端 src/views/detectionServiceManagement/detail.vue:137-153
 * - 列：报告编号 reportCode、检测类别 typeName、报告出具时间 outputTime（yyyy-MM-dd）、
 *   委托单位 client、操作（「查看附件」，旧 :149-151）
 */
import type { LabCcSubjectReportItem } from '@/api/bid-detection'
import { formatDateText } from '../composables/useBidDetectionPure'

withDefaults(
  defineProps<{
    reports: LabCcSubjectReportItem[]
    loading?: boolean
  }>(),
  { loading: false }
)

const emit = defineEmits<{
  (e: 'view-attach', row: LabCcSubjectReportItem): void
}>()
</script>

<template>
  <div v-loading="loading" class="detection-report-panel">
    <el-table :data="reports" border class="report-table">
      <el-table-column prop="reportCode" label="报告编号" min-width="140" show-overflow-tooltip />
      <el-table-column prop="typeName" label="检测类别" min-width="120" show-overflow-tooltip />
      <el-table-column label="报告出具时间" min-width="130" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatDateText(row.outputTime) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="client" label="委托单位" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" width="100" align="center">
        <template #default="{ row }">
          <el-button link type="primary" @click="emit('view-attach', row)">查看附件</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped lang="scss">
.detection-report-panel {
  width: 100%;
}

.report-table {
  width: 100%;
}
</style>
