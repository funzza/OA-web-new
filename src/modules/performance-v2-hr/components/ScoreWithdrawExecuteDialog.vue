<template>
  <el-dialog
    :model-value="visible"
    title="确认执行评分撤回"
    width="560px"
    :close-on-click-modal="false"
    append-to-body
    @update:model-value="onVisibleChange"
  >
    <div v-if="showContent" class="submit-dialog-content">
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="撤回将使选中范围的评分记录失效并重建后续待办，请仔细核对"
        class="mb-15"
      ></el-alert>
      <div class="submit-summary-box">
        <div class="summary-row">
          <span class="label">考核周期：</span><span class="val">{{ periodLabel }}</span>
        </div>
        <div class="summary-row">
          <span class="label">撤回范围：</span><span class="val">{{ scopeText }}</span>
        </div>
        <div class="summary-row">
          <span class="label">撤回目标：</span><span class="val">{{ selectorText }}</span>
        </div>
        <div class="summary-row">
          <span class="label">撤回原因：</span><span class="val">{{ reason }}</span>
        </div>
      </div>
      <div class="confirm-checkbox-container mt-15">
        <el-checkbox
          :model-value="confirmed"
          :disabled="retrying"
          @update:model-value="onConfirmedChange"
        >
          我已核对预览影响范围，确认执行本次撤回
        </el-checkbox>
      </div>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="executing" @click="onVisibleChange(false)">取消</el-button>
        <el-button
          type="success"
          :loading="executing"
          :disabled="!confirmed && !retrying"
          @click="emit('confirm')"
        >
          {{ retrying ? '重试执行' : '确认执行' }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 评分撤回执行确认弹窗（T-0040）
 * 移植旧 ScoreWithdraw.vue:241-280；禁用矩阵原样承接：
 * 确认键 = !confirmed && 未处于未知命令重试态；勾选框在冻结期禁用。
 */
import type { CheckboxValueType } from 'element-plus'

defineProps<{
  visible: boolean
  confirmed: boolean
  executing: boolean
  /** 未知命令冻结重试态（unknownCommand.action === 'execute'） */
  retrying: boolean
  showContent: boolean
  periodLabel: string
  scopeText: string
  selectorText: string
  reason: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:confirmed', value: boolean): void
  (e: 'confirm'): void
}>()

function onVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

function onConfirmedChange(value: CheckboxValueType): void {
  emit('update:confirmed', value as boolean)
}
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
  border-radius: 4px;
  background: var(--bg);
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
