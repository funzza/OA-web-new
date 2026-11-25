import { describe, expect, it } from 'vitest'
import {
  formatHandlingPeriodLabel,
  formatPeriodPrefixLabel,
  formatPeriodSuffixLabel,
  isPeriodIdentity,
  periodDiscovery
} from '@/modules/performance-shared'

describe('performance-shared 周期身份守卫与三格式展示标签', () => {
  it('isPeriodIdentity 从 performance-shared 与 periodDiscovery 汇总对象同步导出', () => {
    expect(isPeriodIdentity({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(true)
    expect(isPeriodIdentity({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(true)
    expect(isPeriodIdentity({ periodType: 'ANNUAL', periodKey: '2026' })).toBe(true)
    expect(periodDiscovery.isPeriodIdentity({ periodType: 'MONTHLY', periodKey: '' })).toBe(false)
    expect(isPeriodIdentity({ periodType: '  ', periodKey: '2026-08' })).toBe(false)
    expect(isPeriodIdentity(null)).toBe(false)
    expect(isPeriodIdentity(['MONTHLY', '2026-08'])).toBe(false)
  })

  it('formatHandlingPeriodLabel 既有中文考核期口径保持不变', () => {
    expect(formatHandlingPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(
      '2026年8月考核'
    )
    expect(formatHandlingPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026年第3季度考核'
    )
    expect(formatHandlingPeriodLabel(null)).toBe('')
  })

  it('formatPeriodSuffixLabel 支持半角/全角括号、ANNUAL 与 label 优先，且根治 undefined 错显', () => {
    expect(formatPeriodSuffixLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(
      '2026-08 (月度)'
    )
    expect(formatPeriodSuffixLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026-Q3 (季度)'
    )
    expect(formatPeriodSuffixLabel({ periodType: 'ANNUAL', periodKey: '2026' })).toBe('2026 (年度)')
    expect(
      formatPeriodSuffixLabel(
        { periodType: 'MONTHLY', periodKey: '2026-08' },
        { fullWidthParens: true }
      )
    ).toBe('2026-08（月度）')
    expect(
      formatPeriodSuffixLabel(
        { periodType: 'QUARTERLY', periodKey: '2026-Q3' },
        { fullWidthParens: true }
      )
    ).toBe('2026-Q3（季度）')

    // 服务端 label 优先；Jackson 空串 "" 自动降级回 periodKey + 类型后缀
    expect(
      formatPeriodSuffixLabel({
        periodType: 'MONTHLY',
        periodKey: '2026-08',
        label: '2026年8月月度考核'
      })
    ).toBe('2026年8月月度考核')
    expect(
      formatPeriodSuffixLabel({ periodType: 'MONTHLY', periodKey: '2026-08', label: '' })
    ).toBe('2026-08 (月度)')

    // 未知 periodType 原样返回 periodKey
    expect(formatPeriodSuffixLabel({ periodType: 'CUSTOM', periodKey: '2026-H1' })).toBe('2026-H1')

    // 残缺/空周期绝不输出 "undefined"
    expect(formatPeriodSuffixLabel({ periodType: 'MONTHLY' })).toBe('')
    expect(formatPeriodSuffixLabel({ periodType: 'MONTHLY', periodKey: '' })).toBe('')
    expect(formatPeriodSuffixLabel({})).toBe('')
    expect(formatPeriodSuffixLabel(null)).toBe('')
    expect(formatPeriodSuffixLabel(undefined, { fallback: '-' })).toBe('-')
    expect(periodDiscovery.formatPeriodSuffixLabel({ periodType: 'MONTHLY' })).toBe('')
  })

  it('formatPeriodPrefixLabel 支持月度/季度/年度前缀格式并防御空值与 Jackson 空串', () => {
    expect(formatPeriodPrefixLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(
      '月度 2026-08'
    )
    expect(formatPeriodPrefixLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '季度 2026-Q3'
    )
    expect(formatPeriodPrefixLabel({ periodType: 'ANNUAL', periodKey: '2026' })).toBe('年度 2026')
    expect(formatPeriodPrefixLabel({ periodType: 'CUSTOM', periodKey: '2026-H1' })).toBe(
      'CUSTOM 2026-H1'
    )

    // 残缺/空串回退 fallback
    expect(formatPeriodPrefixLabel(null)).toBe('')
    expect(formatPeriodPrefixLabel(null, '-')).toBe('-')
    expect(formatPeriodPrefixLabel({ periodType: 'MONTHLY', periodKey: '' }, '-')).toBe('-')
    expect(formatPeriodPrefixLabel({ periodType: 'MONTHLY' }, '-')).toBe('-')
    expect(
      periodDiscovery.formatPeriodPrefixLabel({ periodType: 'MONTHLY', periodKey: '2026-09' })
    ).toBe('月度 2026-09')
  })
})
