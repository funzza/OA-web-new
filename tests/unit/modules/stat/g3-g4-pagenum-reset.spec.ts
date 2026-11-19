/**
 * 返工补测（审查 P1-2）：g3 四页 pageNum 回写行为 + g4 履约出场费用弹窗重开清旧数据。
 *
 * - g3：`state.pageNo = normalizeBidStatPageNo(res?.pageNum, state.pageNo)` 收口后，
 *   在 composable 层用**类型正确**的完整 `PageResult<T>` mock 断言：无有效 pageNum（对齐后端
 *   空值语义，此处省略 pageNum 键 → undefined）时保持原页码不变、传入合法 pageNum 时更新。
 *   后端 Jackson2Object 把 pageNum `null→""` 的字符串空串场景由 `normalizeBidStatPageNo`
 *   纯函数边界用例覆盖（见 g3-bid-finance-pure.spec.ts），此处不向 `pageNum?: number`
 *   塞非法字符串（避免 as / as unknown as / any）。
 * - g4：`usePerformanceOfContract` 的 showDetail/showAttach 切换记录重开前先清空
 *   detailList/attaches，失败不残留上一条。
 *
 * 全量 vi.mock('@/api/stat')，不依赖真实后端（D19）。
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { PageResult } from '@/types/api'
import type {
  BidPageItem,
  BidResultPageResult,
  BidResultStatItem,
  BidPayStatItem,
  DepositPayStatItem,
  PerformanceAttachItem,
  PerformanceDetailItem
} from '@/api/stat'

/** 明细/附件 api 返回的元素类型（贴合真实 DTO，供 pending Promise resolve 类型约束） */
type PerformanceDetailRows = PerformanceDetailItem[]
type PerformanceAttachRows = PerformanceAttachItem[]

vi.mock('@/api/stat', () => ({
  pageBidApi: vi.fn(),
  pageBidResultApi: vi.fn(),
  pageDepositPayApi: vi.fn(),
  pageDepositBackApi: vi.fn(),
  pageBidPayApi: vi.fn(),
  pageProcBackApi: vi.fn(),
  pageProcOvertimeApi: vi.fn(),
  performanceOfContractPageApi: vi.fn(),
  performanceOfContractDetailApi: vi.fn(),
  performanceOfContractAttachesApi: vi.fn(),
  bidStatTrendApi: vi.fn(),
  bidStatApi: vi.fn(),
  bidResultStatTrendApi: vi.fn(),
  bidResultStatApi: vi.fn(),
  depositPayStatTrendApi: vi.fn(),
  depositPayStatApi: vi.fn(),
  depositBackStatTrendApi: vi.fn(),
  depositBackStatApi: vi.fn(),
  exportBidStatApi: vi.fn(),
  exportBidResultApi: vi.fn(),
  exportDepositPayApi: vi.fn(),
  exportDepositBackApi: vi.fn(),
  exportBidPayApi: vi.fn(),
  getSmDictValByKeyCodeApi: vi.fn().mockResolvedValue([]),
  getCustomDictValByKeyCodeApi: vi.fn().mockResolvedValue([]),
  listProvinceApi: vi.fn().mockResolvedValue([]),
  listSubAreaApi: vi.fn().mockResolvedValue([])
}))

import {
  pageBidApi,
  pageBidResultApi,
  pageDepositPayApi,
  pageBidPayApi,
  performanceOfContractDetailApi,
  performanceOfContractAttachesApi,
  getSmDictValByKeyCodeApi,
  getCustomDictValByKeyCodeApi,
  listProvinceApi,
  listSubAreaApi,
  bidStatTrendApi,
  bidStatApi,
  bidResultStatTrendApi,
  bidResultStatApi,
  depositPayStatTrendApi,
  depositPayStatApi
} from '@/api/stat'
import { useBidStatView } from '@/modules/stat/composables/useBidStatView'
import { useBidResultStatView } from '@/modules/stat/composables/useBidResultStatView'
import { useBidPayStatView } from '@/modules/stat/composables/useBidPayStatView'
import { useDepositPayBackStatView } from '@/modules/stat/composables/useDepositPayBackStatView'
import { usePerformanceOfContract } from '@/modules/stat/composables/usePerformanceOfContract'

/**
 * 构造类型正确的完整 PageResult（含 pageSize/list/total/pages，pageNum 可选）。
 * 不传 pageNum 即模拟后端「无有效页码」（对齐空值→保持原页码语义），不引入任何 as/any。
 */
function makePage<T>(pageNum?: number): PageResult<T> {
  const page: PageResult<T> = { list: [], total: 0, pageSize: 10, pages: 0 }
  if (pageNum !== undefined) page.pageNum = pageNum
  return page
}

/** 让 g3 走势/占比链式请求不抛（mock 返回空数组），只关注 pageNo 回写 */
function stubTrendAndPie(): void {
  vi.mocked(bidStatTrendApi).mockResolvedValue([])
  vi.mocked(bidStatApi).mockResolvedValue([])
  vi.mocked(bidResultStatTrendApi).mockResolvedValue([])
  vi.mocked(bidResultStatApi).mockResolvedValue([])
  vi.mocked(depositPayStatTrendApi).mockResolvedValue([])
  vi.mocked(depositPayStatApi).mockResolvedValue([])
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getSmDictValByKeyCodeApi).mockResolvedValue([])
  vi.mocked(getCustomDictValByKeyCodeApi).mockResolvedValue([])
  vi.mocked(listProvinceApi).mockResolvedValue([])
  vi.mocked(listSubAreaApi).mockResolvedValue([])
  stubTrendAndPie()
})

describe('g3 pageNum 回写：无有效 pageNum 保持原页码，合法值更新', () => {
  it('useBidPayStatView：无 pageNum 保持原 pageNo；合法 pageNum 更新', async () => {
    vi.mocked(pageBidPayApi).mockResolvedValue(makePage<BidPayStatItem>())
    const vm = useBidPayStatView()
    await flushPromises()
    // 初始为 1；无 pageNum 不得改写（避免 Number(undefined)/Number("")→0 污染）
    expect(vm.state.pageNo).toBe(1)

    vm.state.pageNo = 3
    vi.mocked(pageBidPayApi).mockResolvedValue(makePage<BidPayStatItem>(4))
    vm.changePage({ pageNo: 3, pageSize: 10 })
    await flushPromises()
    expect(vm.state.pageNo).toBe(4)
  })

  it('useBidStatView：无 pageNum 保持原 pageNo；合法 pageNum 更新', async () => {
    vi.mocked(pageBidApi).mockResolvedValue(makePage<BidPageItem>())
    const vm = useBidStatView()
    await flushPromises()
    expect(vm.state.pageNo).toBe(1)

    vi.mocked(pageBidApi).mockResolvedValue(makePage<BidPageItem>(2))
    vm.changePage({ pageNo: 5, pageSize: 10 })
    await flushPromises()
    expect(vm.state.pageNo).toBe(2)
  })

  it('useBidResultStatView：pageInfo 无 pageNum 保持原 pageNo；合法值更新', async () => {
    const emptyResult: BidResultPageResult = {
      ...makePage<BidResultStatItem>(),
      pageInfo: makePage<BidResultStatItem>(),
      sumBidPrice: 0
    }
    vi.mocked(pageBidResultApi).mockResolvedValue(emptyResult)
    const vm = useBidResultStatView()
    await flushPromises()
    expect(vm.state.pageNo).toBe(1)

    const validResult: BidResultPageResult = {
      ...makePage<BidResultStatItem>(),
      pageInfo: makePage<BidResultStatItem>(6),
      sumBidPrice: 0
    }
    vi.mocked(pageBidResultApi).mockResolvedValue(validResult)
    vm.changePage({ pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(vm.state.pageNo).toBe(6)
  })

  it('useDepositPayBackStatView：无 pageNum 保持原 pageNo；合法值更新', async () => {
    vi.mocked(pageDepositPayApi).mockResolvedValue(makePage<DepositPayStatItem>())
    const vm = useDepositPayBackStatView('pay')
    await flushPromises()
    expect(vm.state.pageNo).toBe(1)

    vi.mocked(pageDepositPayApi).mockResolvedValue(makePage<DepositPayStatItem>(3))
    vm.changePage({ pageNo: 9, pageSize: 10 })
    await flushPromises()
    expect(vm.state.pageNo).toBe(3)
  })
})

describe('g4 usePerformanceOfContract：切换记录重开先清空明细/附件，失败不残留', () => {
  it('showDetail：切换记录先清空旧明细，成功写新记录', async () => {
    vi.mocked(performanceOfContractDetailApi).mockResolvedValue([{ name: '张三', subtotal: 100 }])
    const vm = usePerformanceOfContract()
    await vm.showDetail(1)
    expect(vm.detailList.value).toEqual([{ name: '张三', subtotal: 100 }])

    // 切换第二条记录：请求前应已清空上一条（模拟请求 pending 期间读到空）
    let releaseSecond: (rows: PerformanceDetailRows) => void = () => {}
    vi.mocked(performanceOfContractDetailApi).mockReturnValue(
      new Promise((resolve) => {
        releaseSecond = resolve
      })
    )
    const pending = vm.showDetail(2)
    // 请求尚未 resolve，detailList 已被清空，不得残留上一条
    expect(vm.detailList.value).toEqual([])
    releaseSecond([{ name: '李四', subtotal: 200 }])
    await pending
    expect(vm.detailList.value).toEqual([{ name: '李四', subtotal: 200 }])
  })

  it('showDetail：第二次请求失败不残留上一条明细', async () => {
    vi.mocked(performanceOfContractDetailApi).mockResolvedValue([{ name: '旧记录' }])
    const vm = usePerformanceOfContract()
    await vm.showDetail(1)
    expect(vm.detailList.value).toEqual([{ name: '旧记录' }])

    vi.mocked(performanceOfContractDetailApi).mockRejectedValue(new Error('boom'))
    await vm.showDetail(2)
    // 失败：detailList 已被清空为 []（非残留旧记录），弹窗保持关闭
    expect(vm.detailList.value).toEqual([])
  })

  it('showAttach：切换记录先清空旧附件，成功写新记录、失败不残留', async () => {
    vi.mocked(performanceOfContractAttachesApi).mockResolvedValue([
      { fileId: 1, fileName: 'a.pdf' }
    ])
    const vm = usePerformanceOfContract()
    await vm.showAttach(1)
    expect(vm.attaches.value).toEqual([{ fileId: 1, fileName: 'a.pdf' }])

    // 切换：请求 pending 期间附件已被清空
    let releaseSecond: (rows: PerformanceAttachRows) => void = () => {}
    vi.mocked(performanceOfContractAttachesApi).mockReturnValue(
      new Promise((resolve) => {
        releaseSecond = resolve
      })
    )
    const pending = vm.showAttach(2)
    expect(vm.attaches.value).toEqual([])
    releaseSecond([{ fileId: 2, fileName: 'b.pdf' }])
    await pending
    expect(vm.attaches.value).toEqual([{ fileId: 2, fileName: 'b.pdf' }])

    // 失败：清空不残留
    vi.mocked(performanceOfContractAttachesApi).mockRejectedValue(new Error('boom'))
    await vm.showAttach(3)
    expect(vm.attaches.value).toEqual([])
  })
})
