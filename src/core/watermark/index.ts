/**
 * 单例幂等水印控制器
 * 依据：docs/decisions.md (D15) 及 docs/legacy-issues.md (LI-006, LI-007, LI-008)
 * 对应旧前端：D:\hf-project\oa\frontend\src\common\js\utils\waterMark.js
 */

export const WATERMARK_CONTAINER_ID = 'oa-watermark-container'

let currentWatermarkText: string | null = null
let mutationObserver: MutationObserver | null = null
let resizeListener: (() => void) | null = null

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
  canvas.width = 240
  canvas.height = 120

  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  ctx.rotate((12 * Math.PI) / 180)
  ctx.font = '15px Vedana, sans-serif'
  const color = getWatermarkStyleColor()
  if (color) {
    ctx.fillStyle = color
  }
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 8, canvas.height / 2)

  return canvas.toDataURL('image/png')
}

/** 渲染或更新水印 DOM 容器 */
function renderWatermarkDom(text: string): void {
  if (typeof document === 'undefined') return

  let div = document.getElementById(WATERMARK_CONTAINER_ID)
  if (!div) {
    div = document.createElement('div')
    div.id = WATERMARK_CONTAINER_ID
    document.body.appendChild(div)
  }

  const bgUrl = createWatermarkPattern(text)

  div.className = 'oa-watermark no-print'
  div.style.position = 'fixed'
  div.style.left = '0px'
  div.style.top = '0px'
  div.style.width = '100%'
  div.style.height = '100%'
  div.style.pointerEvents = 'none'
  div.style.zIndex = 'var(--z-watermark, 9000)'
  div.style.overflow = 'hidden'
  div.style.background = bgUrl ? `url(${bgUrl}) left top repeat` : ''
}

/** 设置防篡改观察器（当外部脚本误删或修改水印节点时自动恢复） */
function setupAntiTamperObserver(): void {
  if (typeof MutationObserver === 'undefined' || !document.body) return
  if (mutationObserver) return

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

  mutationObserver.observe(document.body, {
    childList: true,
    subtree: false
  })
}

/**
 * 挂载单例水印（幂等）：
 * 1. 文本仅取用户名，不拼时间戳，避免陈旧闭包与界面混乱（LI-006）
 * 2. 匿名或空文本自动静默卸载，不抛异常（LI-008）
 * 3. 采用 addEventListener('resize') 代替粗暴覆写 window.onresize（LI-006）
 * 4. 层级绑定 var(--z-watermark, 9000) 且 pointer-events: none（LI-007）
 */
export function mountWatermark(text: string | null | undefined): void {
  const trimmedText = text ? text.trim() : ''
  if (!trimmedText) {
    unmountWatermark()
    return
  }

  // 若文本未变更且 DOM 完好，幂等跳过
  if (currentWatermarkText === trimmedText && document.getElementById(WATERMARK_CONTAINER_ID)) {
    return
  }

  currentWatermarkText = trimmedText
  renderWatermarkDom(trimmedText)
  setupAntiTamperObserver()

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

  if (mutationObserver) {
    mutationObserver.disconnect()
    mutationObserver = null
  }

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
