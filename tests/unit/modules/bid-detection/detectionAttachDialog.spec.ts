/**
 * T-0058 DEFECT-04 专项单测 + T-0069 Slice B 附件弹窗加固单测
 *
 * 公共层 `OaDialog.vue` 的 `onConfirm()` 只派发 `confirm` 事件、不自动关窗
 * （全仓 91 处表单编辑弹窗依赖「校验 + 保存成功后手动关窗」契约，严禁改公共层），
 * 因此纯展示弹窗必须由调用方补绑 `@confirm`。本文件覆盖：
 * - DetectionAttachDialog（/detectionServiceManagement/detail 报告附件，「确定」）
 * - GoodsQrCodeDialog（物资二维码预览，「关闭」）
 *
 * T-0069 Slice B 加固覆盖：
 * - 附件列表重置：列表由 prop 全量驱动，切换 / 重开（setProps）无上一条残留；
 *   详情视图侧的「关闭即清空 + 打开前先清空」见 detectionViews.spec.ts
 * - 空串边界：后端 Jackson2Object 把 null 序列化为空串，空 fileId 严禁走预览 / 下载
 * - LI-109④ 鉴权导出：明细表导出走带鉴权头的 Blob 下载，URL 无明文 token，
 *   回退文件名与后端响应头一致（LabccController.java:222-229）
 *
 * 挂载口径：两处 OaDialog 均经 Teleport 挂载（append-to-body 缺省为 true），
 * 统一以 `teleport: true` 桩关闭传送，使弹窗内容回到 wrapper 树内后查询 footer 按钮。
 * 其中 GoodsQrCodeDialog 的 OaDialog 原为关停传送的内联挂载，已按 T-0066 内联弹窗
 * 清零硬指标改为默认 teleport 挂载，故此处同样以桩关闭传送。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import DetectionAttachDialog from '@/modules/bid-detection/components/DetectionAttachDialog.vue'
import GoodsQrCodeDialog from '@/modules/drp-material/components/GoodsQrCodeDialog.vue'
import type { BidDetectionFileItem } from '@/api/bid-detection'
import { exportLabDetailApi } from '@/api/bid-detection'
import { downloadAndSaveBlob } from '@/core/http'

/** LI-109④：仅替换 downloadAndSaveBlob 以断言 Blob 鉴权导出调用契约，其余保持真实实现 */
vi.mock('@/core/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/http')>()
  return {
    ...actual,
    downloadAndSaveBlob: vi.fn(async () => ({
      blob: new Blob(['stub']),
      filename: '检测报告明细表.xlsx'
    }))
  }
})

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
function mountDialog(props: { modelValue: boolean; attaches: BidDetectionFileItem[] }) {
  return mount(DetectionAttachDialog, {
    props,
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

describe('T-0069 加固：DetectionAttachDialog 附件列表重置与空串边界', () => {
  it('附件列表由 prop 全量驱动：切换 / 重开无上一条项目残留', async () => {
    const wrapper = mountDialog({
      modelValue: true,
      attaches: [
        { fileId: 11, fileName: '检测报告-2026.pdf' },
        { fileId: 12, fileName: '原始记录.xlsx' }
      ]
    })
    await flushPromises()
    expect(wrapper.text()).toContain('检测报告-2026.pdf')

    // 调用方重置（详情视图 resetDetailState / 弹窗关闭清空）后不得残留
    await wrapper.setProps({ attaches: [] })
    await flushPromises()
    expect(wrapper.text()).not.toContain('检测报告-2026.pdf')
    expect(wrapper.text()).toContain('暂无附件')

    // 换一条项目的报告附件重新打开：仅展示新列表
    await wrapper.setProps({
      modelValue: true,
      attaches: [{ fileId: 21, fileName: '第二项目报告.pdf' }]
    })
    await flushPromises()
    expect(wrapper.text()).toContain('第二项目报告.pdf')
    expect(wrapper.text()).not.toContain('检测报告-2026.pdf')
    wrapper.unmount()
  })

  it('空串边界：fileId 为空串（Jackson null->""）时预览 / 下载均不下发', async () => {
    const wrapper = mountDialog({
      modelValue: true,
      attaches: [{ fileId: '', fileName: '异常附件.pdf' }]
    })
    await flushPromises()

    const [previewButton, downloadButton] = wrapper.findAll('.file-item .el-button')
    await previewButton.trigger('click')
    await downloadButton.trigger('click')
    await flushPromises()
    // pickIdValue 与 useBidFileActions 双重判空：空 fileId 严禁走 window.open
    expect(window.open).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('正常附件：点击「预览」经在线预览通道打开新窗口（旧 detail.vue:165-168）', async () => {
    const wrapper = mountDialog({
      modelValue: true,
      attaches: [{ fileId: 41, fileName: '检测报告.pdf' }]
    })
    await flushPromises()

    await wrapper.find('.file-item .el-button').trigger('click')
    await flushPromises()
    expect(window.open).toHaveBeenCalledTimes(1)
    expect(String(vi.mocked(window.open).mock.calls[0]?.[0])).toContain('/onlinePreview?fileId=41')
    wrapper.unmount()
  })
})

describe('LI-109④：检测报告明细表导出走带鉴权头的 Blob 下载', () => {
  it('URL 无明文 token，回退文件名与后端响应头一致（LabccController.java:222-229）', async () => {
    await exportLabDetailApi({ projectName: '某某检测项目', pageNo: 2, pageSize: 20 })

    const call = vi.mocked(downloadAndSaveBlob).mock.calls.at(-1)
    expect(call?.[0]).toBe('/busi/lab/detailDown')
    expect(call?.[0]).not.toContain('token')
    expect(downloadAndSaveBlob).toHaveBeenCalledWith(
      '/busi/lab/detailDown',
      { projectName: '某某检测项目', pageNo: 2, pageSize: 20 },
      '检测报告明细表.xlsx'
    )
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
