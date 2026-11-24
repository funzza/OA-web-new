import { describe, expect, it } from 'vitest'
import { isUrlText } from '@/modules/flow/project-bid/utils/projectBidPure'

describe('T-0083 projectBidPure LEGACY_URL_REG 锚点安全校验 (SEC-015)', () => {
  it('放行合法 http:// 与 https:// 链接', () => {
    expect(isUrlText('http://www.example.com/notice')).toBe(true)
    expect(isUrlText('https://bid.hongfa.cn/list?page=1&type=2')).toBe(true)
    expect(isUrlText('  https://a.b.com  ')).toBe(true)
  })

  it('阻断 javascript: / data: / 尾部注入与协议相对地址伪造', () => {
    expect(isUrlText('javascript:alert(1)//http://www.example.com')).toBe(false)
    expect(isUrlText('javascript:http://www.example.com')).toBe(false)
    expect(isUrlText('data:text/html,//https://www.example.com')).toBe(false)
    expect(isUrlText('http://www.example.com" onclick="alert(1)')).toBe(false)
    expect(isUrlText('//www.example.com/notice')).toBe(false)
    expect(isUrlText('ftp://www.example.com/file.zip')).toBe(false)
    expect(isUrlText('')).toBe(false)
    expect(isUrlText(null)).toBe(false)
  })
})
