import { describe, expect, it } from 'vitest'
import { escapeHtml } from '@/core/utils/escapeHtml'

describe('统一 HTML 实体转义纯函数 (escapeHtml.ts / SEC-017)', () => {
  it('空值与原始类型安全转换', () => {
    expect(escapeHtml(null)).toBe('')
    expect(escapeHtml(undefined)).toBe('')
    expect(escapeHtml('')).toBe('')
    expect(escapeHtml(0)).toBe('0')
    expect(escapeHtml(42.5)).toBe('42.5')
    expect(escapeHtml(false)).toBe('false')
  })

  it('完整转义 & < > " \' 五类危险 HTML 字符', () => {
    expect(escapeHtml(`<img src="x" onerror='alert(1)&2'>`)).toBe(
      '&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&amp;2&#39;&gt;'
    )
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    )
  })
})
