<template>
  <!--
    数据字典多选复选框组（开销续户三组多选共用）
    对照旧前端 AccountBusi.vue:84-86（流程类型）、:172（开户类型）、:185（所需资料）
    旧 b-form-checkbox :value="item.keyValue" 语义；复选框值统一 String 化，
    提交侧由 buildAccountBusiPayload 统一转数字
  -->
  <el-checkbox-group v-model="innerValue" :disabled="props.disabled">
    <el-checkbox
      v-for="item in props.options"
      :key="String(item.keyValue)"
      :value="String(item.keyValue)"
    >
      {{ item.valueName }}
    </el-checkbox>
  </el-checkbox-group>
</template>

<script setup lang="ts">
/**
 * 数据字典多选复选框组组件
 * 选中值统一为字符串数组，便于 accoutTypeList.includes('10') 等旧判定原样工作
 */

import { computed } from 'vue'
import type { ProjectBidDictItem } from '../../types'

const props = withDefaults(
  defineProps<{
    modelValue: string[]
    options: ProjectBidDictItem[]
    disabled?: boolean
  }>(),
  {
    disabled: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: string[]): void
}>()

const innerValue = computed<string[]>({
  get: () => (Array.isArray(props.modelValue) ? props.modelValue.map(String) : []),
  set: (val: string[]) => emit('update:modelValue', val.map(String))
})
</script>
