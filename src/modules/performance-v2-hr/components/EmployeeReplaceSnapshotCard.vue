<template>
  <div class="section-card">
    <div class="section-card-title">考评人明细</div>
    <el-descriptions :column="2" border size="small">
      <el-descriptions-item label="staffId">{{ snapshot.staffId }}</el-descriptions-item>
      <el-descriptions-item label="form">
        id: {{ snapshot.form.id }} / version: {{ snapshot.form.version }} / state:
        {{ snapshot.form.state || '-' }}
      </el-descriptions-item>
    </el-descriptions>
    <div class="candidate-items mt-15">
      <h6 class="items-title">当前考评人（含权重与可操作性）</h6>
      <el-table :data="snapshot.evaluators" size="small" border style="width: 100%">
        <el-table-column prop="evaluatorId" label="evaluatorId" width="120" />
        <el-table-column prop="evaluatorName" label="姓名" min-width="120" />
        <el-table-column prop="assignmentNo" label="assignmentNo" width="110" />
        <el-table-column prop="weight" label="权重" width="80" />
        <el-table-column prop="scoreCopyId" label="scoreCopyId" width="120" />
        <el-table-column prop="status" label="status" width="120" />
        <el-table-column label="可操作" width="90">
          <template #default="scope">
            <el-tag size="small" :type="scope.row.operable ? 'success' : 'info'">
              {{ scope.row.operable ? '是' : '否' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="选择" width="110">
          <template #default="scope">
            <el-button
              size="small"
              type="primary"
              plain
              :disabled="disabled"
              @click="emit('select-from', scope.row.evaluatorId)"
            >
              设为被替换
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <p class="empty-hint">
        不会展示另一考评人的草稿分数；空或被拒绝即为该员工不在可见范围内的诚实表征。
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考评人替换-考评人明细卡（T-0040）
 * 对照旧 EmployeeReplace.vue:146-175：快照按服务端投影原样渲染
 * （weight/status 空值按旧 prop 直显为空单元格）。
 */
import type { EmployeeEvaluatorSnapshot } from '../composables/employeeReplaceModel'

defineProps<{
  snapshot: EmployeeEvaluatorSnapshot
  /** unknownCommand || reviewRequired（旧 :169 设为被替换禁用口径） */
  disabled: boolean
}>()

const emit = defineEmits<{
  (e: 'select-from', evaluatorId: number): void
}>()
</script>

<style scoped lang="scss">
.section-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 15px;
  margin-bottom: 15px;
  background: var(--card);
}

.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}

.items-title {
  margin: 0 0 8px;
  font-size: var(--font-size-caption);
  font-weight: 600;
  color: var(--text);
}

.empty-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-top: 5px;
}

.mt-15 {
  margin-top: 15px;
}
</style>
