/**
 * 登录页全屏工程实景双层交叉淡化轮播 Composable（T-0122）
 * 最多维持 2 个可见图层（outgoing 保持原 key 避免重置 Ken Burns + active 带新 key 淡入），
 * 响应 prefers-reduced-motion 与 document.visibilitychange，卸载时彻底释放定时器与监听。
 */

import { computed, onBeforeUnmount, onMounted, ref, toValue, watch } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import {
  LOGIN_CAROUSEL_FADE_MS,
  LOGIN_CAROUSEL_INTERVAL_MS,
  LOGIN_SHOWCASE_SCENES,
  markShowcaseVisited,
  type LoginShowcaseScene
} from './loginShowcase'

export interface LoginCarouselSlide {
  readonly key: string
  readonly scene: LoginShowcaseScene
  readonly role: 'outgoing' | 'active'
  readonly isFirstFrame: boolean
}

export interface UseLoginCarouselOptions {
  scenes: MaybeRefOrGetter<readonly LoginShowcaseScene[]>
  intervalMs?: MaybeRefOrGetter<number>
  fadeMs?: number
  initialIndex?: number
}

const normalizeIndex = (raw: number, len: number): number =>
  len > 0 && Number.isFinite(raw) ? ((Math.trunc(raw) % len) + len) % len : 0

const isDocHidden = (): boolean =>
  typeof document !== 'undefined' && document.visibilityState === 'hidden'

function bindMedia(mq: MediaQueryList, fn: (e: MediaQueryListEvent) => void, on: boolean): void {
  if (on) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', fn)
    else if (typeof mq.addListener === 'function') mq.addListener(fn)
  } else if (typeof mq.removeEventListener === 'function') {
    mq.removeEventListener('change', fn)
  } else if (typeof mq.removeListener === 'function') {
    mq.removeListener(fn)
  }
}

export function useLoginCarousel(options: UseLoginCarouselOptions) {
  const fadeMs =
    typeof options.fadeMs === 'number' && Number.isFinite(options.fadeMs) && options.fadeMs >= 0
      ? options.fadeMs
      : LOGIN_CAROUSEL_FADE_MS

  const sceneList = computed<readonly LoginShowcaseScene[]>(() => {
    const resolved = toValue(options.scenes)
    return resolved.length > 0 ? resolved : LOGIN_SHOWCASE_SCENES
  })

  const activeIndex = ref<number>(normalizeIndex(options.initialIndex ?? 0, sceneList.value.length))
  const isFirstFrame = ref<boolean>(true)
  let slideSeq = 0
  const activeSlideKey = ref<string>(`${sceneList.value[activeIndex.value].id}-${slideSeq}`)
  const outgoingSlide = ref<LoginCarouselSlide | null>(null)
  const isReducedMotion = ref<boolean>(false)
  const isPaused = ref<boolean>(false)
  const loadedIds = ref<Set<string>>(new Set())
  const failedIds = ref<Set<string>>(new Set())

  let mounted = false
  let advanceTimer: ReturnType<typeof setTimeout> | null = null
  let fadeTimer: ReturnType<typeof setTimeout> | null = null
  let mediaQuery: MediaQueryList | null = null
  const preloading = new Map<string, HTMLImageElement>()

  const activeScene = computed<LoginShowcaseScene>(
    () => sceneList.value[activeIndex.value] ?? sceneList.value[0]
  )
  const makeSlide = (role: 'outgoing' | 'active'): LoginCarouselSlide => ({
    key: activeSlideKey.value,
    scene: activeScene.value,
    role,
    isFirstFrame: isFirstFrame.value
  })
  const visibleSlides = computed<readonly LoginCarouselSlide[]>(() =>
    outgoingSlide.value ? [outgoingSlide.value, makeSlide('active')] : [makeSlide('active')]
  )
  const activePhotoFailed = computed<boolean>(() => failedIds.value.has(activeScene.value.id))

  const isSlideLoaded = (sceneId: string): boolean => loadedIds.value.has(sceneId)
  const isSlideFailed = (sceneId: string): boolean => failedIds.value.has(sceneId)
  const handleSlideLoad = (sceneId: string): void => {
    loadedIds.value.add(sceneId)
    failedIds.value.delete(sceneId)
  }
  const handleSlideError = (sceneId: string): void => {
    failedIds.value.add(sceneId)
  }

  const setActive = (idx: number, first: boolean): void => {
    activeIndex.value = idx
    slideSeq += 1
    activeSlideKey.value = `${sceneList.value[idx].id}-${slideSeq}`
    isFirstFrame.value = first
  }

  function clearTimers(withFade = false, withPreload = false): void {
    if (advanceTimer !== null) clearTimeout(advanceTimer)
    advanceTimer = null
    if (withFade && fadeTimer !== null) clearTimeout(fadeTimer)
    if (withFade) fadeTimer = null
    if (!withPreload) return
    preloading.forEach((img) => {
      img.onload = null
      img.onerror = null
    })
    preloading.clear()
  }

  function preloadNextScene(): void {
    if (!mounted || sceneList.value.length <= 1 || typeof Image === 'undefined') return
    const next = sceneList.value[normalizeIndex(activeIndex.value + 1, sceneList.value.length)]
    if (!next || loadedIds.value.has(next.id) || preloading.has(next.src)) return
    const img = new Image()
    preloading.set(next.src, img)
    img.onload = () => {
      preloading.delete(next.src)
      if (mounted) handleSlideLoad(next.id)
    }
    img.onerror = () => preloading.delete(next.src)
    img.src = next.src
  }

  const isBlocked = (): boolean =>
    !mounted ||
    sceneList.value.length <= 1 ||
    isReducedMotion.value ||
    isPaused.value ||
    isDocHidden()

  function scheduleNextAdvance(): void {
    clearTimers()
    if (isBlocked()) return
    const raw = toValue(options.intervalMs) ?? LOGIN_CAROUSEL_INTERVAL_MS
    const delay = Number.isFinite(raw) && raw > 0 ? raw : LOGIN_CAROUSEL_INTERVAL_MS
    advanceTimer = setTimeout(() => {
      advanceTimer = null
      selectScene(activeIndex.value + 1)
    }, delay)
  }

  function selectScene(index: number): void {
    const list = sceneList.value
    if (list.length <= 1 || !Number.isFinite(index)) return
    const targetIndex = normalizeIndex(index, list.length)
    if (targetIndex === activeIndex.value) return

    clearTimers(true)
    const prevSlide = makeSlide('outgoing')
    setActive(targetIndex, false)
    if (!isReducedMotion.value && fadeMs > 0) {
      outgoingSlide.value = prevSlide
      fadeTimer = setTimeout(() => {
        outgoingSlide.value = null
        fadeTimer = null
      }, fadeMs)
    } else {
      outgoingSlide.value = null
    }
    preloadNextScene()
    scheduleNextAdvance()
  }

  const nextScene = (): void => selectScene(activeIndex.value + 1)

  const onReducedMotionChange = (event: MediaQueryListEvent): void => {
    isReducedMotion.value = event.matches
    if (event.matches) {
      clearTimers(true)
      outgoingSlide.value = null
    } else scheduleNextAdvance()
  }

  const onVisibilityChange = (): void => {
    isPaused.value = isDocHidden()
    if (isPaused.value) clearTimers()
    else scheduleNextAdvance()
  }

  watch(
    () => sceneList.value.map((item) => `${item.id}:${item.src}`).join('|'),
    () => {
      clearTimers(true, true)
      outgoingSlide.value = null
      loadedIds.value.clear()
      failedIds.value.clear()
      setActive(normalizeIndex(options.initialIndex ?? 0, sceneList.value.length), true)
      preloadNextScene()
      scheduleNextAdvance()
    }
  )

  watch(() => toValue(options.intervalMs), scheduleNextAdvance)

  onMounted(() => {
    mounted = true
    markShowcaseVisited()
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
      isReducedMotion.value = mediaQuery.matches
      bindMedia(mediaQuery, onReducedMotionChange, true)
    }
    if (typeof document !== 'undefined') {
      isPaused.value = isDocHidden()
      document.addEventListener('visibilitychange', onVisibilityChange)
    }
    preloadNextScene()
    scheduleNextAdvance()
  })

  onBeforeUnmount(() => {
    mounted = false
    clearTimers(true, true)
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
    if (mediaQuery) bindMedia(mediaQuery, onReducedMotionChange, false)
    mediaQuery = null
  })

  return {
    sceneList,
    activeIndex,
    activeScene,
    visibleSlides,
    isReducedMotion,
    isPaused,
    activePhotoFailed,
    isSlideLoaded,
    isSlideFailed,
    handleSlideLoad,
    handleSlideError,
    selectScene,
    nextScene
  }
}

export type UseLoginCarouselReturn = ReturnType<typeof useLoginCarousel>
