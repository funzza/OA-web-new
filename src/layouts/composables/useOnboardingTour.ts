/**
 * 轻量 3 步顶栏聚光灯导览 Composable（T-0103）
 * - 聚焦顶栏 3 步：命令面板（Ctrl K）→ 问题反馈胶囊 → 星夜深浅主题；
 * - 首次登录空闲 1500ms 自动触发；已有可见弹窗（.el-overlay）时不弹出；用户开始键盘输入立即让路；
 * - 提供「稍后」（最多出现 2 次）与「完成 / 跳过」，状态经 swStorage 按 userId 持久化；
 * - 头像菜单「新版导览」可随时重看；卸载彻底清理 timer 与事件监听。
 */

import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'

export interface OnboardingTourStep {
  readonly id: 'command-palette' | 'feedback' | 'theme'
  readonly selector: string
  readonly title: string
  readonly description: string
}

export interface OnboardingTourStoredState {
  completed: boolean
  deferCount: number
}

export const ONBOARDING_TOUR_STORAGE_PREFIX = 'oa_onboarding_tour_v1:'
export const ONBOARDING_IDLE_DELAY_MS = 1500
export const ONBOARDING_MAX_DEFER_COUNT = 2

export const ONBOARDING_TOUR_STEPS: readonly OnboardingTourStep[] = [
  {
    id: 'command-palette',
    selector: '[data-tour-target="command-palette"]',
    title: '命令面板（Ctrl K）',
    description: '随时按 Ctrl+K 快速搜索全站菜单、发起流程或执行常用操作。'
  },
  {
    id: 'feedback',
    selector: '[data-tour-target="feedback"]',
    title: '问题反馈胶囊',
    description: '遇到异常或有优化想法，点此一键提交反馈，系统将自动附带脱敏上下文。'
  },
  {
    id: 'theme',
    selector: '[data-tour-target="theme"]',
    title: '星夜深浅主题',
    description: '一键在澄空浅色与星夜深色之间平滑切换，兼顾日间清晰与夜间护眼。'
  }
] as const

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

/** 检测页面当前是否存在可见的 Element Plus 弹窗遮罩或命令面板遮罩 */
export function hasVisibleModalOverlay(): boolean {
  if (typeof document === 'undefined') return false
  const overlays = document.querySelectorAll<HTMLElement>('.el-overlay, .command-palette-backdrop')
  for (const el of overlays) {
    if (el.hidden || el.getAttribute('aria-hidden') === 'true') continue
    if (el.style.display === 'none' || el.style.visibility === 'hidden') continue
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const style = window.getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        continue
      }
    }
    return true
  }
  return false
}

function isTargetElementVisible(selector: string): boolean {
  if (typeof document === 'undefined') return false
  const el = document.querySelector<HTMLElement>(selector)
  if (!el) return false
  if (el.style.display === 'none' || el.style.visibility === 'hidden') return false
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') return false
  }
  return true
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

  const isLastStep = computed<boolean>(() => currentStepIndex.value >= steps.length - 1)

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

  function findFirstVisibleStepIndex(fromIndex: number = 0): number {
    for (let i = fromIndex; i < steps.length; i += 1) {
      if (isTargetElementVisible(steps[i].selector)) {
        return i
      }
    }
    return -1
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
    // 尚未弹出前：用户一旦开始键盘输入即刻让路，取消自动弹窗
    if (autoStartTimer !== null) {
      clearAutoStartTimer()
    }

    if (!visible.value) return

    if (event.key === 'Escape' || isTypingKey(event)) {
      dismissTour()
    }
  }

  function handleWindowPointerdown(event: Event): void {
    // 尚未弹出前：用户主动点击页面交互时取消当次自动弹窗
    if (autoStartTimer !== null) {
      clearAutoStartTimer()
    }

    if (!visible.value) return

    const target = event.target
    if (target instanceof Element && target.closest('.tour-popover')) {
      return
    }
    // 点击导览气泡外部区域：放行底层真实点击并礼貌收起导览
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
    isLastStep,
    canDefer,
    storedState,
    startTour,
    nextStep,
    completeTour,
    skipTour,
    deferTour,
    dismissTour
  }
}
