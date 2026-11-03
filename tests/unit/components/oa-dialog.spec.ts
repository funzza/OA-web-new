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
})
