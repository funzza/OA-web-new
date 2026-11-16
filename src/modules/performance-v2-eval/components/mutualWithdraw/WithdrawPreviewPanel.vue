<template>
  <!-- 预览结果区：服务端投影原样展示（旧 MutualWithdraw.vue:209-253） -->
  <div v-if="preview" class="preview-card">
    <div class="section-card-title">预览结果</div>
    <el-tag :type="preview.executable ? 'success' : 'danger'" size="small">
      {{ preview.executable ? '可执行' : '不可执行' }}
    </el-tag>
    <span v-if="preview.reasonCode" class="ml-5">{{ preview.reasonCode }}</span>
    <div class="summary-row mt-15">
      <span class="label">受影响批次：</span>
      <span class="val">{{ preview.affectedCount }}</span>
    </div>
    <div class="summary-row">
      <span class="label">批次版本：</span>
      <span class="val">{{ preview.sourceVersions.batchVersion }}</span>
    </div>
    <div class="summary-row">
      <span class="label">部门周期版本：</span>
      <span class="val">{{ preview.sourceVersions.deptPeriodVersion }}</span>
    </div>
    <div v-if="preview.deptCompletionStateBefore" class="summary-row">
      <span class="label">部门完成状态（前）：</span>
      <span class="val">{{ formatDeptCompletionState(preview.deptCompletionStateBefore) }}</span>
    </div>
    <div v-if="preview.safePostStateSummary" class="summary-row">
      <span class="label">撤回后状态：</span>
      <span class="val">
        {{ preview.safePostStateSummary.batchStateAfter || '-' }}
        / 撤回条目 {{ preview.safePostStateSummary.withdrawnItemCount }} / 义务动作
        {{ preview.safePostStateSummary.obligationGenerationAction || '-' }}
      </span>
    </div>
    <div
      v-if="
        preview.safePostStateSummary &&
        preview.safePostStateSummary.deptCompletionStateAfter != null
      "
      class="summary-row"
    >
      <span class="label">部门完成状态（后）：</span>
      <span class="val">{{
        formatDeptCompletionState(preview.safePostStateSummary.deptCompletionStateAfter)
      }}</span>
    </div>
    <div v-if="preview.previewAuthority && preview.previewAuthority.ref" class="summary-row">
      <span class="label">预览授权：</span>
      <span class="val">
        {{ preview.previewAuthority.action }} / ref {{ preview.previewAuthority.ref }}
        <span v-if="preview.previewAuthority.expiresAt"
          >/ 过期于 {{ preview.previewAuthority.expiresAt }}</span
        >
      </span>
    </div>
    <div class="preview-hint">
      预览仅为安全校验投影，不展示评语、成绩、卡片正文或哈希；执行将使用预览返回的批次版本。
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 部门互评撤回 —— 预览结果面板（任务卡 T-0039）
 *
 * 移植自旧 `src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue`
 * 预览区（只读参照 76d3468 基准，:209-253），行为零改动；视图薄化拆分。
 * 仅展示投影字段：批次版本/部门周期版本/完成状态前后/safePostStateSummary/
 * 预览授权；评语、成绩、卡片正文或哈希绝不展示。
 */
import { formatDeptCompletionState } from '../../composables/mutualWithdrawGuards'
import type { WithdrawPreviewNormalized } from '../../composables/mutualWithdrawModel'

defineProps<{
  /** 已解析的预览投影；null 时不渲染 */
  preview: WithdrawPreviewNormalized | null
}>()
</script>

<style scoped lang="scss">
.ml-5 {
  margin-left: 5px;
}

.mt-15 {
  margin-top: 15px;
}

.preview-card {
  padding: 15px;
  background: var(--table-header-bg);
  border-radius: 4px;
}

.section-card-title {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.summary-row {
  margin-bottom: 8px;
  font-size: var(--font-size-caption);
}

.summary-row .label {
  display: inline-block;
  width: 150px;
  color: var(--perf-muted-title);
}

.summary-row .val {
  color: var(--text);
}

.preview-hint {
  margin-top: 10px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}
</style>
