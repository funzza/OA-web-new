<template>
  <div class="exchange-field">
    <label class="exchange-field-label">{{ label }}</label>
    <el-input
      :model-value="value"
      :disabled="disabled"
      :placeholder="disabled ? '' : `请输入${label.replace(/[:：]$/, '')}`"
      @update:model-value="(val) => emit('update:value', val)"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 交接弹窗字段行（6 个交接弹窗共用）
 * 对照旧前端 ResignApply.vue:424-640 的「标签 + 输入框」结构
 */

withDefaults(
  defineProps<{
    label: string
    value: string
    disabled?: boolean
  }>(),
  { disabled: false }
)

const emit = defineEmits<{
  (e: 'update:value', val: string): void
}>()
</script>

<style scoped lang="scss">
.exchange-field {
  margin-bottom: 14px;

  .exchange-field-label {
    display: block;
    font-size: var(--font-size-small);
    color: var(--text);
    margin-bottom: 6px;
    line-height: 1.5;
  }
}
</style>
