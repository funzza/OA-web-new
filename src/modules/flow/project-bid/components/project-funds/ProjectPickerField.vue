<script setup lang="ts">
/**
 * 工程资金/证照/进度类流程：统一项目选择触发控件
 * 编辑态以只读输入框 + 同排 flex 轻量化澄空蓝「选择项目」按钮提示可点击弹窗，
 * 保留 `.sel-input` 类名兼容交互与单测选择器。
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
    placeholder: '点击选择项目',
    buttonText: '选择项目',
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
    class="project-picker-field sel-input"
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
      class="picker-btn"
      @click.stop="onPick"
    >
      <el-icon class="picker-btn-icon" aria-hidden="true"><Search /></el-icon>
      <span>{{ props.buttonText }}</span>
    </el-button>
  </div>
</template>

<style scoped lang="scss">
.project-picker-field {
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
</style>
