import { describe, expect, it } from 'vitest'
import {
  isEmptyScalar,
  isNonNegativeInteger,
  isNonblankString,
  isPeriodIdentity,
  isPositiveInteger,
  trimToEmpty,
  trimToNull
} from '@/core/utils/valueGuards'
import {
  isNonNegativeInteger as evalInternalIsNonNegativeInteger,
  isPositiveInteger as evalInternalIsPositiveInteger
} from '@/api/performance-v2-eval/internal'

describe('core/utils/valueGuards', () => {
  describe('isPositiveInteger', () => {
    it('accepts finite positive integers', () => {
      expect(isPositiveInteger(1)).toBe(true)
      expect(isPositiveInteger(42)).toBe(true)
      expect(isPositiveInteger(Number.MAX_SAFE_INTEGER)).toBe(true)
    })

    it('rejects zero, negatives, floats, Jackson empty string, strings and non-numbers', () => {
      const invalidValues: unknown[] = [
        0,
        -1,
        1.5,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
        '',
        ' ',
        '1',
        '0',
        null,
        undefined,
        true,
        false,
        {},
        []
      ]
      for (const value of invalidValues) {
        expect(isPositiveInteger(value)).toBe(false)
      }
    })
  })

  describe('isNonNegativeInteger', () => {
    it('accepts zero and positive integers', () => {
      expect(isNonNegativeInteger(0)).toBe(true)
      expect(isNonNegativeInteger(1)).toBe(true)
      expect(isNonNegativeInteger(100)).toBe(true)
    })

    it('strictly rejects numeric strings, Jackson empty string, negatives and floats', () => {
      const invalidValues: unknown[] = [
        -1,
        0.5,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        '',
        '0',
        '12',
        null,
        undefined,
        false,
        {}
      ]
      for (const value of invalidValues) {
        expect(isNonNegativeInteger(value)).toBe(false)
      }
    })

    it('matches performance-v2-eval/internal re-exports', () => {
      expect(evalInternalIsPositiveInteger).toBe(isPositiveInteger)
      expect(evalInternalIsNonNegativeInteger).toBe(isNonNegativeInteger)
    })
  })

  describe('string and scalar guards', () => {
    it('validates nonblank strings', () => {
      expect(isNonblankString('ok')).toBe(true)
      expect(isNonblankString('  padded  ')).toBe(true)
      expect(isNonblankString('')).toBe(false)
      expect(isNonblankString('   \t\n  ')).toBe(false)
      expect(isNonblankString(null)).toBe(false)
      expect(isNonblankString(undefined)).toBe(false)
      expect(isNonblankString(0)).toBe(false)
      expect(isNonblankString(123)).toBe(false)
    })

    it('trims strings via trimToNull and trimToEmpty', () => {
      expect(trimToNull('  abc  ')).toBe('abc')
      expect(trimToNull('')).toBeNull()
      expect(trimToNull('   ')).toBeNull()
      expect(trimToNull(null)).toBeNull()
      expect(trimToNull(undefined)).toBeNull()
      expect(trimToNull(0)).toBeNull()

      expect(trimToEmpty('  abc  ')).toBe('abc')
      expect(trimToEmpty('')).toBe('')
      expect(trimToEmpty('   ')).toBe('')
      expect(trimToEmpty(null)).toBe('')
      expect(trimToEmpty(undefined)).toBe('')
      expect(trimToEmpty(42)).toBe('')
    })

    it('handles Jackson empty string while preserving 0 and false in isEmptyScalar', () => {
      expect(isEmptyScalar(null)).toBe(true)
      expect(isEmptyScalar(undefined)).toBe(true)
      expect(isEmptyScalar('')).toBe(true)
      expect(isEmptyScalar('   \n\t ')).toBe(true)

      expect(isEmptyScalar(0)).toBe(false)
      expect(isEmptyScalar(false)).toBe(false)
      expect(isEmptyScalar(true)).toBe(false)
      expect(isEmptyScalar('0')).toBe(false)
      expect(isEmptyScalar('text')).toBe(false)
      expect(isEmptyScalar({})).toBe(false)
    })
  })

  describe('isPeriodIdentity', () => {
    it('accepts MONTHLY, QUARTERLY, ANNUAL and other authoritative periodType strings', () => {
      expect(isPeriodIdentity({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(true)
      expect(isPeriodIdentity({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(true)
      expect(isPeriodIdentity({ periodType: 'ANNUAL', periodKey: '2026' })).toBe(true)
      expect(
        isPeriodIdentity({ periodType: 'QUARTERLY', periodKey: '2026-Q4', label: '2026年Q4' })
      ).toBe(true)
    })

    it('rejects null, primitives, arrays and missing or blank periodType/periodKey', () => {
      const invalidValues: unknown[] = [
        null,
        undefined,
        'MONTHLY',
        123,
        [],
        {},
        { periodType: '', periodKey: '2026-08' },
        { periodType: '   ', periodKey: '2026-08' },
        { periodType: 'MONTHLY', periodKey: '' },
        { periodType: 'MONTHLY', periodKey: '   ' },
        { periodType: 1, periodKey: '2026-08' },
        { periodType: 'MONTHLY', periodKey: null }
      ]
      for (const value of invalidValues) {
        expect(isPeriodIdentity(value)).toBe(false)
      }
    })
  })
})
