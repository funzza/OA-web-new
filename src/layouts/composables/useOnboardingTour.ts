/**
 * 全新页面 6 步聚光灯导览 Composable（T-0121，存储前缀升版至 v3）
 * - 步骤配置与纯定位/DOM 可见性工具拆至 onboardingTourSteps.ts 并由本模块统一 re-export；
 * - 首次登录空闲 1500ms 自动触发；已有可见弹窗（.el-overlay）时不弹出；用户开始键盘/指针交互立即让路；
 * - 支持「上一步」「下一步 / 完成」「稍后（最多 2 次）」「跳过」，状态经 swStorage 按 userId 持久化；
 * - 头像菜单「新版导览」可随时重看；卸载彻底清理 timer 与事件监听。
 */

import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'
import {
  hasVisibleModalOverlay,
  ONBOARDING_IDLE_DELAY_MS,
  ONBOARDING_MAX_DEFER_COUNT,
  ONBOARDING_TOUR_STEPS,
  ONBOARDING_TOUR_STORAGE_PREFIX,
  resolveTourTargetElement,
  type OnboardingTourStep,
  type OnboardingTourStoredState
} from './onboardingTourSteps'

export {
  computeTourPopoverPosition,
  hasVisibleModalOverlay,
  isTourElementVisible,
  ONBOARDING_IDLE_DELAY_MS,
  ONBOARDING_MAX_DEFER_COUNT,
  ONBOARDING_TOUR_STEPS,
  ONBOARDING_TOUR_STORAGE_PREFIX,
  resolveTourTargetElement,
  TOUR_ESTIMATED_POPOVER_HEIGHT,
  TOUR_POPOVER_GAP,
  TOUR_POPOVER_WIDTH,
  TOUR_VIEWPORT_PADDING,
  type OnboardingTourPlacement,
  type OnboardingTourStep,
  type OnboardingTourStepId,
  type OnboardingTourStoredState,
  type TourPopoverPosition,
  type TourPopoverPositionParams,
  type TourTargetRect
} from './onboardingTourSteps'

function resolveTourUserKey(
  userInfo: {
    userId?: number | string
    staffId?: number | string
    loginCode?: string
  } | null
): string {
  const id = userInfo?.userId ?? userInfo?.staffId ?? userInfo?.loginCode
  const text = id !== undefined && id !== null ? String(id).trim() : ''
  return text || 'guest'
}

export function readOnboardingTourState(userKey: string): OnboardingTourStoredState {
  const raw = swStorage.get<Partial<OnboardingTourStoredState>>(
    `${ONBOARDING_TOUR_STORAGE_PREFIX}${userKey}`
  )
  if (!raw || typeof raw !== 'object') {
    return { completed: false, deferCount: 0 }
  }
  const deferCount =
    typeof raw.deferCount === 'number' && Number.isFinite(raw.deferCount) && raw.deferCount >= 0
      ? Math.floor(raw.deferCount)
      : 0
  return {
    completed: raw.completed === true,
    deferCount
  }
}

export function writeOnboardingTourState(userKey: string, state: OnboardingTourStoredState): void {
  swStorage.set(`${ONBOARDING_TOUR_STORAGE_PREFIX}${userKey}`, {
    completed: state.completed,
    deferCount: Math.max(0, Math.floor(state.deferCount))
  })
}

function isTypingKey(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false
  return event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete'
}

export function useOnboardingTour() {
  const authStore = useAuthStore()

  const visible = ref<boolean>(false)
  const currentStepIndex = ref<number>(0)
  const isManualReplay = ref<boolean>(false)
  const storedState = ref<OnboardingTourStoredState>({ completed: false, deferCount: 0 })

  let autoStartTimer: ReturnType<typeof setTimeout> | null = null

  const userKey = computed<string>(() => resolveTourUserKey(authStore.userInfo))
  const steps = ONBOARDING_TOUR_STEPS

  const currentStep = computed<OnboardingTourStep>(() => {
    const idx = Math.min(Math.max(currentStepIndex.value, 0), steps.length - 1)
    return steps[idx]
  })

  function findFirstVisibleStepIndex(fromIndex: number = 0): number {
    for (let i = Math.max(0, fromIndex); i < steps.length; i += 1) {
      if (resolveTourTargetElement(steps[i]) !== null) {
        return i
      }
    }
    return -1
  }

  function findPrevVisibleStepIndex(fromIndex: number): number {
    for (let i = Math.min(fromIndex, steps.length - 1); i >= 0; i -= 1) {
      if (resolveTourTargetElement(steps[i]) !== null) {
        return i
      }
    }
    return -1
  }

  const canGoPrev = computed<boolean>(() => {
    if (!visible.value || currentStepIndex.value <= 0) return false
    return findPrevVisibleStepIndex(currentStepIndex.value - 1) !== -1
  })

  const isLastStep = computed<boolean>(() => {
    if (currentStepIndex.value >= steps.length - 1) return true
    if (!visible.value) return false
    return findFirstVisibleStepIndex(currentStepIndex.value + 1) === -1
  })

  /** 仅非手动重看且稍后次数未满 2 次时展示「稍后」按钮 */
  const canDefer = computed<boolean>(
    () => !isManualReplay.value && storedState.value.deferCount < ONBOARDING_MAX_DEFER_COUNT
  )

  function clearAutoStartTimer(): void {
    if (autoStartTimer !== null) {
      clearTimeout(autoStartTimer)
      autoStartTimer = null
    }
  }

  function persistState(next: OnboardingTourStoredState): void {
    storedState.value = next
    writeOnboardingTourState(userKey.value, next)
  }

  function startTour(options?: { manual?: boolean }): boolean {
    clearAutoStartTimer()
    const manual = options?.manual === true
    const firstIdx = findFirstVisibleStepIndex(0)
    if (firstIdx === -1) {
      return false
    }
    isManualReplay.value = manual
    currentStepIndex.value = firstIdx
    visible.value = true
    return true
  }

  function prevStep(): void {
    const prevIdx = findPrevVisibleStepIndex(currentStepIndex.value - 1)
    if (prevIdx !== -1) {
      currentStepIndex.value = prevIdx
    }
  }

  function nextStep(): void {
    const nextIdx = findFirstVisibleStepIndex(currentStepIndex.value + 1)
    if (nextIdx === -1) {
      completeTour()
      return
    }
    currentStepIndex.value = nextIdx
  }

  function completeTour(): void {
    visible.value = false
    persistState({
      completed: true,
      deferCount: storedState.value.deferCount
    })
  }

  function skipTour(): void {
    completeTour()
  }

  function deferTour(): void {
    visible.value = false
    const nextCount = Math.min(storedState.value.deferCount + 1, ONBOARDING_MAX_DEFER_COUNT)
    persistState({
      completed: storedState.value.completed,
      deferCount: nextCount
    })
  }

  /** 礼貌让路收起：非手动重看计入「稍后」上限（防每次刷新重复打扰），手动重看仅关闭 */
  function dismissTour(): void {
    if (!visible.value) return
    if (isManualReplay.value) {
      visible.value = false
      return
    }
    deferTour()
  }

  function scheduleAutoStart(): void {
    clearAutoStartTimer()
    storedState.value = readOnboardingTourState(userKey.value)
    if (storedState.value.completed || storedState.value.deferCount >= ONBOARDING_MAX_DEFER_COUNT) {
      return
    }
    autoStartTimer = setTimeout(() => {
      autoStartTimer = null
      if (visible.value || hasVisibleModalOverlay()) {
        return
      }
      startTour({ manual: false })
    }, ONBOARDING_IDLE_DELAY_MS)
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (autoStartTimer !== null) {
      clearAutoStartTimer()
    }

    if (!visible.value) return

    if (event.key === 'Escape' || isTypingKey(event)) {
      dismissTour()
    }
  }

  function handleWindowPointerdown(event: Event): void {
    if (autoStartTimer !== null) {
      clearAutoStartTimer()
    }

    if (!visible.value) return

    const target = event.target
    if (target instanceof Element && target.closest('.tour-popover')) {
      return
    }
    dismissTour()
  }

  watch(userKey, () => {
    storedState.value = readOnboardingTourState(userKey.value)
  })

  onMounted(() => {
    scheduleAutoStart()
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleWindowKeydown)
      window.addEventListener('pointerdown', handleWindowPointerdown, true)
    }
  })

  onUnmounted(() => {
    clearAutoStartTimer()
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleWindowKeydown)
      window.removeEventListener('pointerdown', handleWindowPointerdown, true)
    }
  })

  return {
    steps,
    visible,
    currentStepIndex,
    currentStep,
    canGoPrev,
    isLastStep,
    canDefer,
    storedState,
    findPrevVisibleStepIndex,
    startTour,
    prevStep,
    nextStep,
    completeTour,
    skipTour,
    deferTour,
    dismissTour
  }
}
