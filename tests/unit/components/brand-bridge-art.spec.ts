import { describe, it, expect, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import BrandBridgeArt from '@/components/brand/BrandBridgeArt.vue'

describe('矢量双塔斜拉桥光影插画组件 (BrandBridgeArt.vue)', () => {
  afterEach(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  })

  it('login 变体渲染完整天幕、星点、双塔斜拉索、桥面与匝道光轨', () => {
    const wrapper = mount(BrandBridgeArt, {
      props: { variant: 'login', idPrefix: 'lg' }
    })

    const svg = wrapper.find('svg.brand-bridge-art')
    expect(svg.exists()).toBe(true)
    expect(svg.classes()).toContain('is-login')
    expect(svg.attributes('viewBox')).toBe('0 100 1200 800')
    expect(wrapper.find('.a-stars').exists()).toBe(true)
    expect(wrapper.find('.a-road').exists()).toBe(true)
    expect(wrapper.findAll('.a-streak')).toHaveLength(5)
    expect(wrapper.find('linearGradient#sky-lg').exists()).toBe(true)
  })

  it('hero 变体省略天幕与前景匝道，保持透明底适配首页横幅', () => {
    const wrapper = mount(BrandBridgeArt, {
      props: { variant: 'hero', idPrefix: 'hr' }
    })

    const svg = wrapper.find('svg.brand-bridge-art')
    expect(svg.classes()).toContain('is-hero')
    expect(svg.attributes('viewBox')).toBe('0 0 1200 800')
    expect(wrapper.find('.a-stars').exists()).toBe(false)
    expect(wrapper.find('.a-road').exists()).toBe(false)
    expect(wrapper.findAll('.a-streak')).toHaveLength(3)
    expect(wrapper.find('radialGradient#glow-hr').exists()).toBe(true)
  })

  it('响应 document.visibilitychange，页面隐藏时暂停循环动画、恢复可见时继续', async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    const wrapper = mount(BrandBridgeArt)

    expect(wrapper.find('svg').classes()).not.toContain('is-paused')

    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('svg').classes()).toContain('is-paused')

    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('svg').classes()).not.toContain('is-paused')

    wrapper.unmount()
  })
})
