import { describe, expect, it } from 'vitest'
import { formatMonthDay } from '@/modules/home/composables/formatDate'

describe('首页列表日期 MM-DD 显示 (format-date.spec.ts)', () => {
  it('YYYY-MM-DD 与带时间的字符串都取 MM-DD', () => {
    expect(formatMonthDay('2026-02-23')).toBe('02-23')
    expect(formatMonthDay('2026-10-13 09:30:00')).toBe('10-13')
  })

  it('空值返回空字符串', () => {
    expect(formatMonthDay('')).toBe('')
    expect(formatMonthDay(null)).toBe('')
    expect(formatMonthDay(undefined)).toBe('')
  })

  it('无法识别的格式原样截取前 10 位，不吞信息', () => {
    expect(formatMonthDay('2026/02/23 10:00')).toBe('2026/02/23')
  })
})
