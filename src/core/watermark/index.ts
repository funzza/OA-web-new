/**
 * 单例幂等水印控制器
 * 依据：docs/decisions.md (D15) 及 docs/legacy-issues.md (LI-006, LI-007, LI-008)
 * 对应旧前端：D:\hf-project\oa\frontend\src\common\js\utils\waterMark.js
 */

export const WATERMARK_CONTAINER_ID = 'oa-watermark-container'

/**
 * 水印单元格尺寸与倾斜角（D23 / D28 方案 A：保留顶层追溯，放宽单元格至 400×240、旋转 -18deg 显著减噪）
 * 文字仍为用户名，单元格越大重复越稀疏（严格低于旧版 380×210 密度）
 */
export const WATERMARK_CELL_WIDTH = 400
export const WATERMARK_CELL_HEIGHT = 240
export const WATERMARK_ROTATE_DEG = -18

/** 挂载选项（D23：水印只铺内容区，侧栏与顶栏不铺） */
export interface WatermarkMountOptions {
  /**
   * 指定挂载容器；不传则铺满整个视口（挂到 document.body，与旧行为一致）。
   * 传入后水印层在容器内以 sticky 方式贴住视口，随滚动始终覆盖可视的内容区，且不会越出容器。
   */
  container?: HTMLElement | null
  /**
   * 容器模式下水印层距视口顶部的偏移，用于避开 sticky 顶栏（例如 var(--topbar-height)）
   * 默认 0px
   */
  stickyTop?: string
}

let currentWatermarkText: string | null = null
let currentOptions: WatermarkMountOptions = {}
let mutationObserver: MutationObserver | null = null
let themeObserver: MutationObserver | null = null
let resizeListener: (() => void) | null = null

/**
 * 探测动态视口单位支持度（兼容 360 极速模式 Chromium < 108）：
 * 不支持 100dvh 时自动回退为 100vh，避免容器模式下水印高度坍塌为 0px。
 */
export function resolveViewportHeightUnit(): '100dvh' | '100vh' {
  return typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('height', '100dvh')
    ? '100dvh'
    : '100vh'
}

/**
 * 从 CSS 设计令牌读取水印绘制颜色
 * 遵守 D18 机器门禁：严禁在 .ts 源码中硬编码十六进制色值或 rgba()
 */
export function getWatermarkStyleColor(): string {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const color = getComputedStyle(document.documentElement)
      .getPropertyValue('--watermark-color')
      .trim()
    if (color) return color
  }
  return ''
}

/** 生成水印背景 Canvas Data URL */
function createWatermarkPattern(text: string): string {
  if (typeof document === 'undefined') return ''
  const canvas = document.createElement('canvas')
  canvas.width = WATERMARK_CELL_WIDTH
  canvas.height = WATERMARK_CELL_HEIGHT

  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((WATERMARK_ROTATE_DEG * Math.PI) / 180)
  ctx.font = '15px "Microsoft YaHei", "PingFang SC", sans-serif'
  const color = getWatermarkStyleColor()
  if (color) {
    ctx.fillStyle = color
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 0, 0)

  return canvas.toDataURL('image/png')
}

/** 当前水印应当挂载的父节点（容器模式为指定容器，否则为 body） */
function getHostElement(): HTMLElement {
  return currentOptions.container ?? document.body
}

/** 渲染或更新水印 DOM 容器 */
function renderWatermarkDom(text: string): void {
  if (typeof document === 'undefined') return

  const host = getHostElement()
  const inContainer = Boolean(currentOptions.container)

  let div = document.getElementById(WATERMARK_CONTAINER_ID)
  if (div && div.parentNode !== host) {
    // 挂载位置变化（例如由整屏改为内容区）时先摘除旧节点，避免出现两层水印
    div.parentNode?.removeChild(div)
    div = null
  }
  if (!div) {
    div = document.createElement('div')
    div.id = WATERMARK_CONTAINER_ID
    if (inContainer) {
      // sticky 层必须排在容器最前，才能从容器顶部开始随滚动贴住视口
      host.insertBefore(div, host.firstChild)
    } else {
      host.appendChild(div)
    }
  }

  const bgUrl = createWatermarkPattern(text)

  div.className = 'oa-watermark no-print'
  div.style.pointerEvents = 'none'
  div.style.zIndex = 'var(--z-watermark, 9000)'
  div.style.overflow = 'hidden'
  div.style.background = bgUrl ? `url(${bgUrl}) left top repeat` : ''

  if (inContainer) {
    // 容器模式：高度取视口剩余高度（按内核能力回退 100vh），并用负下边距抵消占位，不挤压内容布局
    const top = currentOptions.stickyTop || '0px'
    const vh = resolveViewportHeightUnit()
    const height = `calc(${vh} - ${top})`
    div.style.position = 'sticky'
    div.style.left = '0px'
    div.style.top = top
    div.style.width = '100%'
    div.style.height = height
    div.style.marginBottom = `calc(-1 * ${height})`
  } else {
    div.style.position = 'fixed'
    div.style.left = '0px'
    div.style.top = '0px'
    div.style.width = '100%'
    div.style.height = '100%'
    div.style.marginBottom = ''
  }
}

/** 设置防篡改观察器（当外部脚本误删或修改水印节点时自动恢复） */
function setupAntiTamperObserver(): void {
  if (typeof MutationObserver === 'undefined' || !document.body) return
  disconnectObserver()

  mutationObserver = new MutationObserver((mutations) => {
    if (!currentWatermarkText) return
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        const removed = Array.from(mutation.removedNodes)
        const wasRemoved = removed.some(
          (node) => (node as HTMLElement).id === WATERMARK_CONTAINER_ID
        )
        if (wasRemoved) {
          renderWatermarkDom(currentWatermarkText)
          return
        }
      }
    }
  })

  mutationObserver.observe(getHostElement(), {
    childList: true,
    subtree: false
  })
}

/** 设置主题切换观察器：当 <html data-theme> 变化时自动按最新 --watermark-color 重绘水印 */
function setupThemeObserver(): void {
  if (typeof MutationObserver === 'undefined' || !document.documentElement) return
  if (themeObserver) {
    themeObserver.disconnect()
    themeObserver = null
  }
  themeObserver = new MutationObserver(() => {
    refreshWatermark()
  })
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  })
}

function disconnectObserver(): void {
  if (mutationObserver) {
    mutationObserver.disconnect()
    mutationObserver = null
  }
  if (themeObserver) {
    themeObserver.disconnect()
    themeObserver = null
  }
}

/** 安全刷新当前水印（如主题切换后按最新 --watermark-color 重绘 Canvas 背景） */
export function refreshWatermark(): void {
  if (!currentWatermarkText) return
  renderWatermarkDom(currentWatermarkText)
}

/**
 * 挂载单例水印（幂等）：
 * 1. 文本仅取用户名，不拼时间戳，避免陈旧闭包与界面混乱（LI-006）
 * 2. 匿名或空文本自动静默卸载，不抛异常（LI-008）
 * 3. 采用 addEventListener('resize') 代替粗暴覆写 window.onresize（LI-006）
 * 4. 层级绑定 var(--z-watermark, 9000) 且 pointer-events: none（LI-007）
 * 5. 可指定挂载容器，只铺内容区（D23）；不传则整屏铺满
 */
export function mountWatermark(
  text: string | null | undefined,
  options: WatermarkMountOptions = {}
): void {
  const trimmedText = text ? text.trim() : ''
  if (!trimmedText) {
    unmountWatermark()
    return
  }

  const existing = document.getElementById(WATERMARK_CONTAINER_ID)
  const sameHost = (options.container ?? document.body) === existing?.parentNode
  const sameOptions =
    (options.container ?? null) === (currentOptions.container ?? null) &&
    (options.stickyTop ?? '') === (currentOptions.stickyTop ?? '')

  // 若文本与挂载位置均未变更且 DOM 完好，幂等跳过
  if (currentWatermarkText === trimmedText && existing && sameHost && sameOptions) {
    return
  }

  currentWatermarkText = trimmedText
  currentOptions = { ...options }
  renderWatermarkDom(trimmedText)
  setupAntiTamperObserver()
  setupThemeObserver()

  if (typeof window !== 'undefined' && !resizeListener) {
    resizeListener = () => {
      if (currentWatermarkText) {
        renderWatermarkDom(currentWatermarkText)
      }
    }
    window.addEventListener('resize', resizeListener)
  }
}

/** 彻底卸载水印并清理监听器与 DOM 节点 */
export function unmountWatermark(): void {
  currentWatermarkText = null
  currentOptions = {}

  disconnectObserver()

  if (typeof window !== 'undefined' && resizeListener) {
    window.removeEventListener('resize', resizeListener)
    resizeListener = null
  }

  if (typeof document !== 'undefined') {
    const div = document.getElementById(WATERMARK_CONTAINER_ID)
    if (div && div.parentNode) {
      div.parentNode.removeChild(div)
    }
  }
}

/** 获取当前激活的水印文字（无则返回 null） */
export function getCurrentWatermarkText(): string | null {
  return currentWatermarkText
}
