<script setup lang="ts">
/**
 * 新建流程大厅吸顶分类胶囊栏与视图密度切换（Wave 2 · G-003 / Wave 3 · G-008 & P1-2）
 * 依据：opus-design-system-spec.md §4.4 & §5.2
 * 职责：业务分类胶囊筛选（8 色层叠生效 + useSlidingIndicator + 1280px 溢出渐隐与左右滚动）+ 密度切换
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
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
const canScrollLeft = ref<boolean>(false)
const canScrollRight = ref<boolean>(false)
let scrollResizeObserver: ResizeObserver | null = null

const {
  indicatorStyle: pillIndicatorStyle,
  isReady: isPillReady,
  update: updatePillIndicator
} = useSlidingIndicator(pillsRef, () => props.selectedCategoryKey, {
  activeSelector: 'button[aria-selected="true"]'
})

function updateScrollHints(): void {
  const el = pillsRef.value
  if (!el) {
    canScrollLeft.value = false
    canScrollRight.value = false
    return
  }
  const maxScroll = el.scrollWidth - el.clientWidth
  canScrollLeft.value = el.scrollLeft > 4
  canScrollRight.value = maxScroll - el.scrollLeft > 4
}

function scrollPills(direction: -1 | 1): void {
  const el = pillsRef.value
  if (!el) return
  const step = Math.max(180, Math.round(el.clientWidth * 0.55))
  if (typeof el.scrollBy === 'function') {
    el.scrollBy({ left: direction * step, behavior: 'smooth' })
  } else {
    el.scrollLeft += direction * step
  }
  updateScrollHints()
}

function ensureActivePillVisible(): void {
  const el = pillsRef.value
  if (!el) return
  const activeEl = el.querySelector<HTMLElement>('button[aria-selected="true"]')
  if (!activeEl) return
  const left = activeEl.offsetLeft
  const right = left + activeEl.offsetWidth
  if (left < el.scrollLeft + 24) {
    el.scrollLeft = Math.max(0, left - 24)
  } else if (right > el.scrollLeft + el.clientWidth - 24) {
    el.scrollLeft = right - el.clientWidth + 24
  }
  updateScrollHints()
}

watch(
  () => props.groups.map((g) => g.key).join('|'),
  () => {
    void nextTick(() => {
      updatePillIndicator()
      updateScrollHints()
    })
  }
)

watch(
  () => props.selectedCategoryKey,
  () => {
    void nextTick(ensureActivePillVisible)
  }
)

function disconnectScrollObserver(): void {
  scrollResizeObserver?.disconnect()
  scrollResizeObserver = null
}

watch(
  pillsRef,
  (el) => {
    disconnectScrollObserver()
    if (el && typeof ResizeObserver !== 'undefined') {
      scrollResizeObserver = new ResizeObserver(() => {
        updateScrollHints()
      })
      scrollResizeObserver.observe(el)
    }
    void nextTick(() => {
      updatePillIndicator()
      updateScrollHints()
    })
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  disconnectScrollObserver()
})
</script>

<template>
  <div v-if="props.groups.length > 0" class="hall-sticky-bar">
    <div
      class="pills-viewport"
      :class="{ 'has-left-fade': canScrollLeft, 'has-right-fade': canScrollRight }"
    >
      <button
        v-if="canScrollLeft"
        type="button"
        class="pills-nav-btn is-left"
        aria-label="向左查看更多分类"
        @click="scrollPills(-1)"
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M10 3.5 5.5 8 10 12.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>

      <div
        ref="pillsRef"
        class="category-pills"
        :class="{ 'ind-ready': isPillReady }"
        role="tablist"
        aria-label="按业务分类筛选"
        @scroll="updateScrollHints"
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
          :class="[
            group.visual.toneClass,
            { 'is-active': props.selectedCategoryKey === group.key }
          ]"
          :aria-selected="props.selectedCategoryKey === group.key"
          @click="emit('select-category', group.key)"
        >
          <i class="pill-dot" aria-hidden="true" />
          <span>{{ group.cateName }}</span>
          <span class="pill-count oa-num">{{ group.items.length }}</span>
        </button>
      </div>

      <button
        v-if="canScrollRight"
        type="button"
        class="pills-nav-btn is-right"
        aria-label="向右查看更多分类"
        @click="scrollPills(1)"
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M6 3.5 10.5 8 6 12.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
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

<style scoped lang="scss" src="./flow-hall-filter-bar.scss"></style>
