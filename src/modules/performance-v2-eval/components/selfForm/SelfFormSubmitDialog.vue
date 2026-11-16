<script setup lang="ts">
/**
 * 员工自评提交确认弹窗（T-0039）
 * 对照旧 `SelfForm.vue` 提交弹窗模板（:229-258）：说明与复选框文案按
 * submitFlowWillSaveFirst 区分；unknownCommand(submit) 时预勾选、禁用复选框、
 * 按钮文案变「重试提交」并附再次提交警示；不可点遮罩关闭。
 */
defineProps<{
  visible: boolean
  /** dirty || REJECTED：先保存再提交 */
  willSaveFirst: boolean
  dirty: boolean
  /** unknownCommand(action=submit) 重试态 */
  submitRetry: boolean
  submitting: boolean
  confirmed: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:confirmed', value: boolean): void
  (e: 'confirm'): void
}>()

function onVisibleChange(value: boolean): void {
  emit('update:visible', value)
}
</script>

<template>
  <el-dialog
    title="确认提交填报"
    :model-value="visible"
    width="480px"
    :close-on-click-modal="false"
    @update:model-value="onVisibleChange"
  >
    <p v-if="willSaveFirst">
      本次提交会先保存当前内容{{
        dirty ? '（含未保存的修改）' : ''
      }}，再提交本周期自评；提交后本人不能自行撤回或修改。
    </p>
    <p v-else>本次提交确认当前已保存的完整内容；提交后本人不能自行撤回或修改本周期自评。</p>
    <el-alert
      v-if="submitRetry"
      type="warning"
      :closable="false"
      show-icon
      title="上次提交结果未知"
      class="page-alert"
    >
      <p class="frozen-hint">重试会再次提交刚才的提交。</p>
    </el-alert>
    <el-checkbox
      :model-value="confirmed"
      :disabled="submitRetry"
      class="confirm-checkbox"
      @update:model-value="emit('update:confirmed', $event as boolean)"
      >{{ willSaveFirst ? '我确认保存并提交本期自评' : '我确认提交本期自评' }}</el-checkbox
    >
    <template #footer>
      <el-button @click="emit('update:visible', false)">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="emit('confirm')">
        {{ submitRetry ? '重试提交' : '确认提交' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.page-alert {
  margin-bottom: 12px;
}

.frozen-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.confirm-checkbox {
  margin-top: 12px;
}
</style>
