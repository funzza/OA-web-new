/**
 * T-0040 员工考核结果查询接口契约单测
 *
 * 对照旧 src/api/performanceV2/resultQueryApi.js（只读参照 76d3468 基准）：
 * - 查询参数组装：sort 闭枚举与 DEFAULT 以省略表达、staffId/orgId/resultId
 *   正整数守卫（0/负数/非整数客户端拒绝）、grade trim 后非空才发、status
 *   非空才发、page/pageSize 透传
 * - preserveResultError 剥壳：BusinessError 还原为旧原始 Result 形状
 *   （{code, message, data.reasonCode}），共享 resultReasons 谓词可直接读取
 * - 周期发现：entryClass 透传 query、返回 usePeriodDiscovery 消费的
 *   {data:{items, serverDefault}} 形状
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { httpClient } from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import {
  discoverResultQueryPeriodsApi,
  getResultQueryDetailApi,
  listResultQueryResultsApi
} from '@/api/performance-v2-hr/result-query'
import { reasonOf } from '@/modules/performance-shared/resultReasons'

/** 记录最近一次请求配置（对齐 tests/unit/crm-hr.spec.ts 的 adapter mock 模式） */
function mockAdapter(data: unknown, code = 0) {
  let captured: InternalAxiosRequestConfig | undefined
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    captured = config
    return {
      data: { code, message: code === 0 ? 'success' : '业务失败', data },
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    } as AxiosResponse
  }
  return () => captured
}

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

describe('T-0040 result-query api：GET /performance/appraisal/v2/results 参数组装', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('默认查询仅发周期与分页，sort/staffId/orgId/status/grade 全部省略', async () => {
    const getConfig = mockAdapter({ items: [], total: 0, page: 1, hasNext: false })
    await listResultQueryResultsApi(PERIOD, { page: 1, pageSize: 10 })
    const config = getConfig()
    expect(config?.url).toBe('/performance/appraisal/v2/results')
    expect(config?.method).toBe('get')
    expect(config?.params).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      page: 1,
      pageSize: 10
    })
    expect(config?.preserveResultError).toBe(true)
    expect(config?.showError).toBe(false)
  })

  it('sort=DEFAULT 以省略 sort 参数表达（后端按部门+姓名排序）', async () => {
    const getConfig = mockAdapter({ items: [], total: 0, page: 1, hasNext: false })
    await listResultQueryResultsApi(PERIOD, { page: 1, pageSize: 10, sort: 'DEFAULT' })
    expect(getConfig()?.params).not.toHaveProperty('sort')
  })

  it('显式升降序原样发送；闭枚举之外的值客户端拒绝', async () => {
    const getConfig = mockAdapter({ items: [], total: 0, page: 1, hasNext: false })
    await listResultQueryResultsApi(PERIOD, {
      page: 1,
      pageSize: 10,
      sort: 'WEIGHTED_RAW_SCORE_DESC'
    })
    expect(getConfig()?.params).toMatchObject({ sort: 'WEIGHTED_RAW_SCORE_DESC' })

    await expect(
      listResultQueryResultsApi(PERIOD, { page: 1, pageSize: 10, sort: 'TOTAL_ASC' })
    ).rejects.toMatchObject({
      code: -1,
      message: '员工结果列表排序只接受默认排序或精确总分升序/降序',
      data: { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID' }
    })
  })

  it('staffId/orgId 正整数单目标选择器才发；0/负数客户端拒绝绝不发送', async () => {
    const getConfig = mockAdapter({ items: [], total: 0, page: 1, hasNext: false })
    await listResultQueryResultsApi(PERIOD, { page: 1, pageSize: 10, staffId: 88, orgId: 5 })
    expect(getConfig()?.params).toMatchObject({ staffId: 88, orgId: 5 })

    await expect(
      listResultQueryResultsApi(PERIOD, { page: 1, pageSize: 10, staffId: 0 })
    ).rejects.toMatchObject({
      message: expect.stringContaining('staffId 只能是正整数单目标选择器')
    })
    await expect(
      listResultQueryResultsApi(PERIOD, { page: 1, pageSize: 10, orgId: -3 })
    ).rejects.toMatchObject({
      message: expect.stringContaining('orgId 只能是正整数单目标选择器')
    })
  })

  it('status != null 即透传（空串也发，旧 :102-104 契约原样）；grade trim 后非空才发', async () => {
    const getConfig = mockAdapter({ items: [], total: 0, page: 1, hasNext: false })
    await listResultQueryResultsApi(PERIOD, {
      page: 1,
      pageSize: 10,
      status: 'PUBLISHED',
      grade: '  B  '
    })
    expect(getConfig()?.params).toMatchObject({ status: 'PUBLISHED', grade: 'B' })

    // 空串 status 按旧 != null 判断原样透传（页面侧保证非空才传）
    await listResultQueryResultsApi(PERIOD, { page: 1, pageSize: 10, status: '' })
    expect(getConfig()?.params).toMatchObject({ status: '' })
    // 不带 status 键时不发；grade 空白整体省略
    await listResultQueryResultsApi(PERIOD, { page: 1, pageSize: 10, grade: '   ' })
    expect(getConfig()?.params).not.toHaveProperty('status')
    expect(getConfig()?.params).not.toHaveProperty('grade')
  })

  it('preserveResultError 失败剥壳回原始 Result 形状（reasonOf 可读 reasonCode）', async () => {
    // adapter 返回携带 reasonCode 的业务失败 Result，由拦截器装进 BusinessError.raw
    let rejection: unknown
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      return {
        data: {
          code: -1,
          message: '业务失败',
          data: { reasonCode: 'PERF_FORBIDDEN', details: [] }
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }
    try {
      await listResultQueryResultsApi(PERIOD, { page: 1, pageSize: 10 })
    } catch (error) {
      rejection = error
    }
    // 剥壳后是旧契约原始 Result（plain object），不是 BusinessError 实例
    expect(rejection).toMatchObject({ code: -1, message: '业务失败' })
    expect(reasonOf(rejection)).toBe('PERF_FORBIDDEN')
  })
})

describe('T-0040 result-query api：GET /results/{resultId} 正整数守卫', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('仅正整数 resultId 走路径，无其他参数', async () => {
    const getConfig = mockAdapter({ resultId: 123 })
    await getResultQueryDetailApi(123)
    expect(getConfig()?.url).toBe('/performance/appraisal/v2/results/123')
    expect(getConfig()?.params).toEqual({})
    expect(getConfig()?.preserveResultError).toBe(true)
    expect(getConfig()?.showError).toBe(false)
  })

  it('0/负数/非整数 resultId 客户端拒绝', async () => {
    const message = '员工结果详情只能打开列表返回的正整数 resultId'
    await expect(getResultQueryDetailApi(0)).rejects.toMatchObject({
      code: -1,
      message,
      data: { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID' }
    })
    await expect(getResultQueryDetailApi(-1)).rejects.toMatchObject({ message })
    await expect(getResultQueryDetailApi(1.5)).rejects.toMatchObject({ message })
  })
})

describe('T-0040 result-query api：周期发现 discover 契约', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('entryClass 透传 query；返回 usePeriodDiscovery 消费的 data 形状', async () => {
    const getConfig = mockAdapter({
      items: [{ periodType: 'MONTHLY', periodKey: '2026-09' }],
      serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' }
    })
    const result = await discoverResultQueryPeriodsApi({ entryClass: 'HISTORY' })
    expect(getConfig()?.url).toBe('/performance/appraisal/v2/periods/discover')
    expect(getConfig()?.params).toEqual({ entryClass: 'HISTORY' })
    expect(result.data.items).toHaveLength(1)
    expect(result.data.serverDefault).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
  })

  it('无参数时不携带 entryClass（后端 COMPAT 联合负载）', async () => {
    const getConfig = mockAdapter({ items: [], serverDefault: null })
    await discoverResultQueryPeriodsApi()
    expect(getConfig()?.params).toBeUndefined()
  })
})
