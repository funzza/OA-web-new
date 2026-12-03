<template>
  <Teleport to="body">
    <Transition name="oa-tour-fade">
      <div v-if="props.visible" class="onboarding-tour-layer">
        <!-- 纯色海军蓝遮罩：无高亮目标时兜底全屏纯色遮罩，零 backdrop-filter，pointer-events: none 不吞底层点击 -->
        <div
          v-if="hasSpotlightRect"
          class="tour-spotlight"
          :style="spotlightStyle"
          aria-hidden="true"
        />
        <div v-else class="tour-fallback-backdrop" aria-hidden="true" />

        <!-- 导览气泡卡（仅本卡接收指针交互，底层页面操作畅通不阻塞） -->
        <div
          ref="popoverRef"
          class="tour-popover"
          role="dialog"
          :aria-label="`新版导览：${props.step.title}`"
          :style="popoverStyle"
        >
          <div class="tour-popover-head">
            <span class="tour-step-pill">{{ props.stepIndex + 1 }} / {{ props.totalSteps }}</span>
            <button
              type="button"
              class="tour-close-btn"
              aria-label="关闭新版导览"
              @click="emit('skip')"
            >
              ×
            </button>
          </div>
          <h4 class="tour-title">{{ props.step.title }}</h4>
          <p class="tour-desc">{{ props.step.description }}</p>

          <div class="tour-actions">
            <div class="tour-actions-left">
              <button
                v-if="props.canDefer"
                type="button"
                class="tour-text-btn tour-defer-btn"
                @click="emit('defer')"
              >
                稍后
              </button>
              <button
                v-if="!props.isLastStep"
                type="button"
                class="tour-text-btn tour-skip-btn"
                @click="emit('skip')"
              >
                跳过
              </button>
            </div>
            <div class="tour-actions-right">
              <button
                v-if="props.canPrev"
                type="button"
                class="tour-secondary-btn tour-prev-btn"
                @click="emit('prev')"
              >
                上一步
              </button>
              <button
                type="button"
                class="tour-primary-btn"
                @click="props.isLastStep ? emit('complete') : emit('next')"
              >
                {{ props.isLastStep ? '完成' : '下一步' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
/**
 * 全新页面 6 步聚光灯导览视图组件（T-0121）
 * - 纯色遮罩（var(--dialog-backdrop)）+ 10px 圆角聚光灯切口，零 backdrop-filter、零硬编码色；
 * - 支持候选选择器回退定位、左侧栏目标右侧安全展开、上一步回退与水平/垂直双轴视口边界防溢出夹紧；
 * - 监听窗口缩放与滚动自动重新贴合目标元素，卸载彻底清理监听。
 */

import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  computeTourPopoverPosition,
  resolveTourTargetElement,
  TOUR_ESTIMATED_POPOVER_HEIGHT,
  TOUR_POPOVER_WIDTH,
  type OnboardingTourStep,
  type TourTargetRect
} from '../composables/useOnboardingTour'

const SPOTLIGHT_PADDING = 4

const props = withDefaults(
  defineProps<{
    visible: boolean
    step: OnboardingTourStep
    stepIndex: number
    totalSteps: number
    isLastStep: boolean
    canDefer: boolean
    canPrev?: boolean
  }>(),
  {
    canPrev: false
  }
)

const emit = defineEmits<{
  (e: 'prev'): void
  (e: 'next'): void
  (e: 'complete'): void
  (e: 'skip'): void
  (e: 'defer'): void
}>()

const popoverRef = ref<HTMLElement | null>(null)
const targetRect = ref<TourTargetRect | null>(null)
const targetInSidebar = ref<boolean>(false)
const measuredPopoverHeight = ref<number>(TOUR_ESTIMATED_POPOVER_HEIGHT)

const hasSpotlightRect = computed<boolean>(
  () => targetRect.value !== null && targetRect.value.width > 0 && targetRect.value.height > 0
)

const spotlightStyle = computed(() => {
  const rect = targetRect.value
  if (!rect) return {}
  return {
    top: `${Math.max(0, rect.top - SPOTLIGHT_PADDING)}px`,
    left: `${Math.max(0, rect.left - SPOTLIGHT_PADDING)}px`,
    width: `${rect.width + SPOTLIGHT_PADDING * 2}px`,
    height: `${rect.height + SPOTLIGHT_PADDING * 2}px`
  }
})

const popoverStyle = computed(() => {
  const winWidth = typeof window !== 'undefined' ? window.innerWidth : 1280
  const winHeight = typeof window !== 'undefined' ? window.innerHeight : 800
  const pos = computeTourPopoverPosition({
    rect: targetRect.value,
    viewportWidth: winWidth,
    viewportHeight: winHeight,
    popoverWidth: TOUR_POPOVER_WIDTH,
    popoverHeight: measuredPopoverHeight.value,
    placeRight: targetInSidebar.value || props.step.preferredPlacement === 'right'
  })

  return {
    top: `${pos.top}px`,
    left: `${pos.left}px`
  }
})

function measureTarget(): void {
  if (!props.visible || typeof document === 'undefined') {
    targetRect.value = null
    targetInSidebar.value = false
    return
  }
  const el = resolveTourTargetElement(props.step)
  if (!el) {
    targetRect.value = null
    targetInSidebar.value = false
    return
  }
  const box = el.getBoundingClientRect()
  targetRect.value = {
    top: box.top,
    left: box.left,
    width: box.width,
    height: box.height
  }
  targetInSidebar.value = Boolean(el.closest('.app-sidebar'))
  const popHeight = popoverRef.value?.offsetHeight ?? 0
  if (popHeight > 0) {
    measuredPopoverHeight.value = popHeight
  }
}

watch(
  [() => props.visible, () => props.step.id, () => props.step.selector],
  async ([open]) => {
    if (!open) {
      targetRect.value = null
      targetInSidebar.value = false
      return
    }
    await nextTick()
    measureTarget()
  },
  { immediate: true }
)

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', measureTarget)
    window.addEventListener('scroll', measureTarget, true)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', measureTarget)
    window.removeEventListener('scroll', measureTarget, true)
  }
})
</script>

<style scoped lang="scss">
.onboarding-tour-layer {
  position: fixed;
  inset: 0;
  z-index: 2150;
  pointer-events: none;
}

.tour-spotlight {
  position: fixed;
  border-radius: 10px;
  box-shadow:
    0 0 0 9999px var(--dialog-backdrop),
    0 0 0 2px var(--blue);
  pointer-events: none;
  transition:
    top var(--motion-base) var(--ease-out),
    left var(--motion-base) var(--ease-out),
    width var(--motion-base) var(--ease-out),
    height var(--motion-base) var(--ease-out);
}

.tour-fallback-backdrop {
  position: fixed;
  inset: 0;
  background: var(--dialog-backdrop);
  pointer-events: none;
}

.tour-popover {
  position: fixed;
  width: 304px;
  max-width: calc(100vw - 24px);
  padding: 16px;
  background: var(--bg-overlay);
  border: 1px solid var(--dialog-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-3);
  color: var(--text);
  pointer-events: auto;
}

.tour-popover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.tour-step-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--blue-pale);
  color: var(--blue);
  font-family: var(--font-family-num);
  font-size: var(--font-size-mini);
  font-weight: 600;
}

.tour-close-btn {
  width: 24px;
  height: 24px;
  border: none;
  border-radius: var(--radius-button);
  background: transparent;
  color: var(--muted);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  display: inline-grid;
  place-items: center;

  &:hover {
    background: var(--surface-2);
    color: var(--text);
  }
}

.tour-title {
  margin: 0 0 6px;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
  line-height: 1.35;
}

.tour-desc {
  margin: 0 0 14px;
  font-size: var(--font-size-caption);
  color: var(--text-2);
  line-height: 1.6;
}

.tour-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tour-actions-left {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tour-actions-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tour-text-btn {
  border: none;
  background: transparent;
  color: var(--muted);
  font-size: var(--font-size-caption);
  padding: 6px 8px;
  border-radius: var(--radius-button);
  cursor: pointer;

  &:hover {
    color: var(--text);
    background: var(--surface-2);
  }
}

.tour-secondary-btn {
  border: 1px solid var(--line-strong);
  background: var(--bg-overlay);
  color: var(--text-2);
  font-size: var(--font-size-caption);
  font-weight: 500;
  padding: 6px 12px;
  border-radius: var(--radius-button);
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard),
    transform var(--motion-press) var(--ease-out);

  &:hover {
    background: var(--surface-2);
    border-color: var(--blue-light-5);
    color: var(--text);
  }

  &:active {
    transform: scale(0.98);
  }
}

.tour-primary-btn {
  border: none;
  background: var(--primary-btn-bg);
  color: var(--primary-btn-text);
  font-size: var(--font-size-caption);
  font-weight: 600;
  padding: 7px 14px;
  border-radius: var(--radius-button);
  cursor: pointer;
  transition: transform var(--motion-press) var(--ease-out);

  &:active {
    transform: scale(0.98);
  }
}

.oa-tour-fade-enter-active,
.oa-tour-fade-leave-active {
  transition: opacity var(--motion-base) var(--ease-out);
}

.oa-tour-fade-enter-from,
.oa-tour-fade-leave-to {
  opacity: 0;
}
</style>
