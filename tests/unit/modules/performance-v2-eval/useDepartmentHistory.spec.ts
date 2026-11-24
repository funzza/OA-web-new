/**
 * T-0039 部门正式结果历史 —— useDepartmentHistory 状态机单测
 * 对照旧 DepartmentHistory.vue script 段（76d3468 基准）：
 * HISTORY 初始周期联动链、权威空态、游标分页与守卫、错误分类处置
 * （PERF_PERIOD_SELECTOR_INVALID / PERF_CURSOR_INVALID / 权限失败 / 通用）、
 * 竞态防护 historySeq、周期类型映射 fail-closed（同步 throw 保真）。
 * 接口经 vi.spyOn 在 @/api/performance-v2-eval 桶上整模块 mock，不触后端。
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import * as perfApi from '@/api/performance-v2-eval'
import { useDepartmentHistory } from '@/modules/performance-v2-eval/composables/useDepartmentHistory'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  createDepartmentHistoryData,
  createDiscoveryResult,
  createPreservedFailedResult
} from './evalTestFixtures'

const ROUTE = { path: '/performance/department/history' }

/** 发现项：含合法 MONTHLY/QUARTERLY 与一个混入的异常类型（fail-closed 用） */
const ITEMS: perfApi.PerfV2DiscoveredPeriod[] = [
  { periodType: 'MONTHLY', periodKey: '2026-08' },
  { periodType: 'QUARTERLY', periodKey: '2026-Q3' },
  { periodType: 'WEEKLY', periodKey: '2026-W40' }
]

/** 合法历史行（已按服务端字段面） */
function rawRow(
  overrides: Partial<perfApi.DepartmentHistoryRow> = {}
): perfApi.DepartmentHistoryRow {
  return {
    period: { periodType: 'MONTHLY', periodKey: '2026-08' },
    orgId: 12,
    orgName: '工程一部',
    status: 'EFFECTIVE',
    deptResultVersion: 3,
    versionNo: 2,
    regime: 'CURRENT',
    ...overrides
  }
}

/** 构造保留失败 Result（旧 httpAdapter reject 形状：顶层 code/message + data.reasonCode） */
function preservedResult(reasonCode: string, message: string) {
  return createPreservedFailedResult(reasonCode, message)
}

/** 组装被测 composable；discover/history 两个接口均已在桶上 spy */
function setup(
  discoverImpl: (params?: perfApi.DiscoverPeriodsQuery) => Promise<perfApi.PerfV2DiscoveryResult>
) {
  const discoverSpy = vi.spyOn(perfApi, 'discoverPeriods').mockImplementation(discoverImpl)
  const historySpy = vi
    .spyOn(perfApi, 'getDepartmentResultHistory')
    .mockResolvedValue(createDepartmentHistoryData())
  const c = useDepartmentHistory({ route: ROUTE })
  return { c, discoverSpy, historySpy }
}

/** 发现成功并选中 serverDefault 初始周期（默认 2026-08 月度） */
async function setupDiscovered(
  historyImpl?: (
    period: perfApi.PerfV2Period,
    options?: perfApi.DepartmentHistoryQuery | number
  ) => Promise<perfApi.DepartmentHistoryData>,
  serverDefault: perfApi.PerfV2DiscoveredPeriod | null = {
    periodType: 'MONTHLY',
    periodKey: '2026-08'
  }
) {
  const { c, discoverSpy, historySpy } = setup(() =>
    Promise.resolve(createDiscoveryResult(ITEMS, serverDefault))
  )
  if (historyImpl) {
    historySpy.mockImplementation(historyImpl)
  }
  await c.loadDiscoveredPeriods()
  return { c, discoverSpy, historySpy }
}

/**
 * 发现成功但历史首页返回空页（自动加载链必 resolve）：
 * 失败路径测试先经此挂载，再用 mockRejectedValueOnce / mockResolvedValueOnce
 * 编排下一次调用，保证 void 自动加载链不产生浮动 rejection。
 */
async function setupDiscoveredOk() {
  const { c, discoverSpy, historySpy } = setup(() =>
    Promise.resolve(createDiscoveryResult(ITEMS, { periodType: 'MONTHLY', periodKey: '2026-08' }))
  )
  historySpy.mockResolvedValueOnce(createDepartmentHistoryData())
  await c.loadDiscoveredPeriods()
  return { c, discoverSpy, historySpy }
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('HISTORY 初始周期联动链', () => {
  it('发现带 entryClass=HISTORY；serverDefault 选中后自动拉首页（pageSize=20）', async () => {
    const { c, discoverSpy, historySpy } = await setupDiscovered(() =>
      Promise.resolve({
        items: [rawRow()],
        pageSize: 20,
        nextCursor: 'c2',
        hasNext: true
      })
    )
    expect(discoverSpy).toHaveBeenCalledWith({ entryClass: 'HISTORY' })
    expect(c.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-08' })
    expect(historySpy).toHaveBeenCalledWith(
      { periodType: 'MONTHLY', periodKey: '2026-08' },
      { pageSize: 20 }
    )
    expect(c.historyItems.value).toHaveLength(1)
    expect(c.historyCanLoadNext.value).toBe(true)
    expect(c.hasValidPeriod.value).toBe(true)
  })

  it('HISTORY 语义不按今天自动选期：无 serverDefault 且无路由 query 时不选周期、不发历史请求', async () => {
    const { c, historySpy } = await setupDiscovered(undefined, null)
    expect(c.hasValidPeriod.value).toBe(false)
    expect(historySpy).not.toHaveBeenCalled()
    // 未选中周期 → 「请选择已发现的考核周期」分支条件成立
    expect(c.periodReady.value).toBe(true)
    expect(c.noPeriodsAvailable.value).toBe(false)
    expect(c.hasValidPeriod.value).toBe(false)
  })

  it('切换周期联动：applyPeriodFromDiscovery 校验发现列表内后重置并重拉首页', async () => {
    const { c, historySpy } = await setupDiscovered()
    historySpy.mockClear()
    // 不在发现列表的候选被拒绝
    expect(c.applyPeriodFromDiscovery({ periodType: 'MONTHLY', periodKey: '1999-01' })).toBe(false)
    // 列表内的季度周期被接受并触发首页加载
    expect(c.applyPeriodFromDiscovery({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(true)
    expect(historySpy).toHaveBeenCalledWith(
      { periodType: 'QUARTERLY', periodKey: '2026-Q3' },
      { pageSize: 20 }
    )
  })

  it('周期类型映射 fail-closed：非 MONTHLY/QUARTERLY 同步 throw 传播（登记的旧防御缺口保真不修）', async () => {
    const { c, historySpy } = await setupDiscovered()
    historySpy.mockImplementation(() => {
      // 模拟 api 层 periodTypeToPeriodMode 的同步 throw
      const error = new Error('历史查询只接受发现周期的 MONTHLY/QUARTERLY，不能用当前日期推断周期')
      Object.assign(error, {
        code: -1,
        data: { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID', details: [] }
      })
      throw error
    })
    historySpy.mockClear()
    expect(() =>
      c.applyPeriodFromDiscovery({ periodType: 'WEEKLY', periodKey: '2026-W40' })
    ).toThrow('历史查询只接受发现周期的 MONTHLY/QUARTERLY')
    expect(historySpy).toHaveBeenCalledTimes(1)
  })
})

describe('权威空态（一次成功且 0 条）', () => {
  it('成功且空 → historyEmptyVisible，且不落错误态', async () => {
    const { c } = await setupDiscovered(() =>
      Promise.resolve({ items: [], pageSize: 20, nextCursor: null, hasNext: false })
    )
    expect(c.historyLoading.value).toBe(false)
    expect(c.historyError.value).toBeNull()
    expect(c.historyEmptyVisible.value).toBe(true)
    expect(c.historyReachedLastPage.value).toBe(false) // 无数据不显示「已到末页」
  })

  it('传输失败绝不落入权威空态（error 非空）', async () => {
    const { c, historySpy } = await setupDiscoveredOk()
    historySpy.mockRejectedValueOnce({ code: -1, message: '网络中断', data: null })
    await expect(c.loadHistoryFirstPage()).rejects.toMatchObject({ message: '网络中断' })
    expect(c.historyLoading.value).toBe(false)
    expect(c.historyError.value).toBe('网络中断')
    expect(c.historyEmptyVisible.value).toBe(false)
    expect(c.historyErrorVisible.value).toBe(true)
  })

  it('解析失败落通用错误态而非空态（message 为解析文案）', async () => {
    // 解包后 data 为字符串 → 「响应无效」四连抛的第一条
    const { c, historySpy } = await setupDiscoveredOk()
    historySpy.mockResolvedValueOnce(asDirtyBackendPayload<perfApi.DepartmentHistoryData>('bad'))
    await expect(c.loadHistoryFirstPage()).rejects.toMatchObject({
      message: '部门正式结果历史响应无效，请稍后重试'
    })
    expect(c.historyError.value).toBe('部门正式结果历史响应无效，请稍后重试')
    expect(c.historyEmptyVisible.value).toBe(false)
  })
})

describe('游标分页与续页守卫', () => {
  it('hasNext=true 且 nextCursor 非空才置 historyHasNext；续页携带 cursor 并 concat', async () => {
    let call = 0
    const { c, historySpy } = await setupDiscovered((_period, options) => {
      call += 1
      if (call === 1) {
        return Promise.resolve({
          items: [rawRow({ orgId: 1 })],
          pageSize: 20,
          nextCursor: 'cursor-2',
          hasNext: true
        })
      }
      expect(options).toMatchObject({ cursor: 'cursor-2' })
      return Promise.resolve({
        items: [rawRow({ orgId: 2 })],
        pageSize: 20,
        nextCursor: null,
        hasNext: false
      })
    })
    expect(c.historyCanLoadNext.value).toBe(true)
    // 续页返回值为第二页的解析结果；concat 结果见 historyItems
    const second = await c.loadHistoryNextPage()
    expect(second).toMatchObject({ items: [{ orgId: 2 }], hasNext: false })
    expect(c.historyItems.value.map((row) => row.orgId)).toEqual([1, 2])
    expect(c.historyCanLoadNext.value).toBe(false)
    expect(c.historyReachedLastPage.value).toBe(true)
    expect(historySpy).toHaveBeenCalledTimes(2)
  })

  it('hasNext=false / 无游标 / 错误态时续页守卫直接返回不发请求', async () => {
    const { c, historySpy } = await setupDiscovered(() =>
      Promise.resolve({ items: [rawRow()], pageSize: 20, nextCursor: null, hasNext: false })
    )
    await c.loadHistoryNextPage()
    expect(historySpy).toHaveBeenCalledTimes(1) // 仅首页那次

    // 错误态同样拦续页（重 reject 的首页请求经 rejects 断言消费）
    historySpy.mockRejectedValueOnce(preservedResult('PERF_UNKNOWN_X', '服务异常'))
    await expect(c.loadHistoryFirstPage()).rejects.toMatchObject({ message: '服务异常' })
    expect(c.historyError.value).toBe('服务异常')
    const before = historySpy.mock.calls.length
    await c.loadHistoryNextPage()
    expect(historySpy.mock.calls.length).toBe(before)
  })

  it('续页失败额外丢弃游标（cursor 不再携带）', async () => {
    let call = 0
    const { c, historySpy } = await setupDiscovered((_period, options) => {
      call += 1
      if (call === 1) {
        return Promise.resolve({
          items: [rawRow()],
          pageSize: 20,
          nextCursor: 'cursor-2',
          hasNext: true
        })
      }
      expect(options).toMatchObject({ cursor: 'cursor-2' })
      return Promise.reject({ code: -1, message: '续页失败', data: null })
    })
    await expect(c.loadHistoryNextPage()).rejects.toMatchObject({ message: '续页失败' })
    expect(c.historyError.value).toBe('续页失败')
    expect(c.historyCanLoadNext.value).toBe(false)
    // 游标已丢弃：修好后从首页重拉（不带 cursor）
    historySpy.mockResolvedValue(createDepartmentHistoryData([rawRow()]))
    historySpy.mockClear()
    await c.loadHistoryFirstPage()
    const lastCall = historySpy.mock.calls[0]
    expect(typeof lastCall[1] === 'object' ? lastCall[1]?.cursor : undefined).toBeUndefined()
  })
})

describe('错误分类处置', () => {
  it('PERF_PERIOD_SELECTOR_INVALID → 选择失效态 + 丢弃游标，不重发同周期', async () => {
    const { c, historySpy } = await setupDiscoveredOk()
    historySpy.mockRejectedValueOnce(
      preservedResult('PERF_PERIOD_SELECTOR_INVALID', '考核周期选择无效')
    )
    await expect(c.loadHistoryFirstPage()).rejects.toMatchObject({ message: '考核周期选择无效' })
    expect(c.historyPeriodSelectorInvalid.value).toBe(true)
    expect(c.historyNeedsFirstPage.value).toBe(false)
    expect(c.historyError.value).toBe('考核周期选择无效')
    expect(c.historyErrorVisible.value).toBe(false) // 失效态优先，通用错误隐藏
    const before = historySpy.mock.calls.length
    await c.loadHistoryFirstPage()
    await c.loadHistoryNextPage()
    expect(historySpy.mock.calls.length).toBe(before) // 两守卫均拒绝重发
  })

  it('PERF_CURSOR_INVALID → 游标失效态 + 丢弃游标，须刷新首页', async () => {
    const { c, historySpy } = await setupDiscoveredOk()
    historySpy.mockRejectedValueOnce(preservedResult('PERF_CURSOR_INVALID', '历史分页游标已失效'))
    await expect(c.loadHistoryFirstPage()).rejects.toMatchObject({ message: '历史分页游标已失效' })
    expect(c.historyNeedsFirstPage.value).toBe(true)
    expect(c.historyPeriodSelectorInvalid.value).toBe(false)
    expect(c.historyError.value).toBe('历史分页游标已失效')
    expect(c.historyErrorVisible.value).toBe(false)
    expect(c.historyCanLoadNext.value).toBe(false)
  })

  it('PERF_FORBIDDEN（BusinessError.raw 包装）→ 清列表/抽屉 + 固定文案', async () => {
    const { c, historySpy } = await setupDiscoveredOk()
    historySpy.mockRejectedValueOnce({
      code: -1,
      message: 'forbidden',
      raw: preservedResult('PERF_FORBIDDEN', '无权限')
    })
    await expect(c.loadHistoryFirstPage()).rejects.toMatchObject({ message: 'forbidden' })
    expect(c.historyError.value).toBe('无权限访问当前周期部门正式结果历史')
    expect(c.historyItems.value).toEqual([])
    expect(c.historyErrorVisible.value).toBe(true)
    expect(c.historyEmptyVisible.value).toBe(false)
  })

  it('PERF_DATA_SCOPE_DENIED 同样落固定权限文案', async () => {
    const { c, historySpy } = await setupDiscoveredOk()
    historySpy.mockRejectedValueOnce(preservedResult('PERF_DATA_SCOPE_DENIED', '数据范围拒绝'))
    await expect(c.loadHistoryFirstPage()).rejects.toMatchObject({ message: '数据范围拒绝' })
    expect(c.historyError.value).toBe('无权限访问当前周期部门正式结果历史')
  })

  it('其余 reason → messageOf 通用文案', async () => {
    const { c, historySpy } = await setupDiscoveredOk()
    historySpy.mockRejectedValueOnce(preservedResult('PERF_INTERNAL_ERROR', '服务内部错误'))
    await expect(c.loadHistoryFirstPage()).rejects.toMatchObject({ message: '服务内部错误' })
    expect(c.historyError.value).toBe('服务内部错误')
    expect(c.historyErrorVisible.value).toBe(true)
  })
})

describe('竞态防护 historySeq', () => {
  it('周期切换后旧周期在途响应被丢弃（seq 与 periodType/periodKey 双匹配）', async () => {
    const deferreds: Array<(value: perfApi.DepartmentHistoryData) => void> = []
    const { c } = await setupDiscovered(() => {
      return new Promise((resolve) => {
        deferreds.push(resolve)
      })
    })
    // 此时首页请求在途（月度）；再切季度，seq+1
    expect(c.applyPeriodFromDiscovery({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(true)
    // 旧月度响应迟到：带旧数据 resolve —— 必须被丢弃
    deferreds[0]({
      items: [rawRow({ orgId: 999 })],
      pageSize: 20,
      nextCursor: null,
      hasNext: false
    })
    await Promise.resolve()
    await Promise.resolve()
    expect(c.historyItems.value).toEqual([]) // 旧响应未写入
    expect(c.historyLoading.value).toBe(true) // 季度请求仍在途
    // 季度响应落地后写入
    deferreds[1]({ items: [rawRow({ orgId: 7 })], pageSize: 20, nextCursor: null, hasNext: false })
    await Promise.resolve()
    await Promise.resolve()
    expect(c.historyItems.value.map((row) => row.orgId)).toEqual([7])
    expect(c.historyLoading.value).toBe(false)
  })

  it('retryDiscovery 先重置历史上下文（seq+1、清列表、关抽屉）再重新发现', async () => {
    const { c, historySpy } = await setupDiscovered(() =>
      Promise.resolve({ items: [rawRow()], pageSize: 20, nextCursor: null, hasNext: false })
    )
    expect(historySpy).toHaveBeenCalledTimes(1)
    c.openHistoryItem(c.historyItems.value[0])
    expect(c.drawerVisible.value).toBe(true)
    await c.retryDiscovery()
    await Promise.resolve()
    await Promise.resolve()
    expect(c.drawerVisible.value).toBe(false)
    expect(c.hasValidPeriod.value).toBe(true) // 发现重选 serverDefault 后再次有效
    expect(historySpy).toHaveBeenCalledTimes(2) // 重置后联动重拉首页
    expect(c.historyItems.value).toHaveLength(1) // 重拉成功回填
    expect(c.historyLoading.value).toBe(false)
  })
})

describe('详情抽屉与行键装配', () => {
  it('openHistoryItem 置行并开抽屉；空行拒绝', async () => {
    const { c } = await setupDiscovered(() =>
      Promise.resolve({ items: [rawRow()], pageSize: 20, nextCursor: null, hasNext: false })
    )
    c.openHistoryItem(null)
    expect(c.openItem.value).toBeNull()
    c.openHistoryItem(c.historyItems.value[0])
    expect(c.openItem.value?.orgName).toBe('工程一部')
    expect(c.drawerTitle.value).toBe('部门正式结果历史 - 工程一部')
    expect(c.rowKey(c.historyItems.value[0])).toBe('12|3|2|EFFECTIVE')
  })
})
