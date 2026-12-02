/**
 * 新建流程大厅左侧分类悬浮快选 Composable
 * 职责：
 * - 120ms 展开防抖 / 50ms 相邻分类平滑切换 / 180ms 移出宽限防误触状态机
 * - 智能规避（已单独锁定该分类、跨分类搜索态、空分类、<1024px 或 hover:none 触屏环境）
 * - 单/双列自适应宽度、估算高度与实际高度双重垂直视口防溢出夹紧算法
 * - Esc / 主窗口滚动（放行面板内部滚动） / resize 自动关闭及卸载全量清理
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { FlowLaunchScope } from './useFlowLaunchFilter'
import type { HallCategoryGroup } from '../utils/flowHallPure'

export const HOVER_OPEN_DELAY_MS = 120
export const HOVER_SWITCH_DELAY_MS = 50
export const HOVER_CLOSE_DELAY_MS = 180
export const HOVER_BRIDGE_WIDTH_PX = 12
export const POPOVER_SINGLE_COL_WIDTH = 300
export const POPOVER_DOUBLE_COL_WIDTH = 540
export const POPOVER_DOUBLE_COL_THRESHOLD = 6
export const POPOVER_MIN_VIEWPORT_WIDTH = 1024
export const POPOVER_EDGE_GAP_PX = 16
export const POPOVER_ANCHOR_GAP_PX = 10
export const DEFAULT_TOPBAR_HEIGHT_PX = 60

export interface PopoverAnchorRect {
  top: number
  bottom: number
  left: number
  right: number
  width: number
  height: number
}

export interface PopoverPositionInput {
  anchorRect: PopoverAnchorRect
  panelWidth: number
  panelHeight: number
  viewportWidth: number
  viewportHeight: number
  topbarHeight?: number
  edgeGap?: number
  anchorGap?: number
}

export interface PopoverPosition {
  top: number
  left: number
  maxHeight: number
  clampedBottom: boolean
}

export interface UseCategoryHoverPopoverOptions {
  getGroups: () => HallCategoryGroup[]
  getScope: () => FlowLaunchScope
  getSelectedCategoryKey: () => string
  getIsCrossCategorySearching: () => boolean
}

/** 判定分类流程数是否切换为双列网格（≤5 单列，≥6 双列） */
export function isPopoverDoubleColumn(itemCount: number): boolean {
  return itemCount >= POPOVER_DOUBLE_COL_THRESHOLD
}

/** 根据流程数返回悬浮面板目标宽度 */
export function resolvePopoverWidth(itemCount: number): number {
  return isPopoverDoubleColumn(itemCount) ? POPOVER_DOUBLE_COL_WIDTH : POPOVER_SINGLE_COL_WIDTH
}

/** 面板尚未完成 DOM 测量时的估算高度（用于首帧防跳动与 jsdom 夹紧计算） */
export function estimatePopoverHeight(itemCount: number): number {
  const safeCount = Math.max(1, Math.floor(itemCount))
  const rows = isPopoverDoubleColumn(safeCount) ? Math.ceil(safeCount / 2) : safeCount
  const headerAndPadding = 72
  const rowHeight = 46
  return headerAndPadding + rows * rowHeight
}

/** 计算悬浮面板固定定位坐标与最大高度（含顶栏避让与底边视口夹紧） */
export function computePopoverPosition(input: PopoverPositionInput): PopoverPosition {
  const topbarHeight = input.topbarHeight ?? DEFAULT_TOPBAR_HEIGHT_PX
  const edgeGap = input.edgeGap ?? POPOVER_EDGE_GAP_PX
  const anchorGap = input.anchorGap ?? POPOVER_ANCHOR_GAP_PX

  const topBoundary = topbarHeight + edgeGap
  const maxHeight = Math.max(180, input.viewportHeight - topbarHeight - edgeGap * 2)
  const effectiveHeight = Math.min(Math.max(input.panelHeight, 0), maxHeight)

  const preferredTop = input.anchorRect.top - 8
  const maxTop = Math.max(topBoundary, input.viewportHeight - edgeGap - effectiveHeight)
  const clampedTop = Math.min(Math.max(preferredTop, topBoundary), maxTop)
  const clampedBottom = preferredTop > maxTop

  const preferredLeft = input.anchorRect.right + anchorGap
  const maxLeft = Math.max(edgeGap, input.viewportWidth - input.panelWidth - edgeGap)
  const clampedLeft = Math.min(Math.max(preferredLeft, edgeGap), maxLeft)

  return {
    top: Math.round(clampedTop),
    left: Math.round(clampedLeft),
    maxHeight: Math.round(maxHeight),
    clampedBottom
  }
}

/** 检测当前设备是否支持桌面端悬停快选（宽度 ≥1024px 且非 hover: none 环境） */
export function isHoverPopoverEnvironmentSupported(): boolean {
  if (typeof window === 'undefined') return false
  if (window.innerWidth < POPOVER_MIN_VIEWPORT_WIDTH) return false
  if (typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches) {
    return false
  }
  return true
}

function readEffectiveTopbarHeight(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return DEFAULT_TOPBAR_HEIGHT_PX
  }
  const topbarEl = document.querySelector('.app-topbar')
  if (topbarEl instanceof HTMLElement) {
    const measured = topbarEl.getBoundingClientRect().height
    if (measured > 0) return measured
  }
  const raw = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue('--topbar-height')
    .trim()
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TOPBAR_HEIGHT_PX
}

function toAnchorRect(el: HTMLElement | null): PopoverAnchorRect | null {
  if (!el) return null
  const rect = el.getBoundingClientRect()
  return {
    top: rect.top,
    bottom: rect.bottom,
    left: rect.left,
    right: rect.right,
    width: rect.width,
    height: rect.height
  }
}

export function useCategoryHoverPopover(options: UseCategoryHoverPopoverOptions) {
  const activeCategoryKey = ref<string | null>(null)
  const anchorRect = ref<PopoverAnchorRect | null>(null)
  const popoverElRef = ref<HTMLElement | null>(null)
  const position = ref<PopoverPosition>({
    top: DEFAULT_TOPBAR_HEIGHT_PX + POPOVER_EDGE_GAP_PX,
    left: 220,
    maxHeight: 560,
    clampedBottom: false
  })

  let openTimer: ReturnType<typeof setTimeout> | null = null
  let closeTimer: ReturnType<typeof setTimeout> | null = null
  let pendingCategoryKey: string | null = null
  let activeTriggerEl: HTMLElement | null = null
  let isPointerInPopover = false

  const activeGroup = computed<HallCategoryGroup | null>(() => {
    if (!activeCategoryKey.value) return null
    return options.getGroups().find((group) => group.key === activeCategoryKey.value) ?? null
  })

  const visible = computed<boolean>(() =>
    Boolean(activeGroup.value && activeGroup.value.items.length > 0)
  )

  const isDoubleCol = computed<boolean>(() =>
    activeGroup.value ? isPopoverDoubleColumn(activeGroup.value.items.length) : false
  )

  const panelWidth = computed<number>(() =>
    activeGroup.value
      ? resolvePopoverWidth(activeGroup.value.items.length)
      : POPOVER_SINGLE_COL_WIDTH
  )

  const popoverProps = computed(() => ({
    visible: visible.value,
    group: activeGroup.value,
    isDoubleCol: isDoubleCol.value,
    panelWidth: panelWidth.value,
    position: position.value
  }))

  function clearOpenTimer() {
    if (openTimer !== null) {
      clearTimeout(openTimer)
      openTimer = null
    }
    pendingCategoryKey = null
  }

  function clearCloseTimer() {
    if (closeTimer !== null) {
      clearTimeout(closeTimer)
      closeTimer = null
    }
  }

  function shouldSuppressForGroup(groupKey: string): boolean {
    if (options.getIsCrossCategorySearching()) return true
    if (options.getScope() === 'all' && options.getSelectedCategoryKey() === groupKey) return true
    return false
  }

  function updatePosition(measuredHeight?: number) {
    if (typeof window === 'undefined' || !anchorRect.value || !activeGroup.value) return
    const itemCount = activeGroup.value.items.length
    const panelHeight =
      measuredHeight && measuredHeight > 0 ? measuredHeight : estimatePopoverHeight(itemCount)

    position.value = computePopoverPosition({
      anchorRect: anchorRect.value,
      panelWidth: resolvePopoverWidth(itemCount),
      panelHeight,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      topbarHeight: readEffectiveTopbarHeight()
    })
  }

  function measureAndSyncPosition() {
    void nextTick(() => {
      if (!activeGroup.value) return
      const measuredHeight = popoverElRef.value?.getBoundingClientRect().height ?? 0
      updatePosition(measuredHeight > 0 ? measuredHeight : undefined)
    })
  }

  function closeImmediately() {
    clearOpenTimer()
    clearCloseTimer()
    isPointerInPopover = false
    activeTriggerEl = null
    activeCategoryKey.value = null
    anchorRect.value = null
  }

  function scheduleClose() {
    clearCloseTimer()
    closeTimer = setTimeout(() => {
      closeTimer = null
      if (!isPointerInPopover) {
        closeImmediately()
      }
    }, HOVER_CLOSE_DELAY_MS)
  }

  function openCategory(groupKey: string, triggerEl: HTMLElement | null) {
    if (!isHoverPopoverEnvironmentSupported() || shouldSuppressForGroup(groupKey)) {
      closeImmediately()
      return
    }
    const group = options.getGroups().find((item) => item.key === groupKey)
    if (!group || group.items.length === 0) {
      closeImmediately()
      return
    }
    const nextRect = toAnchorRect(triggerEl)
    if (!nextRect) return

    activeTriggerEl = triggerEl
    anchorRect.value = nextRect
    activeCategoryKey.value = groupKey
    updatePosition()
    measureAndSyncPosition()
  }

  function handleCategoryEnter(groupKey: string, triggerEl: HTMLElement | null) {
    clearCloseTimer()

    if (!isHoverPopoverEnvironmentSupported()) {
      closeImmediately()
      return
    }

    if (shouldSuppressForGroup(groupKey)) {
      clearOpenTimer()
      if (activeCategoryKey.value !== null) {
        closeImmediately()
      }
      return
    }

    const group = options.getGroups().find((item) => item.key === groupKey)
    if (!group || group.items.length === 0) {
      clearOpenTimer()
      return
    }

    if (activeCategoryKey.value === groupKey) {
      clearOpenTimer()
      const nextRect = toAnchorRect(triggerEl)
      if (nextRect) {
        activeTriggerEl = triggerEl
        anchorRect.value = nextRect
        measureAndSyncPosition()
      }
      return
    }

    const delay = activeCategoryKey.value ? HOVER_SWITCH_DELAY_MS : HOVER_OPEN_DELAY_MS
    clearOpenTimer()
    pendingCategoryKey = groupKey
    openTimer = setTimeout(() => {
      openTimer = null
      pendingCategoryKey = null
      openCategory(groupKey, triggerEl)
    }, delay)
  }

  function handleCategoryLeave(groupKey?: string) {
    if (!groupKey || pendingCategoryKey === groupKey) {
      clearOpenTimer()
    }
    if (activeCategoryKey.value !== null && !isPointerInPopover) {
      scheduleClose()
    }
  }

  function handlePopoverEnter() {
    isPointerInPopover = true
    clearCloseTimer()
  }

  function handlePopoverLeave() {
    isPointerInPopover = false
    if (activeCategoryKey.value !== null) {
      scheduleClose()
    }
  }

  function setPopoverEl(el: HTMLElement | null) {
    popoverElRef.value = el
    if (el && activeGroup.value) {
      measureAndSyncPosition()
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && (activeCategoryKey.value !== null || openTimer !== null)) {
      closeImmediately()
    }
  }

  function handleWindowResize() {
    if (activeCategoryKey.value !== null || openTimer !== null) {
      closeImmediately()
    }
  }

  function handleWindowScroll(e: Event) {
    if (activeCategoryKey.value === null && openTimer === null) return
    const target = e.target
    if (popoverElRef.value && target instanceof Node && popoverElRef.value.contains(target)) {
      return
    }
    closeImmediately()
  }

  watch(
    [
      options.getScope,
      options.getSelectedCategoryKey,
      options.getIsCrossCategorySearching,
      () =>
        options
          .getGroups()
          .map((g) => `${g.key}:${g.items.length}`)
          .join('|')
    ],
    () => {
      const currentKey = activeCategoryKey.value
      if (!currentKey) return
      if (shouldSuppressForGroup(currentKey)) {
        closeImmediately()
        return
      }
      const stillExists = options
        .getGroups()
        .some((group) => group.key === currentKey && group.items.length > 0)
      if (!stillExists) {
        closeImmediately()
        return
      }
      if (activeTriggerEl) {
        const refreshed = toAnchorRect(activeTriggerEl)
        if (refreshed) anchorRect.value = refreshed
      }
      measureAndSyncPosition()
    }
  )

  onMounted(() => {
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleWindowKeydown)
      window.addEventListener('resize', handleWindowResize, { passive: true })
      window.addEventListener('scroll', handleWindowScroll, { passive: true, capture: true })
    }
  })

  onBeforeUnmount(() => {
    closeImmediately()
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleWindowKeydown)
      window.removeEventListener('resize', handleWindowResize)
      window.removeEventListener('scroll', handleWindowScroll, { capture: true })
    }
  })

  return {
    activeCategoryKey,
    activeGroup,
    visible,
    isDoubleCol,
    panelWidth,
    position,
    popoverProps,
    setPopoverEl,
    handleCategoryEnter,
    handleCategoryLeave,
    handlePopoverEnter,
    handlePopoverLeave,
    closeImmediately
  }
}
