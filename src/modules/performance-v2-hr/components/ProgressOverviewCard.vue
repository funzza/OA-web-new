<template>
  <section v-if="stats.total > 0" class="progress-overview-card">
    <div class="overview-head">
      <div class="overview-title-group">
        <span class="overview-title">本期考核完成率进度条总览</span>
        <span class="overview-caption">{{ stats.scopeText }}</span>
      </div>
      <div class="overview-metrics">
        <span class="overview-metric is-done">已完成 {{ stats.completed }}</span>
        <span class="overview-metric is-warn">待自评 {{ stats.selfPending }}</span>
        <span class="overview-metric is-primary">待评分 {{ stats.scorePending }}</span>
        <span v-if="stats.blocked > 0" class="overview-metric is-danger">
          配置待完善 {{ stats.blocked }}
        </span>
      </div>
    </div>
    <div class="overview-bar-row">
      <el-progress
        :percentage="stats.rate"
        :stroke-width="10"
        :status="stats.rate === 100 ? 'success' : undefined"
        :show-text="false"
        class="overview-progress"
      />
      <strong class="overview-rate">{{ stats.rate }}%</strong>
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * 员工考核进度：本期考核完成率进度条总览卡片（D28 / T-0109）
 */
import { computed } from 'vue'
import type { EmployeeProgressRow } from '../composables/progressParse'

const props = defineProps<{
  rows: EmployeeProgressRow[]
  totalCount: number
}>()

const stats = computed(() => {
  const loaded = props.rows.length
  let completed = 0
  let selfPending = 0
  let scorePending = 0
  let blocked = 0
  for (const row of props.rows) {
    if (row.progressStatus === 'COMPLETED') completed += 1
    else if (row.progressStatus === 'SELF_PENDING') selfPending += 1
    else if (row.progressStatus === 'SCORE_PENDING') scorePending += 1
    else if (row.progressStatus === 'CONFIG_INCOMPLETE') blocked += 1
  }
  const rate = loaded > 0 ? Math.round((completed / loaded) * 100) : 0
  const scopeText =
    props.totalCount > loaded
      ? `当前页已完成 ${completed} / ${loaded} 人（全期共 ${props.totalCount} 人）`
      : `本期已完成 ${completed} / ${loaded} 人`
  return { total: loaded, completed, selfPending, scorePending, blocked, rate, scopeText }
})
</script>

<style scoped lang="scss">
.progress-overview-card {
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.overview-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  margin-bottom: 10px;
}

.overview-title-group {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10px;
}

.overview-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.overview-caption {
  font-size: var(--font-size-caption);
  color: var(--muted);
}

.overview-metrics {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: var(--font-size-caption);
  font-variant-numeric: tabular-nums;
}

.overview-metric {
  &.is-done {
    color: var(--green);
  }

  &.is-warn {
    color: var(--warn-dark-2);
  }

  &.is-primary {
    color: var(--blue);
  }

  &.is-danger {
    color: var(--red);
    font-weight: 600;
  }
}

.overview-bar-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.overview-progress {
  flex: 1;
}

.overview-rate {
  min-width: 44px;
  text-align: right;
  font-size: var(--font-size-medium);
  font-weight: 700;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
</style>
