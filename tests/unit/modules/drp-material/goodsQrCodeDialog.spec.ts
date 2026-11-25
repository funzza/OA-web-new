/**
 * T-0058 DEFECT-04 专项单测：GoodsQrCodeDialog 二维码预览弹窗确认键关闭
 * T-0066：弹窗移除 `:append-to-body="false"` 后改由 el-dialog 默认 teleport
 * 渲染至 document.body（防 SPA 切路由卸载时 parentNode 空指针锁死 router-view），
 * 故断言同步改为面向 document.body / 组件实例。
 *
 * 公共层 `OaDialog.vue` 的 `onConfirm()` 只派发 `confirm` 事件、不自动关窗
 * （全仓 91 处表单编辑弹窗依赖「校验 + 保存成功后手动关窗」契约，严禁改公共层），
 * 因此本纯展示弹窗由调用方补绑 `@confirm="visible = false"`（DEFECT-04 修复点）。
 */

import { describe, it, expect, afterEach } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import GoodsQrCodeDialog from '@/modules/drp-material/components/GoodsQrCodeDialog.vue'

afterEach(() => {
  // teleport 至 body 的弹窗残留清理，避免跨用例串扰
  document.querySelectorAll('.el-overlay, .el-dialog').forEach((node) => node.remove())
})

describe('T-0058 DEFECT-04：GoodsQrCodeDialog 二维码预览弹窗确认键关闭', () => {
  it('展示二维码图片，点「关闭」关闭弹窗（无明文 token 参数，SEC-005）', async () => {
    const wrapper = mount(GoodsQrCodeDialog, {
      props: { modelValue: true, goodsId: 88, goodsName: '办公椅' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 二维码地址经 buildFileUrlByPath 构造且不拼冗余 token 查询串；
    // T-0066：弹窗内容 teleport 至 document.body
    const img = document.body.querySelector('.qr-img')
    expect(img).toBeTruthy()
    expect(img?.getAttribute('src')).toContain('/imgGoods/88.jpg')
    expect(img?.getAttribute('src')).not.toContain('token=')

    const confirmBtn = document.body.querySelector<HTMLButtonElement>('.confirm-btn')
    expect(confirmBtn).toBeTruthy()
    await new DOMWrapper(confirmBtn as HTMLButtonElement).trigger('click')
    await flushPromises()

    // DEFECT-04 修复点：确认键必须经 @confirm 置 visible=false
    expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })

  it('缺 goodsId 时展示「暂无二维码」且确认键同样可关闭', async () => {
    const wrapper = mount(GoodsQrCodeDialog, {
      props: { modelValue: true, goodsId: '', goodsName: '未知物资' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(document.body.textContent).toContain('暂无二维码')
    const confirmBtn = document.body.querySelector<HTMLButtonElement>('.confirm-btn')
    expect(confirmBtn).toBeTruthy()
    await new DOMWrapper(confirmBtn as HTMLButtonElement).trigger('click')
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })
})
