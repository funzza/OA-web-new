/**
 * 平台文件适配器单测（T-0082）
 * 覆盖：异步 saveBlob、preview 分支零凭据拼接（SEC-006 强制修订）、免登下载文件名兜底、已授权下载链路
 * 注意 1：文件名解析器（registerFileNameResolver）为模块级状态且无解绑接口，
 *         相关用例统一置于文件末尾，避免污染前置用例的「无解析器」前置条件；
 * 注意 2：openProtectedFilePreview 系列用例仅注入 navigation 外链桩（保留 Web 文件适配器真实实现），
 *         以断言 Web 分支输出的真实 URL
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import {
  configurePlatformAdapters,
  createWebFileTransferAdapter,
  openProtectedFilePreview,
  registerFileNameResolver,
  resetPlatformAdaptersForTest,
  saveBlob
} from '@/core/platform'
import { httpClient } from '@/core/http'
import { createAxiosResponseMock, installObjectUrlMock } from '../../../helpers'
import { setupPlatformTestSpies } from '../../../helpers/platformStubs'

/** 仅注入导航 openExternalUrl 桩并返回桩引用（文件适配器保持 Web 真实实现） */
function installOpenExternalSpy(): {
  openExternalUrl: ReturnType<typeof vi.fn<(safeUrl: string) => Promise<boolean>>>
} {
  const openExternalUrl = vi.fn<(safeUrl: string) => Promise<boolean>>(async () => true)
  configurePlatformAdapters({ navigation: { openExternalUrl } })
  return { openExternalUrl }
}

describe('平台文件适配器 (platform/file.spec.ts)', () => {
  beforeEach(() => {
    resetPlatformAdaptersForTest()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('saveBlob 异步另存为', () => {
    it('统一出口 dispatch 至当前适配器（测试桩可拦截）', async () => {
      const spies = setupPlatformTestSpies()
      const blob = new Blob(['dispatch-content'])
      await saveBlob(blob, '派发.txt')
      expect(spies.file.saveBlob).toHaveBeenCalledTimes(1)
      expect(spies.file.saveBlob.mock.calls[0]?.[0]).toBe(blob)
      expect(spies.file.saveBlob.mock.calls[0]?.[1]).toBe('派发.txt')
    })

    it('Web 实现：走 ObjectURL 与 <a download>，点击后微任务释放 ObjectURL', async () => {
      const urlEnv = installObjectUrlMock('blob:http://localhost/mock-')
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

      try {
        const blob = new Blob(['binary-content'])
        await createWebFileTransferAdapter().saveBlob(blob, '报表.xlsx')

        expect(urlEnv.createSpy).toHaveBeenCalledTimes(1)
        expect(urlEnv.createSpy.mock.calls[0]?.[0]).toBe(blob)
        expect(clickSpy).toHaveBeenCalledTimes(1)
        // 异步完成后必定释放，不残留 ObjectURL 泄漏
        expect(urlEnv.revokeSpy).toHaveBeenCalledTimes(1)
        expect(urlEnv.revokeSpy.mock.calls[0]?.[0]).toBe('blob:http://localhost/mock-1')
      } finally {
        urlEnv.restore()
      }
    })
  })

  describe('openProtectedFilePreview preview 分支（SEC-006 零凭据红线）', () => {
    it('仅输出 fileId/c/b/clientType，完全忽略 legacy 直链凭据入参', async () => {
      const { openExternalUrl: openSpy } = installOpenExternalSpy()

      // 传入旧版凭据过渡字段，输出 URL 必须与不传完全一致（后端 OnlinePreviewController 不读取该参数）
      await openProtectedFilePreview({
        fileId: 77,
        mode: 'preview',
        token: 'LEAK-SHOULD-NOT-APPEAR',
        staffId: 'S01',
        entId: 88
      })
      expect(openSpy).toHaveBeenCalledTimes(1)
      const withLegacy = openSpy.mock.calls[0]?.[0] ?? ''

      openSpy.mockClear()
      await openProtectedFilePreview({ fileId: 77, mode: 'preview', staffId: 'S01', entId: 88 })
      const withoutLegacy = openSpy.mock.calls[0]?.[0] ?? ''

      expect(withLegacy).toBe(withoutLegacy)
      // 经 normalizeAllowedExternalUrl 规范化为同源绝对地址
      expect(withLegacy.startsWith('http://localhost:3000/')).toBe(true)
      expect(withLegacy).toContain('/oa/onlinePreview?fileId=77&c=S01&b=88&clientType=web')
      expect(withLegacy).not.toContain('LEAK-SHOULD-NOT-APPEAR')
      expect(withLegacy.toLowerCase()).not.toContain('token')
    })

    it('staffId/entId 空串与 null（Jackson2Object 陷阱）不参与拼接，c/b 留空', async () => {
      const { openExternalUrl: openSpy } = installOpenExternalSpy()

      await openProtectedFilePreview({ fileId: 9, mode: 'preview', staffId: '', entId: null })
      const calledUrl = openSpy.mock.calls[0]?.[0] ?? ''
      expect(calledUrl).toContain('/oa/onlinePreview?fileId=9&c=&b=&clientType=web')
    })

    it('fileId 为空串/null/undefined 时短路，不派发任何窗口动作', async () => {
      const { openExternalUrl: openSpy } = installOpenExternalSpy()

      await openProtectedFilePreview({ fileId: '', mode: 'preview' })
      await openProtectedFilePreview({ fileId: null, mode: 'preview' })
      await openProtectedFilePreview({ fileId: undefined, mode: 'preview' })
      expect(openSpy).not.toHaveBeenCalled()
    })
  })

  describe('download 分支（免登下载，经 hash 预览页取 /dlfile 直链）', () => {
    it('显式 fileName 直接编码拼接', async () => {
      const { openExternalUrl: openSpy } = installOpenExternalSpy()

      await openProtectedFilePreview({ fileId: 9, mode: 'download', fileName: '报表.xlsx' })

      const calledUrl = openSpy.mock.calls[0]?.[0] ?? ''
      expect(calledUrl).toContain('#/notLoginOnlineFilePreview/Index?fileId=9&fileName=')
      expect(calledUrl).toContain(encodeURIComponent('报表.xlsx'))
    })

    it('默认 mode 即 download（缺省参数兼容）', async () => {
      const { openExternalUrl: openSpy } = installOpenExternalSpy()

      await openProtectedFilePreview({ fileId: 'F1', fileName: 'a.pdf' })

      expect(openSpy).toHaveBeenCalledTimes(1)
      expect((openSpy.mock.calls[0]?.[0] ?? '').includes('#/notLoginOnlineFilePreview/')).toBe(true)
    })
  })

  describe('authorized-download 分支（鉴权接口拉流）', () => {
    it('经 downloadBlob 请求 /authorizedFileDownload 并委托 saveBlob 落盘', async () => {
      const saveSpy = vi.fn<(blob: Blob, filename: string) => Promise<void>>(async () => {})
      configurePlatformAdapters({ file: { saveBlob: saveSpy } })

      let capturedConfig: InternalAxiosRequestConfig | undefined
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        capturedConfig = config
        return createAxiosResponseMock(new Blob(['authorized-binary']), {
          headers: {
            'content-disposition': 'attachment; filename="auth.txt"',
            'content-type': 'application/octet-stream'
          },
          config
        })
      }

      await createWebFileTransferAdapter().openProtectedFilePreview({
        fileId: 'F9',
        reqId: 'R7',
        fileName: 'x.pdf',
        mode: 'authorized-download'
      })

      expect(capturedConfig?.url).toBe('/authorizedFileDownload')
      expect(capturedConfig?.params).toEqual({ fileId: 'F9', down: 1, reqId: 'R7' })
      expect(saveSpy).toHaveBeenCalledTimes(1)
      expect(saveSpy.mock.calls[0]?.[0]).toBeInstanceOf(Blob)
      // 文件名以响应 Content-Disposition 解析结果优先
      expect(saveSpy.mock.calls[0]?.[1]).toBe('auth.txt')
    })

    it('缺 reqId 时短路，不发起任何请求', async () => {
      const saveSpy = vi.fn<(blob: Blob, filename: string) => Promise<void>>(async () => {})
      configurePlatformAdapters({ file: { saveBlob: saveSpy } })
      const adapterSpy = vi.fn<AxiosAdapter>()
      httpClient.defaults.adapter = adapterSpy

      await createWebFileTransferAdapter().openProtectedFilePreview({
        fileId: 'F9',
        mode: 'authorized-download'
      })

      expect(adapterSpy).not.toHaveBeenCalled()
      expect(saveSpy).not.toHaveBeenCalled()
    })
  })

  // 以下用例依赖模块级 fileNameResolver（无解绑接口），必须保持位于文件末尾
  describe('download 分支文件名元数据兜底（模块级解析器，置尾用例）', () => {
    it('fileName 缺失时经解析器兜底并编码拼接', async () => {
      const { openExternalUrl: openSpy } = installOpenExternalSpy()
      const resolver = vi.fn<(fileId: number | string) => Promise<string>>(
        async (fileId) => `报告-${String(fileId)}.pdf`
      )
      registerFileNameResolver(resolver)

      await openProtectedFilePreview({ fileId: 42, mode: 'download' })

      expect(resolver).toHaveBeenCalledWith(42)
      const calledUrl = openSpy.mock.calls[0]?.[0] ?? ''
      expect(calledUrl).toContain(encodeURIComponent('报告-42.pdf'))
    })

    it('解析器抛错且 failOnMetadataError=true 时上抛且不派发窗口', async () => {
      const { openExternalUrl: openSpy } = installOpenExternalSpy()
      registerFileNameResolver(async () => {
        throw new Error('元数据接口不可用')
      })

      await expect(
        openProtectedFilePreview({ fileId: 42, mode: 'download', failOnMetadataError: true })
      ).rejects.toThrow('元数据接口不可用')
      expect(openSpy).not.toHaveBeenCalled()
    })

    it('解析器抛错且 failOnMetadataError 缺省时静默降级为空文件名', async () => {
      const { openExternalUrl: openSpy } = installOpenExternalSpy()
      registerFileNameResolver(async () => {
        throw new Error('元数据接口不可用')
      })

      await openProtectedFilePreview({ fileId: 42, mode: 'download' })

      expect(openSpy).toHaveBeenCalledTimes(1)
      const calledUrl = openSpy.mock.calls[0]?.[0] ?? ''
      expect(calledUrl.endsWith('fileName=')).toBe(true)
    })
  })
})
