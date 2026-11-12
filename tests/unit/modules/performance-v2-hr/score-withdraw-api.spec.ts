/**
 * T-0040 评分撤回接口层单测
 * 对照旧 scoreWithdrawApi.js（76d3468 基准）：
 * withdrawal-targets 恰一选择器客户端拒绝矩阵、preview 无幂等键、
 * execute 头注入 Idempotency-Key、保留失败 Result 还原与传输未知语义。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  discoverScoreWithdrawPeriods,
  executeScoreWithdraw,
  generateScoreWithdrawIdempotencyKey,
  getScoreWithdrawalTarget,
  previewScoreWithdraw
} from '@/api/performance-v2-hr/score-withdraw'
import type { ScoreWithdrawLookupSelector } from '@/api/performance-v2-hr/score-withdraw'
import { httpClient } from '@/core/http'
import { isUnknownResultError, reasonOf } from '@/modules/performance-shared/resultReasons'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-10' }

/** 成功 Result 载荷适配器 */
function okAdapter(data: unknown): (config: InternalAxiosRequestConfig) => Promise<AxiosResponse> {
  return async (config: InternalAxiosRequestConfig) =>
    ({
      data: { code: 0, msg: 'ok', data },
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    }) as AxiosResponse
}

/** 绝不应被调到的适配器（客户端拒绝必须先于请求发出） */
function forbiddenAdapter(): (config: InternalAxiosRequestConfig) => Promise<AxiosResponse> {
  return async () => {
    throw new Error('请求不应发出')
  }
}

beforeEach(function () {
  vi.restoreAllMocks()
})

describe('T-0040 getScoreWithdrawalTarget：恰一选择器校验', () => {
  it('合法 ONE_COPY 查询：params 恰 periodType/periodKey/scoreCopyId，preserveResultError 且不全局提示', async () => {
    let captured: InternalAxiosRequestConfig | null = null
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured = config
      return (await okAdapter({ scope: 'ONE_COPY' })(config)) as AxiosResponse
    }
    const data = await getScoreWithdrawalTarget(PERIOD, { scoreCopyId: 88 })
    expect(data).toEqual({ scope: 'ONE_COPY' })
    expect(captured!.url).toBe('/performance/appraisal/v2/scores/withdrawal-targets')
    expect(captured!.params).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-10',
      scoreCopyId: 88
    })
    expect(captured!.preserveResultError).toBe(true)
    expect(captured!.showError).toBe(false)
  })

  it('0 / 负数 / 非整数选择器客户端拒绝且绝不发请求', async () => {
    httpClient.defaults.adapter = forbiddenAdapter()
    const invalid: Array<Record<string, number>> = [
      { scoreCopyId: 0 },
      { scoreCopyId: -3 },
      { submissionBatchId: 1.5 },
      { staffId: -1 }
    ]
    for (const selector of invalid) {
      await expect(getScoreWithdrawalTarget(PERIOD, selector)).rejects.toMatchObject({
        code: -1,
        data: { reasonCode: 'PERF_WITHDRAW_SELECTOR_INVALID' }
      })
    }
  })

  it('两个选择器并存 / 全部缺失 → 拒绝；evaluatorId 批次猜测 → 显式拒绝', async () => {
    httpClient.defaults.adapter = forbiddenAdapter()
    await expect(
      getScoreWithdrawalTarget(PERIOD, { scoreCopyId: 88, staffId: 9 })
    ).rejects.toMatchObject({ data: { reasonCode: 'PERF_WITHDRAW_SELECTOR_INVALID' } })
    await expect(getScoreWithdrawalTarget(PERIOD, {})).rejects.toMatchObject({
      data: { reasonCode: 'PERF_WITHDRAW_SELECTOR_INVALID' }
    })
    await expect(
      getScoreWithdrawalTarget(PERIOD, { evaluatorId: 5 } as unknown as ScoreWithdrawLookupSelector)
    ).rejects.toThrowError(/不支持按 evaluatorId 查询批次/)
    await expect(getScoreWithdrawalTarget(null, { scoreCopyId: 88 })).rejects.toThrowError(
      /需要显式考核周期/
    )
  })
})

describe('T-0040 preview / execute：幂等键与请求体', () => {
  it('preview 不带 Idempotency-Key，body 恰 { commandDraft }', async () => {
    let captured: InternalAxiosRequestConfig | null = null
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured = config
      return (await okAdapter({ executable: true })(config)) as AxiosResponse
    }
    const commandDraft = {
      period: PERIOD,
      scope: 'ONE_COPY' as const,
      selector: { scoreCopyId: 88 },
      reason: '原因'
    }
    const data = await previewScoreWithdraw({ commandDraft })
    expect(data).toEqual({ executable: true })
    expect(captured!.url).toBe('/performance/appraisal/v2/scores/withdraw/preview')
    // axios transformRequest 已把 data 序列化为 JSON 字符串，解析后比对
    expect(JSON.parse(captured!.data as string)).toEqual({ commandDraft })
    expect(
      captured!.headers && (captured!.headers as Record<string, unknown>)['Idempotency-Key']
    ).toBeUndefined()
  })

  it('execute 注入 Idempotency-Key 请求头；缺省键自动生成 UUIDv4', async () => {
    let captured: InternalAxiosRequestConfig | null = null
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured = config
      return (await okAdapter({})(config)) as AxiosResponse
    }
    const body = {
      period: PERIOD,
      scope: 'ONE_COPY' as const,
      selector: { scoreCopyId: 88, expectedScoreCopyVersion: 3 },
      reason: '原因',
      previewAuthority: { ref: 'auth-ref-1' }
    }
    await executeScoreWithdraw(body, 'key-kept-1')
    expect(captured!.url).toBe('/performance/appraisal/v2/scores/withdraw')
    expect((captured!.headers as Record<string, unknown>)['Idempotency-Key']).toBe('key-kept-1')

    await executeScoreWithdraw(body)
    const generated = (captured!.headers as Record<string, unknown>)['Idempotency-Key'] as string
    expect(generated).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    )
    expect(typeof generateScoreWithdrawIdempotencyKey()).toBe('string')
  })
})

describe('T-0040 失败还原：保留 Result 与传输未知', () => {
  it('HTTP 200 业务失败（preserveResultError）→ 还原原始 Result，共享谓词可读 reasonCode', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) =>
      ({
        data: {
          code: -1,
          message: '撤回目标已被更新',
          data: { reasonCode: 'PERF_STALE_VERSION', details: [] }
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      }) as AxiosResponse
    const rejection = await getScoreWithdrawalTarget(PERIOD, { scoreCopyId: 88 }).catch(
      (error) => error
    )
    expect((rejection as { code: unknown }).code).toBe(-1)
    expect(reasonOf(rejection)).toBe('PERF_STALE_VERSION')
    expect(isUnknownResultError(rejection)).toBe(false)
  })

  it('传输失败（网络中断）→ 无数字 code 的普通 Error，业务结果未知', async () => {
    httpClient.defaults.adapter = async () => {
      throw new Error('Network Error')
    }
    const rejection = await executeScoreWithdraw(
      {
        period: PERIOD,
        scope: 'ONE_COPY',
        selector: { scoreCopyId: 88, expectedScoreCopyVersion: 3 },
        reason: '原因',
        previewAuthority: { ref: 'auth-ref-1' }
      },
      'key-kept-1'
    ).catch((error) => error)
    expect(rejection).toBeInstanceOf(Error)
    expect(typeof (rejection as { code?: unknown }).code).not.toBe('number')
    expect(isUnknownResultError(rejection)).toBe(true)
  })
})

describe('T-0040 discoverScoreWithdrawPeriods：信封形状透传', () => {
  it('返回 { data } 形状供共享 parsePeriodDiscovery 消费，query 原样转发', async () => {
    let captured: InternalAxiosRequestConfig | null = null
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured = config
      return (await okAdapter({ items: [], serverDefault: null })(config)) as AxiosResponse
    }
    const envelope = await discoverScoreWithdrawPeriods({ entryClass: 'HANDLING' })
    expect(envelope).toEqual({ data: { items: [], serverDefault: null } })
    expect(captured!.url).toBe('/performance/appraisal/v2/periods/discover')
    expect(captured!.params).toEqual({ entryClass: 'HANDLING' })
    // 旧契约（schemeApi.js:39-55）：发现失败不弹全局提示、由页面独占展示一次
    expect(captured!.preserveResultError).toBe(true)
    expect(captured!.showError).toBe(false)
  })
})
