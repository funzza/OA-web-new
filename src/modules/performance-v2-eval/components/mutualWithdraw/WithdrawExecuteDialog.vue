<template>
  <!-- 旧 MutualWithdraw.vue:282-322 el-dialog「确认执行互评撤回」 -->
  <el-dialog
    :model-value="visible"
    title="确认执行互评撤回"
    width="560px"
    :close-on-click-modal="false"
    append-to-body
    @update:model-value="emit('update:visible', $event as boolean)"
  >
    <div v-if="item && preview" class="submit-dialog-content">
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="撤回将把该批次退回草稿，考评人可在阶段结束前重新编辑并报送，请仔细核对"
        class="mb-15"
      ></el-alert>
      <div class="submit-summary-box">
        <div class="summary-row">
          <span class="label">评价部门：</span>
          <span class="val"
            ><strong>{{ item.evaluatingOrgName }}</strong></span
          >
        </div>
        <div class="summary-row">
          <span class="label">考评人：</span>
          <span class="val"
            ><strong>{{ item.evaluatorName }}</strong></span
          >
        </div>
        <div class="summary-row">
          <span class="label">考核周期：</span>
          <span class="val">{{ periodLabel }}</span>
        </div>
        <div class="summary-row">
          <span class="label">撤回原因：</span>
          <span class="val">{{ reason }}</span>
        </div>
        <!-- expectedVersion 唯一来源：preview.sourceVersions.batchVersion（旧 :302） -->
        <div class="summary-row">
          <span class="label">expectedVersion：</span>
          <span class="val">{{ preview.sourceVersions.batchVersion }}</span>
        </div>
      </div>
      <div class="confirm-checkbox-container mt-15">
        <el-checkbox
          :model-value="confirmed"
          :disabled="unknownCommandAction !== null"
          @update:model-value="emit('update:confirmed', $event as boolean)"
          >我已核对预览影响范围，确认执行本次撤回</el-checkbox
        >
      </div>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="executing" @click="emit('cancel')">取消</el-button>
        <el-button
          type="success"
          :loading="executing"
          :disabled="!confirmed && unknownCommandAction !== 'execute'"
          @click="emit('confirm')"
        >
          {{ unknownCommandAction === 'execute' ? '重试执行' : '确认执行' }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 部门互评撤回 —— 执行确认弹窗（任务卡 T-0039）
 *
 * 移植自旧 `src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue`
 * 执行弹窗（只读参照 76d3468 基准，:282-322），行为零改动；视图薄化拆分。
 * 未知命令重试态：确认按钮无需勾选即可点（旧 :316 判定），文案切「重试执行」。
 */
import type {
  WithdrawalCandidateRow,
  WithdrawPreviewNormalized
} from '../../composables/mutualWithdrawModel'

defineProps<{
  /** 弹窗显隐（v-model:visible） */
  visible: boolean
  /** 复选框确认态（v-model:confirmed） */
  confirmed: boolean
  /** 当前候选行（与 preview 同存时渲染内容区） */
  item: WithdrawalCandidateRow | null
  /** 考核周期展示标签 */
  periodLabel: string
  /** 撤回原因回显 */
  reason: string
  /** 预览投影（展示 expectedVersion=批次版本） */
  preview: WithdrawPreviewNormalized | null
  /** 执行在途 */
  executing: boolean
  /** 未知命令的 action（'execute' 时按钮免勾选且文案切重试） */
  unknownCommandAction: string | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:confirmed', value: boolean): void
  (e: 'cancel'): void
  /** 确认执行 / 重试执行（旧 confirmExecuteAction） */
  (e: 'confirm'): void
}>()
</script>

<style scoped lang="scss">
.mb-15 {
  margin-bottom: 15px;
}

.mt-15 {
  margin-top: 15px;
}

.submit-summary-box {
  padding: 15px;
  background: var(--table-header-bg);
  border-radius: 4px;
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
</style>
