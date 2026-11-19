<script setup lang="ts">
/**
 * 检测科目面板（任务卡 T-0030）
 * 对照旧前端 src/views/detectionServiceManagement/detail.vue:106-133
 * - 列：检测类别 typeName、检测金额 amount、备注 note、状态 finishState、
 *   报告（reportState===1 显示「查看报告」按钮，否则「报告未提交或未通过审核」，旧 :123-126）、
 *   操作（「结束」，finishState===1 时禁用，旧 :128-130）
 * - 空串防御：reportState / finishState 判等走 detectionPure 显式判空纯函数，
 *   严禁裸写 Number(val)（后端 Jackson2Object 把 null 序列化为空串，'' 会被转成 0）
 */
import type { LabCcSubjectItem } from '@/api/bid-detection'
import {
  isSubjectFinished,
  isSubjectReportPassed,
  pickIdValue,
  subjectFinishStateText
} from '../composables/detectionPure'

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

/** 查看指定科目的报告（主键判空：空 seqId 不下发，旧 :124 getSubjectReport(data.item.seqId)） */
function onViewReport(row: LabCcSubjectItem) {
  const subjectId = pickIdValue(row.seqId)
  if (subjectId === null) return
  emit('view-report', subjectId)
}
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
            v-if="isSubjectReportPassed(row.reportState)"
            link
            type="primary"
            @click="onViewReport(row)"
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
            :disabled="isSubjectFinished(row.finishState)"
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
