/**
 * 全新页面 6 步聚光灯导览步骤配置与纯定位/DOM 可见性工具（T-0121，存储前缀升版至 v3）
 * - 覆盖新用户最关心的 6 个核心入口：
 *   1. 全新导航栏 → 2. 发起新流程 → 3. 处理待办与审批 → 4. 全局秒搜（Ctrl + K）
 *   5. 字号比例与外观主题 → 6. 问题反馈、切回旧版与个人设置；
 * - 每步支持候选选择器列表按序回退匹配第一个可见元素，兼容工作台首页、内页与折叠侧栏；
 * - 纯定位算法支持左侧栏目标右侧安全展开、底边不足自动翻顶、水平+垂直双轴视口边界防溢出夹紧。
 */

export type OnboardingTourStepId =
  | 'sidebar-nav'
  | 'flow-start'
  | 'flow-todo'
  | 'command-palette'
  | 'appearance-scale'
  | 'feedback-legacy'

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

export const ONBOARDING_TOUR_STORAGE_PREFIX = 'oa_onboarding_tour_v3:'
export const ONBOARDING_IDLE_DELAY_MS = 1500
export const ONBOARDING_MAX_DEFER_COUNT = 2
export const TOUR_POPOVER_WIDTH = 304
export const TOUR_ESTIMATED_POPOVER_HEIGHT = 192
export const TOUR_VIEWPORT_PADDING = 12
export const TOUR_POPOVER_GAP = 14

export const ONBOARDING_TOUR_STEPS: readonly OnboardingTourStep[] = [
  {
    id: 'sidebar-nav',
    selector: '.app-sidebar .sidebar-menu-wrapper',
    selectors: ['.app-sidebar .sidebar-menu-wrapper', '.app-sidebar', '.sidebar-collapse-btn'],
    preferredPlacement: 'right',
    title: '全新导航栏，老功能都在这里',
    description:
      '业务菜单沿用原有结构，整行点击即可打开；看宽表格或大表单时，点左上角按钮可折叠侧栏腾出更大视野。'
  },
  {
    id: 'flow-start',
    selector: '.home-hero-banner .hero-btn--primary',
    selectors: [
      '.home-hero-banner .hero-btn--primary',
      '[data-tour-target="flow-new"]',
      '[data-tour-target="flow-menu"]'
    ],
    preferredPlacement: 'bottom',
    title: '发起新流程（悬停快选 + 收藏）',
    description:
      '进入新建流程大厅后，鼠标悬停左侧分类即可速览并一键发起，常办表单可点星标收藏到「我的常用」。'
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
    title: '处理待办与审批（默认速览）',
    description:
      '待您审批的流程集中在此办理，审批单默认以紧凑「速览模式」展开、右侧直看审批日志，也可随时切回标准版。'
  },
  {
    id: 'command-palette',
    selector: '[data-tour-target="command-palette"]',
    selectors: ['[data-tour-target="command-palette"]'],
    preferredPlacement: 'bottom',
    title: '找菜单更快：全局秒搜（Ctrl + K）',
    description:
      '刚换新版一时找不准入口？随时按 Ctrl+K 或点此搜索框，输入“请假、报销、用章”等关键词即可一键直达。'
  },
  {
    id: 'appearance-scale',
    selector: '[data-tour-target="theme"]',
    selectors: ['[data-tour-target="theme"]'],
    preferredPlacement: 'bottom',
    title: '字号比例与外观主题（随心调）',
    description:
      '觉得字偏小或配色不习惯？点顶栏调色盘可无损调节 95%～120% 四档字号比例（默认 110% 舒适护眼），并实时切换 7 套浅/深色主题，偏好会自动记住。'
  },
  {
    id: 'feedback-legacy',
    selector: '[data-tour-target="feedback"]',
    selectors: ['[data-tour-target="feedback"]', '[data-tour-target="return-legacy"]'],
    preferredPlacement: 'bottom',
    title: '问题反馈、切回旧版与个人设置',
    description:
      '遇异常或建议点此一键反馈；灰度期随时可点旁边「切回旧版」无忧返回旧系统；右上角头像菜单支持兼职切岗，也能随时重看本导览。'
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
