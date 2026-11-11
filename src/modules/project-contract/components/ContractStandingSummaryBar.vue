<script setup lang="ts">
/**
 * V2 合同台账汇总条（任务卡 T-0034）
 * 旧 ContractTest.vue:529-616：按成本费用归集显示工费/材料费/机械费/其他费份数与总金额；
 * 点击某类等价旧“成本费用归集”筛选（旧 :499-507）。
 */
import { computed } from 'vue'
import type { BigCategorySummaryItem } from '../composables/useProjectContractPure'

const props = defineProps<{
  summary: Record<string, BigCategorySummaryItem>
  activeBigCategory?: string
}>()

const emit = defineEmits<{ (e: 'select', bigCategory: string): void }>()

const items = computed(() => [
  { key: '1', label: '工费' },
  { key: '2', label: '材料费' },
  { key: '3', label: '机械费' },
  { key: '4', label: '其他费' }
])

function displayAmount(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : '0.00'
}
</script>

<template>
  <div class="summary-bar">
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      class="summary-item"
      :class="{ active: props.activeBigCategory === item.key }"
      @click="emit('select', item.key)"
    >
      <span class="summary-label">{{ item.label }}</span>
      <span class="summary-value">{{ props.summary[item.key]?.count ?? 0 }} 份</span>
      <span class="summary-amount"
        >{{ displayAmount(props.summary[item.key]?.price ?? 0) }} 元</span
      >
    </button>
  </div>
</template>

<style scoped lang="scss">
.summary-bar {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.summary-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  cursor: pointer;
  color: var(--text);
}

.summary-item.active {
  border-color: var(--blue);
  background-color: var(--blue-pale);
}

.summary-label {
  font-weight: 600;
}

.summary-value,
.summary-amount {
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
