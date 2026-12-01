import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  getCurrentWatermarkText,
  getWatermarkStyleColor,
  mountWatermark,
  refreshWatermark,
  resolveViewportHeightUnit,
  unmountWatermark,
  WATERMARK_CELL_HEIGHT,
  WATERMARK_CELL_WIDTH,
  WATERMARK_CONTAINER_ID,
  WATERMARK_ROTATE_DEG
} from '@/core/watermark'
import { installCanvas2dContextMock, type Canvas2dMockHandle } from '../../helpers'

describe('单例幂等水印控制器验证 (watermark.spec.ts)', () => {
  let canvasEnv: Canvas2dMockHandle

  beforeEach(() => {
    unmountWatermark()
    document.documentElement.style.setProperty('--watermark-color', 'rgba(140, 152, 172, 0.045)')
    canvasEnv = installCanvas2dContextMock()
  })

  afterEach(() => {
    unmountWatermark()
    canvasEnv.restore()
    document.documentElement.style.removeProperty('--watermark-color')
  })

  it('mountWatermark 应当挂载指定文本的水印容器并配置正确的样式与类名', () => {
    mountWatermark('张三(研发部)')

    const container = document.getElementById(WATERMARK_CONTAINER_ID)
    expect(container).not.toBeNull()
    expect(getCurrentWatermarkText()).toBe('张三(研发部)')

    // 验证类名与关键安全样式
    expect(container?.className).toContain('oa-watermark')
    expect(container?.className).toContain('no-print')
    expect(container?.style.pointerEvents).toBe('none')
    expect(container?.style.position).toBe('fixed')
    expect(container?.style.zIndex).toContain('var(--z-watermark, 9000)')
  })

  it('幂等性：重复挂载相同文字不应重建 DOM 节点', () => {
    mountWatermark('李四')
    const firstNode = document.getElementById(WATERMARK_CONTAINER_ID)

    mountWatermark('李四')
    const secondNode = document.getElementById(WATERMARK_CONTAINER_ID)

    expect(firstNode).toBe(secondNode)
  })

  it('更新文本：传入新用户名应更新水印内容', () => {
    mountWatermark('用户A')
    expect(getCurrentWatermarkText()).toBe('用户A')

    mountWatermark('用户B')
    expect(getCurrentWatermarkText()).toBe('用户B')
  })

  it('空文本或匿名访问时应自动卸载且不报错（LI-008 容错）', () => {
    mountWatermark('王五')
    expect(document.getElementById(WATERMARK_CONTAINER_ID)).not.toBeNull()

    // 传入空文本
    mountWatermark('')
    expect(document.getElementById(WATERMARK_CONTAINER_ID)).toBeNull()
    expect(getCurrentWatermarkText()).toBeNull()

    // 传入 null / undefined 不应抛出 TypeError
    expect(() => mountWatermark(null)).not.toThrow()
    expect(() => mountWatermark(undefined)).not.toThrow()
  })

  it('unmountWatermark 彻底卸载节点并清理状态', () => {
    mountWatermark('测试人员')
    expect(document.getElementById(WATERMARK_CONTAINER_ID)).not.toBeNull()

    unmountWatermark()
    expect(document.getElementById(WATERMARK_CONTAINER_ID)).toBeNull()
    expect(getCurrentWatermarkText()).toBeNull()
  })

  it('Canvas 绘制颜色从 CSS 设计令牌动态读取，保持 .ts 零硬编码色值', () => {
    const color = getWatermarkStyleColor()
    expect(color).toBe('rgba(140, 152, 172, 0.045)')
  })

  it('防篡改：DOM 节点被外部误删时能自动恢复', async () => {
    mountWatermark('防篡改用户')
    const container = document.getElementById(WATERMARK_CONTAINER_ID)
    expect(container).not.toBeNull()

    // 模拟恶意或误操作删除水印 DOM
    container?.parentNode?.removeChild(container)
    expect(document.getElementById(WATERMARK_CONTAINER_ID)).toBeNull()

    // 等待 MutationObserver 微任务触发自愈
    await new Promise((resolve) => setTimeout(resolve, 20))

    const recovered = document.getElementById(WATERMARK_CONTAINER_ID)
    expect(recovered).not.toBeNull()
    expect(getCurrentWatermarkText()).toBe('防篡改用户')
  })
  describe('D23 / D28 方案 A：保留顶层防泄密追溯并大幅减噪（不低于 380×210 / -18deg）', () => {
    it('单元格尺寸不低于旧版 380×210（密度更低）且倾斜角为 -18deg，画布居中旋转绘制防裁切', () => {
      expect(WATERMARK_CELL_WIDTH).toBeGreaterThanOrEqual(380)
      expect(WATERMARK_CELL_HEIGHT).toBeGreaterThanOrEqual(210)
      expect(WATERMARK_ROTATE_DEG).toBe(-18)

      canvasEnv.rotateSpy.mockClear()
      canvasEnv.fillTextSpy.mockClear()
      mountWatermark('张三(工程部)')

      expect(canvasEnv.rotateSpy).toHaveBeenCalledWith((-18 * Math.PI) / 180)
      expect(canvasEnv.fillTextSpy).toHaveBeenCalledWith('张三(工程部)', 0, 0)
    })

    it('指定容器时水印挂在容器内（而非 body），位于容器首位且 sticky 贴住视口', () => {
      const area = document.createElement('div')
      area.innerHTML = '<main id="content">业务内容</main>'
      document.body.appendChild(area)

      mountWatermark('张三', { container: area, stickyTop: 'var(--topbar-height)' })

      const container = document.getElementById(WATERMARK_CONTAINER_ID)
      expect(container?.parentNode).toBe(area)
      expect(area.firstChild).toBe(container)
      expect(container?.style.position).toBe('sticky')
      expect(container?.style.top).toBe('var(--topbar-height)')
      expect(container?.style.pointerEvents).toBe('none')
      expect(container?.style.zIndex).toContain('var(--z-watermark, 9000)')
      // 侧栏、顶栏等 body 直属节点下不应有水印
      expect(Array.from(document.body.children)).not.toContain(container)

      area.remove()
    })

    it('不传容器时保持整屏 fixed 铺满并挂在 body（兼容旧行为）', () => {
      mountWatermark('李四')
      const container = document.getElementById(WATERMARK_CONTAINER_ID)
      expect(container?.parentNode).toBe(document.body)
      expect(container?.style.position).toBe('fixed')
    })

    it('从整屏切换到容器模式时只保留一个水印节点，不出现两层', () => {
      const area = document.createElement('div')
      document.body.appendChild(area)

      mountWatermark('王五')
      mountWatermark('王五', { container: area })

      expect(document.querySelectorAll(`#${WATERMARK_CONTAINER_ID}`)).toHaveLength(1)
      expect(document.getElementById(WATERMARK_CONTAINER_ID)?.parentNode).toBe(area)

      area.remove()
    })

    it('相同文字与相同容器重复挂载保持幂等，不重建节点', () => {
      const area = document.createElement('div')
      document.body.appendChild(area)

      mountWatermark('赵六', { container: area })
      const first = document.getElementById(WATERMARK_CONTAINER_ID)
      mountWatermark('赵六', { container: area })

      expect(document.getElementById(WATERMARK_CONTAINER_ID)).toBe(first)

      area.remove()
    })

    it('容器模式下节点被误删仍能自动恢复到容器内（防篡改不回退）', async () => {
      const area = document.createElement('div')
      document.body.appendChild(area)

      mountWatermark('钱七', { container: area })
      const container = document.getElementById(WATERMARK_CONTAINER_ID)
      expect(container).not.toBeNull()
      if (container) {
        area.removeChild(container)
      }
      expect(document.getElementById(WATERMARK_CONTAINER_ID)).toBeNull()

      await new Promise((resolve) => setTimeout(resolve, 20))

      const recovered = document.getElementById(WATERMARK_CONTAINER_ID)
      expect(recovered).not.toBeNull()
      expect(recovered?.parentNode).toBe(area)

      area.remove()
    })
  })

  describe('W3-Theme-Prep 360 低内核 100dvh 回退与换肤重绘', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
      delete document.documentElement.dataset.theme
    })

    it('支持 100dvh 时返回 100dvh，不支持（Chromium < 108 / 360 极速低内核）时安全回退 100vh', () => {
      vi.stubGlobal('CSS', { supports: vi.fn().mockReturnValue(true) })
      expect(resolveViewportHeightUnit()).toBe('100dvh')

      vi.stubGlobal('CSS', { supports: vi.fn().mockReturnValue(false) })
      expect(resolveViewportHeightUnit()).toBe('100vh')

      vi.stubGlobal('CSS', undefined)
      expect(resolveViewportHeightUnit()).toBe('100vh')
    })

    it('容器模式高度按探测结果拼装 calc(100vh - top) 或 calc(100dvh - top)', () => {
      const area = document.createElement('div')
      document.body.appendChild(area)

      vi.stubGlobal('CSS', { supports: vi.fn().mockReturnValue(false) })
      mountWatermark('兼容测试', { container: area, stickyTop: 'var(--topbar-height)' })
      const elFallback = document.getElementById(WATERMARK_CONTAINER_ID)
      expect(elFallback?.style.height).toBe('calc(100vh - var(--topbar-height))')
      expect(elFallback?.style.marginBottom).toBe('calc(-1 * calc(100vh - var(--topbar-height)))')

      unmountWatermark()
      vi.stubGlobal('CSS', { supports: vi.fn().mockReturnValue(true) })
      mountWatermark('现代测试', { container: area, stickyTop: 'var(--topbar-height)' })
      const elModern = document.getElementById(WATERMARK_CONTAINER_ID)
      expect(elModern?.style.height).toBe('calc(100dvh - var(--topbar-height))')

      area.remove()
    })

    it('refreshWatermark 与 html[data-theme] 变更均按最新 --watermark-color 重绘水印', async () => {
      const { fillStyles } = canvasEnv
      fillStyles.length = 0

      mountWatermark('换肤用户')
      expect(fillStyles).toEqual(['rgba(140, 152, 172, 0.045)'])

      // 显式调用 refreshWatermark 按新令牌重绘
      document.documentElement.style.setProperty('--watermark-color', 'rgba(200, 215, 240, 0.055)')
      refreshWatermark()
      expect(fillStyles[fillStyles.length - 1]).toBe('rgba(200, 215, 240, 0.055)')

      // 切换 html[data-theme] 自动触发 MutationObserver 重绘
      document.documentElement.style.setProperty('--watermark-color', 'rgba(180, 195, 220, 0.12)')
      document.documentElement.dataset.theme = 'dark'
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(fillStyles[fillStyles.length - 1]).toBe('rgba(180, 195, 220, 0.12)')

      // 卸载后切换主题不再触发重绘
      const countBeforeUnmount = fillStyles.length
      unmountWatermark()
      document.documentElement.dataset.theme = 'chengkong'
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(fillStyles.length).toBe(countBeforeUnmount)
    })
  })
})
