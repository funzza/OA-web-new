import { describe, expect, it } from 'vitest'
import {
  codedError,
  extractPreviewAuthorityRef,
  generateIdempotencyKey,
  isEmptyScalar,
  isNonNegativeInteger,
  isNonblankString,
  isPositiveInteger,
  normalizeEnabledVersionId,
  requirePreviewAuthorityRef,
  trimToEmpty,
  trimToNull,
  unavailableOptionValue
} from '@/modules/performance-shared'

describe('performance-shared 预览授权提取与协议辅助函数', () => {
  it('extractPreviewAuthorityRef 支持完整预览对象、previewAuthority 对象与裸字符串，并自动 trim', () => {
    expect(extractPreviewAuthorityRef({ previewAuthority: { ref: '  abc123XYZ  ' } })).toBe(
      'abc123XYZ'
    )
    expect(extractPreviewAuthorityRef({ previewAuthority: '  plain-ref  ' })).toBe('plain-ref')
    expect(extractPreviewAuthorityRef({ ref: '  direct-ref  ' })).toBe('direct-ref')
    expect(extractPreviewAuthorityRef('  bare-token  ')).toBe('bare-token')
  })

  it('extractPreviewAuthorityRef 无 options 时对无效/Jackson 空串安全返回 null', () => {
    expect(extractPreviewAuthorityRef(null)).toBeNull()
    expect(extractPreviewAuthorityRef(undefined)).toBeNull()
    expect(extractPreviewAuthorityRef('')).toBeNull()
    expect(extractPreviewAuthorityRef('   ')).toBeNull()
    expect(extractPreviewAuthorityRef({})).toBeNull()
    expect(extractPreviewAuthorityRef({ previewAuthority: null })).toBeNull()
    expect(extractPreviewAuthorityRef({ previewAuthority: '' })).toBeNull()
    expect(extractPreviewAuthorityRef({ previewAuthority: { ref: '' } })).toBeNull()
    expect(extractPreviewAuthorityRef({ previewAuthority: { ref: '   ' } })).toBeNull()
    expect(extractPreviewAuthorityRef({ previewAuthority: { ref: 123 } })).toBeNull()
  })

  it('extractPreviewAuthorityRef 带 options 及 requirePreviewAuthorityRef 在无效时按约抛错', () => {
    const customErr = new Error('自定义授权失效')
    expect(() =>
      extractPreviewAuthorityRef({ previewAuthority: { ref: '' } }, { onInvalid: () => customErr })
    ).toThrow(customErr)

    let caughtCode = ''
    let caughtMessage = ''
    try {
      extractPreviewAuthorityRef(null, { code: 'PERF_CUSTOM_STALE', message: '预览已失效' })
    } catch (err: unknown) {
      if (err instanceof Error) {
        caughtMessage = err.message
        caughtCode = String(Reflect.get(err, 'code'))
      }
    }
    expect(caughtCode).toBe('PERF_CUSTOM_STALE')
    expect(caughtMessage).toBe('预览已失效')

    expect(requirePreviewAuthorityRef({ ref: '  ok-ref ' })).toBe('ok-ref')
    expect(() => requirePreviewAuthorityRef({ ref: ' ' })).toThrow('缺少可用的预览授权')
  })

  it('codedError 构造带稳定 code 与可选 name 的 Error 实例', () => {
    const err = codedError('PERF_PREVIEW_STALE', '缺少可用预览', 'PreviewProtocolError')
    expect(err).toBeInstanceOf(Error)
    expect(err.code).toBe('PERF_PREVIEW_STALE')
    expect(err.message).toBe('缺少可用预览')
    expect(err.name).toBe('PreviewProtocolError')
  })

  it('normalizeEnabledVersionId 严格执行三态契约（正安全整数 OK / null UNAVAILABLE / 其余 INVALID）', () => {
    expect(normalizeEnabledVersionId(1)).toEqual({ kind: 'OK', id: 1 })
    expect(normalizeEnabledVersionId(Number.MAX_SAFE_INTEGER)).toEqual({
      kind: 'OK',
      id: Number.MAX_SAFE_INTEGER
    })
    expect(normalizeEnabledVersionId(null)).toEqual({ kind: 'UNAVAILABLE', id: null })

    // 缺失 undefined、Jackson 空串 ""、数字串、0、负数、小数、超安全整数均归 INVALID
    expect(normalizeEnabledVersionId(undefined)).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId('')).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId('12')).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId(0)).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId(-3)).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId(1.5)).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId(Number.NaN)).toEqual({ kind: 'INVALID', id: null })
    expect(normalizeEnabledVersionId(Number.MAX_SAFE_INTEGER + 1)).toEqual({
      kind: 'INVALID',
      id: null
    })
    expect(unavailableOptionValue(42)).toBe('__UNAVAILABLE_42__')
  })

  it('performance-shared 正确重导出 valueGuards 与 generateIdempotencyKey', () => {
    expect(isPositiveInteger(5)).toBe(true)
    expect(isPositiveInteger('')).toBe(false)
    expect(isNonNegativeInteger(0)).toBe(true)
    expect(isNonNegativeInteger(-1)).toBe(false)
    expect(isNonblankString('ok')).toBe(true)
    expect(trimToNull('  a  ')).toBe('a')
    expect(trimToEmpty('  ')).toBe('')
    expect(isEmptyScalar(0)).toBe(false)
    expect(isEmptyScalar('')).toBe(true)
    expect(generateIdempotencyKey()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    )
  })
})
