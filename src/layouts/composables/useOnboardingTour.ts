/**
 * 流程核心 4 步聚光灯导览 Composable（D29 #3，存储前缀升版至 v2）
 * - 围绕员工高频日常「走流程、批流程」重构 4 步：
 *   1. 发起新流程（走流程） → 2. 处理待办审批（批流程） → 3. 全局秒搜流程（Ctrl + K） → 4. 问题反馈与切回旧版；
 * - 每步支持候选选择器列表按序回退匹配第一个可见元素，兼容工作台首页、流程内页与折叠侧栏；
 * - 首次登录空闲 1500ms 自动触发；已有可见弹窗（.el-overlay）时不弹出；用户开始键盘/指针交互立即让路；
 * - 提供「稍后」（最多出现 2 次）与「完成 / 跳过」，状态经 swStorage 按 userId 持久化；
 * - 头像菜单「新版导览」可随时重看；卸载彻底清理 timer 与事件监听。
 */

import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'

export type OnboardingTourStepId =
  'flow-start' | 'flow-todo' | 'command-palette' | 'feedback-legacy'

export type OnboardingTourPlacement = 'bottom' | 'right'

export interface OnboardingTourStep {
  readonly id: OnboardingTourStepId
  /** 主选择器（等价于 selectors[0]） */
  readonly selector: string
  /** 候选选择器列表：按序回退匹配第一个可见元素 */
  readonly selectors: readonly string[]
  /** 期望弹出方向：侧栏目标默认右侧展开，顶栏/主体目标默认下方展开 */
  readonly preferredPlacement?: OnboardingTourPlacement
  readonly title: string
  readonly description: string
}

export interface OnboardingTourStoredState {
  completed: boolean
  deferCount: number
}

export interface TourTargetRect {
  top: number
  left: number
  width: number
  height: number
}

export interface TourPopoverPositionParams {
  rect: TourTargetRect | null
  viewportWidth: number
  viewportHeight: number
  popoverWidth?: number
  popoverHeight?: number
  placeRight?: boolean
}

export interface TourPopoverPosition {
  top: number
  left: number
  placement: 'center' | 'right' | 'bottom' | 'top'
}

export const ONBOARDING_TOUR_STORAGE_PREFIX = 'oa_onboarding_tour_v2:'
export const ONBOARDING_IDLE_DELAY_MS = 1500
export const ONBOARDING_MAX_DEFER_COUNT = 2
export const TOUR_POPOVER_WIDTH = 304
export const TOUR_ESTIMATED_POPOVER_HEIGHT = 192
export const TOUR_VIEWPORT_PADDING = 12
export const TOUR_POPOVER_GAP = 14

export const ONBOARDING_TOUR_STEPS: readonly OnboardingTourStep[] = [
  {
    id: 'flow-start',
    selector: '.home-hero-banner .hero-btn--primary',
    selectors: [
      '.home-hero-banner .hero-btn--primary',
      '[data-tour-target="flow-new"]',
      '[data-tour-target="flow-menu"]'
    ],
    preferredPlacement: 'bottom',
    title: '发起新流程（走流程）',
    description:
      '点击「发起流程」进入新建流程大厅，悬停左侧分类即可速览并一键发起，常办表单可标星收藏到「我的常用」。'
  },
  {
    id: 'flow-todo',
    selector: '.home-hero-banner .hero-btn--ghost',
    selectors: [
      '.home-hero-banner .hero-btn--ghost',
      '[data-tour-target="flow-waitdeal"]',
      '[data-tour-target="flow-menu"]',
      '[data-tour-target="topbar-messages"]'
    ],
    preferredPlacement: 'bottom',
    title: '处理待办审批（批流程）',
    description:
      '待您审批的流程集中在此办理，打开审批单默认进入紧凑「速览模式」，右侧还能直接查看完整审批日志。'
  },
  {
    id: 'command-palette',
    selector: '[data-tour-target="command-palette"]',
    selectors: ['[data-tour-target="command-palette"]'],
    preferredPlacement: 'bottom',
    title: '全局秒搜流程（Ctrl + K）',
    description:
      '随时按 Ctrl+K 或点此搜索框，输入“请假、报销、用章”等关键词，即可一键直达对应流程发起。'
  },
  {
    id: 'feedback-legacy',
    selector: '[data-tour-target="feedback"]',
    selectors: ['[data-tour-target="feedback"]', '[data-tour-target="return-legacy"]'],
    preferredPlacement: 'bottom',
    title: '问题反馈与切回旧版',
    description:
      '遇到异常或建议可点此一键反馈（自动附带脱敏现场），灰度期也可在顶栏或头像菜单随时切回旧版。'
  }
] as const

function clampValue(value: number, min: number, max: number): number {
  if (max < min) return min
  return Math.min(Math.max(value, min), max)
}

/**
 * 计算导览气泡安全坐标（支持左侧栏目标右侧安全定位、底边不足自动翻顶、水平+垂直双轴视口夹紧）
 */
export function computeTourPopoverPosition(params: TourPopoverPositionParams): TourPopoverPosition {
  const { rect, viewportWidth, viewportHeight, placeRight = false } = params
  const effectiveWidth = Math.min(
    params.popoverWidth ?? TOUR_POPOVER_WIDTH,
    Math.max(200, viewportWidth - TOUR_VIEWPORT_PADDING * 2)
  )
  const effectiveHeight = Math.max(120, params.popoverHeight ?? TOUR_ESTIMATED_POPOVER_HEIGHT)
  const maxLeft = Math.max(
    TOUR_VIEWPORT_PADDING,
    viewportWidth - effectiveWidth - TOUR_VIEWPORT_PADDING
  )
  const maxTop = Math.max(
    TOUR_VIEWPORT_PADDING,
    viewportHeight - effectiveHeight - TOUR_VIEWPORT_PADDING
  )

  if (!rect || (rect.width === 0 && rect.height === 0)) {
    return {
      top: clampValue(72, TOUR_VIEWPORT_PADDING, maxTop),
      left: clampValue((viewportWidth - effectiveWidth) / 2, TOUR_VIEWPORT_PADDING, maxLeft),
      placement: 'center'
    }
  }

  // 左侧栏目标优先在右侧展开，避开下方菜单遮挡
  const rightCandidateLeft = rect.left + rect.width + TOUR_POPOVER_GAP
  if (placeRight && rightCandidateLeft + effectiveWidth + TOUR_VIEWPORT_PADDING <= viewportWidth) {
    return {
      top: clampValue(rect.top - 6, TOUR_VIEWPORT_PADDING, maxTop),
      left: clampValue(rightCandidateLeft, TOUR_VIEWPORT_PADDING, maxLeft),
      placement: 'right'
    }
  }

  const desiredLeft = rect.left + rect.width / 2 - effectiveWidth / 2
  const clampedLeft = clampValue(desiredLeft, TOUR_VIEWPORT_PADDING, maxLeft)
  const belowTop = rect.top + rect.height + TOUR_POPOVER_GAP
  const aboveTop = rect.top - effectiveHeight - TOUR_POPOVER_GAP

  if (belowTop + effectiveHeight + TOUR_VIEWPORT_PADDING <= viewportHeight) {
    return { top: belowTop, left: clampedLeft, placement: 'bottom' }
  }
  if (aboveTop >= TOUR_VIEWPORT_PADDING) {
    return { top: aboveTop, left: clampedLeft, placement: 'top' }
  }
  return {
    top: clampValue(belowTop, TOUR_VIEWPORT_PADDING, maxTop),
    left: clampedLeft,
    placement: 'bottom'
  }
}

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

/** 校验目标元素及其祖先链（如折叠的子菜单或关闭态移动端抽屉）是否均可见 */
export function isTourElementVisible(el: HTMLElement): boolean {
  let current: HTMLElement | null = el
  while (current && current !== document.body && current !== document.documentElement) {
    if (current.hidden || current.getAttribute('aria-hidden') === 'true') return false
    if (current.style.display === 'none' || current.style.visibility === 'hidden') return false
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const style = window.getComputedStyle(current)
      if (style.display === 'none' || style.visibility === 'hidden') return false
    }
    current = current.parentElement
  }
  return true
}

/** 按候选选择器顺序回退匹配当前页面第一个可见元素 */
export function resolveTourTargetElement(
  step: Pick<OnboardingTourStep, 'selector' | 'selectors'>
): HTMLElement | null {
  if (typeof document === 'undefined') return null
  const candidates = step.selectors.length > 0 ? step.selectors : [step.selector]
  for (const selector of candidates) {
    const trimmed = selector.trim()
    if (!trimmed) continue
    const el = document.querySelector<HTMLElement>(trimmed)
    if (el && isTourElementVisible(el)) {
      return el
    }
  }
  return null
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
    for (let i = fromIndex; i < steps.length; i += 1) {
      if (resolveTourTargetElement(steps[i]) !== null) {
        return i
      }
    }
    return -1
  }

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
