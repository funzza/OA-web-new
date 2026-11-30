<script setup lang="ts">
/**
 * 合同变更弹窗选择器触发控件（任务卡 T-0099）
 * 用于项目名称与变更合同选择，提供统一只读输入框 + 选择按钮交互。
 */
import { Search } from '@element-plus/icons-vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    placeholder?: string
    buttonText?: string
    disabled?: boolean
  }>(),
  {
    modelValue: '',
    placeholder: '点击选择',
    buttonText: '选择',
    disabled: false
  }
)

const emit = defineEmits<{
  (e: 'pick'): void
}>()

function onPick() {
  if (props.disabled) return
  emit('pick')
}
</script>

<template>
  <div
    class="alteration-picker-field sel-input"
    :class="{ 'is-disabled': props.disabled }"
    @click="onPick"
  >
    <el-input
      :model-value="props.modelValue"
      :placeholder="props.placeholder"
      readonly
      :disabled="props.disabled"
      class="picker-input"
    />
    <el-button
      type="primary"
      plain
      :disabled="props.disabled"
      class="picker-btn print-none"
      @click.stop="onPick"
    >
      <el-icon class="picker-btn-icon" aria-hidden="true"><Search /></el-icon>
      <span>{{ props.buttonText }}</span>
    </el-button>
  </div>
</template>

<style scoped lang="scss">
.alteration-picker-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  cursor: pointer;

  &.is-disabled {
    cursor: not-allowed;
  }

  .picker-input {
    flex: 1;
    min-width: 0;

    :deep(.el-input__wrapper) {
      cursor: pointer;
    }
  }

  .picker-btn {
    flex: none;
  }

  .picker-btn-icon {
    margin-right: 4px;
  }
}

@media print {
  .print-none {
    display: none !important;
  }
}
</style>
