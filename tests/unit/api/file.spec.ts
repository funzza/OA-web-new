import { describe, it, expect, afterEach, vi } from 'vitest'
import { http } from '@/core/http'
import {
  buildAuthorizedFileDownloadUrl,
  buildNotLoginFilePreviewHashUrl,
  buildOnlinePreviewUrl,
  getFileAccessResultApi,
  getFileNameApi,
  requestFileAccessApi
} from '@/api/file'
import { configurePlatformAdapters, resetPlatformAdaptersForTest } from '@/core/platform'

/**
 * 文件上传/下载/免登授权 API 底座测试（T-0082 平台薄适配层接线）
 * 后端对照：
 * - OnlinePreviewController.java:159-232 方法签名不含 token（SEC-006 冗余凭据收口实证）
 * - FileController.java:363-375 /authorizedFileDownload（一次性 isExecuted 语义）
 * - FileAccessController.java:55-89 免登申请与轮询
 */
describe('通用文件访问 API 底座 (tests/unit/api/file.spec.ts)', () => {
  afterEach(() => {
    resetPlatformAdaptersForTest()
    vi.restoreAllMocks()
  })

  it('buildNotLoginFilePreviewHashUrl: 基址经平台解析（默认保留 origin，自动兼容灰度子路径）', () => {
    const expectedHash = `#/notLoginOnlineFilePreview/Index?fileId=909&fileName=${encodeURIComponent('secret docx.pdf')}`
    const url = buildNotLoginFilePreviewHashUrl(909, 'secret docx.pdf')
    // jsdom 默认 origin + BASE_URL(/)，不再直读 window.location 四属性
    expect(url).toBe(`${window.location.origin}/${expectedHash}`)

    // 灰度子路径 /next/ 由平台 getPublicBaseUrl 注入后自动保留
    configurePlatformAdapters({ runtime: { getPublicBaseUrl: () => '/next/' } })
    const grayUrl = buildNotLoginFilePreviewHashUrl(909, 'secret docx.pdf')
    expect(grayUrl).toBe(`${window.location.origin}/next/${expectedHash}`)
  })

  it('buildNotLoginFilePreviewHashUrl: 显式 origin 入参优先（外部调用点兼容）', () => {
    const url = buildNotLoginFilePreviewHashUrl(1, 'a.pdf', 'https://ext.example.com')
    expect(url).toBe(
      'https://ext.example.com/#/notLoginOnlineFilePreview/Index?fileId=1&fileName=a.pdf'
    )
  })

  it('buildOnlinePreviewUrl: 仅输出 fileId/c/b/clientType 且不再携带冗余凭据（SEC-006 收口）', () => {
    const url = buildOnlinePreviewUrl({ fileId: 909, staffId: 7, entId: 3 })
    expect(url).toBe('/oa/onlinePreview?fileId=909&c=7&b=3&clientType=web')

    // token 为可选忽略过渡字段：无论传与不传，输出零凭据（后端签名不读取）
    const withToken = buildOnlinePreviewUrl({
      fileId: 909,
      token: 'legacy-token',
      staffId: 7,
      entId: 3
    })
    expect(withToken).toBe('/oa/onlinePreview?fileId=909&c=7&b=3&clientType=web')
    expect(withToken).not.toContain('token=')

    // 空 staffId/entId 输出空串占位（保持既有契约占位结构）
    const minimal = buildOnlinePreviewUrl({ fileId: 'abc/1' })
    expect(minimal).toBe('/oa/onlinePreview?fileId=abc%2F1&c=&b=&clientType=web')
  })

  it('buildAuthorizedFileDownloadUrl: 一次性授权下载通道格式保持不变（FileController.java:363-375）', () => {
    expect(buildAuthorizedFileDownloadUrl(909, 12345)).toBe(
      '/oa/authorizedFileDownload?fileId=909&down=1&reqId=12345'
    )
    expect(buildAuthorizedFileDownloadUrl('a1', 'b2')).toBe(
      '/oa/authorizedFileDownload?fileId=a1&down=1&reqId=b2'
    )
  })

  it('getFileNameApi / requestFileAccessApi / getFileAccessResultApi: 请求路径与参数契约零改动', async () => {
    const getSpy = vi.spyOn(http, 'get')

    getSpy.mockResolvedValueOnce('真实文件名.pdf')
    await expect(getFileNameApi(401)).resolves.toBe('真实文件名.pdf')
    expect(getSpy).toHaveBeenNthCalledWith(1, '/getFileName', { fileId: 401 })

    getSpy.mockResolvedValueOnce(666)
    await expect(
      requestFileAccessApi({ fileId: 401, requesterName: '李某', accessType: 1 })
    ).resolves.toBe(666)
    expect(getSpy).toHaveBeenNthCalledWith(2, '/fileAccess/requestFileAccess', {
      fileId: 401,
      requesterName: '李某',
      accessType: 1
    })

    getSpy.mockResolvedValueOnce(1)
    await expect(getFileAccessResultApi(666)).resolves.toBe(1)
    expect(getSpy).toHaveBeenNthCalledWith(3, '/fileAccess/getResult', { reqId: 666 })
  })
})
