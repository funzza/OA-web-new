/**
 * T-0057 统计页异步异常降级与空串归一回归（DEFECT-06 / DEFECT-01）
 *
 * 依据：docs/tasks/T-0057.md §3.2；docs/checklists/stage3-e2e-acceptance-report.md 第四节。
 * 覆盖：
 * - DEFECT-06：证照返还统计（/stat/licenceback，后端 LI-171 缺列致 SQL 报错）查询/导出
 *   失败不再泄漏未捕获 Promise rejection（pageerror），落安全空列表并落定 loading/exporting；
 *   公章使用统计（/stat/sealuse）查询链任一环失败同样收敛；投标统计（/stat/bid）走势/占比
 *   失败落空输入；
 * - DEFECT-01：后端 `Result.success()` 无 data 序列化为 `data: ""`（空串）时，
 *   useSealUseStat 的 trendRows 归一为 []、trendOption 求值不抛错（旧 `?? []` 不拦截空串）。
 *
 * 断言方式：process.on('unhandledRejection') 监听 + flushPromises 后多等一个宏任务，
 * 确保「静默吞掉」与「真正收敛」可区分。src/api/stat 以 vi.mock 替换，不依赖后端（D19）。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { BusinessError } from '@/core/http'
import { configurePermissionAccessor } from '@/core/permission'
import StatLicenceBackView from '@/modules/stat/views/StatLicenceBackView.vue'
import StatBidView from '@/modules/stat/views/StatBidView.vue'
import { useLicenceBackStat } from '@/modules/stat/composables/useLicenceBackStat'
import { useSealUseStat } from '@/modules/stat/composables/useSealUseStat'
import type { SealUseTimesItem, SealUseTrendItem } from '@/api/stat'
import type { PageResult } from '@/types/api'
import { asDirtyBackendPayload } from '../../../helpers'

vi.mock('@/api/stat', () => ({
  // 证照返还统计
  pageLicenceBackApi: vi.fn(),
  exportLicenceBackApi: vi.fn(),
  getLicenceCateTreeApi: vi.fn().mockResolvedValue({ subCates: [] }),
  // 公章/项目章使用统计
  pageSealUseApi: vi.fn(),
  sealStatTrendApi: vi.fn(),
  sealStatTimesApi: vi.fn(),
  exportSealUseApi: vi.fn(),
  getCustomDictValByKeyCodeApi: vi.fn().mockResolvedValue([]),
  // 投标统计
  pageBidApi: vi.fn(),
  bidStatTrendApi: vi.fn(),
  bidStatApi: vi.fn(),
  exportBidStatApi: vi.fn(),
  listProvinceApi: vi.fn().mockResolvedValue([]),
  listSubAreaApi: vi.fn().mockResolvedValue([]),
  // 公共字典
  getSmDictValByKeyCodeApi: vi.fn().mockResolvedValue([{ keyValue: '30', valueName: '本月' }])
}))

/** 未捕获拒绝监听器：settle 后 seen 为空即证明无泄漏 */
function captureUnhandledRejections() {
  const seen: unknown[] = []
  const handler = (reason: unknown) => {
    seen.push(reason)
  }
  process.on('unhandledRejection', handler)
  return {
    seen,
    async settle(): Promise<void> {
      await flushPromises()
      // 未捕获拒绝在下一个宏任务派发，多等一拍确保监听生效
      await new Promise((resolve) => setTimeout(resolve, 0))
      await flushPromises()
    },
    release(): void {
      process.off('unhandledRejection', handler)
    }
  }
}

/** 业务失败 rejection（preserveResultError 形态：BusinessError 挂 raw 原始 Result） */
function businessRejection(reasonCode: string, message: string): BusinessError {
  return new BusinessError(-1, message, {
    code: -1,
    message,
    data: { reasonCode, details: [] }
  })
}

const emptyAccessor = { getPermissions: () => [] as string[], getMenuList: () => [] }

let router: Router

beforeEach(() => {
  vi.clearAllMocks()
  configurePermissionAccessor(emptyAccessor)
  router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div />' } }]
  })
})

afterEach(() => {
  configurePermissionAccessor(emptyAccessor)
})

/* ==================== DEFECT-06：/stat/licenceback ==================== */

describe('DEFECT-06 证照返还统计查询/导出失败降级（后端 LI-171 缺列场景）', () => {
  it('getPageInfo 失败：resolve 不抛错、loading 落定、page 落安全空列表', async () => {
    const { pageLicenceBackApi } = await import('@/api/stat')
    vi.mocked(pageLicenceBackApi).mockRejectedValue(
      businessRejection('LI-171', 'BadSqlGrammarException: Unknown column sll.ent_id')
    )
    const stat = useLicenceBackStat()

    await expect(stat.getPageInfo()).resolves.toBeUndefined()
    await flushPromises()

    expect(stat.loading.value).toBe(false)
    expect(stat.page.value.list).toEqual([])
    expect(stat.page.value.total).toBe(0)
    expect(stat.page.value.pages).toBe(0)
  })

  it('onOutput 失败：resolve 不抛错、exporting 落定', async () => {
    const { exportLicenceBackApi } = await import('@/api/stat')
    vi.mocked(exportLicenceBackApi).mockRejectedValue(businessRejection('LI-171', '导出失败'))
    const stat = useLicenceBackStat()

    await expect(stat.onOutput()).resolves.toBeUndefined()
    await flushPromises()

    expect(stat.exporting.value).toBe(false)
  })

  it('视图挂载即查询失败：零未捕获 pageerror（旧实现 25 次未捕获拒绝）', async () => {
    const { pageLicenceBackApi } = await import('@/api/stat')
    vi.mocked(pageLicenceBackApi).mockRejectedValue(businessRejection('LI-171', 'SQL 报错'))
    const tracker = captureUnhandledRejections()
    const wrapper = mount(StatLicenceBackView, {
      global: { plugins: [ElementPlus, router] }
    })
    await tracker.settle()

    expect(tracker.seen, '挂载查询失败不得泄漏未捕获拒绝').toEqual([])
    // 页面正常渲染（空表格 + 筛选栏），不白屏
    expect(wrapper.text()).toContain('证照类型')
    wrapper.unmount()
    tracker.release()
  })
})

/* ==================== DEFECT-01：/stat/sealuse 空串 data ==================== */

describe('DEFECT-01 公章使用统计空串 data 归一（Result.success() 序列化为 data: ""）', () => {
  it('走势响应为空串：trendRows 归一 []、trendOption 求值不抛错、trendEmpty 为真', async () => {
    const { pageSealUseApi, sealStatTrendApi, sealStatTimesApi } = await import('@/api/stat')
    vi.mocked(pageSealUseApi).mockResolvedValue({
      list: [],
      total: 0,
      pageNum: 1,
      pageSize: 10,
      pages: 0
    })
    // 真机契约：无数据时后端序列化出 data: ""（空字符串）
    vi.mocked(sealStatTrendApi).mockResolvedValue(asDirtyBackendPayload<SealUseTrendItem[]>(''))
    vi.mocked(sealStatTimesApi).mockResolvedValue({ list: [], total: 0, pageSize: 10, pages: 0 })

    const stat = useSealUseStat('sealUse')
    await stat.getPageInfo()
    await flushPromises()

    expect(stat.trendEmpty.value).toBe(true)
    // 旧缺陷：trendOption 求值抛 TypeError: rows.map is not a function
    expect(() => stat.trendOption.value).not.toThrow()
    const series = (stat.trendOption.value as { series?: Array<{ data?: unknown[] }> }).series
    expect(series?.[0]?.data).toEqual([])
    expect(stat.orgEmpty.value).toBe(true)
    expect(stat.sealEmpty.value).toBe(true)
  })

  it('占比响应为空串：orgPieOption/sealPieOption 求值不抛错', async () => {
    const { pageSealUseApi, sealStatTrendApi, sealStatTimesApi } = await import('@/api/stat')
    vi.mocked(pageSealUseApi).mockResolvedValue({
      list: [],
      total: 0,
      pageNum: 1,
      pageSize: 10,
      pages: 0
    })
    vi.mocked(sealStatTrendApi).mockResolvedValue([])
    vi.mocked(sealStatTimesApi).mockResolvedValue(
      asDirtyBackendPayload<PageResult<SealUseTimesItem>>('')
    )

    const stat = useSealUseStat('sealUse')
    await stat.getPageInfo()
    await flushPromises()

    expect(() => stat.orgPieOption.value).not.toThrow()
    expect(() => stat.sealPieOption.value).not.toThrow()
    expect(stat.orgEmpty.value).toBe(true)
  })
})

/* ==================== DEFECT-06：/stat/sealuse 与 /stat/bid 查询链失败 ==================== */

describe('DEFECT-06 公章/投标统计查询链失败降级', () => {
  it('sealuse 明细请求失败：getPageInfo resolve 不抛错、loading 落定', async () => {
    const { pageSealUseApi } = await import('@/api/stat')
    vi.mocked(pageSealUseApi).mockRejectedValue(businessRejection('LI-171', '查询失败'))
    const stat = useSealUseStat('sealUse')

    await expect(stat.getPageInfo()).resolves.toBeUndefined()
    await flushPromises()

    expect(stat.loading.value).toBe(false)
    expect(stat.trendEmpty.value).toBe(true)
  })

  it('bid 走势/占比失败：视图挂载零未捕获拒绝', async () => {
    const { pageBidApi, bidStatTrendApi, bidStatApi } = await import('@/api/stat')
    vi.mocked(pageBidApi).mockResolvedValue({
      list: [],
      total: 0,
      pageNum: 1,
      pageSize: 10,
      pages: 0
    })
    vi.mocked(bidStatTrendApi).mockRejectedValue(businessRejection('LI-171', '走势失败'))
    vi.mocked(bidStatApi).mockRejectedValue(businessRejection('LI-171', '占比失败'))

    const tracker = captureUnhandledRejections()
    const wrapper = mount(StatBidView, { global: { plugins: [ElementPlus, router] } })
    await tracker.settle()

    expect(tracker.seen, '走势/占比失败不得泄漏未捕获拒绝').toEqual([])
    wrapper.unmount()
    tracker.release()
  })
})
