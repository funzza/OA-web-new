/**
 * 投标资金组（g3 五页）视图 mount 冒烟与接口调用形态测试（任务卡 T-0036）
 *
 * - vi.mock 掉 src/api/stat 对应模块（含转发导出的 pageBidApi/listProvinceApi/字典接口），
 *   不依赖真实后端（D19）
 * - 每页默认明细页签（type=0）mount 冒烟：表格渲染、汇总条、明细/走势接口调用参数形态
 *   （明细日期丢键 vs 走势日期空串，g3·bid-4）
 * - 导出按钮权限显隐（rpt:*:export，usePermission 注入）与 Blob 导出调用（LI-118②）：
 *   视图只传参数形状，URL 拼接与鉴权头由 src/api/stat 导出函数封装
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { type Component } from 'vue'
import {
  pageBidApi,
  bidStatTrendApi,
  bidStatApi,
  pageBidResultApi,
  bidResultStatTrendApi,
  bidResultStatApi,
  pageDepositPayApi,
  depositPayStatTrendApi,
  depositPayStatApi,
  pageDepositBackApi,
  pageBidPayApi,
  exportBidPayApi,
  getSmDictValByKeyCodeApi
} from '@/api/stat'
import { configurePermissionAccessor } from '@/core/permission'
import StatBidView from '@/modules/stat/views/StatBidView.vue'
import StatBidResultView from '@/modules/stat/views/StatBidResultView.vue'
import StatDepositPayView from '@/modules/stat/views/StatDepositPayView.vue'
import StatDepositBackView from '@/modules/stat/views/StatDepositBackView.vue'
import StatBidPayView from '@/modules/stat/views/StatBidPayView.vue'

vi.mock('@/api/stat', () => ({
  pageBidApi: vi.fn().mockResolvedValue({ list: [], total: 0, pageNum: 1, pages: 0 }),
  bidStatTrendApi: vi.fn().mockResolvedValue([]),
  bidStatApi: vi.fn().mockResolvedValue([]),
  exportBidStatApi: vi.fn().mockResolvedValue({ filename: '投标项目统计.xlsx' }),
  pageBidResultApi: vi.fn().mockResolvedValue({
    pageInfo: { list: [], total: 0, pageNum: 1, pages: 0 },
    sumBidPrice: 0
  }),
  bidResultStatTrendApi: vi.fn().mockResolvedValue([]),
  bidResultStatApi: vi.fn().mockResolvedValue([]),
  exportBidResultApi: vi.fn().mockResolvedValue({ filename: '中标项目统计.xlsx' }),
  pageDepositPayApi: vi.fn().mockResolvedValue({ list: [], total: 0, pageNum: 1, pages: 0 }),
  depositPayStatTrendApi: vi.fn().mockResolvedValue([]),
  depositPayStatApi: vi.fn().mockResolvedValue([]),
  exportDepositPayApi: vi.fn().mockResolvedValue({ filename: '保证金支付统计.xlsx' }),
  pageDepositBackApi: vi.fn().mockResolvedValue({ list: [], total: 0, pageNum: 1, pages: 0 }),
  depositBackStatTrendApi: vi.fn().mockResolvedValue([]),
  depositBackStatApi: vi.fn().mockResolvedValue([]),
  exportDepositBackApi: vi.fn().mockResolvedValue({ filename: '保证金返还统计.xlsx' }),
  pageBidPayApi: vi.fn().mockResolvedValue({ list: [], total: 0, pageNum: 1, pages: 0 }),
  exportBidPayApi: vi.fn().mockResolvedValue({ filename: '工程款支付统计.xlsx' }),
  getSmDictValByKeyCodeApi: vi.fn().mockResolvedValue([{ keyValue: '30', valueName: '本月' }]),
  getCustomDictValByKeyCodeApi: vi.fn().mockResolvedValue([]),
  listProvinceApi: vi.fn().mockResolvedValue([{ areaId: 440000, areaName: '广东省' }]),
  listSubAreaApi: vi.fn().mockResolvedValue([])
}))

const emptyAccessor = { getPermissions: () => [] as string[], getMenuList: () => [] }

let router: Router

function mountView(view: Component) {
  return mount(view, { global: { plugins: [ElementPlus, router] } })
}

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

describe('StatBidView 投标项目统计 mount 冒烟', () => {
  it('明细页签：表格渲染 + 明细日期丢键 + 走势/占比日期空串 + 无权限不显示导出', async () => {
    vi.mocked(pageBidApi).mockResolvedValue({
      list: [
        {
          bidId: 11,
          registrantName: '王五',
          projectCateName: '房建',
          projectName: '测试投标项目',
          projectCost: 880,
          tenderee: '某招标人',
          provinceName: '广东省',
          cityName: '广州市',
          createTime: '2025-11-01 10:30:00'
        }
      ],
      total: 1,
      pageNum: 1,
      pages: 1,
      pageSize: 10
    })
    vi.mocked(bidStatTrendApi).mockResolvedValue([
      { xAxis: '2025-11', yAxisNum: 2, yAxisCost: 120 }
    ])
    vi.mocked(bidStatApi).mockResolvedValue([{ projectCateName: '房建', num: 2 }])

    const wrapper = mountView(StatBidView)
    await flushPromises()

    // 图表卡片在 type=0 不渲染；明细表列头/行数据/登记时间 yyyy-MM-dd 格式化
    expect(wrapper.find('.chart-card').exists()).toBe(false)
    const text = wrapper.text()
    expect(text).toContain('登记人')
    expect(text).toContain('测试投标项目')
    expect(text).toContain('2025-11-01')

    // 明细 POST /busi/bid/page：日期空 → 键不上送；statType:1 随明细提交；无 finishState
    expect(pageBidApi).toHaveBeenCalledTimes(1)
    const detailArg = vi.mocked(pageBidApi).mock.calls[0][0] as Record<string, unknown>
    expect(detailArg).toMatchObject({
      statType: 1,
      pageNo: 1,
      pageSize: 10,
      projectCate: '',
      tenderMethod: '',
      province: '',
      city: '',
      dateMod: '',
      someYear: ''
    })
    expect(JSON.stringify(detailArg)).not.toContain('startTime')
    expect('finishState' in detailArg).toBe(false)

    // 走势/占比：this.param 原样（空日期保持空串提交，g3·bid-4）
    expect(bidStatTrendApi).toHaveBeenCalledTimes(1)
    expect(vi.mocked(bidStatTrendApi).mock.calls[0][0]).toMatchObject({
      statType: 1,
      startTime: '',
      endTime: ''
    })
    expect(bidStatApi).toHaveBeenCalledTimes(1)
    expect((vi.mocked(bidStatApi).mock.calls[0][0] as Record<string, unknown>).statType).toBe(1)

    // 省份/字典接口并行加载（旧 created 时序）
    expect(getSmDictValByKeyCodeApi).toHaveBeenCalledWith('dateMod')

    // 无权限（rpt:bid:export）不渲染导出按钮
    expect(wrapper.text()).not.toContain('导出')
  })
})

describe('StatBidResultView 中标项目统计 mount 冒烟', () => {
  it('汇总条展示 sumBidPrice；明细参数 statType:2；走势/开标人员统计链式发起', async () => {
    vi.mocked(pageBidResultApi).mockResolvedValue({
      // 顶层 PageResult 必填字段（类型层面；页面实际取值路径为 pageInfo，见下）
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0,
      pageInfo: {
        list: [
          {
            bidId: 21,
            projectCode: 'ZB-2025-001',
            bidName: '测试中标项目',
            bidedOrg: '某公司',
            bidPrice: 3200,
            bidOpenManName: '李四',
            finalOpenDate: '2025-11-05 09:00:00',
            provinceName: '广东省',
            cityName: '深圳市',
            createTime: '2025-11-06 18:00:00'
          }
        ],
        total: 1,
        pageNum: 1,
        pages: 1,
        pageSize: 10
      },
      sumBidPrice: 6600
    })
    vi.mocked(bidResultStatTrendApi).mockResolvedValue([
      { xAxis: '', yAxisNum: 1, yAxisBidPrice: 50 }
    ])
    vi.mocked(bidResultStatApi).mockResolvedValue([
      { bidOpenManName: '李四', num: 1, bidPrice: 50 }
    ])

    const wrapper = mountView(StatBidResultView)
    await flushPromises()

    const text = wrapper.text()
    expect(text).toContain('中标金额合计')
    expect(text).toContain('6600')
    expect(text).toContain('测试中标项目')
    expect(text).toContain('开标时间')

    const detailArg = vi.mocked(pageBidResultApi).mock.calls[0][0] as Record<string, unknown>
    expect(detailArg.statType).toBe(2)
    expect(JSON.stringify(detailArg)).not.toContain('startTime')
    // minPrice/maxPrice 初始不存在（bidMoney 默认 1 且未触发 change，g3·bidResult-4）
    expect('minPrice' in detailArg).toBe(false)
    expect('maxPrice' in detailArg).toBe(false)

    expect(bidResultStatTrendApi).toHaveBeenCalledTimes(1)
    expect(bidResultStatApi).toHaveBeenCalledTimes(1)
    expect((vi.mocked(bidResultStatApi).mock.calls[0][0] as Record<string, unknown>).statType).toBe(
      2
    )
  })
})

describe('StatDepositPayView / StatDepositBackView 保证金两页 mount 冒烟', () => {
  it('pay：明细列渲染 + statType:1 固定提交 + 走势/占比接口各一次', async () => {
    vi.mocked(pageDepositPayApi).mockResolvedValue({
      list: [
        {
          bidId: 31,
          applyManName: '赵六',
          projectCode: 'BZ-001',
          bidName: '测试保证金项目',
          depositTypeName: '投标保证金',
          deposit: 100,
          transferAmount: 20,
          bidAmount: 500,
          projectCateName: '市政',
          applyDate: '2025-11-02 08:00:00'
        }
      ],
      total: 1,
      pageNum: 1,
      pages: 1,
      pageSize: 10
    })

    const wrapper = mountView(StatDepositPayView)
    await flushPromises()

    // 图表卡片在 type=0 不渲染；明细列与申请时间格式化可见
    expect(wrapper.find('.chart-card').exists()).toBe(false)
    const text = wrapper.text()
    expect(text).toContain('保证金类型')
    expect(text).toContain('测试保证金项目')
    expect(text).toContain('投标保证金')
    expect(text).toContain('2025-11-02')

    const detailArg = vi.mocked(pageDepositPayApi).mock.calls[0][0] as Record<string, unknown>
    expect(detailArg.statType).toBe(1)
    expect(detailArg).toMatchObject({
      projectName: '',
      projectCode: '',
      applyManName: '',
      pageNo: 1,
      pageSize: 10
    })

    expect(depositPayStatTrendApi).toHaveBeenCalledTimes(1)
    expect(depositPayStatApi).toHaveBeenCalledTimes(1)
  })

  it('back：明细列（返还金额/返还日期）渲染 + 返还日期 yyyy-MM-dd 格式化', async () => {
    vi.mocked(pageDepositBackApi).mockResolvedValue({
      list: [
        {
          bidId: 32,
          applyManName: '钱七',
          bidName: '测试返还项目',
          depositTypeName: '履约保证金',
          backAmount: 88,
          backDate: '2025-11-03 00:00:00',
          applyDate: '2025-10-01 09:00:00'
        }
      ],
      total: 1,
      pageNum: 1,
      pages: 1,
      pageSize: 10
    })

    const wrapper = mountView(StatDepositBackView)
    await flushPromises()

    expect(wrapper.find('.chart-card').exists()).toBe(false)
    const text = wrapper.text()
    expect(text).toContain('测试返还项目')
    expect(text).toContain('返还日期')
    expect(text).toContain('2025-11-03')

    const detailArg = vi.mocked(pageDepositBackApi).mock.calls[0][0] as Record<string, unknown>
    expect(detailArg.statType).toBe(1)
    expect(JSON.stringify(detailArg)).not.toContain('startTime')
  })
})

describe('StatBidPayView 工程款支付统计 mount 冒烟', () => {
  it('无页签无图表；明细无 statType；有权限时显示导出并按明细日期形态传参', async () => {
    vi.mocked(pageBidPayApi).mockResolvedValue({
      list: [
        {
          applyManName: '孙八',
          projectName: '测试工程款项目',
          projectCode: 'GCK-001',
          oldPrice: 1000,
          newPrice: 1200,
          nature: '进度款',
          currRec: 300,
          currPay: 250,
          applyDate: '2025-11-04 10:00:00'
        }
      ],
      total: 1,
      pageNum: 1,
      pages: 1,
      pageSize: 10
    })

    // 无权限：不显示导出（旧 v-if='isDownLoad && type==0'，type 恒 0）
    const noPermWrapper = mountView(StatBidPayView)
    await flushPromises()
    expect(noPermWrapper.text()).not.toContain('导出')
    expect(noPermWrapper.text()).toContain('本期来款性质')
    expect(noPermWrapper.text()).toContain('测试工程款项目')

    const detailArg = vi.mocked(pageBidPayApi).mock.calls[0][0] as Record<string, unknown>
    expect('statType' in detailArg).toBe(false)
    expect(detailArg).toMatchObject({ applyManName: '', pageNo: 1, pageSize: 10, dateMod: '' })

    // 有权限（rpt:bidPay:export）：显示导出，点击走 src/api/stat 的 Blob 导出函数
    configurePermissionAccessor({
      getPermissions: () => ['rpt:bidPay:export'],
      getMenuList: () => []
    })
    const wrapper = mountView(StatBidPayView)
    await flushPromises()
    const exportButton = wrapper.findAll('button').find((button) => button.text().includes('导出'))
    expect(exportButton).toBeDefined()
    await exportButton!.trigger('click')
    await flushPromises()
    expect(exportBidPayApi).toHaveBeenCalledTimes(1)
    expect(vi.mocked(exportBidPayApi).mock.calls[0][0]).toMatchObject({
      applyManName: '',
      pageNo: 1,
      pageSize: 10,
      dateMod: ''
    })
  })
})
