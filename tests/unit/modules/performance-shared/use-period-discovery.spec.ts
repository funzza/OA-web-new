/**
 * T-0035 usePeriodDiscovery composable 差分单测
 * 对照旧 periodDiscoveryMixin.js 行为面（76d3468 基准）：
 * HANDLING 权威钉死/fail-closed、CONFIG 可写优先、同页类型切换 seq 守卫、
 * getPeriodParams 的 pin 语义、页面否决钩子两形态。
 */
import { describe, expect, it, vi } from 'vitest'
import {
  usePeriodDiscovery,
  type PeriodRouteQuery
} from '@/modules/performance-shared/usePeriodDiscovery'
import { PERIOD_AUTHORITY_UNAVAILABLE } from '@/modules/performance-shared/periodDiscovery'
import type { DiscoverPeriodsParams } from '@/modules/performance-shared/useHandlingTypeSwitch'

/** 发现项集合：2026-09 当期办理（OPEN）、2026-10 可配置（DRAFT+configWritable）、Q3 */
const items = [
  { periodType: 'MONTHLY', periodKey: '2026-09', periodStatus: 'OPEN' },
  { periodType: 'MONTHLY', periodKey: '2026-10', periodStatus: 'DRAFT', configWritable: true },
  { periodType: 'QUARTERLY', periodKey: '2026-Q3', periodStatus: 'PREFLIGHTED' }
]

/** 组装被测 composable：discover mock 可编排响应 */
function setup(options: {
  discoverImpl: (params?: DiscoverPeriodsParams) => Promise<unknown>
  route?: { path?: string; query?: PeriodRouteQuery }
  beforePeriodChange?: (period?: unknown) => boolean | Promise<boolean>
  onPeriodChanged?: () => void
}) {
  const discover = vi.fn(options.discoverImpl)
  const onPageChanged = options.onPeriodChanged ?? vi.fn()
  const c = usePeriodDiscovery({
    discover,
    route: options.route,
    beforePeriodChange: options.beforePeriodChange,
    onPeriodChanged: onPageChanged
  })
  return { c, discover, onPageChanged }
}

describe('T-0035 usePeriodDiscovery：HANDLING 权威语义', () => {
  it('无过滤发现：构建 catalog、钉死 serverDefault 权威并回调 onPeriodChanged', async () => {
    const { c, discover, onPageChanged } = setup({
      discoverImpl: () =>
        Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        }),
      route: { path: '/performance/evaluator/score' }
    })
    await c.loadDiscoveredPeriods()
    expect(discover).toHaveBeenCalledWith({ entryClass: 'HANDLING' })
    expect(c.periodDiscovery.discovered).toBe(true)
    expect(c.periodDiscovery.handlingTypeCatalog).toEqual({ MONTHLY: true, QUARTERLY: true })
    expect(c.periodDiscovery.handlingPeriod).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09'
    })
    expect(c.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(c.hasValidPeriod.value).toBe(true)
    expect(onPageChanged).toHaveBeenCalled()
    // HANDLING getPeriodParams 仅回钉死权威
    expect(c.getPeriodParams()).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
  })

  it('权威缺失 fail-closed：authorityUnavailable 态、无回退选择、getPeriodParams 返回 null 身份', async () => {
    const { c } = setup({
      discoverImpl: () => Promise.resolve({ data: { items, serverDefault: null } }),
      route: { path: '/performance/evaluator/score' }
    })
    await c.loadDiscoveredPeriods()
    expect(c.periodAuthorityUnavailable.value).toBe(true)
    expect(c.periodDiscovery.authorityUnavailableReason).toBe(PERIOD_AUTHORITY_UNAVAILABLE)
    expect(c.selectedPeriod.periodKey).toBeNull()
    expect(c.hasValidPeriod.value).toBe(false)
    expect(c.getPeriodParams()).toEqual({ periodType: null, periodKey: null })
    // fail-closed 期间 apply 被拒绝
    expect(c.applyPeriodFromDiscovery(items[0])).toBe(false)
  })

  it('列表重载保留仍有效的原选择（同类型且在列表内）', async () => {
    let call = 0
    const { c } = setup({
      discoverImpl: () =>
        ++call === 1
          ? Promise.resolve({
              data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
            })
          : Promise.resolve({
              data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
            }),
      route: { path: '/performance/evaluator/score' }
    })
    await c.loadDiscoveredPeriods()
    const firstGeneration = c.periodDiscovery.periodGeneration
    await c.loadDiscoveredPeriods()
    expect(c.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(c.periodDiscovery.periodGeneration).toBe(firstGeneration + 1)
  })
})

describe('T-0035 usePeriodDiscovery：CONFIG 选择与错误态', () => {
  it('CONFIG 页选择可写周期；getPeriodParams 回选中周期', async () => {
    const { c, discover } = setup({
      discoverImpl: () =>
        Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        }),
      route: { path: '/performance/settings/templates' }
    })
    await c.loadDiscoveredPeriods()
    expect(discover).toHaveBeenCalledWith({ entryClass: 'CONFIG' })
    expect(c.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(c.selectedPeriodWritable.value).toBe(true)
    expect(c.getPeriodParams()).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
  })

  it('失败态：loading 复位、discovered 置真、error 展示保留消息', async () => {
    const { c } = setup({ discoverImpl: () => Promise.reject(new Error('网络抖动')) })
    await expect(c.loadDiscoveredPeriods()).rejects.toThrow('网络抖动')
    expect(c.periodDiscovery.loading).toBe(false)
    expect(c.periodDiscovery.discovered).toBe(true)
    expect(c.periodDiscovery.error).toBe('网络抖动')
  })
})

describe('T-0035 switchHandlingPeriodType：同页月/季切换', () => {
  it('已钉同类型直接 resolve true 不发请求', async () => {
    const { c, discover } = setup({
      discoverImpl: () =>
        Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        }),
      route: { path: '/performance/evaluator/score' }
    })
    await c.loadDiscoveredPeriods()
    const calls = discover.mock.calls.length
    await expect(c.switchHandlingPeriodType('MONTHLY')).resolves.toBe(true)
    expect(discover.mock.calls.length).toBe(calls)
  })

  it('切换成功：过滤请求携带 periodType、只钉该类型权威；切换的内部 apply 不再重跑守卫', async () => {
    const guard = vi.fn(() => true)
    const { c, discover } = setup({
      discoverImpl: (params) => {
        if (params && params.periodType === 'QUARTERLY') {
          return Promise.resolve({
            data: {
              items: [items[2]],
              serverDefault: { periodType: 'QUARTERLY', periodKey: '2026-Q3' }
            }
          })
        }
        return Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        })
      },
      route: { path: '/performance/evaluator/score' },
      beforePeriodChange: guard
    })
    await c.loadDiscoveredPeriods()
    expect(guard).toHaveBeenCalledTimes(1) // 初始加载 apply 即跑一次守卫（旧 mixin 语义）
    await expect(c.switchHandlingPeriodType('QUARTERLY')).resolves.toBeTruthy()
    expect(discover).toHaveBeenLastCalledWith({ entryClass: 'HANDLING', periodType: 'QUARTERLY' })
    expect(c.activeHandlingType.value).toBe('QUARTERLY')
    expect(c.getPeriodParams()).toEqual({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })
    // 共 2 次：初始加载 1 次 + 切换请求前 1 次；钉死权威的内部 apply 不二次弹窗
    expect(guard).toHaveBeenCalledTimes(2)
  })

  it('过滤响应无该类型权威 → fail-closed 出类型化文案，无回退选择', async () => {
    const { c } = setup({
      discoverImpl: (params) => {
        if (params && params.periodType === 'QUARTERLY') {
          return Promise.resolve({ data: { items: [], serverDefault: null } })
        }
        return Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        })
      },
      route: { path: '/performance/evaluator/score' }
    })
    await c.loadDiscoveredPeriods()
    await expect(c.switchHandlingPeriodType('QUARTERLY')).resolves.toBeNull()
    expect(c.periodAuthorityUnavailable.value).toBe(true)
    expect(c.periodDiscovery.authorityUnavailableMessage).toBe('当前没有可办理的季度考核周期')
    expect(c.getPeriodParams()).toEqual({ periodType: null, periodKey: null })
  })

  it('页面守卫拒绝（resolve false 与 reject 两形态）取消切换且不发请求', async () => {
    const discover = vi.fn(() => Promise.resolve({ data: { items, serverDefault: null } }))
    const refuse = vi.fn(() => false)
    const c = usePeriodDiscovery({
      discover,
      route: { path: '/performance/evaluator/score' },
      beforePeriodChange: refuse
    })
    await c.loadDiscoveredPeriods()
    const calls = discover.mock.calls.length
    await expect(c.switchHandlingPeriodType('QUARTERLY')).resolves.toBe(false)
    expect(discover.mock.calls.length).toBe(calls)

    const reject = vi.fn(() => Promise.reject(new Error('用户取消')))
    const c2 = usePeriodDiscovery({
      discover,
      route: { path: '/performance/evaluator/score' },
      beforePeriodChange: reject
    })
    await c2.loadDiscoveredPeriods()
    await expect(c2.switchHandlingPeriodType('QUARTERLY')).resolves.toBe(false)
  })

  it('切换在途期间的状态清空守卫：新请求前旧权威已不可见（旧 :340-352 语义）', async () => {
    let resolveSlow: (v: unknown) => void = () => {}
    const slow = new Promise((resolve) => {
      resolveSlow = resolve
    })
    const discover = vi
      .fn<(params?: DiscoverPeriodsParams) => Promise<unknown>>()
      .mockImplementation((params) => {
        if (params && params.periodType === 'QUARTERLY') {
          return slow
        }
        return Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        })
      })
    const c = usePeriodDiscovery({
      discover,
      route: { path: '/performance/evaluator/score' }
    })
    await c.loadDiscoveredPeriods()
    const pending = c.switchHandlingPeriodType('QUARTERLY')
    // 守卫与清空发生在首个 microtask，等待其落地后再断言在途状态
    await new Promise((resolve) => setTimeout(resolve, 0))
    // 切换在途：旧权威与选择已先清空，任何请求构造无法点名旧周期
    expect(c.periodDiscovery.handlingPeriod).toBeNull()
    expect(c.selectedPeriod.periodKey).toBeNull()
    expect(c.handlingTypeBusy.value).toBe(true)
    resolveSlow({
      data: { items: [items[2]], serverDefault: { periodType: 'QUARTERLY', periodKey: '2026-Q3' } }
    })
    await expect(pending).resolves.toBeTruthy()
    // 切换完成后钉死新类型权威（seq 未被并行操作推进 → 正常应用，旧 mixin 等价）
    expect(c.selectedPeriod).toEqual({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })
    expect(c.getPeriodParams()).toEqual({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })
  })
})

describe('T-0035 switchHandlingPeriod 与 restorePeriodFromRoute', () => {
  it('在发现列表内切换：守卫放行后 commit 并钉死权威', async () => {
    const onPageChanged = vi.fn()
    const { c } = setup({
      discoverImpl: () =>
        Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        }),
      route: { path: '/performance/evaluator/score' },
      onPeriodChanged: onPageChanged
    })
    await c.loadDiscoveredPeriods()
    await expect(
      c.switchHandlingPeriod({ periodType: 'MONTHLY', periodKey: '2026-10' })
    ).resolves.toBe(true)
    expect(c.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(c.periodDiscovery.handlingPeriod).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-10'
    })
    expect(onPageChanged).toHaveBeenCalled()
    // 重复选择同周期 resolve true 不再回调
    const calls = onPageChanged.mock.calls.length
    await expect(
      c.switchHandlingPeriod({ periodType: 'MONTHLY', periodKey: '2026-10' })
    ).resolves.toBe(true)
    expect(onPageChanged.mock.calls.length).toBe(calls)
  })

  it('未在列表中的周期拒绝切换；unknownCommand 冻结期间拒绝', async () => {
    let frozen = false
    const c = usePeriodDiscovery({
      discover: () =>
        Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        }),
      route: { path: '/performance/evaluator/score' },
      unknownCommand: () => frozen
    })
    await c.loadDiscoveredPeriods()
    await expect(
      c.switchHandlingPeriod({ periodType: 'MONTHLY', periodKey: '2099-01' })
    ).resolves.toBe(false)
    frozen = true
    await expect(
      c.switchHandlingPeriod({ periodType: 'MONTHLY', periodKey: '2026-10' })
    ).resolves.toBe(false)
  })

  it('restorePeriodFromRoute：仅还原仍在列表中的周期；权威缺失拒绝', async () => {
    const { c } = setup({
      discoverImpl: () =>
        Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        }),
      route: {
        path: '/performance/my/result',
        query: { periodType: 'MONTHLY', periodKey: '2026-09' }
      }
    })
    await c.loadDiscoveredPeriods()
    expect(c.restorePeriodFromRoute()).toBe(true)
    // 未列出周期不可还原
    const c2 = setup({
      discoverImpl: () =>
        Promise.resolve({
          data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } }
        }),
      route: {
        path: '/performance/my/result',
        query: { periodType: 'MONTHLY', periodKey: '2099-01' }
      }
    })
    await c2.c.loadDiscoveredPeriods()
    expect(c2.c.restorePeriodFromRoute()).toBe(false)
  })
})
