<script setup lang="ts">
/**
 * 新建流程大厅「常用流程」置顶区（Wave 2 · G-003 / Wave 3 · G-008）
 * 依据：opus-design-system-spec.md §5.2
 * 职责：复用后端 isCommon === 1 标记的常用流程，默认折叠展示前 8 项并支持「展开全部 / 收起」，
 *       避免 61/87 项常用流程摊开刷屏，保证首屏同时露出常用区与下方业务分类区。
 */
import { computed, ref, watch } from 'vue'
import FlowCategoryIcon from './FlowCategoryIcon.vue'
import {
  DEFAULT_PINNED_LIMIT,
  type HallWorkflowEntry,
  type HallWorkflowRaw
} from '../utils/flowHallPure'

const props = withDefaults(
  defineProps<{
    workflows: HallWorkflowEntry[]
    defaultLimit?: number
  }>(),
  {
    defaultLimit: DEFAULT_PINNED_LIMIT
  }
)

const emit = defineEmits<{
  (e: 'launch', item: HallWorkflowRaw): void
  (e: 'view-all-common'): void
}>()

const expanded = ref<boolean>(false)

const hasOverflow = computed<boolean>(() => props.workflows.length > props.defaultLimit)

const visibleWorkflows = computed<HallWorkflowEntry[]>(() => {
  if (expanded.value || !hasOverflow.value) {
    return props.workflows
  }
  return props.workflows.slice(0, props.defaultLimit)
})

function toggleExpanded(): void {
  expanded.value = !expanded.value
}

watch(
  () => props.workflows.length,
  () => {
    expanded.value = false
  }
)
</script>

<template>
  <section v-if="props.workflows.length > 0" class="pinned-section" aria-label="常用流程置顶区">
    <header class="pinned-header">
      <svg class="pinned-star-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.9L12 3.2Z" />
      </svg>
      <h2>常用流程</h2>
      <small>高频发起 · 一键直达</small>

      <div class="pinned-actions">
        <button
          v-if="hasOverflow"
          type="button"
          class="pinned-toggle-btn"
          :aria-expanded="expanded"
          @click="toggleExpanded"
        >
          <span>{{ expanded ? '收起' : `展开全部 (${props.workflows.length})` }}</span>
          <svg
            class="toggle-chevron"
            :class="{ 'is-expanded': expanded }"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            aria-hidden="true"
          >
            <path d="M4 6.2 8 10.2 12 6.2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>

        <button type="button" class="pinned-more-btn" @click="emit('view-all-common')">
          仅看常用
        </button>
      </div>
    </header>

    <div class="pinned-grid">
      <button
        v-for="entry in visibleWorkflows"
        :key="`pin-${entry.key}`"
        type="button"
        class="workflow-item pinned-card"
        :class="entry.visual.toneClass"
        @click="emit('launch', entry.wf)"
      >
        <span class="pinned-card-ic" aria-hidden="true">
          <FlowCategoryIcon :icon="entry.visual.icon" />
        </span>
        <span class="pinned-card-body">
          <span class="pinned-card-name" :title="entry.wfName">{{ entry.wfName }}</span>
          <span class="pinned-card-meta">{{ entry.cateName }}</span>
        </span>
        <span class="pinned-card-bg" aria-hidden="true">
          <FlowCategoryIcon :icon="entry.visual.icon" />
        </span>
      </button>
    </div>
  </section>
</template>

<style scoped lang="scss">
.pinned-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pinned-header {
  display: flex;
  align-items: center;
  gap: 8px;

  h2 {
    margin: 0;
    font-family: var(--font-family-head);
    font-size: var(--font-size-base-fixed);
    font-weight: 600;
    color: var(--text);
  }

  small {
    font-size: var(--font-size-mini);
    color: var(--muted);
  }
}

.pinned-star-icon {
  width: 17px;
  height: 17px;
  color: var(--star);
  flex: none;
}

.pinned-actions {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.pinned-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--blue-light-7);
  background: var(--blue-pale);
  color: var(--blue);
  font-size: var(--font-size-mini);
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--blue-light-8);
    border-color: var(--blue);
  }
}

.toggle-chevron {
  width: 14px;
  height: 14px;
  transition: transform var(--motion-fast) var(--ease-out);

  &.is-expanded {
    transform: rotate(180deg);
  }
}

.pinned-more-btn {
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: var(--font-size-mini);
  font-weight: 500;
  padding: 4px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    color: var(--blue);
    background: var(--blue-pale);
  }
}

.pinned-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}

.pinned-card {
  --cat-accent: var(--cat-6);
  --cat-soft: var(--cat-6-soft);
  --cat-line: var(--cat-6-line);

  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  min-height: 68px;
  padding: 12px 14px;
  border-radius: var(--radius-tile);
  border: 1px solid var(--cat-line);
  background: linear-gradient(145deg, var(--cat-soft) 0%, var(--card) 62%);
  text-align: left;
  cursor: pointer;
  transition:
    transform var(--motion-base) var(--ease-out),
    box-shadow var(--motion-base) var(--ease-out),
    border-color var(--motion-base) var(--ease-standard);

  &.cat-tone-1 {
    --cat-accent: var(--cat-1);
    --cat-soft: var(--cat-1-soft);
    --cat-line: var(--cat-1-line);
  }
  &.cat-tone-2 {
    --cat-accent: var(--cat-2);
    --cat-soft: var(--cat-2-soft);
    --cat-line: var(--cat-2-line);
  }
  &.cat-tone-3 {
    --cat-accent: var(--cat-3);
    --cat-soft: var(--cat-3-soft);
    --cat-line: var(--cat-3-line);
  }
  &.cat-tone-4 {
    --cat-accent: var(--cat-4);
    --cat-soft: var(--cat-4-soft);
    --cat-line: var(--cat-4-line);
  }
  &.cat-tone-5 {
    --cat-accent: var(--cat-5);
    --cat-soft: var(--cat-5-soft);
    --cat-line: var(--cat-5-line);
  }
  &.cat-tone-6 {
    --cat-accent: var(--cat-6);
    --cat-soft: var(--cat-6-soft);
    --cat-line: var(--cat-6-line);
  }
  &.cat-tone-7 {
    --cat-accent: var(--cat-7);
    --cat-soft: var(--cat-7-soft);
    --cat-line: var(--cat-7-line);
  }
  &.cat-tone-8 {
    --cat-accent: var(--cat-8);
    --cat-soft: var(--cat-8-soft);
    --cat-line: var(--cat-8-line);
  }

  &:hover,
  &:focus-visible {
    outline: none;
    transform: translateY(-2px);
    border-color: var(--cat-accent);
    box-shadow: var(--shadow-2);

    .pinned-card-ic {
      transform: translateY(-1px) rotate(-5deg);
    }

    .pinned-card-bg {
      opacity: 0.14;
      transform: scale(1.06) rotate(-6deg);
    }
  }
}

.pinned-card-ic {
  position: relative;
  z-index: 1;
  width: 36px;
  height: 36px;
  padding: 8px;
  flex: none;
  border-radius: 10px;
  background: var(--cat-accent);
  color: var(--on-primary);
  display: grid;
  place-items: center;
  transition: transform var(--motion-slow) var(--ease-spring);
}

.pinned-card-body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pinned-card-bg {
  position: absolute;
  right: -10px;
  bottom: -12px;
  width: 66px;
  height: 66px;
  color: var(--cat-accent);
  opacity: 0.08;
  pointer-events: none;
  transition:
    opacity var(--motion-slow) var(--ease-standard),
    transform var(--motion-slow) var(--ease-out);
}

.pinned-card-name {
  display: block;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pinned-card-meta {
  display: block;
  font-size: var(--font-size-mini);
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 540px) {
  .pinned-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .pinned-card {
    flex-direction: column;
    align-items: flex-start;
    padding: 12px;
    gap: 8px;
  }
}
</style>
