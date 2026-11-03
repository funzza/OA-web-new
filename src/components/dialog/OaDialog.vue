<script setup lang="ts">
/**
 * 标准业务弹窗组件外壳
 * 视觉对齐样板 styles.css:13,56 对话框规范
 */
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    width?: string | number
    confirmText?: string
    cancelText?: string
    confirmLoading?: boolean
    destroyOnClose?: boolean
    showConfirm?: boolean
    showCancel?: boolean
    closeOnClickModal?: boolean
    appendToBody?: boolean
    fullscreen?: boolean
  }>(),
  {
    title: '',
    width: '520px',
    confirmText: '确定',
    cancelText: '取消',
    confirmLoading: false,
    destroyOnClose: true,
    showConfirm: true,
    showCancel: true,
    closeOnClickModal: false,
    appendToBody: true,
    fullscreen: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm'): void
  (e: 'cancel'): void
  (e: 'close'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => {
    emit('update:modelValue', val)
  }
})

function onCancel() {
  emit('cancel')
  visible.value = false
}

function onConfirm() {
  emit('confirm')
}

function onClose() {
  emit('close')
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="props.title"
    :width="props.width"
    :destroy-on-close="props.destroyOnClose"
    :close-on-click-modal="props.closeOnClickModal"
    :append-to-body="props.appendToBody"
    :fullscreen="props.fullscreen"
    class="oa-dialog"
    @close="onClose"
  >
    <template #header>
      <slot name="header">
        <div class="oa-dialog-heading">
          <h2>{{ props.title }}</h2>
        </div>
      </slot>
    </template>

    <div class="oa-dialog-content">
      <slot />
    </div>

    <template #footer>
      <slot name="footer">
        <div class="oa-dialog-footer">
          <el-button v-if="props.showCancel" class="cancel-btn" @click="onCancel">
            {{ props.cancelText }}
          </el-button>
          <el-button
            v-if="props.showConfirm"
            type="primary"
            :loading="props.confirmLoading"
            class="confirm-btn"
            @click="onConfirm"
          >
            {{ props.confirmText }}
          </el-button>
        </div>
      </slot>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
:deep(.oa-dialog) {
  border-radius: var(--radius-dialog);
  border: 1px solid var(--dialog-border);
  box-shadow: var(--shadow-base);
  overflow: hidden;

  .el-dialog__header {
    margin-right: 0;
    padding: 14px 20px;
    border-bottom: 1px solid var(--table-border);
  }

  .el-dialog__body {
    padding: 20px;
    font-size: var(--font-size-small);
    color: var(--text);
  }

  .el-dialog__footer {
    padding: 12px 20px 16px;
    border-top: 1px solid var(--table-border);
  }
}

.oa-dialog-heading {
  h2 {
    margin: 0;
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text);
  }
}

.oa-dialog-content {
  line-height: var(--line-height-base);
}

.oa-dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.confirm-btn {
  min-width: 80px;
  min-height: 36px;
  border-radius: var(--radius-button);
}

.cancel-btn {
  min-width: 80px;
  min-height: 36px;
  border-radius: var(--radius-button);
  border-color: var(--input-border);
  color: var(--muted);

  &:hover {
    color: var(--text);
    border-color: var(--input-border-hover);
  }
}
</style>
