<script setup lang="ts">
/**
 * 印章证照类流程：统一弹窗选择器触发控件（flex 输入框 + 轻量化选择按钮）
 * 解决：
 * - 普通只读输入框缺明确选择触发提示（ProjectSealUse / ContractCachetApply / UseCachetApply / LicenceBackApply）
 * - 把渐变主按钮塞入 el-input #append 造成高度/圆角断层（UseLicenceApply）
 * 保留 `.sel-input` 类名以兼容交互与单元测试选择器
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
    class="picker-trigger-field sel-input"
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
.picker-trigger-field {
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
