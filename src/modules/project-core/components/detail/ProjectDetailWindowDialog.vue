<script setup lang="ts">
/**
 * 人机材其他费明细弹窗（T-0032）
 * 对照旧 Detail.vue:1185-1190、2263-2274。
 */
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: boolean
    category?: number | string
    account?: number | string
    loading?: boolean
  }>(),
  { modelValue: false, category: '', account: 0, loading: false }
)
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()
const title = computed(() => {
  const map: Record<string, string> = {
    '1': '人工费明细',
    '2': '材料费明细',
    '3': '机械费明细',
    '4': '其他费明细'
  }
  return map[String(props.category)] ?? '明细'
})
</script>

<template>
  <el-dialog
    :model-value="props.modelValue"
    :title="title"
    width="460px"
    @update:model-value="(value: boolean) => emit('update:modelValue', value)"
  >
    <div v-loading="props.loading" class="window-content">
      累计收到发票金额为 <strong class="window-amount">{{ props.account }}</strong> 元
    </div>
    <template #footer
      ><el-button type="primary" @click="emit('update:modelValue', false)"
        >我知道了</el-button
      ></template
    >
  </el-dialog>
</template>

<style scoped lang="scss">
.window-content {
  font-size: var(--font-size-base);
  color: var(--text);
}
.window-amount {
  color: var(--red);
}
</style>
