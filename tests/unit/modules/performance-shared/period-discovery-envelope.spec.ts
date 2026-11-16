/**
 * T-0043 周期发现解析双形态单测（api 剥壳载荷 vs 完整信封）。
 *
 * 背景：api 层 http.request 成功剥壳返回 Result.data 本体
 * （src/core/http/instance.ts:229），各 api 模块因此有的返裸载荷（items 在
 * 顶层）、有的返完整信封（.data 携带）；共享层 parsePeriodDiscovery 现按
 * 形状同时接受两形态，各 entryClass 严格校验语义（HANDLING fail-closed、
 * 畸形 serverDefault 降级、无效周期抛错）逐条不变。
 */
import { describe, expect, it } from 'vitest'
import { parsePeriodDiscovery } from '@/modules/performance-shared/periodDiscovery'
import { PERIOD_ENTRY_CLASS } from '@/modules/performance-shared/periodDiscoveryEntryClass'

const items = [
  { periodType: 'MONTHLY', periodKey: '2026-09', periodStatus: 'OPEN' },
  { periodType: 'MONTHLY', periodKey: '2026-10', periodStatus: 'DRAFT', configWritable: true },
  { periodType: 'QUARTERLY', periodKey: '2026-Q3', periodStatus: 'PREFLIGHTED' }
]

describe('T-0043 parsePeriodDiscovery 载荷双形态', () => {
  it('剥壳载荷（items 在顶层，api 层 http.request 剥壳契约）正确解析', () => {
    expect(parsePeriodDiscovery({ items, serverDefault: items[1] }, null)).toEqual({
      items,
      serverDefault: items[1]
    })
  })

  it('完整 Result 信封（{code,message,data}）正确解析（向后兼容）', () => {
    const envelope = { code: 0, message: 'success', data: { items, serverDefault: null } }
    expect(parsePeriodDiscovery(envelope, null)).toEqual({ items, serverDefault: null })
  })

  it('最小 Result 信封（{code,data}，v2-eval api 形态）正确解析', () => {
    expect(
      parsePeriodDiscovery({ code: 0, data: { items, serverDefault: items[0] } }, null)
    ).toEqual({ items, serverDefault: items[0] })
  })

  it('HANDLING：剥壳载荷下畸形 serverDefault 仍降级 null（fail closed 语义不变）', () => {
    const badDefault = { items, serverDefault: { periodType: 'MONTHLY' } }
    expect(parsePeriodDiscovery(badDefault, PERIOD_ENTRY_CLASS.HANDLING)).toEqual({
      items,
      serverDefault: null
    })
    // 不在列表中的 serverDefault 同理降级
    const offList = { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2099-01' } }
    expect(parsePeriodDiscovery(offList, PERIOD_ENTRY_CLASS.HANDLING).serverDefault).toBeNull()
  })

  it('HANDLING：权威缺失（serverDefault 为 null）→ 解析通过但权威不可用由调用方判定', () => {
    expect(
      parsePeriodDiscovery({ items, serverDefault: null }, PERIOD_ENTRY_CLASS.HANDLING)
    ).toEqual({ items, serverDefault: null })
  })

  it('非 HANDLING：剥壳载荷下畸形/离列表 serverDefault 仍逐条抛错（严格语义不变）', () => {
    expect(() =>
      parsePeriodDiscovery(
        { items, serverDefault: { periodType: 'MONTHLY' } },
        PERIOD_ENTRY_CLASS.HISTORY
      )
    ).toThrow('默认考核周期标识无效')
    expect(() =>
      parsePeriodDiscovery(
        { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2099-01' } },
        PERIOD_ENTRY_CLASS.CONFIG
      )
    ).toThrow('默认考核周期不在当前可读周期中')
  })

  it('无效周期与非数组 items 在两形态下抛错文案不变', () => {
    expect(() =>
      parsePeriodDiscovery(
        { items: [...items, { periodType: 'MONTHLY' }], serverDefault: null },
        null
      )
    ).toThrow('周期发现响应包含无效周期')
    expect(() => parsePeriodDiscovery({ serverDefault: null }, null)).toThrow(
      '周期发现响应无效，请稍后重试'
    )
    expect(() => parsePeriodDiscovery({ code: 0, data: {} }, null)).toThrow(
      '周期发现响应无效，请稍后重试'
    )
    expect(() => parsePeriodDiscovery(null, null)).toThrow('周期发现响应无效，请稍后重试')
  })
})
