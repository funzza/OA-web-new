<script setup lang="ts">
/**
 * 流程表单页头紧凑单行元信息头条（T-0104 / D28）
 * 职责：把流程标题、申请人/编辑人、部门、申请日期等系统生成只读字段收束为 40px 单行只读信息条，
 *       为超长流程大表单首屏立省约 200px 纵向空间。
 * 约束：零硬编码色值（统一走 tokens.scss）；严格防御后端 Jackson2Object null -> "" 空串陷阱。
 */

import { computed } from 'vue'
import type { FlowMetaStripItem } from '../types'

const props = withDefaults(
  defineProps<{
    items: FlowMetaStripItem[]
    defaultEmptyText?: string
  }>(),
  {
    defaultEmptyText: '—'
  }
)

interface ResolvedMetaItem {
  label: string
  displayValue: string
  isEmpty: boolean
}

const resolvedItems = computed<ResolvedMetaItem[]>(() => {
  return props.items.map((item) => {
    const raw = item.value
    const isEmpty = raw === undefined || raw === null || String(raw).trim() === ''
    return {
      label: item.label,
      displayValue: isEmpty ? (item.emptyText ?? props.defaultEmptyText) : String(raw).trim(),
      isEmpty
    }
  })
})
</script>

<template>
  <div
    v-if="resolvedItems.length > 0"
    class="flow-meta-strip"
    role="region"
    aria-label="流程元信息"
  >
    <template v-for="(item, index) in resolvedItems" :key="`${item.label}-${index}`">
      <span v-if="index > 0" class="meta-separator" aria-hidden="true">·</span>
      <span class="meta-item" :title="`${item.label}：${item.displayValue}`">
        <span class="meta-label">{{ item.label }}：</span>
        <span class="meta-value" :class="{ 'is-empty': item.isEmpty }">
          {{ item.displayValue }}
        </span>
      </span>
    </template>
  </div>
</template>

<style scoped lang="scss">
.flow-meta-strip {
  min-height: 40px;
  padding: 8px 14px;
  border-radius: var(--radius-input);
  background: var(--surface-2);
  border: 1px solid var(--line-soft);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 10px;
  font-size: var(--font-size-caption);
  line-height: 1.5;
  color: var(--muted);
}

.meta-item {
  display: inline-flex;
  align-items: baseline;
  max-width: 100%;
  min-width: 0;
}

.meta-label {
  color: var(--muted);
  flex-shrink: 0;
}

.meta-value {
  color: var(--text-2);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.is-empty {
    color: var(--muted);
    font-weight: 400;
  }
}

.meta-separator {
  color: var(--line-strong);
  user-select: none;
  flex-shrink: 0;
}

@media (max-width: 760px) {
  .flow-meta-strip {
    padding: 8px 12px;
    gap: 4px 8px;
  }

  .meta-value {
    white-space: normal;
    word-break: break-word;
  }
}
</style>
