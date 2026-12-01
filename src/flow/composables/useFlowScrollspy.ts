/**
 * 流程表单右侧分节导航滚动联动（Scrollspy，T-0104 / D28）
 * - 监听 window 与最近的 `.app-main` 滚动容器，通过 rAF 节流计算当前视口对应的唯一活跃分节；
 * - 点击导航跳转时短时锁定，避免 smooth scroll 中途跳闪；
 * - 组件卸载时完整移除全部 listener、取消 rAF 与 timer，零内存泄漏。
 */

import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import type { FlowSectionItem } from '../types'

const SCROLLSPY_OFFSET_PX = 124
const CLICK_LOCK_MS = 450

export function resolveActiveSectionByPositions(
  sections: ReadonlyArray<{ id: string; top: number }>,
  offset = SCROLLSPY_OFFSET_PX
): string | null {
  if (sections.length === 0) return null
  let activeId = sections[0].id
  for (const sec of sections) {
    if (sec.top <= offset) {
      activeId = sec.id
    } else {
      break
    }
  }
  return activeId
}

export function useFlowScrollspy(options: {
  sections: () => FlowSectionItem[]
  externalActiveId: () => string
  enabled: () => boolean
  onActiveChange?: (id: string) => void
}): {
  activeSectionId: Ref<string>
  lockActiveSection: (id: string) => void
  syncFromScroll: () => void
} {
  const initialId = options.externalActiveId() || options.sections()[0]?.id || ''
  const activeSectionId = ref<string>(initialId)

  let rafId: number | null = null
  let lockTimer: ReturnType<typeof setTimeout> | null = null
  let isClickLocked = false
  let boundTargets: EventTarget[] = []

  function clearTimers(): void {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId)
      rafId = null
    }
    if (lockTimer !== null) {
      clearTimeout(lockTimer)
      lockTimer = null
    }
  }

  function setActive(id: string, notify: boolean): void {
    if (!id || activeSectionId.value === id) return
    activeSectionId.value = id
    if (notify) {
      options.onActiveChange?.(id)
    }
  }

  function lockActiveSection(id: string): void {
    if (!id) return
    activeSectionId.value = id
    isClickLocked = true
    if (lockTimer !== null) {
      clearTimeout(lockTimer)
    }
    lockTimer = setTimeout(() => {
      isClickLocked = false
      lockTimer = null
    }, CLICK_LOCK_MS)
  }

  function syncFromScroll(): void {
    if (!options.enabled() || isClickLocked || typeof document === 'undefined') return
    const list = options.sections()
    if (list.length === 0) return

    const measured: Array<{ id: string; top: number }> = []
    for (const sec of list) {
      const el = document.getElementById(sec.id)
      if (!el) continue
      const rect = el.getBoundingClientRect()
      measured.push({ id: sec.id, top: rect.top })
    }
    if (measured.length === 0) return

    const nextId = resolveActiveSectionByPositions(measured)
    if (nextId) {
      setActive(nextId, true)
    }
  }

  function handleScroll(): void {
    if (!options.enabled() || isClickLocked) return
    if (rafId !== null) return
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => {
        rafId = null
        syncFromScroll()
      })
    } else {
      syncFromScroll()
    }
  }

  function unbindListeners(): void {
    for (const target of boundTargets) {
      target.removeEventListener('scroll', handleScroll)
    }
    boundTargets = []
  }

  function bindListeners(): void {
    unbindListeners()
    if (!options.enabled() || typeof window === 'undefined') return
    const targets: EventTarget[] = [window]
    if (typeof document !== 'undefined') {
      const mainContainer = document.querySelector('.app-main')
      if (mainContainer) {
        targets.push(mainContainer)
      }
    }
    for (const target of targets) {
      target.addEventListener('scroll', handleScroll, { passive: true })
    }
    boundTargets = targets
  }

  watch(
    () => options.externalActiveId(),
    (next) => {
      if (next && next !== activeSectionId.value) {
        activeSectionId.value = next
      }
    }
  )

  watch(
    () =>
      options
        .sections()
        .map((s) => s.id)
        .join(','),
    () => {
      const list = options.sections()
      if (list.length === 0) {
        activeSectionId.value = ''
        return
      }
      if (!list.some((s) => s.id === activeSectionId.value)) {
        activeSectionId.value = options.externalActiveId() || list[0].id
      }
    }
  )

  watch(
    () => options.enabled(),
    (enabled) => {
      if (enabled) {
        bindListeners()
      } else {
        unbindListeners()
      }
    }
  )

  onMounted(() => {
    bindListeners()
  })

  onBeforeUnmount(() => {
    clearTimers()
    unbindListeners()
  })

  return {
    activeSectionId,
    lockActiveSection,
    syncFromScroll
  }
}
