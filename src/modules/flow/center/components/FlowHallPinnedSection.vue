<script setup lang="ts">
/**
 * 新建流程大厅「我的常用」轻量化流式标签区
 * 职责：展示本机个人收藏与近期发起的常用流程；无记录时彻底隐藏零占地，
 *       与宽卡工作台视觉协调，支持超出默认条数折叠/展开、星标收藏切换与暂缓旧版标识，且流程名称严格零缩略。
 */
import { computed, ref, watch } from 'vue'
import {
  DEFAULT_PINNED_LIMIT,
  type HallWorkflowRaw,
  type PersonalCommonWorkflowEntry
} from '../utils/flowHallPure'

const props = withDefaults(
  defineProps<{
    workflows: PersonalCommonWorkflowEntry[]
    defaultLimit?: number
  }>(),
  {
    defaultLimit: DEFAULT_PINNED_LIMIT
  }
)

const emit = defineEmits<{
  (e: 'launch', item: HallWorkflowRaw): void
  (e: 'toggle-favorite', flowId: string): void
  (e: 'view-all-common'): void
}>()

const expanded = ref<boolean>(false)

const hasOverflow = computed<boolean>(() => props.workflows.length > props.defaultLimit)

const visibleWorkflows = computed<PersonalCommonWorkflowEntry[]>(() => {
  if (expanded.value || !hasOverflow.value) {
    return props.workflows
  }
  return props.workflows.slice(0, props.defaultLimit)
})

function toggleExpanded(): void {
  expanded.value = !expanded.value
}

watch(hasOverflow, (overflow) => {
  if (!overflow) {
    expanded.value = false
  }
})
</script>

<template>
  <section v-if="props.workflows.length > 0" class="pinned-section" aria-label="我的常用流程">
    <header class="pinned-header">
      <svg class="pinned-star-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.9L12 3.2Z" />
      </svg>
      <h2 class="pinned-title">我的常用</h2>
      <span class="pinned-count oa-num">{{ props.workflows.length }}</span>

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
          管理常用
        </button>
      </div>
    </header>

    <div class="pinned-chips">
      <div
        v-for="entry in visibleWorkflows"
        :key="`pin-${entry.key}`"
        role="button"
        tabindex="0"
        class="workflow-item pinned-chip"
        @click="emit('launch', entry.wf)"
        @keydown.enter.self.prevent="emit('launch', entry.wf)"
        @keydown.space.self.prevent="emit('launch', entry.wf)"
      >
        <span class="workflow-name">{{ entry.wfName }}</span>
        <span v-if="entry.isDeferredLegacy" class="legacy-badge">旧版办理 ↗</span>
        <button
          type="button"
          class="star-btn"
          :class="{ 'is-starred': entry.isFavorite }"
          :aria-label="entry.isFavorite ? '取消收藏' : '收藏为常用'"
          :aria-pressed="entry.isFavorite"
          @click.stop="emit('toggle-favorite', entry.flowId)"
        >
          {{ entry.isFavorite ? '★' : '☆' }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.pinned-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--surface-2);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-tile);
  padding: 12px 16px;
}

.pinned-header {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.pinned-star-icon {
  width: 15px;
  height: 15px;
  color: var(--star);
  flex: none;
}

.pinned-title {
  margin: 0;
  font-family: var(--font-family-head);
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  line-height: 1.4;
}

.pinned-count {
  font-size: var(--font-size-mini);
  color: var(--muted);
  padding: 0 7px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line-soft);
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
  height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--blue-light-7);
  background: var(--blue-pale);
  color: var(--blue);
  font-size: var(--font-size-mini);
  font-weight: 500;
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
  width: 13px;
  height: 13px;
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
  border-radius: var(--radius-button);
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    color: var(--blue);
    background: var(--blue-pale);
  }
}

.pinned-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pinned-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 6px 8px 6px 12px;
  border-radius: var(--radius-button);
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--text);
  box-shadow: var(--shadow-base);
  cursor: pointer;
  transition:
    transform var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    box-shadow var(--motion-fast) var(--ease-standard);

  &:hover,
  &:focus-visible {
    outline: none;
    transform: translateY(-1px);
    background: var(--card);
    border-color: var(--blue-light-7);
    box-shadow: var(--shadow-2);

    .workflow-name {
      color: var(--blue);
    }
  }

  &:focus-visible {
    box-shadow: 0 0 0 3px var(--focus-ring);
  }
}

.workflow-name {
  font-size: var(--font-size-caption);
  font-weight: 500;
  color: var(--text);
  white-space: normal;
  word-break: break-word;
  line-height: 1.5;
  transition: color var(--motion-fast) var(--ease-standard);
}

.legacy-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid var(--warn-line);
  background: var(--warn-soft);
  color: var(--warn-dark-2);
  font-size: var(--font-size-mini);
  line-height: 1.4;
  white-space: nowrap;
}

.star-btn {
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  font-size: var(--font-size-small);
  line-height: 1;
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--surface-2);
    color: var(--star);
  }

  &:focus-visible {
    outline: 2px solid var(--blue);
    outline-offset: 1px;
  }

  &.is-starred {
    color: var(--star);
  }
}
</style>
