import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  getCurrentWatermarkText,
  getWatermarkStyleColor,
  mountWatermark,
  unmountWatermark,
  WATERMARK_CONTAINER_ID
} from '@/core/watermark'

describe('单例幂等水印控制器验证 (watermark.spec.ts)', () => {
  beforeEach(() => {
    unmountWatermark()
    document.documentElement.style.setProperty('--watermark-color', 'rgba(200, 200, 200, 0.15)')
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      rotate: vi.fn(),
      fillText: vi.fn()
    } as unknown as CanvasRenderingContext2D)
    HTMLCanvasElement.prototype.toDataURL = vi.fn().mockReturnValue('data:image/png;base64,mock')
  })

  afterEach(() => {
    unmountWatermark()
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
    expect(color).toBe('rgba(200, 200, 200, 0.15)')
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
})
