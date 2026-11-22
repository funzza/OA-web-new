import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OaCheckCardGroup from '@/components/form/OaCheckCardGroup.vue'
import { resolveSealShape, type CheckCardOption } from '@/components/form/sealShape'

describe('印章 / 选项多选卡片组 (OaCheckCardGroup.vue)', () => {
  const sealOptions: CheckCardOption[] = [
    { value: '1', label: '公司公章', description: '行政部保管' },
    { value: 2, label: '财务专用章', description: '财务部保管' },
    { value: '3', label: '发票专用章', description: '财务部保管' }
  ]

  it('resolveSealShape 按印章名称关键词准确映射圆章 / 方章 / 椭圆章', () => {
    expect(resolveSealShape('公司公章')).toBe('round')
    expect(resolveSealShape('合同专用章')).toBe('round')
    expect(resolveSealShape('财务专用章')).toBe('square')
    expect(resolveSealShape('法定代表人章')).toBe('square')
    expect(resolveSealShape('发票专用章')).toBe('oval')
    expect(resolveSealShape('任意名称', 'square')).toBe('square')
  })

  it('支持 (string | number)[] 跨类型选中回显与点击多选/反选', async () => {
    const wrapper = mount(OaCheckCardGroup, {
      props: {
        modelValue: ['2'], // 字符串 '2' 匹配选项数字 2
        options: sealOptions
      }
    })

    const cards = wrapper.findAll('button.oa-check-card')
    expect(cards).toHaveLength(3)
    expect(cards[0].attributes('aria-pressed')).toBe('false')
    expect(cards[1].attributes('aria-pressed')).toBe('true')
    expect(cards[1].classes()).toContain('is-selected')

    // 点击第 1 项：追加 '1'
    await cards[0].trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['2', '1']])
    expect(wrapper.emitted('change')?.[0]).toEqual([['2', '1']])

    // 点击已选第 2 项：取消选中
    await cards[1].trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[1]).toEqual([[]])
  })

  it('options 为空时展示防御性空态提示，防止字典空返回出现空白区域', () => {
    const wrapper = mount(OaCheckCardGroup, {
      props: {
        modelValue: [],
        options: [],
        emptyText: '字典 sealDesc 未返回可选公章，请联系管理员'
      }
    })

    expect(wrapper.find('.oa-check-cards-empty').exists()).toBe(true)
    expect(wrapper.text()).toContain('字典 sealDesc 未返回可选公章，请联系管理员')
  })

  it('readonly 只读态展示已选印章胶囊，空选时回退 —；disabled 态禁止点击', async () => {
    const roWrapper = mount(OaCheckCardGroup, {
      props: {
        modelValue: ['1', 2],
        options: sealOptions,
        readonly: true
      }
    })
    expect(roWrapper.findAll('.readonly-chip')).toHaveLength(2)
    expect(roWrapper.text()).toContain('公司公章')
    expect(roWrapper.text()).toContain('财务专用章')

    const roEmpty = mount(OaCheckCardGroup, {
      props: { modelValue: [], options: sealOptions, readonly: true }
    })
    expect(roEmpty.find('.readonly-empty').text()).toBe('—')

    const disabledWrapper = mount(OaCheckCardGroup, {
      props: { modelValue: [], options: sealOptions, disabled: true }
    })
    await disabledWrapper.findAll('button.oa-check-card')[0].trigger('click')
    expect(disabledWrapper.emitted('update:modelValue')).toBeUndefined()
  })
})
