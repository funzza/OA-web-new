import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ElementPlus from 'element-plus'
import { httpClient } from '@/core/http/instance'
import { clearProtectedMediaCache } from '@/core/platform/protectedMedia'
import * as fileApi from '@/api/file'
import * as platformFile from '@/core/platform/file'
import UploadWidget from '@/flow/dynamic-form/widgets/UploadWidget.vue'
import FieldWidget from '@/flow/dynamic-form/widgets/FieldWidget.vue'
import type { UploadWidgetItem } from '@/flow/dynamic-form/types'
import { installObjectUrlMock } from '../../../helpers'

describe('T-0083 UploadWidget P0 零 token 落库与受保护文件访问 (SEC-003)', () => {
  let urlEnv: ReturnType<typeof installObjectUrlMock>

  beforeEach(() => {
    clearProtectedMediaCache()
    urlEnv = installObjectUrlMock('blob:http://localhost/upload-')
  })

  afterEach(() => {
    clearProtectedMediaCache()
    urlEnv.restore()
    vi.restoreAllMocks()
  })

  it('上传成功后持久化的 modelValue 严禁含 ?token=（有 filePath 走 /dlfile，无 filePath 走无查询串 /dlid）', async () => {
    vi.spyOn(fileApi, 'uploadAttachmentApi')
      .mockResolvedValueOnce([
        { fileId: 501, fileName: '合同.pdf', filePath: '/2026/05/contract.pdf' }
      ])
      .mockResolvedValueOnce([{ fileId: 502, fileName: '签章.png' }])

    const wrapper = mount(UploadWidget, {
      props: { modelValue: [] },
      global: { plugins: [ElementPlus] }
    })

    const elUpload = wrapper.findComponent({ name: 'ElUpload' })
    const httpRequest = elUpload.props('httpRequest') as (opts: { file: File }) => Promise<void>

    await httpRequest({ file: new File(['pdf'], '合同.pdf', { type: 'application/pdf' }) })
    await flushPromises()
    const firstEmit = wrapper.emitted('update:modelValue')?.[0]?.[0] as UploadWidgetItem[]
    expect(firstEmit).toEqual([
      {
        name: '合同.pdf',
        fileId: 501,
        url: '/oa/dlfile/2026/05/contract.pdf'
      }
    ])
    expect(JSON.stringify(firstEmit)).not.toContain('token=')

    await wrapper.setProps({ modelValue: firstEmit })
    await httpRequest({ file: new File(['png'], '签章.png', { type: 'image/png' }) })
    await flushPromises()
    const secondEmit = wrapper.emitted('update:modelValue')?.[1]?.[0] as UploadWidgetItem[]
    expect(secondEmit[1]).toEqual({
      name: '签章.png',
      fileId: 502,
      url: '/oa/dlid/502/1'
    })
    expect(JSON.stringify(secondEmit)).not.toContain('token=')

    wrapper.unmount()
  })

  it('历史附件含 ?token= 时，执行新增或删除均在 emitItems 统一剥离全部留存项 token 且不篡改源对象', async () => {
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValueOnce([
      { fileId: 503, fileName: '新增.pdf', filePath: '/2026/05/new.pdf' }
    ])

    const legacyItemA: UploadWidgetItem = {
      name: '历史附件A.pdf',
      fileId: 401,
      url: '/oa/dlid/401/1?token=legacy-secret-a'
    }
    const legacyItemB: UploadWidgetItem = {
      name: '历史附件B.pdf',
      fileId: 402,
      url: '/oa/dlfile/2026/b.pdf?foo=1&token=legacy-secret-b#p1'
    }
    const sourceItems: UploadWidgetItem[] = [legacyItemA, legacyItemB]

    const wrapper = mount(UploadWidget, {
      props: { modelValue: sourceItems, picture: false },
      global: { plugins: [ElementPlus] }
    })

    // 1. 新增上传后，原有历史留存项与新增项均零 ?token=，且源对象未被原地修改
    const elUpload = wrapper.findComponent({ name: 'ElUpload' })
    const httpRequest = elUpload.props('httpRequest') as (opts: { file: File }) => Promise<void>
    await httpRequest({ file: new File(['pdf'], '新增.pdf', { type: 'application/pdf' }) })
    await flushPromises()

    const emittedAfterUpload = wrapper.emitted('update:modelValue')?.[0]?.[0] as UploadWidgetItem[]
    expect(emittedAfterUpload).toEqual([
      { name: '历史附件A.pdf', fileId: 401, url: '/oa/dlid/401/1' },
      { name: '历史附件B.pdf', fileId: 402, url: '/oa/dlfile/2026/b.pdf?foo=1#p1' },
      { name: '新增.pdf', fileId: 503, url: '/oa/dlfile/2026/05/new.pdf' }
    ])
    expect(JSON.stringify(emittedAfterUpload)).not.toContain('token=')
    expect(emittedAfterUpload[0]).not.toBe(legacyItemA)
    expect(emittedAfterUpload[1]).not.toBe(legacyItemB)
    expect(legacyItemA.url).toBe('/oa/dlid/401/1?token=legacy-secret-a')
    expect(legacyItemB.url).toBe('/oa/dlfile/2026/b.pdf?foo=1&token=legacy-secret-b#p1')

    // 2. 删除第 1 项历史附件后，剩余的第 2 项历史附件同样剥离 ?token=，且源对象仍保持原值
    const removeIcons = wrapper.findAll('.vfj-upload-list-remove')
    expect(removeIcons.length).toBe(2)
    await removeIcons[0].trigger('click')
    await nextTick()

    const emittedAfterRemove = wrapper.emitted('update:modelValue')?.[1]?.[0] as UploadWidgetItem[]
    expect(emittedAfterRemove).toEqual([
      { name: '历史附件B.pdf', fileId: 402, url: '/oa/dlfile/2026/b.pdf?foo=1#p1' }
    ])
    expect(JSON.stringify(emittedAfterRemove)).not.toContain('token=')
    expect(emittedAfterRemove[0]).not.toBe(legacyItemB)
    expect(legacyItemB.url).toBe('/oa/dlfile/2026/b.pdf?foo=1&token=legacy-secret-b#p1')

    wrapper.unmount()
  })

  it('历史附件含 ?%74oken=FIXTURE 与 tab/编码段/.. 混淆 /dlid/ 时，展示与发射载荷均彻底清理且走受保护 Blob', async () => {
    const requestSpy = vi.spyOn(httpClient, 'request').mockResolvedValue({
      data: new Blob(['img'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })

    const obfuscatedDlid: UploadWidgetItem = {
      name: '混淆受保护图.png',
      url: '/oa/x/../dl\tid/888/1?%74oken=FIXTURE'
    }
    const obfuscatedDlfile: UploadWidgetItem = {
      name: '编码token公共图.png',
      fileId: 889,
      url: '/oa/dlfile/2026/a.png?%74oken=FIXTURE&w=100'
    }

    const wrapper = mount(UploadWidget, {
      props: {
        picture: true,
        modelValue: [obfuscatedDlid, obfuscatedDlfile]
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()
    await nextTick()

    expect(requestSpy).toHaveBeenCalledTimes(1)
    expect(requestSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'GET', url: '/dlid/888/1', responseType: 'blob' })
    )
    const images = wrapper.findAllComponents({ name: 'ElImage' })
    expect(images[0].props('src')).toBe('blob:http://localhost/upload-1')
    expect(images[1].props('src')).toBe('/oa/dlfile/2026/a.png?w=100')
    expect(wrapper.html()).not.toContain('FIXTURE')
    expect(wrapper.html()).not.toContain('%74oken')

    // 删除第 1 项后，留存第 2 项发射载荷剥离 %74oken 且不原地修改源对象
    await wrapper.findAll('.vfj-upload-card-remove')[0].trigger('click')
    await nextTick()
    const emitted = wrapper.emitted('update:modelValue')?.[0]?.[0] as UploadWidgetItem[]
    expect(emitted).toEqual([
      { name: '编码token公共图.png', fileId: 889, url: '/oa/dlfile/2026/a.png?w=100' }
    ])
    expect(JSON.stringify(emitted)).not.toContain('FIXTURE')
    expect(obfuscatedDlfile.url).toBe('/oa/dlfile/2026/a.png?%74oken=FIXTURE&w=100')

    wrapper.unmount()
  })

  it('历史附件含 Spring 分号矩阵参数（/oa/dlid;v=1/888/1、%3b、..;v=1）时，缩略图走受保护 Blob 且发射载荷归一零分号零 token', async () => {
    const requestSpy = vi.spyOn(httpClient, 'request').mockResolvedValue({
      data: new Blob(['img'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })

    const matrixItem1: UploadWidgetItem = {
      name: '矩阵图1.png',
      fileId: 888,
      url: '/oa/dlid;v=1/888/1?%74oken=FIXTURE'
    }
    const matrixItem2: UploadWidgetItem = {
      name: '矩阵图2.png',
      url: '/oa/x/..;v=1/dlid%3bv=1/889;k=2/1;m=3'
    }

    const wrapper = mount(UploadWidget, {
      props: {
        picture: true,
        modelValue: [matrixItem1, matrixItem2]
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()
    await nextTick()

    expect(requestSpy).toHaveBeenCalledTimes(2)
    expect(requestSpy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ method: 'GET', url: '/dlid/888/1', responseType: 'blob' })
    )
    expect(requestSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ method: 'GET', url: '/dlid/889/1', responseType: 'blob' })
    )

    const images = wrapper.findAllComponents({ name: 'ElImage' })
    expect(images[0].props('src')).toBe('blob:http://localhost/upload-1')
    expect(images[1].props('src')).toBe('blob:http://localhost/upload-2')
    expect(wrapper.html()).not.toContain('FIXTURE')
    expect(wrapper.html()).not.toContain(';v=1')

    // 删除第 1 项后，留存第 2 项发射载荷归一为规范无分号无 token 路径且不篡改源对象
    await wrapper.findAll('.vfj-upload-card-remove')[0].trigger('click')
    await nextTick()
    const emitted = wrapper.emitted('update:modelValue')?.[0]?.[0] as UploadWidgetItem[]
    expect(emitted).toEqual([{ name: '矩阵图2.png', url: '/oa/dlid/889/1' }])
    expect(JSON.stringify(emitted)).not.toContain(';v=1')
    expect(JSON.stringify(emitted)).not.toContain('%3b')
    expect(matrixItem2.url).toBe('/oa/x/..;v=1/dlid%3bv=1/889;k=2/1;m=3')

    wrapper.unmount()
  })

  it('文件列表取消裸 <a target="_blank">，点击文件名改调 openProtectedFilePreview(mode=download)', async () => {
    const previewSpy = vi
      .spyOn(platformFile, 'openProtectedFilePreview')
      .mockResolvedValue(undefined)

    const wrapper = mount(UploadWidget, {
      props: {
        picture: false,
        modelValue: [
          { name: '报销单.pdf', fileId: 601, url: '/oa/dlid/601/1?token=legacy-leak' },
          { name: '历史仅URL附件.docx', url: '/oa/dlid/602/1?token=legacy-leak-2' }
        ]
      },
      global: { plugins: [ElementPlus] }
    })

    // 严禁存在裸 <a href> 链接
    expect(wrapper.findAll('a').length).toBe(0)
    const buttons = wrapper.findAll('button.vfj-upload-list-link')
    expect(buttons.length).toBe(2)

    await buttons[0].trigger('click')
    expect(previewSpy).toHaveBeenNthCalledWith(1, {
      fileId: '601',
      fileName: '报销单.pdf',
      mode: 'download'
    })

    await buttons[1].trigger('click')
    expect(previewSpy).toHaveBeenNthCalledWith(2, {
      fileId: '602',
      fileName: '历史仅URL附件.docx',
      mode: 'download'
    })

    wrapper.unmount()
  })

  it('picture 形态：/dlid 图片走 Header 鉴权 blob: ObjectURL，/dlfile 剥离历史残留 ?token=', async () => {
    const requestSpy = vi.spyOn(httpClient, 'request').mockResolvedValue({
      data: new Blob(['img'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })

    const wrapper = mount(UploadWidget, {
      props: {
        picture: true,
        modelValue: [
          { name: '历史受保护图.png', fileId: 701, url: '/oa/dlid/701/1?token=expired-secret' },
          { name: '公共图.png', fileId: 702, url: '/oa/dlfile/2026/pub.png?token=redundant' }
        ]
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()
    await nextTick()

    expect(requestSpy).toHaveBeenCalledTimes(1)
    expect(requestSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'GET',
        url: '/dlid/701/1',
        responseType: 'blob'
      })
    )

    const images = wrapper.findAllComponents({ name: 'ElImage' })
    expect(images.length).toBe(2)
    expect(images[0].props('src')).toBe('blob:http://localhost/upload-1')
    expect(images[1].props('src')).toBe('/oa/dlfile/2026/pub.png')
    expect(wrapper.html()).not.toContain('token=')

    wrapper.unmount()
  })

  it('FieldWidget html-text 只读区首次挂载零 token= 且 /dlid/ 无网络 src，水合后转为 blob: URL', async () => {
    let resolveBlob!: (val: { data: Blob; headers: Record<string, string> }) => void
    const pendingBlob = new Promise<{ data: Blob; headers: Record<string, string> }>((r) => {
      resolveBlob = r
    })
    const requestSpy = vi.spyOn(httpClient, 'request').mockReturnValueOnce(pendingBlob)

    const wrapper = mount(FieldWidget, {
      props: {
        widget: {
          type: 'html-text',
          options: {
            name: 'notice_html',
            textContent:
              '<p><img class="dlid-img" src="/oa/dlid/909/1?token=old-secret" alt="说明图"><img class="dlfile-img" src="/oa/dlfile/2026/b.png?token=old-secret-2" alt="公开图"></p>'
          }
        }
      },
      global: { plugins: [ElementPlus] }
    })

    // 首次挂载瞬间（异步水合前）：/dlid/ 无网络 src 且带 data-file-id，/dlfile/ 已剥离 token=
    const dlidImg = wrapper.find('.vfj-html-text img.dlid-img')
    const dlfileImg = wrapper.find('.vfj-html-text img.dlfile-img')
    expect(dlidImg.exists()).toBe(true)
    expect(dlidImg.attributes('src')).toBeUndefined()
    expect(dlidImg.attributes('data-file-id')).toBe('909')
    expect(dlfileImg.attributes('src')).toBe('/oa/dlfile/2026/b.png')
    expect(wrapper.html()).not.toContain('old-secret')
    expect(wrapper.html()).not.toContain('token=')
    expect(wrapper.html()).not.toContain('/dlid/')

    // 异步水合完成后转为 blob: URL
    resolveBlob({
      data: new Blob(['img'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })
    await flushPromises()
    await nextTick()

    expect(requestSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'GET',
        url: '/dlid/909/1',
        responseType: 'blob'
      })
    )
    expect(dlidImg.attributes('src')).toBe('blob:http://localhost/upload-1')
    expect(dlfileImg.attributes('src')).toBe('/oa/dlfile/2026/b.png')

    wrapper.unmount()
  })
})
