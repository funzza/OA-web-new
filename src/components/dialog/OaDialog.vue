<script setup lang="ts">
/**
 * 标准业务弹窗组件外壳（D28 / T-0102 升级）
 * 约束：
 * - 新增 S/M/L/XL 尺寸阶梯（480 / 640 / 880 / 1080px），外部显式传 width 时优先用显式 width；
 * - 标题栏底部分隔 + 浅底 Footer 精致层次，沿用纯色遮罩（零 backdrop-filter），默认 append-to-body=true。
 */
import { computed } from 'vue'

export type OaDialogSize = 'sm' | 'md' | 'lg' | 'xl'

const DIALOG_SIZE_WIDTH_MAP: Record<OaDialogSize, string> = {
  sm: '480px',
  md: '640px',
  lg: '880px',
  xl: '1080px'
}

const DEFAULT_DIALOG_WIDTH = '520px'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    /** 可选副标题，显示在标题栏下方 */
    subtitle?: string
    /** 显式宽度优先于 size 阶梯，保持 100% 向后兼容 */
    width?: string | number
    /** D28 弹窗尺寸阶梯：sm(480px) | md(640px) | lg(880px) | xl(1080px) */
    size?: OaDialogSize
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
    subtitle: '',
    width: undefined,
    size: undefined,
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

const resolvedWidth = computed<string | number>(() => {
  if (props.width !== undefined && props.width !== '') {
    return props.width
  }
  if (props.size && props.size in DIALOG_SIZE_WIDTH_MAP) {
    return DIALOG_SIZE_WIDTH_MAP[props.size]
  }
  return DEFAULT_DIALOG_WIDTH
})

const dialogClass = computed<string>(() => {
  return props.size ? `oa-dialog oa-dialog--${props.size}` : 'oa-dialog'
})

function onCancel(): void {
  emit('cancel')
  visible.value = false
}

function onConfirm(): void {
  emit('confirm')
}

function onClose(): void {
  emit('close')
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="props.title"
    :width="resolvedWidth"
    :destroy-on-close="props.destroyOnClose"
    :close-on-click-modal="props.closeOnClickModal"
    :append-to-body="props.appendToBody"
    :fullscreen="props.fullscreen"
    :class="dialogClass"
    @close="onClose"
  >
    <template #header>
      <slot name="header">
        <div class="oa-dialog-heading">
          <h2>{{ props.title }}</h2>
          <p v-if="props.subtitle" class="oa-dialog-subtitle">{{ props.subtitle }}</p>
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

<style lang="scss">
/* append-to-body=true 时 el-dialog Teleport 至 document.body，须以 .el-dialog.oa-dialog 作用域限定 */
.el-dialog.oa-dialog {
  border-radius: var(--radius-dialog);
  border: 1px solid var(--dialog-border);
  box-shadow: var(--shadow-3);
  overflow: hidden;
  padding: 0;

  .el-dialog__header {
    margin-right: 0;
    padding: 16px 24px 14px;
    border-bottom: 1px solid var(--line-soft);
    background-color: var(--bg-overlay);
  }

  .el-dialog__headerbtn {
    top: 14px;
    right: 16px;
  }

  .el-dialog__body {
    padding: 20px 24px;
    font-size: var(--font-size-small);
    color: var(--text);
    background-color: var(--bg-overlay);
  }

  .el-dialog__footer {
    padding: 14px 24px;
    border-top: 1px solid var(--line-soft);
    background-color: var(--surface-2);
  }
}
</style>

<style scoped lang="scss">
.oa-dialog-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 28px;

  h2 {
    margin: 0;
    font-size: var(--font-size-medium);
    font-weight: 600;
    color: var(--text);
    line-height: 1.4;
  }
}

.oa-dialog-subtitle {
  margin: 0;
  font-size: var(--font-size-caption);
  font-weight: 400;
  color: var(--muted);
  line-height: 1.5;
}

.oa-dialog-content {
  line-height: var(--line-height-base);
}

.oa-dialog-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
}

.confirm-btn {
  min-width: 84px;
  min-height: 36px;
  border-radius: var(--radius-button);
}

.cancel-btn {
  min-width: 84px;
  min-height: 36px;
  border-radius: var(--radius-button);
  border-color: var(--input-border);
  color: var(--text-2);

  &:hover {
    color: var(--text);
    border-color: var(--input-border-hover);
    background-color: var(--card);
  }
}
</style>
