/**
 * T-0058 DEFECT-04 专项单测：两处纯展示弹窗的确认键关闭
 *
 * 公共层 `OaDialog.vue` 的 `onConfirm()` 只派发 `confirm` 事件、不自动关窗
 * （全仓 91 处表单编辑弹窗依赖「校验 + 保存成功后手动关窗」契约，严禁改公共层），
 * 因此纯展示弹窗必须由调用方补绑 `@confirm`。本文件覆盖：
 * - DetectionAttachDialog（/detectionServiceManagement/detail 报告附件，「确定」）
 * - GoodsQrCodeDialog（物资二维码预览，「关闭」）
 *
 * 挂载口径：两处 OaDialog 均经 Teleport 挂载（append-to-body 缺省为 true），
 * 统一以 `teleport: true` 桩关闭传送，使弹窗内容回到 wrapper 树内后查询 footer 按钮。
 * 其中 GoodsQrCodeDialog 的 OaDialog 原带 `append-to-body="false"` 内联挂载，
 * 已按 T-0066 内联弹窗清零硬指标改为默认 teleport 挂载，故此处同样以桩关闭传送。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import DetectionAttachDialog from '@/modules/bid-detection/components/DetectionAttachDialog.vue'
import GoodsQrCodeDialog from '@/modules/drp-material/components/GoodsQrCodeDialog.vue'

let container: HTMLDivElement

beforeEach(() => {
  setActivePinia(createPinia())
  container = document.createElement('div')
  document.body.appendChild(container)
  // 预览/下载均走 window.open，单测中屏蔽避免 jsdom 未实现导航
  vi.spyOn(window, 'open').mockImplementation(() => null)
})

afterEach(() => {
  container.remove()
  vi.restoreAllMocks()
})

/**
 * 挂载口径：DetectionAttachDialog 的 OaDialog 未设 append-to-body（默认 true），
 * 内容经 Teleport 挂到 document.body；单测中以 `teleport: true` 桩关闭传送，
 * 使弹窗内容回到 wrapper 树内，便于断言文案与点击确认键。
 */
function mountDialog(props: { modelValue: boolean; attaches: unknown[] }) {
  return mount(DetectionAttachDialog, {
    props: props as never,
    attachTo: container,
    global: { plugins: [ElementPlus], stubs: { teleport: true } }
  })
}

describe('T-0058 DEFECT-04：DetectionAttachDialog 报告附件弹窗确认键关闭', () => {
  const attaches = [
    { fileId: 11, fileName: '检测报告-2026.pdf' },
    { fileId: 12, fileName: '原始记录.xlsx' }
  ]

  it('打开后可见文件名，点「确定」关闭弹窗', async () => {
    const wrapper = mountDialog({ modelValue: true, attaches })
    await flushPromises()

    expect(wrapper.text()).toContain('检测报告-2026.pdf')
    expect(wrapper.text()).toContain('原始记录.xlsx')

    await wrapper.find('.confirm-btn').trigger('click')
    await flushPromises()

    // DEFECT-04 修复点：确认键必须经 @confirm 置 visible=false
    expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })

  it('空附件态：展示「暂无附件」且确认键同样可关闭', async () => {
    const wrapper = mountDialog({ modelValue: true, attaches: [] })
    await flushPromises()

    expect(wrapper.text()).toContain('暂无附件')
    await wrapper.find('.confirm-btn').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })
})

describe('T-0058 DEFECT-04：GoodsQrCodeDialog 二维码预览弹窗确认键关闭', () => {
  it('展示二维码图片，点「关闭」关闭弹窗', async () => {
    const wrapper = mount(GoodsQrCodeDialog, {
      props: { modelValue: true, goodsId: 88, goodsName: '办公椅', token: 'stub-token' },
      attachTo: container,
      // T-0066：OaDialog 已按内联弹窗清零硬指标改默认 teleport，以桩关闭传送保持 wrapper 树断言口径
      global: { plugins: [ElementPlus], stubs: { teleport: true } }
    })
    await flushPromises()

    // 二维码地址经 buildFileUrlByPath 构造（token 由调用方显式注入）
    expect(wrapper.find('.qr-img').exists()).toBe(true)
    expect(wrapper.find('.qr-img').attributes('src')).toContain('/imgGoods/88.jpg')

    await wrapper.find('.confirm-btn').trigger('click')
    await flushPromises()

    // DEFECT-04 修复点：确认键必须经 @confirm 置 visible=false
    expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })

  it('缺 goodsId 时展示「暂无二维码」且确认键同样可关闭', async () => {
    const wrapper = mount(GoodsQrCodeDialog, {
      props: { modelValue: true, goodsId: '', goodsName: '未知物资', token: null },
      attachTo: container,
      // T-0066：OaDialog 已按内联弹窗清零硬指标改默认 teleport，以桩关闭传送保持 wrapper 树断言口径
      global: { plugins: [ElementPlus], stubs: { teleport: true } }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('暂无二维码')
    await wrapper.find('.confirm-btn').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })
})
