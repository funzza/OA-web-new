<script setup lang="ts">
/**
 * 新建流程大厅窄屏（<1024px）横向分类与常用切换条
 * 职责：桌面端（>=1024px）由 CSS 隐藏（避免与左侧轻分类导航重复）；
 *       窄屏与平板端提供单行「全部 / ★ 我的常用 / 各业务分类」切换胶囊与滑块指示。
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useSlidingIndicator } from '@/core/motion/useSlidingIndicator'
import type { FlowLaunchScope } from '../composables/useFlowLaunchFilter'
import { ALL_CATEGORY_KEY, type HallCategoryGroup } from '../utils/flowHallPure'

const props = withDefaults(
  defineProps<{
    groups: HallCategoryGroup[]
    selectedCategoryKey: string
    totalWorkflowCount: number
    scope?: FlowLaunchScope
    personalCommonCount?: number
  }>(),
  {
    scope: 'all',
    personalCommonCount: 0
  }
)

const emit = defineEmits<{
  (e: 'select-category', cateKey: string): void
  (e: 'select-type', typeNum: number): void
}>()

const pillsRef = ref<HTMLElement | null>(null)
const canScrollLeft = ref<boolean>(false)
const canScrollRight = ref<boolean>(false)
let scrollResizeObserver: ResizeObserver | null = null

const {
  indicatorStyle: pillIndicatorStyle,
  isReady: isPillReady,
  update: updatePillIndicator
} = useSlidingIndicator(pillsRef, () => `${props.scope}:${props.selectedCategoryKey}`, {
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
  () => `${props.groups.map((g) => g.key).join('|')}:${props.personalCommonCount}`,
  () => {
    void nextTick(() => {
      updatePillIndicator()
      updateScrollHints()
    })
  }
)

watch(
  () => `${props.scope}:${props.selectedCategoryKey}`,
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
          :class="{
            'is-active': props.scope === 'all' && props.selectedCategoryKey === ALL_CATEGORY_KEY
          }"
          :aria-selected="props.scope === 'all' && props.selectedCategoryKey === ALL_CATEGORY_KEY"
          @click="emit('select-category', ALL_CATEGORY_KEY)"
        >
          <span>全部</span>
          <span class="pill-count oa-num">{{ props.totalWorkflowCount }}</span>
        </button>

        <button
          type="button"
          role="tab"
          class="category-pill is-common-pill"
          :class="{ 'is-active': props.scope === 'common' }"
          :aria-selected="props.scope === 'common'"
          @click="emit('select-type', 1)"
        >
          <span class="common-pill-star" aria-hidden="true">★</span>
          <span>我的常用</span>
          <span class="pill-count oa-num">{{ props.personalCommonCount }}</span>
        </button>

        <button
          v-for="group in props.groups"
          :key="group.key"
          type="button"
          role="tab"
          class="category-pill"
          :class="{ 'is-active': props.scope === 'all' && props.selectedCategoryKey === group.key }"
          :aria-selected="props.scope === 'all' && props.selectedCategoryKey === group.key"
          @click="emit('select-category', group.key)"
        >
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
  </div>
</template>

<style scoped lang="scss" src="./flow-hall-filter-bar.scss"></style>
