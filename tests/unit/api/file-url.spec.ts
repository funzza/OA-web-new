import { describe, it, expect, afterEach } from 'vitest'
import {
  buildFileUrlById,
  buildFileUrlByPath,
  getApiBaseUrl,
  DEFAULT_AVATAR_SVG,
  DEFAULT_LOGO_SVG
} from '@/api/file-url'
import { configurePlatformAdapters, resetPlatformAdaptersForTest } from '@/core/platform'

/**
 * 文件 URL 底座纯函数测试（T-0082 平台薄适配层接线）
 * 后端对照：
 * - ShiroConfig.java:86 `/dlfile/** = anon` 免鉴权通道（严禁拼接查询串凭据）
 * - FileController.java:210-215 `/dlid/{fileId}/1` 受保护通道（legacy query credential 暂保留）
 */
describe('文件与图片 URL 工具纯函数 (tests/unit/api/file-url.spec.ts)', () => {
  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('getApiBaseUrl 委托平台 resolveApiBaseUrl 动态解析（默认回落 /oa）', () => {
    // 未配置 VITE_API_BASE_URL 时走默认 Web 适配器兜底 /oa
    expect(getApiBaseUrl()).toBe('/oa')
  })

  it('getApiBaseUrl 支持运行时动态换服（每次调用实时求值，尾斜杠归一）', () => {
    configurePlatformAdapters({ runtime: { getApiBaseUrl: () => 'https://dyn.example.com/oa/' } })
    expect(getApiBaseUrl()).toBe('https://dyn.example.com/oa')

    // 复位后立即恢复默认，验证零模块级缓存
    resetPlatformAdaptersForTest()
    expect(getApiBaseUrl()).toBe('/oa')
  })

  it('buildFileUrlById: 空值返回空字符串', () => {
    expect(buildFileUrlById(null)).toBe('')
    expect(buildFileUrlById(undefined)).toBe('')
    expect(buildFileUrlById('')).toBe('')
  })

  it('buildFileUrlById: 受保护 /dlid 通道保留 legacy query credential（兼容至 T-0085~87）', () => {
    const url = buildFileUrlById(12345, 'test-token-value')
    expect(url).toContain('/dlid/12345/1?token=test-token-value')

    // 特殊字符自动 URI 编码
    const encodedUrl = buildFileUrlById('doc-99', 'token with spaces&symbols=1')
    expect(encodedUrl).toContain(encodeURIComponent('token with spaces&symbols=1'))

    // 未传凭据时仅输出路径
    expect(buildFileUrlById(12345)).toBe('/oa/dlid/12345/1')
  })

  it('buildFileUrlByPath: 空路径返回空字符串', () => {
    expect(buildFileUrlByPath(null)).toBe('')
    expect(buildFileUrlByPath('')).toBe('')
  })

  it('buildFileUrlByPath: 完整 http(s) 外链保持原样', () => {
    expect(buildFileUrlByPath('https://example.com/photo.jpg')).toBe(
      'https://example.com/photo.jpg'
    )
    expect(buildFileUrlByPath('http://cdn.hf.com/avatar.png')).toBe('http://cdn.hf.com/avatar.png')
  })

  it('buildFileUrlByPath: 相对路径补全 /dlfile 前缀且不再拼接任何查询串凭据（SEC-009 收口）', () => {
    // ShiroConfig.java:86 `/dlfile/** = anon` 免鉴权，运行时输出零凭据
    expect(buildFileUrlByPath('images/avatar.png')).toBe('/oa/dlfile/images/avatar.png')
    expect(buildFileUrlByPath('images/avatar.png?v=1')).toBe('/oa/dlfile/images/avatar.png?v=1')
    expect(buildFileUrlByPath('/already/rooted.png')).toBe('/oa/dlfile/already/rooted.png')
  })

  it('buildFileUrlByPath: legacy 兼容第二参数传与不传输出完全一致（T-0086 清理 / T-0087 删参）', () => {
    expect(buildFileUrlByPath('images/avatar.png', 'my-token')).toBe(
      buildFileUrlByPath('images/avatar.png')
    )
    expect(buildFileUrlByPath('images/avatar.png', 'my-token')).not.toContain('token=')
    expect(buildFileUrlByPath('images/avatar.png?v=1', 'my-token')).toBe(
      '/oa/dlfile/images/avatar.png?v=1'
    )
  })

  it('内置 SVG 占位使用 currentColor 且无硬编码色值', () => {
    expect(DEFAULT_AVATAR_SVG).toContain('data:image/svg+xml')
    expect(DEFAULT_AVATAR_SVG).toContain('currentColor')
    expect(DEFAULT_LOGO_SVG).toContain('data:image/svg+xml')
    expect(DEFAULT_LOGO_SVG).toContain('currentColor')
  })
})
