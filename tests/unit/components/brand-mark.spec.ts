import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BrandMark from '@/components/BrandMark.vue'

describe('BrandMark 企业真实红标与尺寸适配 (brand-mark.spec.ts · D29 3A)', () => {
  it('无 logoUrl 时回退渲染裁切真实红标资产入瓷白托盘，彻底淘汰斜体文字 HF', () => {
    const wrapper = mount(BrandMark)

    expect(wrapper.find('.brand-letter').exists()).toBe(false)
    expect(wrapper.find('.brand-logo-img').exists()).toBe(false)
    expect(wrapper.find('.brand-default-plate').exists()).toBe(true)

    const defaultImg = wrapper.find('.brand-default-mark')
    expect(defaultImg.exists()).toBe(true)
    expect(defaultImg.attributes('src')).toBeTruthy()
    expect(wrapper.find('.brand-mark').classes()).toContain('brand-mark--md')

    wrapper.unmount()
  })

  it('支持 sm / md / lg 三档尺寸类名', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const wrapper = mount(BrandMark, { props: { size } })
      expect(wrapper.find('.brand-mark').classes()).toContain(`brand-mark--${size}`)
      wrapper.unmount()
    }
  })

  it('传入有效 logoUrl 时渲染企业动态图；加载报错自动回退红标托盘，切换新地址后自动复位重试', async () => {
    const wrapper = mount(BrandMark, {
      props: { logoUrl: 'blob:ent-logo-1', size: 'lg' }
    })

    const img = wrapper.find('.brand-logo-img')
    expect(img.exists()).toBe(true)
    expect(img.attributes('src')).toBe('blob:ent-logo-1')
    expect(wrapper.find('.brand-default-plate').exists()).toBe(false)

    // 动态图加载失败 → 回退真实红标托盘
    await img.trigger('error')
    expect(wrapper.find('.brand-logo-img').exists()).toBe(false)
    expect(wrapper.find('.brand-default-plate').exists()).toBe(true)
    expect(wrapper.find('.brand-default-mark').exists()).toBe(true)

    // 切换新 logoUrl → 复位失败状态并渲染新图
    await wrapper.setProps({ logoUrl: 'blob:ent-logo-2' })
    const nextImg = wrapper.find('.brand-logo-img')
    expect(nextImg.exists()).toBe(true)
    expect(nextImg.attributes('src')).toBe('blob:ent-logo-2')
    expect(wrapper.find('.brand-default-plate').exists()).toBe(false)

    wrapper.unmount()
  })
})
