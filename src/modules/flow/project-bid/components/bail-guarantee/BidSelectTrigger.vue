<script setup lang="ts">
/**
 * 投标 / 保证金 / 保函类流程：统一弹窗选择器触发控件（flex 输入框 + 轻量化选择按钮）
 * 依据：W3-04 P1-5（参照 PickerTriggerInput 标杆，保留 `.sel-input` 类名兼容交互与单测）
 */
import { Search } from '@element-plus/icons-vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    placeholder?: string
    buttonText?: string
  }>(),
  {
    modelValue: '',
    placeholder: '点击选择项目',
    buttonText: '选择项目'
  }
)

const emit = defineEmits<{
  (e: 'pick'): void
}>()
</script>

<template>
  <div class="bid-select-trigger sel-input" @click="emit('pick')">
    <el-input
      :model-value="props.modelValue"
      :placeholder="props.placeholder"
      readonly
      class="trigger-input"
    />
    <el-button type="primary" plain class="trigger-btn" @click.stop="emit('pick')">
      <el-icon class="trigger-btn-icon" aria-hidden="true"><Search /></el-icon>
      <span>{{ props.buttonText }}</span>
    </el-button>
  </div>
</template>

<style scoped lang="scss">
.bid-select-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  cursor: pointer;

  .trigger-input {
    flex: 1;
    min-width: 0;

    :deep(.el-input__wrapper) {
      cursor: pointer;
    }
  }

  .trigger-btn {
    flex: none;
  }

  .trigger-btn-icon {
    margin-right: 4px;
  }
}
</style>
