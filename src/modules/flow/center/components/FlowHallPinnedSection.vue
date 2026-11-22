<script setup lang="ts">
/**
 * 新建流程大厅「常用流程」置顶区（Wave 2 · G-003）
 * 依据：opus-design-system-spec.md §5.2
 * 职责：复用后端 isCommon === 1 标记的常用流程，在全部流程视图顶部提供一键直达卡片网格
 */
import FlowCategoryIcon from './FlowCategoryIcon.vue'
import type { HallWorkflowEntry, HallWorkflowRaw } from '../utils/flowHallPure'

const props = defineProps<{
  workflows: HallWorkflowEntry[]
}>()

const emit = defineEmits<{
  (e: 'launch', item: HallWorkflowRaw): void
  (e: 'view-all-common'): void
}>()
</script>

<template>
  <section v-if="props.workflows.length > 0" class="pinned-section" aria-label="常用流程置顶区">
    <header class="pinned-header">
      <svg class="pinned-star-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.9L12 3.2Z" />
      </svg>
      <h2>常用流程</h2>
      <small>高频发起 · 一键直达</small>
      <button type="button" class="pinned-more-btn" @click="emit('view-all-common')">
        仅看常用 ({{ props.workflows.length }})
      </button>
    </header>

    <div class="pinned-grid">
      <button
        v-for="entry in props.workflows"
        :key="`pin-${entry.key}`"
        type="button"
        class="workflow-item pinned-card"
        :class="entry.visual.toneClass"
        @click="emit('launch', entry.wf)"
      >
        <span class="pinned-card-ic" aria-hidden="true">
          <FlowCategoryIcon :icon="entry.visual.icon" />
        </span>
        <span class="pinned-card-bg" aria-hidden="true">
          <FlowCategoryIcon :icon="entry.visual.icon" />
        </span>
        <span class="pinned-card-name" :title="entry.wfName">{{ entry.wfName }}</span>
        <span class="pinned-card-meta">{{ entry.cateName }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped lang="scss">
.cat-tone-1 {
  --cat-accent: var(--cat-1);
  --cat-soft: var(--cat-1-soft);
  --cat-line: var(--cat-1-line);
}
.cat-tone-2 {
  --cat-accent: var(--cat-2);
  --cat-soft: var(--cat-2-soft);
  --cat-line: var(--cat-2-line);
}
.cat-tone-3 {
  --cat-accent: var(--cat-3);
  --cat-soft: var(--cat-3-soft);
  --cat-line: var(--cat-3-line);
}
.cat-tone-4 {
  --cat-accent: var(--cat-4);
  --cat-soft: var(--cat-4-soft);
  --cat-line: var(--cat-4-line);
}
.cat-tone-5 {
  --cat-accent: var(--cat-5);
  --cat-soft: var(--cat-5-soft);
  --cat-line: var(--cat-5-line);
}
.cat-tone-6 {
  --cat-accent: var(--cat-6);
  --cat-soft: var(--cat-6-soft);
  --cat-line: var(--cat-6-line);
}
.cat-tone-7 {
  --cat-accent: var(--cat-7);
  --cat-soft: var(--cat-7-soft);
  --cat-line: var(--cat-7-line);
}
.cat-tone-8 {
  --cat-accent: var(--cat-8);
  --cat-soft: var(--cat-8-soft);
  --cat-line: var(--cat-8-line);
}

.pinned-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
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

.pinned-more-btn {
  margin-left: auto;
  border: 0;
  background: transparent;
  color: var(--blue);
  font-size: var(--font-size-mini);
  font-weight: 500;
  padding: 4px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--blue-pale);
  }
}

.pinned-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(236px, 1fr));
  gap: 12px;
}

.pinned-card {
  --cat-accent: var(--cat-6);
  --cat-soft: var(--cat-6-soft);
  --cat-line: var(--cat-6-line);

  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 16px 18px;
  border-radius: var(--radius-card);
  border: 1px solid var(--cat-line);
  background: linear-gradient(155deg, var(--cat-soft) 0%, var(--card) 58%);
  text-align: left;
  cursor: pointer;
  transition:
    transform var(--motion-base) var(--ease-out),
    box-shadow var(--motion-base) var(--ease-out),
    border-color var(--motion-base) var(--ease-standard);

  &:hover,
  &:focus-visible {
    outline: none;
    transform: translateY(-3px);
    border-color: var(--cat-accent);
    box-shadow: var(--shadow-2);

    .pinned-card-ic {
      transform: translateY(-2px) rotate(-6deg);
    }

    .pinned-card-bg {
      opacity: 0.14;
      transform: scale(1.06) rotate(-6deg);
    }
  }
}

.pinned-card-ic {
  width: 40px;
  height: 40px;
  padding: 9px;
  border-radius: var(--radius-tile);
  background: var(--cat-accent);
  color: var(--on-primary);
  display: grid;
  place-items: center;
  transition: transform var(--motion-slow) var(--ease-spring);
}

.pinned-card-bg {
  position: absolute;
  right: -12px;
  bottom: -14px;
  width: 84px;
  height: 84px;
  color: var(--cat-accent);
  opacity: 0.08;
  pointer-events: none;
  transition:
    opacity var(--motion-slow) var(--ease-standard),
    transform var(--motion-slow) var(--ease-out);
}

.pinned-card-name {
  position: relative;
  font-size: var(--font-size-base-fixed);
  font-weight: 600;
  color: var(--text);
  line-height: 1.35;
}

.pinned-card-meta {
  position: relative;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

@media (max-width: 540px) {
  .pinned-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}
</style>
