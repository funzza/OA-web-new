import { describe, expect, it } from 'vitest'
import {
  formatDateSafe,
  formatDateText,
  formatDateYmd,
  isPageJumpOk,
  pad2,
  toDateInputValue
} from '@/core/utils/dateFormat'

describe('core/utils/dateFormat', () => {
  describe('pad2', () => {
    it('pads single-digit numbers with a leading zero', () => {
      expect(pad2(0)).toBe('00')
      expect(pad2(3)).toBe('03')
      expect(pad2(9)).toBe('09')
      expect(pad2(10)).toBe('10')
      expect(pad2(23)).toBe('23')
    })
  })

  describe('formatDateSafe / formatDateText / formatDateYmd / toDateInputValue', () => {
    it('formats Date instances with default and custom patterns', () => {
      const date = new Date(2026, 2, 5, 9, 8, 7)
      expect(formatDateSafe(date)).toBe('2026-03-05')
      expect(formatDateSafe(date, 'YYYY-MM')).toBe('2026-03')
      expect(formatDateSafe(date, 'MM')).toBe('03')
      expect(formatDateSafe(date, 'YYYY-MM-DD HH:mm:ss')).toBe('2026-03-05 09:08:07')
      expect(formatDateText(date, 'YYYY/MM/DD')).toBe('2026/03/05')
      expect(formatDateYmd(date)).toBe('2026-03-05')
      expect(toDateInputValue(date)).toBe('2026-03-05')
    })

    it('formats 13-digit ms and 10-digit sec numeric and string timestamps', () => {
      const localDate = new Date(2026, 5, 15, 14, 30, 45)
      const ms = localDate.getTime()
      const sec = Math.floor(ms / 1000)

      expect(formatDateSafe(ms)).toBe('2026-06-15')
      expect(formatDateSafe(ms, 'YYYY-MM-DD HH:mm:ss')).toBe('2026-06-15 14:30:45')
      expect(formatDateSafe(String(ms))).toBe('2026-06-15')
      expect(formatDateSafe(sec)).toBe('2026-06-15')
      expect(formatDateSafe(String(sec), 'YYYY-MM-DD HH:mm:ss')).toBe('2026-06-15 14:30:45')
      expect(formatDateYmd(ms)).toBe('2026-06-15')
      expect(toDateInputValue(String(ms))).toBe('2026-06-15')
    })

    it('formats YYYY-MM-DD, YYYY/MM/DD, datetime and ISO strings', () => {
      expect(formatDateYmd('2026-03-05')).toBe('2026-03-05')
      expect(formatDateYmd('2026/3/5')).toBe('2026-03-05')
      expect(formatDateText('2026-03-05 09:08:07', 'YYYY-MM-DD HH:mm:ss')).toBe(
        '2026-03-05 09:08:07'
      )
      expect(formatDateText('2026-03-05T09:08:07', 'YYYY-MM-DD HH:mm:ss')).toBe(
        '2026-03-05 09:08:07'
      )
      expect(toDateInputValue('2026-03-05 00:00:00')).toBe('2026-03-05')
      expect(formatDateYmd('2026-03-05T12:00:00.000Z')).toMatch(/^2026-03-0[56]$/)
    })

    it('guards against Jackson empty string turning into 1970-01-01 and handles invalid inputs', () => {
      const invalidInputs: unknown[] = [
        null,
        undefined,
        '',
        '   ',
        Number.NaN,
        Number.POSITIVE_INFINITY,
        new Date('invalid'),
        'not-a-date',
        '2026-02-31',
        '2026-13-01',
        true,
        false,
        {},
        []
      ]
      for (const value of invalidInputs) {
        expect(formatDateSafe(value)).toBe('')
        expect(formatDateSafe(value, 'YYYY-MM-DD', '—')).toBe('—')
        expect(formatDateText(value, 'YYYY-MM-DD', '-')).toBe('-')
        expect(formatDateYmd(value, '-')).toBe('-')
        expect(toDateInputValue(value)).toBe('')
      }
    })
  })

  describe('isPageJumpOk', () => {
    it('accepts valid integer page jumps within [1, pages]', () => {
      expect(isPageJumpOk(1, 5)).toBe(true)
      expect(isPageJumpOk(5, 5)).toBe(true)
      expect(isPageJumpOk('2', 5)).toBe(true)
      expect(isPageJumpOk(' 3 ', '10')).toBe(true)
    })

    it('rejects out-of-range, non-integer, empty string and invalid values', () => {
      expect(isPageJumpOk(0, 5)).toBe(false)
      expect(isPageJumpOk(-1, 5)).toBe(false)
      expect(isPageJumpOk(6, 5)).toBe(false)
      expect(isPageJumpOk(1.5, 5)).toBe(false)
      expect(isPageJumpOk(1, 0)).toBe(false)
      expect(isPageJumpOk(1, -2)).toBe(false)
      expect(isPageJumpOk('', 5)).toBe(false)
      expect(isPageJumpOk('   ', 5)).toBe(false)
      expect(isPageJumpOk(1, '')).toBe(false)
      expect(isPageJumpOk(null, 5)).toBe(false)
      expect(isPageJumpOk(undefined, 5)).toBe(false)
      expect(isPageJumpOk(Number.NaN, 5)).toBe(false)
      expect(isPageJumpOk(Number.POSITIVE_INFINITY, 5)).toBe(false)
      expect(isPageJumpOk('abc', 5)).toBe(false)
      expect(isPageJumpOk(true, 5)).toBe(false)
    })
  })
})
