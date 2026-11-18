import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  discoverDepartmentReplacePeriods,
  executeDepartmentReplace,
  generateDepartmentReplaceIdempotencyKey,
  getAllDepartmentAssignmentTargets,
  getDepartmentAssignmentTargets,
  previewDepartmentReplace
} from '@/api/performance-v2-hr/department-replace'
import { isUnknownResultError } from '@/modules/performance-shared'
import { httpClient } from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-10' }

/** B 类候选行（合法冻结面） */
function targetItem(orgId: number, evaluatorId: number) {
  return {
    evaluatingOrgId: orgId,
    evaluatingOrgName: `部门${orgId}`,
    evaluatorId,
    evaluatorName: `考评人${evaluatorId}`,
    assignmentVersion: 3,
    batchId: 901,
    batchState: 'DRAFT',
    batchVersion: 2,
    deptPeriod: { id: 55, version: 6 },
    stageState: 'MUTUAL_OPEN',
    memberCount: 4
  }
}

/** 以本地 adapter 替身收集请求并按序回放响应 */
function useAdapterQueue(
  responder: (config: InternalAxiosRequestConfig, index: number) => AxiosResponse
): InternalAxiosRequestConfig[] {
  const seen: InternalAxiosRequestConfig[] = []
  let index = 0
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    seen.push(config)
    const result = responder(config, index)
    index += 1
    return result
  }
  return seen
}

function jsonResponse(data: unknown, code = 0): AxiosResponse {
  return {
    data: { code, message: code === 0 ? 'success' : '业务失败', data },
    status: 200,
    statusText: 'OK',
    headers: {},
    config: {} as InternalAxiosRequestConfig
  }
}

function headerOf(config: InternalAxiosRequestConfig, name: string): string | undefined {
  const headers = config.headers as Record<string, string | undefined> | undefined
  return headers?.[name]
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('部门考评人替换接口层 (department-replace-api.spec.ts)', () => {
  describe('选择器参数约束（evaluatorId 必须伴随 evaluatingOrgId）', () => {
    it('全集省略全部选择器，仅携带周期与分页参数', async () => {
      const seen = useAdapterQueue(() =>
        jsonResponse({ items: [], total: 0, page: 1, pageSize: 50, hasNext: false })
      )
      await getDepartmentAssignmentTargets(PERIOD, { page: 1, pageSize: 50 })
      expect(seen[0].url).toBe('/performance/appraisal/v2/departments/assignment-targets')
      expect(seen[0].params).toEqual({
        periodType: 'MONTHLY',
        periodKey: '2026-10',
        page: 1,
        pageSize: 50
      })
    })

    it('单独 evaluatorId 客户端拒绝且不发出任何请求', async () => {
      const seen = useAdapterQueue(() =>
        jsonResponse({ items: [], total: 0, page: 1, pageSize: 50, hasNext: false })
      )
      await expect(
        getDepartmentAssignmentTargets(PERIOD, { page: 1, pageSize: 50, evaluatorId: 7 })
      ).rejects.toThrow('单独的 evaluatorId 不能查询全集')
      expect(seen).toHaveLength(0)
    })

    it('0/负数选择器客户端拒绝（隐藏全集请求绝不发送）', async () => {
      useAdapterQueue(() => jsonResponse({}))
      await expect(getDepartmentAssignmentTargets(PERIOD, { evaluatingOrgId: 0 })).rejects.toThrow(
        '不得发送 0 或负值'
      )
      await expect(
        getDepartmentAssignmentTargets(PERIOD, { evaluatingOrgId: 11, evaluatorId: -3 })
      ).rejects.toThrow('不得发送 0 或负值')
    })

    it('evaluatingOrgId+evaluatorId 组合为合法收窄选择器', async () => {
      const seen = useAdapterQueue(() =>
        jsonResponse({ items: [], total: 0, page: 1, pageSize: 50, hasNext: false })
      )
      await getDepartmentAssignmentTargets(PERIOD, { evaluatingOrgId: 11, evaluatorId: 7 })
      expect(seen[0].params).toEqual({
        periodType: 'MONTHLY',
        periodKey: '2026-10',
        evaluatingOrgId: 11,
        evaluatorId: 7
      })
    })

    it('缺显式周期客户端拒绝', async () => {
      useAdapterQueue(() => jsonResponse({}))
      await expect(getDepartmentAssignmentTargets(null)).rejects.toThrow('显式考核周期')
      await expect(
        getDepartmentAssignmentTargets({ periodType: '', periodKey: '2026-10' })
      ).rejects.toThrow('显式考核周期')
    })
  })

  describe('getAllDepartmentAssignmentTargets 跨页递归聚合', () => {
    it('pageSize=50 逐页递归取全并合成单信封', async () => {
      const seen = useAdapterQueue((config, index) => {
        expect(config.params.pageSize).toBe(50)
        if (index === 0) {
          return jsonResponse({
            items: [targetItem(11, 7), targetItem(12, 8)],
            total: 3,
            page: 1,
            pageSize: 50,
            hasNext: true
          })
        }
        return jsonResponse({
          items: [targetItem(13, 9)],
          total: 3,
          page: 2,
          pageSize: 50,
          hasNext: false
        })
      })
      const envelope = await getAllDepartmentAssignmentTargets(PERIOD)
      expect(seen).toHaveLength(2)
      expect(seen[0].params.page).toBe(1)
      expect(seen[1].params.page).toBe(2)
      expect(envelope.data.items).toHaveLength(3)
      expect(envelope.data.total).toBe(3)
      expect(envelope.data.hasNext).toBe(false)
    })

    it('单页 hasNext=false 即终止，只发一次请求', async () => {
      const seen = useAdapterQueue(() =>
        jsonResponse({
          items: [targetItem(11, 7)],
          total: 1,
          page: 1,
          pageSize: 50,
          hasNext: false
        })
      )
      const envelope = await getAllDepartmentAssignmentTargets(PERIOD)
      expect(seen).toHaveLength(1)
      expect(envelope.data.items).toHaveLength(1)
    })

    it('终止页与 total 不一致 fail-closed 拒绝', async () => {
      useAdapterQueue(() =>
        jsonResponse({
          items: [targetItem(11, 7)],
          total: 5,
          page: 1,
          pageSize: 50,
          hasNext: false
        })
      )
      await expect(getAllDepartmentAssignmentTargets(PERIOD)).rejects.toThrow(
        '部门替换候选分页响应无效'
      )
    })

    it('hasNext=true 但累计已达 total / 空页 / 回显页号不符均 fail-closed', async () => {
      useAdapterQueue(() =>
        jsonResponse({ items: [targetItem(11, 7)], total: 1, page: 1, pageSize: 50, hasNext: true })
      )
      await expect(getAllDepartmentAssignmentTargets(PERIOD)).rejects.toThrow(
        '部门替换候选分页响应无效'
      )

      useAdapterQueue(() =>
        jsonResponse({ items: [], total: 2, page: 1, pageSize: 50, hasNext: true })
      )
      await expect(getAllDepartmentAssignmentTargets(PERIOD)).rejects.toThrow(
        '部门替换候选分页响应无效'
      )

      useAdapterQueue(() =>
        jsonResponse({
          items: [targetItem(11, 7)],
          total: 2,
          page: 3,
          pageSize: 50,
          hasNext: false
        })
      )
      await expect(getAllDepartmentAssignmentTargets(PERIOD)).rejects.toThrow(
        '部门替换候选分页响应无效'
      )
    })
  })

  describe('预览与执行请求形状', () => {
    it('预览恰 {commandDraft} 且无幂等键头', async () => {
      const seen = useAdapterQueue(() => jsonResponse({ executable: true }))
      await previewDepartmentReplace(11, {
        period: { periodType: 'MONTHLY', periodKey: '2026-10' },
        fromEvaluatorId: 7,
        toEvaluatorId: 9,
        reason: '岗位调动'
      })
      expect(seen[0].method).toBe('post')
      expect(seen[0].url).toBe(
        '/performance/appraisal/v2/departments/11/evaluators/replace/preview'
      )
      expect(JSON.parse(seen[0].data as string)).toEqual({
        commandDraft: {
          period: { periodType: 'MONTHLY', periodKey: '2026-10' },
          fromEvaluatorId: 7,
          toEvaluatorId: 9,
          reason: '岗位调动'
        }
      })
      expect(headerOf(seen[0], 'Idempotency-Key')).toBeUndefined()
    })

    it('预览参数非法（orgId/草稿缺项）客户端拒绝', async () => {
      useAdapterQueue(() => jsonResponse({}))
      await expect(
        previewDepartmentReplace(0, {
          period: PERIOD,
          fromEvaluatorId: 7,
          toEvaluatorId: 9,
          reason: '原因'
        })
      ).rejects.toThrow('orgId')
      await expect(
        previewDepartmentReplace(11, {
          period: { periodType: '', periodKey: '' },
          fromEvaluatorId: 7,
          toEvaluatorId: 9,
          reason: '原因'
        })
      ).rejects.toThrow('显式考核周期')
      await expect(
        previewDepartmentReplace(11, {
          period: { periodType: 'MONTHLY', periodKey: '2026-10' },
          fromEvaluatorId: 7,
          toEvaluatorId: 9,
          reason: ' '
        })
      ).rejects.toThrow('替换原因')
    })

    it('执行携带 Idempotency-Key 头且原样使用传入键（重放同键）', async () => {
      const seen = useAdapterQueue(() => jsonResponse({ committed: true }))
      const body = {
        period: { periodType: 'MONTHLY', periodKey: '2026-10' },
        fromEvaluatorId: 7,
        toEvaluatorId: 9,
        reason: '岗位调动',
        expectedVersion: 6,
        expectedAssignmentVersion: 3,
        previewAuthority: { ref: 'auth-ref-1' }
      }
      await executeDepartmentReplace(11, body, 'replay-key-1')
      expect(seen[0].url).toBe('/performance/appraisal/v2/departments/11/evaluators/replace')
      expect(JSON.parse(seen[0].data as string)).toEqual(body)
      expect(headerOf(seen[0], 'Idempotency-Key')).toBe('replay-key-1')
    })

    it('未传键时自动生成 UUID v4 形状幂等键', async () => {
      const seen = useAdapterQueue(() => jsonResponse({ committed: true }))
      await executeDepartmentReplace(11, {
        period: { periodType: 'MONTHLY', periodKey: '2026-10' },
        fromEvaluatorId: 7,
        toEvaluatorId: 9,
        reason: '岗位调动',
        expectedVersion: 6,
        expectedAssignmentVersion: 3,
        previewAuthority: { ref: 'r' }
      })
      const key = headerOf(seen[0], 'Idempotency-Key') ?? ''
      expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
      expect(generateDepartmentReplaceIdempotencyKey()).not.toBe(key)
    })
  })

  describe('周期发现 query 形状', () => {
    it('仅 entryClass/periodType 才进 query，无参调用不携带 query', async () => {
      const seen = useAdapterQueue(() => jsonResponse({ items: [], serverDefault: null }))
      await discoverDepartmentReplacePeriods({ entryClass: 'HANDLING' })
      expect(seen[0].url).toBe('/performance/appraisal/v2/periods/discover')
      expect(seen[0].params).toEqual({ entryClass: 'HANDLING' })
      await discoverDepartmentReplacePeriods()
      expect(seen[1].params).toBeUndefined()
    })
  })

  describe('HTTP 适配：失败语义还原旧 Result 口径', () => {
    it('HTTP 200 业务失败还原原始 Result（reasonCode 可供谓词读取）', async () => {
      const rawEnvelope = {
        code: -1,
        message: '版本已过期',
        data: { reasonCode: 'PERF_STALE_VERSION', details: [] }
      }
      httpClient.defaults.adapter = async () =>
        ({
          data: rawEnvelope,
          status: 200,
          statusText: 'OK',
          headers: {},
          config: {} as InternalAxiosRequestConfig
        }) as AxiosResponse
      let rejection: unknown
      try {
        await getDepartmentAssignmentTargets(PERIOD)
      } catch (error) {
        rejection = error
      }
      expect(rejection).toBe(rawEnvelope)
      expect((rejection as { data: { reasonCode: string } }).data.reasonCode).toBe(
        'PERF_STALE_VERSION'
      )
    })

    it('传输层失败转无数值 code 的 Error（isUnknownResultError 判真以冻结同键重试）', async () => {
      httpClient.defaults.adapter = async () => {
        throw new Error('Network Error')
      }
      let rejection: unknown
      try {
        await executeDepartmentReplace(11, {
          period: { periodType: 'MONTHLY', periodKey: '2026-10' },
          fromEvaluatorId: 7,
          toEvaluatorId: 9,
          reason: '岗位调动',
          expectedVersion: 6,
          expectedAssignmentVersion: 3,
          previewAuthority: { ref: 'r' }
        })
      } catch (error) {
        rejection = error
      }
      expect(rejection instanceof Error).toBe(true)
      expect(typeof (rejection as { code?: unknown }).code).not.toBe('number')
      expect(isUnknownResultError(rejection)).toBe(true)
    })
  })
})
