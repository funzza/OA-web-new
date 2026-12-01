<script setup lang="ts">
/**
 * 流程表单分节容器（方向 ① 澄空升级 / T-0104）
 * 依据：opus-design-system-spec.md §5.5 与 D28
 * 能力：支持 pendingCount 自动格式化「待填 N 项」；只读态自动抑制待填徽标。
 */
import { computed, inject } from 'vue'
import type { FlowSectionStatus } from '../types'
import { FLOW_READONLY_KEY } from './flowReadonlyContext'

const props = withDefaults(
  defineProps<{
    id?: string
    number?: string | number
    title: string
    subtitle?: string
    /** 可选分节状态徽章（done / todo / optional） */
    status?: FlowSectionStatus
    /** 可选自定义状态文案（优先级高于 pendingCount 与 status 默认文案） */
    statusText?: string
    /** 可选当前分节待填必填项数量；未传 statusText 且 > 0 时自动格式化为「待填 N 项」 */
    pendingCount?: number
  }>(),
  {
    id: undefined,
    number: undefined,
    subtitle: undefined,
    status: undefined,
    statusText: undefined,
    pendingCount: undefined
  }
)

const isFlowReadonly = inject(FLOW_READONLY_KEY, null)

const hasPendingCount = computed(
  () =>
    typeof props.pendingCount === 'number' &&
    Number.isFinite(props.pendingCount) &&
    props.pendingCount > 0
)

const resolvedStatusText = computed(() => {
  if (isFlowReadonly?.value) return ''
  if (props.statusText) return props.statusText
  if (hasPendingCount.value) return `待填 ${Math.floor(props.pendingCount!)} 项`
  if (props.status === 'done') return '已完成'
  if (props.status === 'todo') return '待填写'
  if (props.status === 'optional') return '选填'
  return ''
})

const resolvedStatusClass = computed(() => {
  if (props.status) return `is-${props.status}`
  if (hasPendingCount.value) return 'is-todo'
  return ''
})
</script>

<template>
  <section :id="props.id" class="form-section">
    <header class="section-heading">
      <span v-if="props.number" class="section-number">
        {{ String(props.number).padStart(2, '0') }}
      </span>
      <div class="heading-content">
        <h2>{{ props.title }}</h2>
        <p v-if="props.subtitle">{{ props.subtitle }}</p>
      </div>
      <div v-if="resolvedStatusText || $slots.extra" class="heading-extra">
        <span v-if="resolvedStatusText" class="section-status" :class="resolvedStatusClass">
          <svg
            v-if="props.status === 'done' && !hasPendingCount"
            class="status-svg"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            aria-hidden="true"
          >
            <path d="M3.5 8.5l3 3 6-6.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          {{ resolvedStatusText }}
        </span>
        <slot name="extra" />
      </div>
    </header>

    <div class="section-body">
      <slot />
    </div>
  </section>
</template>

<style scoped lang="scss">
.form-section {
  padding: 24px 28px 26px;
  border-bottom: 1px solid var(--line-soft);
  scroll-margin-top: 96px;

  &:last-child {
    border-bottom: 0;
  }
}

.section-heading {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  margin-bottom: 20px;
}

.section-number {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-button);
  background: var(--blue-pale);
  color: var(--section-number);
  font-family: var(--font-family-num);
  font-size: var(--font-size-caption);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  display: grid;
  place-items: center;
  flex: none;
}

.heading-content {
  flex: 1;
  min-width: 0;

  h2 {
    margin: 0;
    font-family: var(--font-family-head);
    font-size: var(--font-size-section);
    font-weight: 600;
    line-height: 1.35;
    color: var(--text);
  }

  p {
    margin: 2px 0 0;
    font-size: var(--font-size-mini);
    color: var(--muted);
    line-height: 1.55;
  }
}

.heading-extra {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: none;
  margin-left: auto;
}

.section-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
  color: var(--muted);
  background: var(--surface-2);
  transition:
    color var(--motion-base) var(--ease-standard),
    background var(--motion-base) var(--ease-standard);

  &.is-done {
    color: var(--green);
    background: var(--green-soft);
  }

  &.is-todo {
    color: var(--warn);
    background: var(--warn-soft);
  }

  &.is-optional {
    color: var(--muted);
    background: var(--surface-2);
  }

  .status-svg {
    width: 13px;
    height: 13px;
  }
}

.section-body {
  min-width: 0;
}

@media (max-width: 760px) {
  .form-section {
    padding: 20px 16px;
    scroll-margin-top: 84px;
  }
}
</style>
