/**
 * 富文本受保护图片 Blob 水合器（T-0083 / SEC-001 ~ SEC-002）
 *
 * 复用 `src/core/platform/protectedMedia.ts` 的 `useProtectedFileObjectUrl`（Header token 鉴权、
 * OAuth2Filter HTTP 200 JSON 假图片拦截、inFlight 去重、LRU 引用计数缓存与登出自动回收）：
 * - 只读 `v-html` 展示区经 `sanitizeHtml` 同步移除 `/dlid/{id}/1` 网络 `src` 并写入 `data-file-id`；
 * - 编辑态经 `quillHtmlToWangEditorHtml` + `sanitizeHtml` 转为离线透明占位 `data:image/gif;base64,...#oa-file-id=<id>`；
 * - 本水合器优先识别 `img[data-file-id]`（含无 `src` 节点）与编辑态占位 `src`，并兜底清理后续动态写入的
 *   `/dlid/` 网络 `src` 与 `/dlfile/...?token=...` 查询凭据，统一将受保护图片水合为会话内 `blob:` URL，
 *   并在内容重渲染、容器变化或组件卸载时通过独立 `effectScope` 精确回收引用计数。
 */
import {
  effectScope,
  getCurrentInstance,
  getCurrentScope,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  readonly,
  ref,
  watch,
  type EffectScope,
  type Ref,
  type WatchSource
} from 'vue'
import { useProtectedFileObjectUrl } from '@/core/platform/protectedMedia'
import {
  extractProtectedDlidFileId,
  extractProtectedPlaceholderFileId,
  stripQueryTokenFromUrl
} from '@/core/utils/sanitizeHtml'

export { extractProtectedDlidFileId }

interface ActiveMediaBinding {
  scope: EffectScope
  url: Readonly<Ref<string>>
}

/**
 * 解析容器内 <img> 对应的受保护 fileId：
 * 1. 优先识别 `data-file-id`（覆盖 sanitizeHtml 移除网络 src 后的只读 <img> 与已水合 blob: <img>）；
 * 2. 其次识别编辑态离线占位 `#oa-file-id=<id>`（覆盖 wangEditor 渲染的受保护图片节点）；
 * 3. 最后兜底识别动态写入的网络 `/dlid/{id}/1` 路径。
 */
function resolveImageProtectedFileId(img: HTMLImageElement): string | null {
  const rawSrc = img.getAttribute('src')
  const fromPlaceholder = extractProtectedPlaceholderFileId(rawSrc)
  if (fromPlaceholder) return fromPlaceholder
  const fromDlid = extractProtectedDlidFileId(rawSrc)
  if (fromDlid) return fromDlid
  const markedId = img.getAttribute('data-file-id')?.trim()
  if (markedId && (!rawSrc || rawSrc.toLowerCase().startsWith('blob:'))) {
    return markedId
  }
  return null
}

/**
 * 富文本容器受保护图片水合 Composable
 * - 支持传入任意 `watchSources`（如正文 computed / 模式 / 编辑器实例）在内容更新后触发水合；
 * - 挂载 `MutationObserver` 自动捕获动态 DOM 插入（含 wangEditor 插入图片或异步 v-html 替换）；
 * - 组件卸载或不再引用某 `fileId` 时自动 `scope.stop()` 释放 `protectedMedia` 引用计数。
 */
export function useProtectedRichHtmlHydrator(
  containerRef: Ref<HTMLElement | null>,
  watchSources?: WatchSource<unknown> | WatchSource<unknown>[]
): { hydrate: () => void; dispose: () => void } {
  const activeBindings = new Map<string, ActiveMediaBinding>()
  let observer: MutationObserver | null = null
  let observedEl: HTMLElement | null = null
  let disposed = false
  let scheduled = false

  /** 将已获取的 blob: URL 写回容器内匹配指定 fileId 的全部 <img> 节点 */
  function applyBlobUrlToContainer(fileId: string, blobUrl: string): void {
    if (disposed || !blobUrl) return
    const container = containerRef.value
    if (!container) return
    const images = container.querySelectorAll('img')
    for (const img of images) {
      const targetId = resolveImageProtectedFileId(img)
      if (targetId !== fileId) continue
      if (img.getAttribute('data-file-id') !== fileId) {
        img.setAttribute('data-file-id', fileId)
      }
      if (img.getAttribute('src') !== blobUrl) {
        img.setAttribute('src', blobUrl)
      }
    }
  }

  /** 为单个 fileId 确保存在受控 effectScope 绑定 */
  function ensureBinding(fileId: string): ActiveMediaBinding {
    const existing = activeBindings.get(fileId)
    if (existing) return existing
    const scope = effectScope(true)
    const media = scope.run(() => {
      const state = useProtectedFileObjectUrl(() => fileId)
      watch(
        state.url,
        (nextUrl) => {
          if (nextUrl) applyBlobUrlToContainer(fileId, nextUrl)
        },
        { immediate: true }
      )
      return state
    })
    const binding: ActiveMediaBinding = {
      scope,
      url: media ? media.url : readonly(ref(''))
    }
    activeBindings.set(fileId, binding)
    return binding
  }

  /** 扫描容器内所有受保护图片并同步水合与闲置释放，同时兜底清理动态写入的残留查询串 token */
  function hydrate(): void {
    if (disposed) return
    const container = containerRef.value
    const neededIds = new Set<string>()

    if (container) {
      const images = container.querySelectorAll('img')
      for (const img of images) {
        const fileId = resolveImageProtectedFileId(img)
        if (!fileId) {
          // 兜底：若后续动态写入带 ?token= 的 /dlfile/ 或普通图片 src，立刻剥离凭据
          const rawSrc = img.getAttribute('src')
          if (rawSrc) {
            const stripped = stripQueryTokenFromUrl(rawSrc)
            if (stripped !== rawSrc) {
              img.setAttribute('src', stripped)
            }
          }
          continue
        }
        neededIds.add(fileId)
        if (img.getAttribute('data-file-id') !== fileId) {
          img.setAttribute('data-file-id', fileId)
        }
        const binding = ensureBinding(fileId)
        const currentBlobUrl = binding.url.value
        if (currentBlobUrl) {
          if (img.getAttribute('src') !== currentBlobUrl) {
            img.setAttribute('src', currentBlobUrl)
          }
        } else if (extractProtectedDlidFileId(img.getAttribute('src'))) {
          // 兜底：若动态写入网络 /dlid/ 路径，立即移除网络 src 防裸请求与凭据暴露
          img.removeAttribute('src')
        }
      }
    }

    // 回收容器内已不再引用的旧 fileId，释放 protectedMedia 引用计数
    for (const [fileId, binding] of activeBindings.entries()) {
      if (!neededIds.has(fileId)) {
        binding.scope.stop()
        activeBindings.delete(fileId)
      }
    }
  }

  function scheduleHydrate(): void {
    if (disposed || scheduled) return
    scheduled = true
    void nextTick(() => {
      scheduled = false
      hydrate()
    })
  }

  function detachObserver(): void {
    observer?.disconnect()
    observer = null
    observedEl = null
  }

  function attachObserver(el: HTMLElement | null): void {
    if (el === observedEl) return
    detachObserver()
    if (!el || disposed || typeof MutationObserver === 'undefined') return
    observedEl = el
    observer = new MutationObserver(() => {
      scheduleHydrate()
    })
    observer.observe(el, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'data-file-id']
    })
  }

  function dispose(): void {
    if (disposed) return
    disposed = true
    detachObserver()
    for (const binding of activeBindings.values()) {
      binding.scope.stop()
    }
    activeBindings.clear()
  }

  watch(
    containerRef,
    (el) => {
      attachObserver(el)
      scheduleHydrate()
    },
    { flush: 'post' }
  )

  if (watchSources) {
    watch(
      watchSources,
      () => {
        scheduleHydrate()
      },
      { flush: 'post' }
    )
  }

  if (getCurrentInstance()) {
    onMounted(() => {
      attachObserver(containerRef.value)
      scheduleHydrate()
    })
    onBeforeUnmount(dispose)
  } else {
    attachObserver(containerRef.value)
    scheduleHydrate()
  }

  if (getCurrentScope()) {
    onScopeDispose(dispose)
  }

  return { hydrate, dispose }
}
