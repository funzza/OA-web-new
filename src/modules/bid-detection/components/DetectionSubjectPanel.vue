<script setup lang="ts">
/**
 * 检测科目面板（任务卡 T-0030）
 * 对照旧前端 src/views/detectionServiceManagement/detail.vue:106-133
 * - 列：检测类别 typeName、检测金额 amount、备注 note、状态 finishState、
 *   报告（reportState===1 显示「查看报告」按钮，否则「报告未提交或未通过审核」，旧 :123-126）、
 *   操作（「结束」，finishState===1 时禁用，旧 :128-130）
 */
import type { LabCcSubjectItem } from '@/api/bid-detection'
import { subjectFinishStateText } from '../composables/detectionPure'

withDefaults(
  defineProps<{
    subjects: LabCcSubjectItem[]
    loading?: boolean
  }>(),
  { loading: false }
)

const emit = defineEmits<{
  (e: 'view-report', subjectId: number | string): void
  (e: 'finish-subject', row: LabCcSubjectItem): void
}>()
</script>

<template>
  <div v-loading="loading" class="detection-subject-panel">
    <el-table :data="subjects" border class="subject-table">
      <el-table-column prop="typeName" label="检测类别" min-width="120" show-overflow-tooltip />
      <el-table-column prop="amount" label="检测金额" min-width="110" show-overflow-tooltip />
      <el-table-column prop="note" label="备注" min-width="140" show-overflow-tooltip />
      <el-table-column label="状态" min-width="90" align="center">
        <template #default="{ row }">
          <span>{{ subjectFinishStateText(row.finishState) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="报告" min-width="180" align="center">
        <template #default="{ row }">
          <el-button
            v-if="Number(row.reportState) === 1"
            link
            type="primary"
            @click="emit('view-report', row.seqId as number)"
          >
            查看报告
          </el-button>
          <span v-else class="report-empty-tip">报告未提交或未通过审核</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90" align="center">
        <template #default="{ row }">
          <el-button
            link
            type="danger"
            :disabled="Number(row.finishState) === 1"
            @click="emit('finish-subject', row)"
          >
            结束
          </el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped lang="scss">
.detection-subject-panel {
  width: 100%;
}

.subject-table {
  width: 100%;
}

.report-empty-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
