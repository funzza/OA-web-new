<template>
  <!-- 生命周期历史时间线（旧 TemplateDetail.vue:84-99） -->
  <template v-if="entries.length > 0">
    <h4 class="section-title">生命周期历史</h4>
    <el-timeline>
      <el-timeline-item
        v-for="(entry, idx) in entries"
        :key="isPresentValue(entry.sequenceNo) ? entry.sequenceNo : idx"
        :type="lifecycleType(entry.command)"
        :timestamp="formatDateTime(entry.createdAtUtc)"
        placement="top"
      >
        <strong>{{ lifecycleLabel(entry.command) }}</strong>
        <span v-if="entry.targetVersion"> → v{{ entry.targetVersion }}</span>
        <span v-if="entry.effectiveFromPeriod" class="lifecycle-meta">
          | {{ formatPeriodLabel(entry.effectiveFromPeriod) }}
        </span>
      </el-timeline-item>
    </el-timeline>
  </template>
</template>

<script setup lang="ts">
/**
 * 模板详情生命周期历史（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/TemplateDetail.vue:84-99` 的时间线
 * 拆出（只读参照 76d3468 基准），使详情抽屉主体满足 D18 单文件 ≤400 行。
 * command 映射（ENABLE→success/启用、DISABLE→danger/停用、DELETE→info/删除、
 * CREATE→primary/创建）逐字对齐旧 :294-301。
 */
import { formatPeriodLabel } from '../../models/template-display'
import { isPresentValue } from '../../models/valueGuards'

defineProps<{
  entries: Array<{
    sequenceNo?: number | string | null
    command?: string
    targetVersion?: number | null
    effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
    createdAtUtc?: string
  }>
}>()

function lifecycleType(command: unknown): 'success' | 'danger' | 'info' | 'primary' {
  const types: Record<string, 'success' | 'danger' | 'info' | 'primary'> = {
    ENABLE: 'success',
    DISABLE: 'danger',
    DELETE: 'info',
    CREATE: 'primary'
  }
  return types[String(command)] || 'primary'
}

function lifecycleLabel(command: unknown): string {
  const labels: Record<string, string> = {
    ENABLE: '启用',
    DISABLE: '停用',
    DELETE: '删除',
    CREATE: '创建'
  }
  return labels[String(command)] || String(command || '')
}

function formatDateTime(time: unknown): string {
  if (!time) return ''
  return String(time).replace('T', ' ').substring(0, 16)
}
</script>

<style scoped>
.section-title {
  margin: 20px 0 12px;
  font-weight: 600;
}
.lifecycle-meta {
  color: var(--el-text-color-placeholder);
  font-size: var(--font-size-mini);
}
</style>
