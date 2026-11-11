<script setup lang="ts">
/**
 * 合同归档状态页签（任务卡 T-0034）
 * 旧 ContractArchive.vue:4-10：已备案(0)/未备案(1)/已取消(2)/未提交(3)。
 */
import { ARCHIVE_STATE_TABS } from '../types'

const props = defineProps<{ modelValue: number }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: number): void }>()
</script>

<template>
  <el-button-group class="archive-tabs">
    <el-button
      v-for="tab in ARCHIVE_STATE_TABS"
      :key="tab.value"
      :type="props.modelValue === tab.value ? 'primary' : 'default'"
      @click="emit('update:modelValue', tab.value)"
    >
      {{ tab.label }}
    </el-button>
  </el-button-group>
</template>

<style scoped lang="scss">
.archive-tabs {
  align-self: flex-start;
}
</style>
