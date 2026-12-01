import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import OaDialog from '@/components/dialog/OaDialog.vue'
import ElementPlus, { ElDialog } from 'element-plus'

describe('标准弹窗外壳 OaDialog 验证 (oa-dialog.spec.ts)', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => {
    container.remove()
  })

  it('单次关闭生命周期内 close 事件仅派发一次（移除 setter 与 @closed 的重复触发）', async () => {
    const wrapper = mount(OaDialog, {
      props: {
        modelValue: true,
        title: '测试弹窗',
        appendToBody: false
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    const elDialog = wrapper.findComponent(ElDialog)
    expect(elDialog.exists()).toBe(true)

    // 触发 elDialog 的 close 回调
    elDialog.vm.$emit('close')
    await flushPromises()

    expect(wrapper.emitted('close')).toBeTruthy()
    expect(wrapper.emitted('close')?.length).toBe(1)

    // modelValue 变更不再额外重复派发 close
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    expect(wrapper.emitted('close')?.length).toBe(1)

    wrapper.unmount()
  })

  it('点击取消按钮派发 cancel 并变更 modelValue 为 false', async () => {
    const wrapper = mount(OaDialog, {
      props: {
        modelValue: true,
        title: '测试弹窗',
        appendToBody: false
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    const cancelBtn = container.querySelector('.cancel-btn') as HTMLButtonElement | null
    expect(cancelBtn).not.toBeNull()
    cancelBtn?.click()
    await flushPromises()

    expect(wrapper.emitted('cancel')).toBeTruthy()
    expect(wrapper.emitted('cancel')?.length).toBe(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])

    wrapper.unmount()
  })

  it('点击确认按钮派发 confirm 事件', async () => {
    const wrapper = mount(OaDialog, {
      props: {
        modelValue: true,
        title: '测试弹窗',
        appendToBody: false
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    const confirmBtn = container.querySelector('.confirm-btn') as HTMLButtonElement | null
    expect(confirmBtn).not.toBeNull()
    confirmBtn?.click()
    await flushPromises()

    expect(wrapper.emitted('confirm')).toBeTruthy()
    expect(wrapper.emitted('confirm')?.length).toBe(1)

    wrapper.unmount()
  })

  it('支持 S/M/L/XL 弹窗尺寸阶梯映射（480 / 640 / 880 / 1080px），默认 520px 向后兼容', async () => {
    const expectedMap = [
      { size: 'sm' as const, width: '480px' },
      { size: 'md' as const, width: '640px' },
      { size: 'lg' as const, width: '880px' },
      { size: 'xl' as const, width: '1080px' }
    ]

    for (const item of expectedMap) {
      const wrapper = mount(OaDialog, {
        props: {
          modelValue: true,
          title: `弹窗-${item.size}`,
          size: item.size
        },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      const elDialog = wrapper.findComponent(ElDialog)
      expect(elDialog.props('width')).toBe(item.width)
      expect(elDialog.props('appendToBody')).toBe(true)
      wrapper.unmount()
    }

    // 未传 width 与 size 时默认 520px
    const defaultWrapper = mount(OaDialog, {
      props: { modelValue: true, title: '默认宽度' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(defaultWrapper.findComponent(ElDialog).props('width')).toBe('520px')
    defaultWrapper.unmount()
  })

  it('显式传 width 时优先覆盖 size 阶梯，并支持渲染标题栏副标题 subtitle', async () => {
    const wrapper = mount(OaDialog, {
      props: {
        modelValue: true,
        title: '自定义宽度弹窗',
        subtitle: '这是一段亲和引导副标题',
        size: 'xl',
        width: '720px'
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.findComponent(ElDialog).props('width')).toBe('720px')
    expect(document.body.querySelector('.oa-dialog-subtitle')?.textContent).toBe(
      '这是一段亲和引导副标题'
    )

    wrapper.unmount()
  })
})
