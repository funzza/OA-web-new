<script setup lang="ts">
/**
 * 新建流程大厅吸顶分类胶囊栏与视图密度切换（Wave 2 · G-003）
 * 依据：opus-design-system-spec.md §4.4 & §5.2
 * 职责：业务分类胶囊筛选（接入 useSlidingIndicator 滑动指示条）+ 右侧「磁贴 / 紧凑」视图切换
 */
import { nextTick, onMounted, ref, watch } from 'vue'
import { useSlidingIndicator } from '@/core/motion/useSlidingIndicator'
import { ALL_CATEGORY_KEY, type HallCategoryGroup } from '../utils/flowHallPure'

const props = defineProps<{
  groups: HallCategoryGroup[]
  selectedCategoryKey: string
  totalWorkflowCount: number
  viewDensity: 'tile' | 'compact'
}>()

const emit = defineEmits<{
  (e: 'select-category', cateKey: string): void
  (e: 'update:viewDensity', density: 'tile' | 'compact'): void
}>()

const pillsRef = ref<HTMLElement | null>(null)

const {
  indicatorStyle: pillIndicatorStyle,
  isReady: isPillReady,
  update: updatePillIndicator
} = useSlidingIndicator(pillsRef, () => props.selectedCategoryKey, {
  activeSelector: 'button[aria-selected="true"]'
})

watch(
  () => props.groups.map((g) => g.key).join('|'),
  () => {
    void nextTick(updatePillIndicator)
  }
)

onMounted(() => {
  void nextTick(updatePillIndicator)
})
</script>

<template>
  <div v-if="props.groups.length > 0" class="hall-sticky-bar">
    <div
      ref="pillsRef"
      class="category-pills"
      :class="{ 'ind-ready': isPillReady }"
      role="tablist"
      aria-label="按业务分类筛选"
    >
      <span class="pill-indicator" :style="pillIndicatorStyle" aria-hidden="true" />
      <button
        type="button"
        role="tab"
        class="category-pill"
        :class="{ 'is-active': props.selectedCategoryKey === ALL_CATEGORY_KEY }"
        :aria-selected="props.selectedCategoryKey === ALL_CATEGORY_KEY"
        @click="emit('select-category', ALL_CATEGORY_KEY)"
      >
        <span>全部</span>
        <span class="pill-count oa-num">{{ props.totalWorkflowCount }}</span>
      </button>

      <button
        v-for="group in props.groups"
        :key="group.key"
        type="button"
        role="tab"
        class="category-pill"
        :class="[group.visual.toneClass, { 'is-active': props.selectedCategoryKey === group.key }]"
        :aria-selected="props.selectedCategoryKey === group.key"
        @click="emit('select-category', group.key)"
      >
        <i class="pill-dot" aria-hidden="true" />
        <span>{{ group.cateName }}</span>
        <span class="pill-count oa-num">{{ group.items.length }}</span>
      </button>
    </div>

    <div class="density-switch" role="group" aria-label="视图密度切换">
      <button
        type="button"
        class="density-btn"
        :class="{ 'is-active': props.viewDensity === 'tile' }"
        :aria-pressed="props.viewDensity === 'tile'"
        @click="emit('update:viewDensity', 'tile')"
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6">
          <rect x="2" y="2" width="5" height="5" rx="1" />
          <rect x="9" y="2" width="5" height="5" rx="1" />
          <rect x="2" y="9" width="5" height="5" rx="1" />
          <rect x="9" y="9" width="5" height="5" rx="1" />
        </svg>
        <span>磁贴</span>
      </button>
      <button
        type="button"
        class="density-btn"
        :class="{ 'is-active': props.viewDensity === 'compact' }"
        :aria-pressed="props.viewDensity === 'compact'"
        @click="emit('update:viewDensity', 'compact')"
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6">
          <line x1="2.5" y1="4" x2="13.5" y2="4" stroke-linecap="round" />
          <line x1="2.5" y1="8" x2="13.5" y2="8" stroke-linecap="round" />
          <line x1="2.5" y1="12" x2="13.5" y2="12" stroke-linecap="round" />
        </svg>
        <span>紧凑</span>
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.cat-tone-1 {
  --cat-accent: var(--cat-1);
}
.cat-tone-2 {
  --cat-accent: var(--cat-2);
}
.cat-tone-3 {
  --cat-accent: var(--cat-3);
}
.cat-tone-4 {
  --cat-accent: var(--cat-4);
}
.cat-tone-5 {
  --cat-accent: var(--cat-5);
}
.cat-tone-6 {
  --cat-accent: var(--cat-6);
}
.cat-tone-7 {
  --cat-accent: var(--cat-7);
}
.cat-tone-8 {
  --cat-accent: var(--cat-8);
}

.hall-sticky-bar {
  position: sticky;
  top: var(--topbar-height);
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 calc(var(--page-pad) * -1);
  padding: 10px var(--page-pad);
  background: var(--topbar-bg-fallback);
  border-bottom: 1px solid var(--line-soft);
}

@supports (backdrop-filter: blur(12px)) {
  .hall-sticky-bar {
    background: var(--topbar-backdrop);
    backdrop-filter: saturate(1.4) blur(12px);
    -webkit-backdrop-filter: saturate(1.4) blur(12px);
  }
}

.category-pills {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 0;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  &.ind-ready .pill-indicator {
    transition:
      transform var(--motion-slow) var(--ease-out),
      width var(--motion-slow) var(--ease-out),
      opacity var(--motion-fast) var(--ease-standard);
  }
}

.pill-indicator {
  position: absolute;
  z-index: 0;
  top: 3px;
  bottom: 3px;
  left: 0;
  border-radius: 999px;
  background: var(--primary-gradient);
  box-shadow: var(--shadow-primary);
  pointer-events: none;
}

.category-pill {
  --cat-accent: var(--blue);

  position: relative;
  z-index: 1;
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--text-2);
  font-size: var(--font-size-caption);
  cursor: pointer;
  white-space: nowrap;
  transition:
    color var(--motion-base) var(--ease-standard),
    border-color var(--motion-base) var(--ease-standard),
    background-color var(--motion-base) var(--ease-standard);

  &:hover {
    border-color: var(--line-strong);
    color: var(--text);
  }

  &.is-active {
    color: var(--on-primary);
    border-color: transparent;
    background: transparent;
    font-weight: 600;

    .pill-dot {
      background: currentColor;
    }

    .pill-count {
      color: var(--on-primary);
      opacity: 0.9;
    }
  }
}

.pill-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--cat-accent);
  flex: none;
}

.pill-count {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.density-switch {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-button);
  background: var(--seg-bg);
  border: 1px solid var(--line);
  flex: none;
}

.density-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  font-size: var(--font-size-mini);
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  svg {
    width: 14px;
    height: 14px;
  }

  &:hover {
    color: var(--text);
  }

  &.is-active {
    background: var(--seg-active);
    color: var(--text);
    font-weight: 600;
    box-shadow: var(--segmented-active-shadow);
  }
}

@media (max-width: 760px) {
  .hall-sticky-bar {
    flex-wrap: wrap;
    padding-top: 8px;
    padding-bottom: 8px;
  }

  .density-switch {
    display: none;
  }
}
</style>
