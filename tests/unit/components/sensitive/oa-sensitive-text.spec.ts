import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import OaSensitiveText, {
  maskSensitiveValue,
  type SensitiveFieldType
} from '@/components/sensitive/OaSensitiveText.vue'

describe('敏感隐私字段只读脱敏组件 OaSensitiveText (oa-sensitive-text.spec.ts)', () => {
  describe('maskSensitiveValue 纯函数掩码规则', () => {
    it('idCard：18 位与 15 位身份证号保留前 6 后 4，短串安全遮蔽', () => {
      expect(maskSensitiveValue('430102199001011234', 'idCard')).toBe('430102********1234')
      expect(maskSensitiveValue('430102900101123', 'idCard')).toBe('430102*****1123')
      expect(maskSensitiveValue('12345678', 'idCard')).toBe('123*5678')
      expect(maskSensitiveValue('123', 'idCard')).toBe('***')
    })

    it('bankCard：常规卡号保留前 4 后 4 并兼容空格分隔', () => {
      expect(maskSensitiveValue('6222021001123456789', 'bankCard')).toBe('6222***********6789')
      expect(maskSensitiveValue('6222 0210 0112 3456', 'bankCard')).toBe('6222********3456')
      expect(maskSensitiveValue('12345678', 'bankCard')).toBe('12****78')
      expect(maskSensitiveValue('123', 'bankCard')).toBe('***')
    })

    it('phone：11 位手机号保留前 3 后 4，固话与短号安全遮蔽', () => {
      expect(maskSensitiveValue('13812345678', 'phone')).toBe('138****5678')
      expect(maskSensitiveValue('0791-88123456', 'phone')).toBe('079******3456')
      expect(maskSensitiveValue('8812345', 'phone')).toBe('88***45')
      expect(maskSensitiveValue('123', 'phone')).toBe('***')
    })

    it('salary：统一固定四星掩码不泄露位数与量级（含数字 0）', () => {
      expect(maskSensitiveValue(12000, 'salary')).toBe('****')
      expect(maskSensitiveValue(0, 'salary')).toBe('****')
      expect(maskSensitiveValue('8000-12000', 'salary')).toBe('****')
    })

    it('空值守卫：null / undefined / 空串 / 纯空白返回空串', () => {
      const types: SensitiveFieldType[] = ['idCard', 'bankCard', 'phone', 'salary']
      for (const t of types) {
        expect(maskSensitiveValue(null, t)).toBe('')
        expect(maskSensitiveValue(undefined, t)).toBe('')
        expect(maskSensitiveValue('', t)).toBe('')
        expect(maskSensitiveValue('   ', t)).toBe('')
      }
    })
  })

  describe('组件渲染、无障碍显隐与自动复位', () => {
    it('默认渲染脱敏态，提供无障碍按钮按需切换显隐且零修改源数据', async () => {
      const source = { mobile: '13812345678' }
      const wrapper = mount(OaSensitiveText, {
        props: {
          value: source.mobile,
          type: 'phone'
        }
      })

      expect(wrapper.find('.oa-sensitive-value').text()).toBe('138****5678')
      const btn = wrapper.find('button.oa-sensitive-toggle')
      expect(btn.exists()).toBe(true)
      expect(btn.attributes('type')).toBe('button')
      expect(btn.attributes('aria-pressed')).toBe('false')
      expect(btn.attributes('aria-label')).toBe('显示联系电话')

      // 点击展开明文
      await btn.trigger('click')
      expect(wrapper.find('.oa-sensitive-value').text()).toBe('13812345678')
      expect(btn.attributes('aria-pressed')).toBe('true')
      expect(btn.attributes('aria-label')).toBe('隐藏联系电话')
      expect(source.mobile).toBe('13812345678')

      // 再次点击恢复脱敏态
      await btn.trigger('click')
      expect(wrapper.find('.oa-sensitive-value').text()).toBe('138****5678')
      expect(btn.attributes('aria-pressed')).toBe('false')
    })

    it('点击显隐按钮阻止事件冒泡，不误触发父级表格行点击', async () => {
      const parentClick = vi.fn()
      const wrapper = mount({
        components: { OaSensitiveText },
        template:
          '<div class="row" @click="onRowClick"><OaSensitiveText type="phone" value="13900001111" /></div>',
        setup() {
          return { onRowClick: parentClick }
        }
      })

      await wrapper.find('button.oa-sensitive-toggle').trigger('click')
      expect(parentClick).not.toHaveBeenCalled()
      expect(wrapper.find('.oa-sensitive-value').text()).toBe('13900001111')
    })

    it('空串/null 显示占位破折号且隐藏切换按钮；数字 0 保留为有效薪资并支持单位后缀', async () => {
      const emptyWrapper = mount(OaSensitiveText, {
        props: { value: '', type: 'bankCard' }
      })
      expect(emptyWrapper.find('.oa-sensitive-value').text()).toBe('—')
      expect(emptyWrapper.find('button.oa-sensitive-toggle').exists()).toBe(false)

      const zeroSalaryWrapper = mount(OaSensitiveText, {
        props: { value: 0, type: 'salary', unit: '元' }
      })
      expect(zeroSalaryWrapper.find('.oa-sensitive-value').text()).toBe('**** 元')
      await zeroSalaryWrapper.find('button.oa-sensitive-toggle').trigger('click')
      expect(zeroSalaryWrapper.find('.oa-sensitive-value').text()).toBe('0 元')
    })

    it('源值变更或路由切换时自动复位为掩码态', async () => {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [
          { path: '/a', component: { template: '<div />' } },
          { path: '/b', component: { template: '<div />' } }
        ]
      })
      await router.push('/a')
      await router.isReady()

      const wrapper = mount(OaSensitiveText, {
        props: { value: '430102199001011234', type: 'idCard' },
        global: { plugins: [router] }
      })

      // 展开明文
      await wrapper.find('button.oa-sensitive-toggle').trigger('click')
      expect(wrapper.find('.oa-sensitive-value').text()).toBe('430102199001011234')

      // 1. 源值变更自动复位
      await wrapper.setProps({ value: '430102199502025678' })
      expect(wrapper.find('.oa-sensitive-value').text()).toBe('430102********5678')
      expect(wrapper.find('button.oa-sensitive-toggle').attributes('aria-pressed')).toBe('false')

      // 再次展开明文，然后触发路由切换
      await wrapper.find('button.oa-sensitive-toggle').trigger('click')
      expect(wrapper.find('.oa-sensitive-value').text()).toBe('430102199502025678')

      await router.push('/b')
      await flushPromises()
      expect(wrapper.find('.oa-sensitive-value').text()).toBe('430102********5678')
      expect(wrapper.find('button.oa-sensitive-toggle').attributes('aria-pressed')).toBe('false')

      wrapper.unmount()
    })
  })
})
