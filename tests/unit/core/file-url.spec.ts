import { describe, expect, it } from 'vitest'
import {
  buildFileUrlById,
  buildFileUrlByPath,
  DEFAULT_AVATAR_SVG,
  DEFAULT_LOGO_SVG
} from '@/api/file-url'

describe('文件与图片 URL 工具纯函数 (file-url.spec.ts)', () => {
  it('buildFileUrlById: 空值返回空字符串', () => {
    expect(buildFileUrlById(null)).toBe('')
    expect(buildFileUrlById(undefined)).toBe('')
    expect(buildFileUrlById('')).toBe('')
  })

  it('buildFileUrlById: 携带 fileId 与 token 拼接标准下载地址', () => {
    const url = buildFileUrlById(12345, 'test-token-value')
    expect(url).toContain('/dlid/12345/1?token=test-token-value')
  })

  it('buildFileUrlById: token 含特殊字符自动进行 URI 编码', () => {
    const url = buildFileUrlById('doc-99', 'token with spaces&symbols=1')
    expect(url).toContain(encodeURIComponent('token with spaces&symbols=1'))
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

  it('buildFileUrlByPath: 相对路径补全 /dlfile/ 前缀且 legacy query credential 占位参数被完全忽略', () => {
    // T-0082 安全收口（SEC-009）：/dlfile/** 为 ShiroConfig.java:86 anon 免鉴权通道，
    // 后端从不校验查询串凭据，运行时严禁输出任何 legacy query credential。
    // 传与不传第二占位参数（T-0086 清理调用 / T-0087 删参落锁）输出完全一致。
    const urlWithLegacyArg = buildFileUrlByPath('/imgGoods/1.jpg', '任意旧凭据')
    expect(urlWithLegacyArg).toBe('/oa/dlfile/imgGoods/1.jpg')
    expect(urlWithLegacyArg).not.toContain('任意旧凭据')
    expect(urlWithLegacyArg.toLowerCase()).not.toContain('token')

    const urlWithoutLegacyArg = buildFileUrlByPath('/imgGoods/1.jpg')
    expect(urlWithLegacyArg).toBe(urlWithoutLegacyArg)

    const relativeUrl = buildFileUrlByPath('images/avatar.png')
    expect(relativeUrl).toBe('/oa/dlfile/images/avatar.png')

    const urlWithQuery = buildFileUrlByPath('images/avatar.png?v=1', '任意旧凭据')
    expect(urlWithQuery).toBe('/oa/dlfile/images/avatar.png?v=1')
    expect(urlWithQuery.toLowerCase()).not.toContain('token')
  })

  it('内置 SVG 占位使用 currentColor 且无硬编码色值', () => {
    expect(DEFAULT_AVATAR_SVG).toContain('data:image/svg+xml')
    expect(DEFAULT_AVATAR_SVG).toContain('currentColor')
    expect(DEFAULT_LOGO_SVG).toContain('data:image/svg+xml')
    expect(DEFAULT_LOGO_SVG).toContain('currentColor')
  })
})
