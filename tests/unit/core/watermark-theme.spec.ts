/**
 * T-0084 水印与双主题切换联动单测
 * 验证 settingStore.toggleTheme() / resetToDefault() 更新 html[data-theme] 后，
 * 水印控制器的 themeObserver 自动按最新 --watermark-color 重绘 Canvas 背景。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mountWatermark, unmountWatermark, WATERMARK_CONTAINER_ID } from '@/core/watermark'
import { DARK_THEME, DEFAULT_THEME, useSettingStore } from '@/stores/setting'
import { swStorage } from '@/core/storage'
import { installCanvas2dContextMock, type Canvas2dMockHandle } from '../../helpers'

const LIGHT_WATERMARK_COLOR = 'rgba(150, 160, 175, 0.1)'
const DARK_WATERMARK_COLOR = 'rgba(200, 215, 240, 0.08)'

async function waitForObserverFlush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 20))
}

describe('T-0084 水印随双主题切换自动重绘闭环', () => {
  let canvasEnv: Canvas2dMockHandle

  beforeEach(() => {
    unmountWatermark()
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
    setActivePinia(createPinia())
    canvasEnv = installCanvas2dContextMock()

    const originalGetComputedStyle = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((elt, pseudo) => {
      const base = originalGetComputedStyle(elt, pseudo)
      if (elt !== document.documentElement) return base
      const watermarkColor =
        document.documentElement.dataset.theme === DARK_THEME
          ? DARK_WATERMARK_COLOR
          : LIGHT_WATERMARK_COLOR
      return new Proxy(base, {
        get(target, prop, receiver) {
          if (prop === 'getPropertyValue') {
            return (name: string) =>
              name === '--watermark-color' ? watermarkColor : target.getPropertyValue(name)
          }
          const value = Reflect.get(target, prop, receiver)
          return typeof value === 'function' ? value.bind(target) : value
        }
      })
    })
  })

  afterEach(() => {
    unmountWatermark()
    vi.restoreAllMocks()
    canvasEnv.restore()
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
  })

  it('settingStore.toggleTheme() 切换澄空浅色 ↔ 星夜深色时自动触发水印按最新令牌重绘', async () => {
    const settingStore = useSettingStore()
    canvasEnv.fillStyles.length = 0

    mountWatermark('张三(工程部)')
    expect(document.getElementById(WATERMARK_CONTAINER_ID)).not.toBeNull()
    expect(canvasEnv.fillStyles).toEqual([LIGHT_WATERMARK_COLOR])

    // 切至星夜深色：MutationObserver 捕获 html[data-theme] 变更并重绘
    expect(settingStore.toggleTheme()).toBe(DARK_THEME)
    await waitForObserverFlush()
    expect(canvasEnv.fillStyles[canvasEnv.fillStyles.length - 1]).toBe(DARK_WATERMARK_COLOR)

    // 切回澄空浅色：自动恢复浅色水印令牌
    expect(settingStore.toggleTheme()).toBe(DEFAULT_THEME)
    await waitForObserverFlush()
    expect(canvasEnv.fillStyles[canvasEnv.fillStyles.length - 1]).toBe(LIGHT_WATERMARK_COLOR)
  })

  it('resetToDefault() 归位主题时同步触发水印恢复浅色，卸载后不再响应主题切换', async () => {
    const settingStore = useSettingStore()
    settingStore.setTheme(DARK_THEME)
    canvasEnv.fillStyles.length = 0

    mountWatermark('李四(财务部)')
    expect(canvasEnv.fillStyles).toEqual([DARK_WATERMARK_COLOR])

    settingStore.resetToDefault()
    await waitForObserverFlush()
    expect(canvasEnv.fillStyles[canvasEnv.fillStyles.length - 1]).toBe(LIGHT_WATERMARK_COLOR)

    const countBeforeUnmount = canvasEnv.fillStyles.length
    unmountWatermark()
    settingStore.toggleTheme()
    await waitForObserverFlush()
    expect(canvasEnv.fillStyles.length).toBe(countBeforeUnmount)
  })
})
