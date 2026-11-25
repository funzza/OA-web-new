import { describe, expect, it } from 'vitest'
import {
  formatDisplayWfTitle,
  hasFlowFieldValue,
  missingOf,
  optionalStatus,
  requiredStatus
} from '@/flow/utils/flowProgress'

describe('flow/utils/flowProgress', () => {
  describe('hasFlowFieldValue', () => {
    it('returns false for null, undefined, blank strings, empty arrays, NaN/Infinity and Invalid Date', () => {
      expect(hasFlowFieldValue(null)).toBe(false)
      expect(hasFlowFieldValue(undefined)).toBe(false)
      expect(hasFlowFieldValue('')).toBe(false)
      expect(hasFlowFieldValue('   \t\n ')).toBe(false)
      expect(hasFlowFieldValue([])).toBe(false)
      expect(hasFlowFieldValue(Number.NaN)).toBe(false)
      expect(hasFlowFieldValue(Number.POSITIVE_INFINITY)).toBe(false)
      expect(hasFlowFieldValue(new Date('invalid'))).toBe(false)
    })

    it('preserves 0, false, non-empty strings, arrays, valid Dates and objects as filled', () => {
      expect(hasFlowFieldValue(0)).toBe(true)
      expect(hasFlowFieldValue(-1)).toBe(true)
      expect(hasFlowFieldValue(3.14)).toBe(true)
      expect(hasFlowFieldValue(false)).toBe(true)
      expect(hasFlowFieldValue(true)).toBe(true)
      expect(hasFlowFieldValue('0')).toBe(true)
      expect(hasFlowFieldValue('报销')).toBe(true)
      expect(hasFlowFieldValue(['a'])).toBe(true)
      expect(hasFlowFieldValue(new Date(2026, 0, 1))).toBe(true)
      expect(hasFlowFieldValue({ id: 1 })).toBe(true)
    })
  })

  describe('formatDisplayWfTitle', () => {
    it('returns fallback for null, undefined, empty or underscore-only titles', () => {
      expect(formatDisplayWfTitle(null)).toBe('—')
      expect(formatDisplayWfTitle(undefined)).toBe('—')
      expect(formatDisplayWfTitle('')).toBe('—')
      expect(formatDisplayWfTitle('___')).toBe('—')
      expect(formatDisplayWfTitle(' _  _ ')).toBe('—')
      expect(formatDisplayWfTitle('', '暂无标题')).toBe('暂无标题')
    })

    it('collapses consecutive/spaced underscores and trims leading/trailing underscores', () => {
      expect(formatDisplayWfTitle('__费用报销__张三__')).toBe('费用报销_张三')
      expect(formatDisplayWfTitle('费用报销_  _2026-03-01')).toBe('费用报销_2026-03-01')
      expect(formatDisplayWfTitle('  _A___B_ _ _C_ ')).toBe('A_B_C')
      expect(formatDisplayWfTitle('正常流程标题_2026')).toBe('正常流程标题_2026')
    })
  })

  describe('requiredStatus & optionalStatus', () => {
    it('computes required section status based on edit mode and missing count', () => {
      expect(requiredStatus(true, 0)).toBe('done')
      expect(requiredStatus(true, 2)).toBe('todo')
      expect(requiredStatus(false, 3)).toBe('done')
      expect(requiredStatus(false, 0)).toBe('done')
    })

    it('computes optional section status based on content presence', () => {
      expect(optionalStatus(true)).toBe('done')
      expect(optionalStatus(false)).toBe('optional')
    })
  })

  describe('missingOf', () => {
    it('collects only labels whose field values are empty', () => {
      const missing = missingOf([
        ['申请人', '张三'],
        ['金额', 0],
        ['是否含税', false],
        ['项目名称', ''],
        ['原因', '   '],
        ['审批附件', []],
        ['开始日期', null],
        ['备注', undefined],
        ['天数', Number.NaN],
        ['明细项', [{ id: 1 }]]
      ])

      expect(missing).toEqual(['项目名称', '原因', '审批附件', '开始日期', '备注', '天数'])
    })
  })
})
