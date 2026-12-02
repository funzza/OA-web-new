<script setup lang="ts">
/**
 * 新建流程大厅左侧固定分类目录导航（≥1024px 桌面端展示）
 * 职责：承接「全部流程 / 我的常用」范围切换与业务分类快捷聚焦，融入底色、零厚重外框
 */
import { computed } from 'vue'
import FlowCategoryIcon from './FlowCategoryIcon.vue'
import type { FlowLaunchScope } from '../composables/useFlowLaunchFilter'
import { ALL_CATEGORY_KEY, type HallCategoryGroup } from '../utils/flowHallPure'

const props = withDefaults(
  defineProps<{
    groups: HallCategoryGroup[]
    scope: FlowLaunchScope
    selectedCategoryKey: string
    totalWorkflowCount: number
    personalCommonCount: number
    isCrossCategorySearching?: boolean
    activeHoverCategoryKey?: string | null
  }>(),
  {
    isCrossCategorySearching: false,
    activeHoverCategoryKey: null
  }
)

const emit = defineEmits<{
  (e: 'select-type', typeNum: number): void
  (e: 'select-category', cateKey: string): void
  (e: 'hover-category', cateKey: string, triggerEl: HTMLElement | null): void
  (e: 'leave-category', cateKey: string): void
}>()

const isAllActive = computed(
  () => props.scope === 'all' && props.selectedCategoryKey === ALL_CATEGORY_KEY
)

function handleCategoryMouseEnter(cateKey: string, event: MouseEvent) {
  const triggerEl = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  emit('hover-category', cateKey, triggerEl)
}
</script>

<template>
  <aside class="flow-category-side-nav" aria-label="流程分类导航">
    <div class="launch-toolbar" role="group" aria-label="流程范围切换">
      <button
        type="button"
        class="side-nav-item scope-btn"
        :class="{ 'is-active': isAllActive }"
        :aria-pressed="isAllActive"
        @click="emit('select-type', 0)"
      >
        <span class="side-nav-icon" aria-hidden="true">
          <FlowCategoryIcon icon="grid" />
        </span>
        <span class="side-nav-label">全部流程</span>
        <span class="side-nav-count oa-num">{{ props.totalWorkflowCount }}</span>
      </button>

      <button
        type="button"
        class="side-nav-item scope-btn is-common-entry"
        :class="{ 'is-active': props.scope === 'common' }"
        :aria-pressed="props.scope === 'common'"
        @click="emit('select-type', 1)"
      >
        <span class="side-nav-icon is-star" aria-hidden="true">★</span>
        <span class="side-nav-label">我的常用</span>
        <span v-if="props.personalCommonCount > 0" class="side-nav-badge oa-num">
          {{ props.personalCommonCount }}
        </span>
        <span v-else class="side-nav-count oa-num">0</span>
      </button>
    </div>

    <div class="side-nav-divider" role="separator" />

    <nav class="side-category-list" aria-label="按业务分类筛选">
      <button
        v-for="group in props.groups"
        :key="group.key"
        type="button"
        class="side-nav-item side-category-btn"
        :class="[
          group.visual.toneClass,
          {
            'is-active': props.scope === 'all' && props.selectedCategoryKey === group.key,
            'is-hover-open': props.activeHoverCategoryKey === group.key,
            'is-dimmed': props.isCrossCategorySearching
          }
        ]"
        :aria-current="
          props.scope === 'all' && props.selectedCategoryKey === group.key ? 'true' : undefined
        "
        :aria-expanded="props.activeHoverCategoryKey === group.key ? 'true' : undefined"
        @click="emit('select-category', group.key)"
        @mouseenter="handleCategoryMouseEnter(group.key, $event)"
        @mouseleave="emit('leave-category', group.key)"
      >
        <span class="side-cat-icon" aria-hidden="true">
          <FlowCategoryIcon :icon="group.visual.icon" />
        </span>
        <span class="side-nav-label">{{ group.cateName }}</span>
        <span class="side-nav-count oa-num">{{ group.items.length }}</span>
      </button>
    </nav>
  </aside>
</template>

<style scoped lang="scss">
@use 'sass:list';

$cat-tones:
  var(--cat-1), var(--cat-2), var(--cat-3), var(--cat-4), var(--cat-5), var(--cat-6), var(--cat-7),
  var(--cat-8);

.flow-category-side-nav {
  position: sticky;
  top: calc(var(--topbar-effective-height) + 16px);
  align-self: flex-start;
  flex: 0 0 192px;
  width: 192px;
  max-height: calc(100vh - var(--topbar-effective-height) - 32px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 12px;
  background: transparent;
  border-right: 1px solid var(--line-soft);
}

.launch-toolbar,
.side-category-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.side-nav-divider {
  height: 1px;
  background: var(--line-soft);
  margin: 2px 4px;
}

.side-nav-item {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 6px 10px 6px 12px;
  border: 0;
  border-radius: var(--radius-button);
  background: transparent;
  color: var(--text-2);
  font-size: var(--font-size-small);
  font-weight: 500;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard),
    opacity var(--motion-fast) var(--ease-standard);

  &:hover,
  &.is-hover-open {
    background: var(--nav-hover-bg);
    color: var(--text);
  }

  &:focus-visible {
    outline: 2px solid var(--blue);
    outline-offset: 1px;
  }

  &.is-active {
    background: var(--blue-pale);
    color: var(--blue);
    font-weight: 600;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 6px;
      bottom: 6px;
      width: 3px;
      border-radius: 999px;
      background: var(--blue);
    }

    .side-nav-count {
      color: var(--blue);
    }
  }

  &.is-dimmed {
    opacity: 0.56;

    &:hover {
      opacity: 1;
    }
  }
}

.side-nav-icon,
.side-cat-icon {
  flex: none;
  width: 16px;
  height: 16px;
  display: inline-grid;
  place-items: center;
  color: var(--muted);
}

.side-nav-icon.is-star {
  color: var(--star);
  font-size: var(--font-size-base-fixed);
  line-height: 1;
}

.scope-btn.is-active .side-nav-icon:not(.is-star) {
  color: var(--blue);
}

@for $idx from 1 through 8 {
  .side-category-btn.cat-tone-#{$idx} .side-cat-icon {
    color: list.nth($cat-tones, $idx);
  }
}

.side-nav-label {
  flex: 1;
  min-width: 0;
  white-space: normal;
  word-break: break-word;
}

.side-nav-count,
.side-nav-badge {
  flex: none;
  font-size: var(--font-size-mini);
  line-height: 1.2;
}

.side-nav-count {
  font-weight: 500;
  color: var(--muted);
}

.side-nav-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--blue-pale);
  color: var(--blue);
  font-weight: 600;
}

@media (width < 1024px) {
  .flow-category-side-nav {
    display: none;
  }
}
</style>
