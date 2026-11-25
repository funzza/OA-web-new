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

  it('buildFileUrlById: 仅按 fileId 拼接受保护 /dlid 路径且绝不拼接查询串凭据（SEC-009 删参落锁）', () => {
    const url = buildFileUrlById(12345)
    expect(url).toBe('/oa/dlid/12345/1')
    expect(url.toLowerCase()).not.toContain('token')
  })

  it('buildFileUrlById: fileId 含特殊字符自动进行 URI 编码', () => {
    const url = buildFileUrlById('doc/99 with spaces')
    expect(url).toBe(`/oa/dlid/${encodeURIComponent('doc/99 with spaces')}/1`)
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

  it('buildFileUrlByPath: 相对路径补全 /dlfile/ 前缀且零查询串凭据（SEC-009 删参落锁）', () => {
    // T-0087 删参落锁：/dlfile/** 为 ShiroConfig.java:86 anon 免鉴权通道，
    // 已彻底移除过渡形参，运行时严禁输出任何查询串凭据。
    const rootedUrl = buildFileUrlByPath('/imgGoods/1.jpg')
    expect(rootedUrl).toBe('/oa/dlfile/imgGoods/1.jpg')
    expect(rootedUrl.toLowerCase()).not.toContain('token')

    const relativeUrl = buildFileUrlByPath('images/avatar.png')
    expect(relativeUrl).toBe('/oa/dlfile/images/avatar.png')

    const urlWithQuery = buildFileUrlByPath('images/avatar.png?v=1')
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
