<template>
  <el-dialog
    title="确认报送部门互评"
    :model-value="visible"
    width="520px"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    @update:model-value="(value: unknown) => emit('update:visible', Boolean(value))"
  >
    <div v-if="batch">
      <p>
        您正在报送 <strong>{{ batch.evaluatingOrgName }}</strong> 的部门互评任务。
      </p>
      <p class="dialog-warning-text">报送后互评结果将提交且不可再修改或撤回，请确认无误后提交。</p>
      <el-alert
        v-if="unknownSubmit"
        type="warning"
        :closable="false"
        show-icon
        title="上次报送结果未知"
        class="page-alert"
      >
        <p class="frozen-hint">上次报送结果未确认，重试不会重复报送。</p>
      </el-alert>
      <div class="confirm-checkbox-container">
        <el-checkbox
          :model-value="confirmed"
          :disabled="unknownCommandActive"
          @change="(value: unknown) => emit('update:confirmed', Boolean(value))"
          >我已确认完成所有部门的互评并整体报送</el-checkbox
        >
      </div>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="submitting" @click="emit('update:visible', false)">取消</el-button>
        <el-button
          type="success"
          :loading="submitting"
          :disabled="!confirmed && !unknownSubmit"
          @click="emit('confirm')"
        >
          {{ unknownSubmit ? '重试报送' : '确认报送' }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 部门互评报送确认弹窗（T-0039）
 *
 * 承接旧 MutualEvaluation.vue 报送弹窗（旧 :225-263）：确认复选框在存在
 * 冻结命令时禁用；确认按钮仅在勾选确认或存在未知 submit 冻结时可点
 * （重试态复用冻结 body+key，由页面 confirmSubmit 消费）；按钮文案随
 * 重试态切换为「重试报送」。
 */
import type { MutualBatchView } from '../../types/mutualEvaluation'

withDefaults(
  defineProps<{
    /** 弹窗可见性（页面 submitModal.visible） */
    visible?: boolean
    /** 待报送批次（打开弹窗时锁定） */
    batch?: MutualBatchView | null
    /** 已勾选确认 */
    confirmed?: boolean
    /** 报送在途 */
    submitting?: boolean
    /** 冻结命令为 submit 重试态 */
    unknownSubmit?: boolean
    /** 存在任意冻结命令（复选框禁用） */
    unknownCommandActive?: boolean
  }>(),
  {
    visible: false,
    batch: null,
    confirmed: false,
    submitting: false,
    unknownSubmit: false,
    unknownCommandActive: false
  }
)

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void
  (e: 'update:confirmed', confirmed: boolean): void
  (e: 'confirm'): void
}>()
</script>

<style scoped lang="scss">
.dialog-warning-text {
  color: var(--perf-warning-hint);
  font-size: var(--font-size-caption);
  margin: 8px 0 16px 0;
}
.confirm-checkbox-container {
  margin-top: 16px;
}
.page-alert {
  margin-bottom: 16px;
}
.frozen-hint {
  margin: 4px 0 8px 0;
  font-size: var(--font-size-caption);
  color: var(--perf-muted-title);
}
</style>
