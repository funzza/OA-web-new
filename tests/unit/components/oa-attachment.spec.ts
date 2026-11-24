import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import { httpClient } from '@/core/http'
import { openProtectedFilePreview } from '@/core/platform/file'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'

// 平台受保护文件通道部分打桩（保留其余真实导出，防桶依赖断裂）：
// 组件层单测只验证参数编排与收口语义，不触发真实跳转/下载实现
vi.mock('@/core/platform/file', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/platform/file')>()
  return {
    ...actual,
    openProtectedFilePreview: vi.fn()
  }
})

describe('通用附件上传与列表组件 OaAttachmentUpload 验证 (oa-attachment.spec.ts)', () => {
  const previewSpy = vi.mocked(openProtectedFilePreview)

  beforeEach(() => {
    vi.restoreAllMocks()
    previewSpy.mockReset()
    previewSpy.mockResolvedValue(undefined)
    setActivePinia(createPinia())
  })

  it('文件选择与多文件上传：提交 FormData，返回文件项并重置 input.value（对齐 HolidayApply.vue:1479）', async () => {
    let capturedFormData: FormData | undefined

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      capturedFormData = config.data as FormData
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: [
            { fileId: 101, fileName: '施工图纸.dwg', filePath: '20261103/draw.dwg' },
            { fileId: 102, fileName: '验收清单.pdf', filePath: '20261103/check.pdf' }
          ]
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    const wrapper = mount(OaAttachmentUpload, {
      props: {
        modelValue: []
      },
      global: { plugins: [ElementPlus] }
    })

    const input = wrapper.find<HTMLInputElement>('input[type="file"]')
    expect(input.exists()).toBe(true)

    const file1 = new File(['content1'], '施工图纸.dwg')
    const file2 = new File(['content2'], '验收清单.pdf')

    // 模拟 input change 事件
    Object.defineProperty(input.element, 'files', {
      value: [file1, file2],
      writable: true
    })

    await input.trigger('change')
    await flushPromises()

    expect(capturedFormData).toBeDefined()
    expect(capturedFormData!.getAll('file').length).toBe(2)

    // 验证事件抛出
    expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    const updatedList = wrapper.emitted('update:modelValue')![0][0] as Array<{ fileId: number }>
    expect(updatedList.length).toBe(2)
    expect(updatedList[0].fileId).toBe(101)

    // 验证 input.value 必须被重置为空字符串，以支持重复选择同名文件
    expect(input.element.value).toBe('')
  })

  it('只读模式：隐藏上传触发区与删除按钮，仅允许预览和下载', () => {
    const wrapper = mount(OaAttachmentUpload, {
      props: {
        modelValue: [{ fileId: 201, fileName: '只读合同.pdf' }],
        readonly: true
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.attachment-area').exists()).toBe(false)
    expect(wrapper.find('.del-btn').exists()).toBe(false)
    expect(wrapper.find('.file-name').text()).toBe('只读合同.pdf')
    expect(wrapper.find('.op-btn').exists()).toBe(true)
  })

  it('单条预览：经平台受保护文件通道打开在线预览且零裸 window.open（T-0082 收口）', async () => {
    const windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    const wrapper = mount(OaAttachmentUpload, {
      props: {
        modelValue: [{ fileId: 301, fileName: '会议纪要.docx' }]
      },
      global: { plugins: [ElementPlus] }
    })

    // 点击文件名或预览按钮
    await wrapper.find('.file-name').trigger('click')
    await flushPromises()

    expect(previewSpy).toHaveBeenCalledTimes(1)
    expect(previewSpy).toHaveBeenCalledWith({
      fileId: 301,
      fileName: '会议纪要.docx',
      mode: 'preview',
      token: null,
      staffId: null,
      entId: null
    })
    // 收口断言：严禁残留裸 window.open 直跳
    expect(windowOpenSpy).not.toHaveBeenCalled()
  })

  it('单条下载：调 getFileNameApi 回源文件名后经平台免登下载通道打开（T-0082 收口）', async () => {
    const windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      expect(config.url).toBe('/getFileName')
      expect(config.params).toEqual({ fileId: 401 })
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: '真实服务器文件名.pdf'
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    const wrapper = mount(OaAttachmentUpload, {
      props: {
        modelValue: [{ fileId: 401, fileName: '默认文件名.pdf' }]
      },
      global: { plugins: [ElementPlus] }
    })

    const opButtons = wrapper.findAll('.op-btn')
    // opButtons: [预览, 下载, 删除]
    const downloadBtn = opButtons[1]
    await downloadBtn.trigger('click')
    await flushPromises()

    // 回源文件名优先于列表项默认文件名
    expect(previewSpy).toHaveBeenCalledTimes(1)
    expect(previewSpy).toHaveBeenCalledWith({
      fileId: 401,
      fileName: '真实服务器文件名.pdf',
      mode: 'download'
    })
    expect(windowOpenSpy).not.toHaveBeenCalled()
  })

  it('删除操作：从列表移除并触发 delete 与 update:modelValue 事件', async () => {
    const list = [
      { fileId: 501, fileName: '待删文件1.txt' },
      { fileId: 502, fileName: '保留文件2.txt' }
    ]

    const wrapper = mount(OaAttachmentUpload, {
      props: {
        modelValue: list
      },
      global: { plugins: [ElementPlus] }
    })

    const delButtons = wrapper.findAll('.del-btn')
    expect(delButtons.length).toBe(2)

    await delButtons[0].trigger('click')
    await flushPromises()

    expect(wrapper.emitted('delete')).toBeTruthy()
    expect(wrapper.emitted('delete')![0][0]).toBe(0)
    expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    const nextList = wrapper.emitted('update:modelValue')![0][0] as Array<{ fileId: number }>
    expect(nextList.length).toBe(1)
    expect(nextList[0].fileId).toBe(502)
  })
})
