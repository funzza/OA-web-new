<script setup lang="ts">
/**
 * 统计报表汇总条壳件（T-0036 骨架阶段最小提供，迁移组可直接使用）
 *
 * 承接各报表页表格上方的汇总/合计展示位（旧页工具栏内联文本）：
 * - 中标项目统计「中标金额合计：N 万元」（核对表 4.3.5）
 * - 出差统计「出差累计天数：N 天」（红色强调，旧 c-red，核对表 3.6）
 * - 建造师证照费用 4 统计位（人数/证照数/种类/累计费用，核对表 5.4.3）
 * 样式全走设计令牌；纯展示组件，无业务逻辑。
 */
export interface StatSummaryItem {
  /** 汇总名（如「中标金额合计」） */
  label: string
  /** 汇总值（页面负责格式化后传入） */
  value: string | number
  /** 单位后缀（如「万元」「天」） */
  unit?: string
  /** 是否强调（红色，旧 c-red 场景） */
  emphasis?: boolean
}

defineProps<{
  items: StatSummaryItem[]
}>()
</script>

<template>
  <div v-if="items.length" class="stat-summary-bar">
    <div v-for="item in items" :key="item.label" class="stat-summary-item">
      <span class="stat-summary-label">{{ item.label }}：</span>
      <span :class="['stat-summary-value', item.emphasis ? 'is-emphasis' : '']">
        {{ item.value }}
      </span>
      <span v-if="item.unit" class="stat-summary-unit">{{ item.unit }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.stat-summary-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 24px;
  margin-bottom: 12px;
}

.stat-summary-item {
  display: inline-flex;
  align-items: baseline;
  font-size: var(--font-size-small);
}

.stat-summary-label {
  color: var(--muted);
}

.stat-summary-value {
  font-weight: 600;
  color: var(--text);

  /* 旧 c-red 红色强调（出差累计天数等） */
  &.is-emphasis {
    color: var(--red);
  }
}

.stat-summary-unit {
  margin-left: 4px;
  color: var(--muted);
}
</style>
