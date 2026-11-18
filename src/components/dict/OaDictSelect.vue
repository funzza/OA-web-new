<script setup lang="ts">
/**
 * 标准字典下拉选择组件
 * 支持 number | string | null 归一化回显匹配、可清空与 readonly 纯文本展示态
 */
import { computed } from 'vue'
import { useDict, type DictSource } from './useDict'
import type { DictValueItem } from '@/api/sys/dict'

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null
    source?: DictSource
    keyCode: string
    placeholder?: string
    clearable?: boolean
    disabled?: boolean
    readonly?: boolean
    emptyText?: string
    /** 取值字段名（默认 keyValue；收敛为 DictValueItem 真实键，避免动态索引失去类型保护） */
    valueKey?: keyof DictValueItem
    /** 展示字段名（默认 valueName；收敛为 DictValueItem 真实键，避免动态索引失去类型保护） */
    labelKey?: keyof DictValueItem
  }>(),
  {
    modelValue: null,
    source: 'sm',
    placeholder: '请选择',
    clearable: true,
    disabled: false,
    readonly: false,
    emptyText: '-',
    valueKey: 'keyValue',
    labelKey: 'valueName'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: string | number | null): void
  (e: 'change', val: string | number | null, item?: DictValueItem): void
}>()

const { items, loading } = useDict(props.source, () => props.keyCode)

// 归一化匹配当前选中的字典项
const matchedItem = computed<DictValueItem | undefined>(() => {
  if (props.modelValue === null || props.modelValue === undefined || props.modelValue === '') {
    return undefined
  }
  const valStr = String(props.modelValue)
  return items.value.find((it) => {
    const rawVal = it[props.valueKey]
    return rawVal !== undefined && rawVal !== null && String(rawVal) === valStr
  })
})

function getItemValue(item: DictValueItem): string | number {
  const val = item[props.valueKey]
  if (typeof val === 'number') return val
  return String(val ?? '')
}

function getItemLabel(item: DictValueItem): string {
  const label = item[props.labelKey] ?? item[props.valueKey]
  return String(label ?? '')
}

const selectValue = computed<string | number | undefined>(() => {
  if (matchedItem.value) {
    return getItemValue(matchedItem.value)
  }
  if (props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== '') {
    return props.modelValue
  }
  return undefined
})

const displayText = computed(() => {
  if (matchedItem.value) {
    const label = matchedItem.value[props.labelKey]
    return label !== undefined && label !== null && label !== ''
      ? String(label)
      : String(matchedItem.value[props.valueKey])
  }
  if (props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== '') {
    return String(props.modelValue)
  }
  return props.emptyText
})

function onChange(val: string | number | null | undefined) {
  const normalizedVal = val === undefined || val === null || val === '' ? null : val
  emit('update:modelValue', normalizedVal)
  const item =
    normalizedVal !== null
      ? items.value.find((it) => {
          const rawVal = it[props.valueKey]
          return rawVal !== undefined && rawVal !== null && String(rawVal) === String(normalizedVal)
        })
      : undefined
  emit('change', normalizedVal, item)
}
</script>

<template>
  <div class="oa-dict-select">
    <div v-if="props.readonly" class="dict-readonly-text">
      <span>{{ displayText }}</span>
    </div>
    <el-select
      v-else
      :model-value="selectValue"
      :placeholder="props.placeholder"
      :clearable="props.clearable"
      :disabled="props.disabled"
      :loading="loading"
      class="dict-select-input"
      @update:model-value="onChange"
    >
      <el-option
        v-for="(item, idx) in items"
        :key="String(item[props.valueKey] ?? idx)"
        :label="getItemLabel(item)"
        :value="getItemValue(item)"
      />
    </el-select>
  </div>
</template>

<style scoped lang="scss">
.oa-dict-select {
  display: inline-flex;
  align-items: center;
  width: 100%;
}

.dict-readonly-text {
  font-size: var(--font-size-small);
  color: var(--input-readonly-text);
  line-height: var(--line-height-base);
  padding: 6px 0;
  word-break: break-all;
}

.dict-select-input {
  width: 100%;

  :deep(.el-input__wrapper) {
    border-radius: var(--radius-input);
    box-shadow: 0 0 0 1px var(--input-border) inset;

    &:hover {
      box-shadow: 0 0 0 1px var(--input-border-hover) inset;
    }

    &.is-focus {
      box-shadow: 0 0 0 1px var(--input-focus-border) inset;
    }
  }
}
</style>
