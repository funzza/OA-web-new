/**
 * T-0039 部门正式结果 —— api 层调用形状单测
 * 对照旧 officialResultApi.js（只读参照 76d3468 基准）与冻结契约：
 * - 预览为 A 类命令：body 恰为 {commandDraft}，请求选项绝不携带 Idempotency-Key；
 * - 执行命令：请求选项携带 Idempotency-Key（UUID v4，显式传入或自动生成）；
 * - getAllOfficialResults：pageSize=50 逐页聚合、恒省略 orgId、fail-closed；
 * - getOfficialDraftReference：单数 final-result 只读 GET。
 * @/core/http 以 vi.mock 替身拦截，不依赖后端（D19）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const httpGet = vi.fn()
const httpPost = vi.fn()

vi.mock('@/core/http', () => ({
  CODE_SUCCESS: 0,
  http: {
    get: (...args: unknown[]) => httpGet(...args),
    post: (...args: unknown[]) => httpPost(...args)
  }
}))

import {
  executeCorrection,
  getAllOfficialResults,
  getOfficialDraftReference,
  previewCorrection
} from '@/api/performance-v2-eval'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

beforeEach(() => {
  httpGet.mockReset()
  httpPost.mockReset()
})

describe('previewCorrection：A 类预览禁带 Idempotency-Key', () => {
  it('POST 路径正确，body 原样 {commandDraft}，选项无 headers', async () => {
    httpPost.mockResolvedValue({ executable: true })
    const body = {
      commandDraft: {
        period: PERIOD,
        newLevelCode: 'A',
        newComment: '评语',
        reason: '原因'
      }
    }
    await previewCorrection(101, 7, body)
    expect(httpPost).toHaveBeenCalledTimes(1)
    const [path, payload, options] = httpPost.mock.calls[0] as [
      string,
      unknown,
      Record<string, unknown>
    ]
    expect(path).toBe(
      '/performance/appraisal/v2/departments/101/final-results/7/correction/preview'
    )
    expect(payload).toEqual(body)
    expect(options).toEqual({ preserveResultError: true, showError: false })
    expect(options.headers).toBeUndefined()
    expect(JSON.stringify(options)).not.toContain('Idempotency-Key')
  })

  it('裸 commandDraft 入参被包装为 {commandDraft}', async () => {
    httpPost.mockResolvedValue({})
    await previewCorrection(101, 7, {
      period: PERIOD,
      newLevelCode: 'A',
      newComment: 'c',
      reason: 'r'
    })
    expect(httpPost.mock.calls[0][1]).toEqual({
      commandDraft: { period: PERIOD, newLevelCode: 'A', newComment: 'c', reason: 'r' }
    })
  })
})

describe('executeCorrection：执行命令携带幂等键', () => {
  it('显式传入的键经 headers 上行（未知结果同键重放用同一把）', async () => {
    httpPost.mockResolvedValue({})
    const body = {
      period: PERIOD,
      newLevelCode: 'A',
      newComment: '评语',
      reason: '原因',
      expectedVersion: 42,
      previewAuthority: { ref: 'auth-ref-1' }
    }
    await executeCorrection(101, 7, body, 'fixed-key-1')
    expect(httpPost).toHaveBeenCalledTimes(1)
    const [path, payload, options] = httpPost.mock.calls[0] as [
      string,
      unknown,
      Record<string, unknown> & { headers?: Record<string, string> }
    ]
    expect(path).toBe('/performance/appraisal/v2/departments/101/final-results/7/correction')
    expect(payload).toEqual(body)
    expect(options.headers).toEqual({ 'Idempotency-Key': 'fixed-key-1' })
    expect(options.preserveResultError).toBe(true)
    expect(options.showError).toBe(false)
  })

  it('省略键时自动生成 UUID v4', async () => {
    httpPost.mockResolvedValue({})
    await executeCorrection(101, 7, {
      period: PERIOD,
      newLevelCode: 'A',
      newComment: 'c',
      reason: 'r',
      expectedVersion: 1,
      previewAuthority: { ref: 'x' }
    })
    const options = httpPost.mock.calls[0][2] as { headers?: Record<string, string> }
    const key = options.headers?.['Idempotency-Key'] || ''
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
  })
})

describe('getOfficialDraftReference：只读草稿 GET', () => {
  it('单数 final-result 路径 + period 查询，无幂等键', async () => {
    httpGet.mockResolvedValue({ gradeOptions: [] })
    await getOfficialDraftReference(101, PERIOD)
    const [path, query, options] = httpGet.mock.calls[0] as [
      string,
      unknown,
      Record<string, unknown>
    ]
    expect(path).toBe('/performance/appraisal/v2/departments/101/final-result/draft')
    expect(query).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(options).toEqual({ preserveResultError: true, showError: false })
    expect(httpGet.mock.calls[0][2]).not.toHaveProperty('headers')
  })
})

describe('getAllOfficialResults：pageSize=50 聚合与 fail-closed', () => {
  it('两页聚合：每页 pageSize=50、回包伪造聚合信封、恒省略 orgId', async () => {
    const page1 = Array.from({ length: 50 }, (_, i) => ({ orgId: i + 1, deptResultVersion: i + 1 }))
    const page2 = Array.from({ length: 3 }, (_, i) => ({
      orgId: 51 + i,
      deptResultVersion: 51 + i
    }))
    httpGet.mockImplementation((_path: string, query: Record<string, unknown>) => {
      expect(query.orgId).toBeUndefined()
      expect(query.periodType).toBe('MONTHLY')
      expect(query.pageSize).toBe(50)
      return Promise.resolve(
        query.page === 1
          ? { items: page1, total: 53, page: 1, pageSize: 50, hasNext: true }
          : { items: page2, total: 53, page: 2, pageSize: 50, hasNext: false }
      )
    })
    const data = await getAllOfficialResults(PERIOD)
    expect(data.items).toHaveLength(53)
    expect(data.total).toBe(53)
    expect(data.page).toBe(1)
    expect(data.pageSize).toBe(53)
    expect(data.hasNext).toBe(false)
    expect(httpGet).toHaveBeenCalledTimes(2)
  })

  it('单页即可闭环：hasNext=false 且数量与 total 一致', async () => {
    httpGet.mockResolvedValue({
      items: [{ orgId: 1, deptResultVersion: 1 }],
      total: 1,
      page: 1,
      pageSize: 50,
      hasNext: false
    })
    const data = await getAllOfficialResults(PERIOD)
    expect(data.items).toHaveLength(1)
    expect(httpGet).toHaveBeenCalledTimes(1)
  })

  it('fail-closed：聚合数超过 total / hasNext 时空页 / 数量与 total 不符均拒绝', async () => {
    httpGet.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 50, hasNext: true })
    await expect(getAllOfficialResults(PERIOD)).rejects.toBeDefined()

    httpGet.mockResolvedValue({
      items: [{ orgId: 1, deptResultVersion: 1 }],
      total: 2,
      page: 1,
      pageSize: 50,
      hasNext: false
    })
    await expect(getAllOfficialResults(PERIOD)).rejects.toBeDefined()

    httpGet.mockResolvedValue({
      items: [{ orgId: 1, deptResultVersion: 1 }],
      total: 1,
      page: 2,
      pageSize: 50,
      hasNext: false
    })
    await expect(getAllOfficialResults(PERIOD)).rejects.toBeDefined()
  })

  it('orgId=0 或负值在发请求前即拒绝（全集必须省略 orgId）', async () => {
    const { getOfficialResults } = await import('@/api/performance-v2-eval')
    expect(() => getOfficialResults(PERIOD, 0)).toThrow(/orgId/)
    expect(() => getOfficialResults(PERIOD, -1)).toThrow(/orgId/)
    expect(httpGet).not.toHaveBeenCalled()
  })
})
