/**
 * T-0058 DEFECT-04 专项单测：GoodsQrCodeDialog 二维码预览弹窗确认键关闭
 *
 * 公共层 `OaDialog.vue` 的 `onConfirm()` 只派发 `confirm` 事件、不自动关窗
 * （全仓 91 处表单编辑弹窗依赖「校验 + 保存成功后手动关窗」契约，严禁改公共层），
 * 因此本纯展示弹窗由调用方补绑 `@confirm="visible = false"`（DEFECT-04 修复点）。
 */

import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import GoodsQrCodeDialog from '@/modules/drp-material/components/GoodsQrCodeDialog.vue'

describe('T-0058 DEFECT-04：GoodsQrCodeDialog 二维码预览弹窗确认键关闭', () => {
  it('展示二维码图片，点「关闭」关闭弹窗', async () => {
    const wrapper = mount(GoodsQrCodeDialog, {
      props: { modelValue: true, goodsId: 88, goodsName: '办公椅', token: 'stub-token' },
      global: { plugins: [ElementPlus] }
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
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('暂无二维码')
    await wrapper.find('.confirm-btn').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })
})
