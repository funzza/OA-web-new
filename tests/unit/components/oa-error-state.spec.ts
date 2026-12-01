import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import OaErrorState, {
  type OaOpenFeedbackEventDetail
} from '@/components/error-state/OaErrorState.vue'

describe('通用错误与缺参引导态组件 OaErrorState 验证 (oa-error-state.spec.ts)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('默认 error 变体展示加载失败标题、说明、线性 SVG、重试与一键报错按钮', async () => {
    const wrapper = mount(OaErrorState, {
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.oa-error-state.is-error').exists()).toBe(true)
    expect(wrapper.find('.error-title').text()).toBe('数据加载失败')
    expect(wrapper.find('.error-description').text()).toContain('服务暂时开小差')
    expect(wrapper.find('.error-illustration svg').attributes('stroke')).toBe('currentColor')
    expect(wrapper.find('.retry-btn').exists()).toBe(true)
    expect(wrapper.find('.feedback-btn').exists()).toBe(true)
    expect(wrapper.find('.back-btn').exists()).toBe(false)

    await wrapper.find('.retry-btn').trigger('click')
    expect(wrapper.emitted('retry')?.length).toBe(1)
  })

  it('missing-param 变体展示缺参引导文案与返回按钮，点击返回派发 back 事件', async () => {
    const wrapper = mount(OaErrorState, {
      props: {
        variant: 'missing-param',
        backText: '返回项目列表'
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.oa-error-state.is-missing-param').exists()).toBe(true)
    expect(wrapper.find('.error-title').text()).toBe('缺少单据参数')
    expect(wrapper.find('.error-description').text()).toContain('缺少必要的业务参数')
    expect(wrapper.find('.retry-btn').exists()).toBe(false)
    expect(wrapper.find('.feedback-btn').exists()).toBe(false)

    const backBtn = wrapper.find('.back-btn')
    expect(backBtn.exists()).toBe(true)
    expect(backBtn.text()).toContain('返回项目列表')
    await backBtn.trigger('click')
    expect(wrapper.emitted('back')?.length).toBe(1)
  })

  it('点击一键报错/反馈派发跨层 oa:open-feedback 自定义事件并附带脱敏 contextHint', async () => {
    const receivedDetails: OaOpenFeedbackEventDetail[] = []
    const listener = (event: Event) => {
      const customEvent = event as CustomEvent<OaOpenFeedbackEventDetail>
      receivedDetails.push(customEvent.detail)
    }
    window.addEventListener('oa:open-feedback', listener)

    try {
      const wrapper = mount(OaErrorState, {
        props: {
          variant: 'error',
          title: '台账加载异常',
          description: '当前列表接口返回异常',
          contextHint: '付款台账查询失败(code=-1)'
        },
        global: { plugins: [ElementPlus] }
      })

      await wrapper.find('.feedback-btn').trigger('click')

      expect(receivedDetails).toEqual([
        {
          mode: 'bug',
          contextHint: '付款台账查询失败(code=-1)'
        }
      ])
      expect(wrapper.emitted('feedback')?.[0]).toEqual([
        {
          mode: 'bug',
          contextHint: '付款台账查询失败(code=-1)'
        }
      ])
    } finally {
      window.removeEventListener('oa:open-feedback', listener)
    }
  })

  it('支持显式控制 showRetry / showBack / showFeedback 与自定义文案', () => {
    const wrapper = mount(OaErrorState, {
      props: {
        variant: 'missing-param',
        title: '未找到单据',
        description: '缺少 bidId 参数，请从列表页进入',
        retryText: '重新检查',
        showRetry: true,
        showBack: true,
        showFeedback: true
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.error-title').text()).toBe('未找到单据')
    expect(wrapper.find('.error-description').text()).toBe('缺少 bidId 参数，请从列表页进入')
    expect(wrapper.find('.retry-btn').text()).toContain('重新检查')
    expect(wrapper.find('.back-btn').exists()).toBe(true)
    expect(wrapper.find('.feedback-btn').exists()).toBe(true)
  })
})
