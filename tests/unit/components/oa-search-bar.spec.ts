import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import ElementPlus from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'

describe('标准列表筛选栏 OaSearchBar 验证 (oa-search-bar.spec.ts)', () => {
  it('默认模式向后兼容：直接展示查询/重置与 #extra 操作按钮，不显示折叠开关', async () => {
    const wrapper = mount(OaSearchBar, {
      slots: {
        default: () => h('input', { class: 'keyword-input' }),
        extra: () => h('button', { class: 'export-btn' }, '导出')
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.search-actions .export-btn').exists()).toBe(true)
    expect(wrapper.find('.collapse-toggle-btn').exists()).toBe(false)
    expect(wrapper.find('.search-collapsible').exists()).toBe(false)

    await wrapper.find('.action-btn.el-button--primary').trigger('click')
    expect(wrapper.emitted('search')?.length).toBe(1)

    await wrapper.find('.reset-btn').trigger('click')
    expect(wrapper.emitted('reset')?.length).toBe(1)

    await wrapper.find('.oa-search-bar').trigger('keyup', { key: 'Enter' })
    expect(wrapper.emitted('search')?.length).toBe(2)
  })

  it('collapsible=true 且使用 #extra 时默认收起折叠区，点击「展开筛选 / 收起」切换展示', async () => {
    const wrapper = mount(OaSearchBar, {
      props: {
        collapsible: true
      },
      slots: {
        default: () => h('div', { class: 'primary-filter' }, '关键词'),
        extra: () => h('div', { class: 'extra-filter' }, '状态筛选')
      },
      global: { plugins: [ElementPlus] }
    })

    const toggleBtn = wrapper.find('.collapse-toggle-btn')
    expect(toggleBtn.exists()).toBe(true)
    expect(toggleBtn.text()).toContain('展开筛选')
    expect(wrapper.find('.extra-filter').exists()).toBe(false)

    await toggleBtn.trigger('click')
    expect(toggleBtn.text()).toContain('收起')
    expect(wrapper.find('.search-collapsible .extra-filter').exists()).toBe(true)
    expect(wrapper.emitted('toggle-expand')?.[0]).toEqual([true])

    await toggleBtn.trigger('click')
    expect(toggleBtn.text()).toContain('展开筛选')
    expect(wrapper.find('.extra-filter').exists()).toBe(false)
    expect(wrapper.emitted('toggle-expand')?.[1]).toEqual([false])
  })

  it('collapsible=true 且同时传入 #advanced 与 #extra 时：#extra 留在操作区、#advanced 受控折叠', async () => {
    const wrapper = mount(OaSearchBar, {
      props: {
        collapsible: true,
        defaultExpanded: true
      },
      slots: {
        default: () => h('div', { class: 'primary-filter' }, '名称'),
        advanced: () => h('div', { class: 'advanced-filter' }, '时间区间'),
        extra: () => h('button', { class: 'add-btn' }, '新增')
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.search-actions .add-btn').exists()).toBe(true)
    expect(wrapper.find('.search-collapsible .advanced-filter').exists()).toBe(true)
    expect(wrapper.find('.collapse-toggle-btn').text()).toContain('收起')

    await wrapper.find('.collapse-toggle-btn').trigger('click')
    expect(wrapper.find('.advanced-filter').exists()).toBe(false)
    expect(wrapper.find('.search-actions .add-btn').exists()).toBe(true)
  })

  it('collapsible=true 且仅传默认插槽时，通过 is-collapsed 类控制超出首行折叠', async () => {
    const wrapper = mount(OaSearchBar, {
      props: {
        collapsible: true
      },
      slots: {
        default: () => [
          h('div', { class: 'filter-a' }, '条件A'),
          h('div', { class: 'filter-b' }, '条件B')
        ]
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.search-fields').classes()).toContain('is-collapsed')
    await wrapper.find('.collapse-toggle-btn').trigger('click')
    expect(wrapper.find('.search-fields').classes()).not.toContain('is-collapsed')
  })
})
