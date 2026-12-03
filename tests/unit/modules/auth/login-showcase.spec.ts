import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { swStorage } from '@/core/storage'
import LoginPhotoShowcase from '@/modules/auth/components/LoginPhotoShowcase.vue'
import {
  LOGIN_CAROUSEL_FADE_MS,
  LOGIN_CAROUSEL_INTERVAL_MS,
  LOGIN_SHOWCASE_SCENES,
  LOGIN_SHOWCASE_SEEN_KEY,
  resolveInitialShowcaseIndex
} from '@/modules/auth/composables/loginShowcase'
import { installMatchMediaMock, type MatchMediaMockHandle } from '../../../helpers'

const BrandBridgeArtStub = {
  name: 'BrandBridgeArt',
  props: ['variant', 'idPrefix'],
  template: '<svg class="bridge-fallback-stub" :data-variant="variant"></svg>'
}

describe('登录页全屏实景画廊轮播与资产注册表 (login-showcase.spec.ts)', () => {
  const origVisibilityDesc = Object.getOwnPropertyDescriptor(document, 'visibilityState')
  const mountedWrappers: VueWrapper[] = []
  let matchMediaMock: MatchMediaMockHandle | null = null

  function setDocumentVisibility(state: DocumentVisibilityState): void {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: state
    })
  }

  function restoreDocumentVisibility(): void {
    if (origVisibilityDesc) {
      Object.defineProperty(document, 'visibilityState', origVisibilityDesc)
    } else {
      Reflect.deleteProperty(document, 'visibilityState')
    }
  }

  function mountShowcase(): VueWrapper {
    const wrapper = mount(LoginPhotoShowcase, {
      global: {
        stubs: {
          BrandBridgeArt: BrandBridgeArtStub
        }
      }
    })
    mountedWrappers.push(wrapper)
    return wrapper
  }

  beforeEach(() => {
    swStorage.clearOwnPrefix()
    restoreDocumentVisibility()
  })

  afterEach(() => {
    while (mountedWrappers.length > 0) {
      mountedWrappers.pop()?.unmount()
    }
    matchMediaMock?.restore()
    matchMediaMock = null
    restoreDocumentVisibility()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('5 帧实景资产注册表：顺序、避瑕裁切、缩放、铭牌、LQIP 与初始索引策略全部精确对齐', () => {
    expect(LOGIN_CAROUSEL_INTERVAL_MS).toBe(8000)
    expect(LOGIN_CAROUSEL_FADE_MS).toBe(1200)
    expect(LOGIN_SHOWCASE_SCENES).toHaveLength(5)
    expect(LOGIN_SHOWCASE_SCENES.map((scene) => scene.id)).toEqual([
      'dongpo',
      's422',
      'yagen',
      's305',
      'qingtongxia'
    ])

    expect(LOGIN_SHOWCASE_SCENES[0]).toMatchObject({
      id: 'dongpo',
      objectPosition: '50% 50%',
      baseScale: 1,
      targetScale: 1.035,
      caption: { title: '工业大道（东坡区南段）新建工程', subtitle: '工程实景' }
    })
    expect(LOGIN_SHOWCASE_SCENES[1]).toMatchObject({
      id: 's422',
      objectPosition: '50% 50%',
      baseScale: 1,
      targetScale: 1.035,
      caption: { title: 'S422 贵溪公路改建工程', subtitle: '工程实景' }
    })
    expect(LOGIN_SHOWCASE_SCENES[2]).toMatchObject({
      id: 'yagen',
      objectPosition: '100% 15%',
      baseScale: 1.1,
      targetScale: 1.135,
      caption: { title: '内蒙牙根林间公路工程', subtitle: '工程实景' }
    })
    expect(LOGIN_SHOWCASE_SCENES[3]).toMatchObject({
      id: 's305',
      objectPosition: '50% 65%',
      baseScale: 1,
      targetScale: 1.035,
      caption: { title: '省道305线黑城至海原公路', subtitle: '工程实景' }
    })
    expect(LOGIN_SHOWCASE_SCENES[4]).toMatchObject({
      id: 'qingtongxia',
      objectPosition: '50% 50%',
      baseScale: 1,
      targetScale: 1.035,
      caption: { title: '青铜峡至银川正源街快速通道', subtitle: '工程实景' }
    })

    for (const scene of LOGIN_SHOWCASE_SCENES) {
      expect(scene.src).toBeTruthy()
      expect(scene.lqip).toMatch(/^data:image\/webp;base64,/)
    }

    expect(swStorage.get<string>(LOGIN_SHOWCASE_SEEN_KEY)).toBeNull()
    expect(resolveInitialShowcaseIndex()).toBe(0)
    expect(swStorage.get<string>(LOGIN_SHOWCASE_SEEN_KEY)).toBe('1')
    expect(resolveInitialShowcaseIndex()).toBe(0)
  })

  it('全屏舞台初始渲染首帧 dongpo、5 层 Scrim、眉标标语铭牌点阵，且加载完成淡入、失败回退矢量桥', async () => {
    const wrapper = mountShowcase()

    expect(wrapper.findAll('.showcase-slide')).toHaveLength(1)
    const photo = wrapper.find('.showcase-photo')
    expect(photo.exists()).toBe(true)
    expect(photo.attributes('src')).toBe(LOGIN_SHOWCASE_SCENES[0].src)
    expect(photo.attributes('alt')).toBe(LOGIN_SHOWCASE_SCENES[0].alt)
    expect(photo.attributes('fetchpriority')).toBe('high')
    expect(photo.attributes('style')).toContain('object-position: 50% 50%')

    expect(wrapper.findAll('.showcase-scrim-layer')).toHaveLength(5)
    expect(wrapper.find('.showcase-top-eyebrow').text()).toBe(
      'HONGFA ROAD & BRIDGE · OFFICE AUTOMATION'
    )

    const slogan = wrapper.find('.brand-slogan')
    expect(slogan.attributes('aria-label')).toBe('取精用宏，踔厉奋发')
    expect(slogan.findAll('span').map((node) => node.text())).toEqual(['取精用宏', '踔厉奋发'])
    expect(wrapper.find('.slogan-accent-bar').exists()).toBe(true)
    expect(wrapper.findAll('.slogan-subcopy span').map((node) => node.text())).toEqual([
      '匠心筑就精品路桥工程',
      '数智赋能高效协同办公'
    ])

    expect(wrapper.find('.caption-title').text()).toBe('工业大道（东坡区南段）新建工程')
    expect(wrapper.find('.caption-subtitle').text()).toBe('工程实景')

    const dots = wrapper.findAll('.showcase-dot')
    expect(dots).toHaveLength(5)
    expect(dots[0].attributes('data-scene-id')).toBe('dongpo')
    expect(dots[0].classes()).toContain('is-active')
    expect(dots[0].attributes('aria-selected')).toBe('true')
    expect(dots[1].classes()).not.toContain('is-active')

    await photo.trigger('load')
    expect(wrapper.find('.showcase-photo.is-loaded').exists()).toBe(true)
    expect(wrapper.find('.showcase-lqip.is-hidden').exists()).toBe(true)

    await photo.trigger('error')
    expect(wrapper.find('.bridge-fallback-stub').exists()).toBe(true)
    expect(wrapper.find('.bridge-fallback-stub').attributes('data-variant')).toBe('login')
  })

  it('8000ms 自动轮播、1200ms 交叉淡化卸载 outgoing，点击第 5 枚圆点立即切换并重置计时', async () => {
    vi.useFakeTimers()
    matchMediaMock = installMatchMediaMock(false)
    const wrapper = mountShowcase()

    expect(wrapper.find('.caption-title').text()).toBe('工业大道（东坡区南段）新建工程')

    // 推进 8000ms：切至第 2 帧 s422，同时保留 outgoing 帧 dongpo
    await vi.advanceTimersByTimeAsync(8000)
    await nextTick()

    expect(wrapper.find('.caption-title').text()).toBe('S422 贵溪公路改建工程')
    expect(wrapper.find('.showcase-dot[data-scene-id="s422"]').classes()).toContain('is-active')
    expect(wrapper.findAll('.showcase-slide')).toHaveLength(2)
    expect(wrapper.find('.showcase-slide--outgoing .showcase-photo').attributes('src')).toBe(
      LOGIN_SHOWCASE_SCENES[0].src
    )
    expect(wrapper.find('.showcase-slide--active .showcase-photo').attributes('src')).toBe(
      LOGIN_SHOWCASE_SCENES[1].src
    )
    expect(wrapper.find('.showcase-slide--active').classes()).toContain('is-entering')

    // 再推进 1200ms：淡化结束卸载 outgoing，仅留 1 帧
    await vi.advanceTimersByTimeAsync(1200)
    await nextTick()

    expect(wrapper.findAll('.showcase-slide')).toHaveLength(1)
    expect(wrapper.find('.showcase-slide--outgoing').exists()).toBe(false)
    expect(wrapper.find('.showcase-slide--active .showcase-photo').attributes('src')).toBe(
      LOGIN_SHOWCASE_SCENES[1].src
    )

    // 点击第 5 枚圆点立即切至 qingtongxia 并重置 8000ms 计时
    await wrapper.find('.showcase-dot[data-scene-id="qingtongxia"]').trigger('click')
    await nextTick()

    expect(wrapper.find('.caption-title').text()).toBe('青铜峡至银川正源街快速通道')
    expect(wrapper.find('.showcase-dot[data-scene-id="qingtongxia"]').classes()).toContain(
      'is-active'
    )

    // 推进 4000ms 仍停留在 qingtongxia
    await vi.advanceTimersByTimeAsync(4000)
    await nextTick()
    expect(wrapper.find('.caption-title').text()).toBe('青铜峡至银川正源街快速通道')
    expect(wrapper.findAll('.showcase-slide')).toHaveLength(1)

    // 再推进 4000ms 自动循环回首帧 dongpo
    await vi.advanceTimersByTimeAsync(4000)
    await nextTick()
    expect(wrapper.find('.caption-title').text()).toBe('工业大道（东坡区南段）新建工程')
    expect(wrapper.find('.showcase-dot[data-scene-id="dongpo"]').classes()).toContain('is-active')
  })

  it('visibilitychange 后台隐藏暂停自动轮播，恢复可见后按 8000ms 正常续播', async () => {
    vi.useFakeTimers()
    matchMediaMock = installMatchMediaMock(false)
    const wrapper = mountShowcase()

    setDocumentVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))

    await vi.advanceTimersByTimeAsync(16000)
    await nextTick()
    expect(wrapper.find('.caption-title').text()).toBe('工业大道（东坡区南段）新建工程')
    expect(wrapper.find('.showcase-dot[data-scene-id="dongpo"]').classes()).toContain('is-active')

    setDocumentVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))

    await vi.advanceTimersByTimeAsync(8000)
    await nextTick()
    expect(wrapper.find('.caption-title').text()).toBe('S422 贵溪公路改建工程')
    expect(wrapper.find('.showcase-dot[data-scene-id="s422"]').classes()).toContain('is-active')
  })

  it('prefers-reduced-motion: reduce 保持静帧不自动轮播，且保留无淡化圆点手切', async () => {
    vi.useFakeTimers()
    matchMediaMock = installMatchMediaMock(true)
    const wrapper = mountShowcase()
    await nextTick()

    expect(wrapper.find('.showcase-slide.is-reduced-motion').exists()).toBe(true)

    await vi.advanceTimersByTimeAsync(16000)
    await nextTick()
    expect(wrapper.find('.caption-title').text()).toBe('工业大道（东坡区南段）新建工程')
    expect(wrapper.find('.showcase-dot[data-scene-id="dongpo"]').classes()).toContain('is-active')

    await wrapper.find('.showcase-dot[data-scene-id="yagen"]').trigger('click')
    await nextTick()

    expect(wrapper.find('.caption-title').text()).toBe('内蒙牙根林间公路工程')
    expect(wrapper.find('.showcase-dot[data-scene-id="yagen"]').classes()).toContain('is-active')
    expect(wrapper.findAll('.showcase-slide')).toHaveLength(1)
    expect(wrapper.find('.showcase-slide--outgoing').exists()).toBe(false)
    expect(wrapper.find('.showcase-slide--active.is-entering').exists()).toBe(false)
  })

  it('组件卸载时彻底清理定时器与 visibilitychange 监听，卸载后推进定时器不报错', async () => {
    vi.useFakeTimers()
    matchMediaMock = installMatchMediaMock(false)
    const removeEventSpy = vi.spyOn(document, 'removeEventListener')
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')

    const wrapper = mountShowcase()
    // 推进至切帧态，确保 advanceTimer 与 fadeTimer 同时处于活动态
    await vi.advanceTimersByTimeAsync(8000)
    await nextTick()

    removeEventSpy.mockClear()
    clearTimeoutSpy.mockClear()

    wrapper.unmount()

    expect(removeEventSpy).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    expect(clearTimeoutSpy).toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)

    await vi.advanceTimersByTimeAsync(20000)
    expect(vi.getTimerCount()).toBe(0)
  })
})
