<template>
  <!-- 生命周期确认弹窗（旧 Templates.vue:438-473） -->
  <el-dialog
    :model-value="visible"
    :title="title"
    width="480px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="onVisibleChange"
    @closed="resetForm"
  >
    <p>{{ message }}</p>
    <div v-if="frozen" class="dialog-section-sm">
      <el-alert type="warning" :closable="false" show-icon title="上次提交结果未知，本次操作已冻结">
        <p class="frozen-hint">重试不会重复提交。如需修改原因，请取消后重新操作。</p>
      </el-alert>
    </div>
    <div v-if="needReason" class="dialog-section-md">
      <el-input
        v-model="reason"
        type="textarea"
        placeholder="请输入操作原因（必填）"
        :rows="3"
        :disabled="frozen"
      ></el-input>
    </div>
    <div v-if="needConfirm" class="dialog-section-md">
      <el-checkbox v-model="confirmed" :disabled="frozen">我确认要启用此模板</el-checkbox>
    </div>
    <template #footer>
      <el-button @click="onVisibleChange(false)">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleConfirmClick">
        {{ frozen ? '重试提交' : '确定' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 模板生命周期确认弹窗（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue:438-473` 的弹窗
 * 等价改写（只读参照 76d3468 基准）。前端校验（原因必填/勾选必填）与文案
 * 与旧逐字一致；提交管道与错误分流在 useTemplateLifecycle。冻结态下原因与
 * 确认控件禁用、只可重放（旧 :445-466）。
 */
import { ref } from 'vue'

defineProps<{
  visible: boolean
  title: string
  message: string
  loading: boolean
  submitting: boolean
  needReason: boolean
  needConfirm: boolean
  /** 冻结重放态（旧 lifecycleModal.frozenCommand） */
  frozen: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'confirm', payload: { reason: string; confirmed: boolean }): void
}>()

const reason = ref('')
const confirmed = ref(false)

function onVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

function resetForm(): void {
  reason.value = ''
  confirmed.value = false
}

/** 确定按钮：直接 emit confirm，前端校验由 useTemplateLifecycle 负责（旧 :1263-1270） */
function handleConfirmClick(): void {
  emit('confirm', { reason: reason.value, confirmed: confirmed.value })
}
</script>

<style scoped>
.dialog-section-sm {
  margin-top: 8px;
}
.dialog-section-md {
  margin-top: 12px;
}
.frozen-hint {
  color: var(--el-text-color-secondary);
  font-size: var(--font-size-mini);
  line-height: 1.6;
  margin: 6px 0 0;
}
</style>
