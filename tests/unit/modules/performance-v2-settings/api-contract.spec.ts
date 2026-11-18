/**
 * 绩效 V2 考核设置域接口契约测试（T-0038）
 *
 * vi.mock('@/core/http') 捕获全部出站调用，逐函数断言与旧
 * `src/api/performanceV2/*.js`（基准 commit 76d3468）一致：
 * - method + URL + 参数形态（接口契约零改动）
 * - 写操作：Idempotency-Key 头 + preserveResultError:true + showError:false 三开关
 * - getPersonalScheme 以 query.version 只读历史；deletePersonalScheme 携带请求体
 * - runPreflight 请求体仅 { expectedVersion }，绝不附加 runMode
 * - listPublisherCandidates 不携带周期键；recoveryPreview 绝不带幂等键
 * - discoverPeriods 走 httpClient 返回完整信封（供共享层 parsePeriodDiscovery）
 * 不依赖真实后端（D19）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

// vi.mock 工厂会被提升到文件顶部，因此 mock 函数须经 vi.hoisted 同步创建
const requestMock = vi.hoisted(() => vi.fn())

vi.mock('@/core/http', () => {
  return {
    http: {
      request: requestMock,
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn()
    },
    httpClient: { request: requestMock }
  }
})

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { httpClient, type OaRequestConfig } from '@/core/http'
import {
  batchEmployeeConfigs,
  createDepartmentScheme,
  createPersonalScheme,
  createPublicationGroup,
  deleteDepartmentScheme,
  deletePersonalScheme,
  disableDepartmentScheme,
  disablePersonalScheme,
  discoverPeriods,
  enableDepartmentScheme,
  enablePersonalScheme,
  executePublicationGroupRecovery,
  generateIdempotencyKey,
  getCycleDetail,
  getDepartmentConfig,
  getDepartmentScheme,
  getEmployeeConfig,
  getMutualRelations,
  getOrganizationDetail,
  getOrganizationTree,
  getPersonalScheme,
  listDepartmentSchemes,
  listEmployeeConfigs,
  listMemberCandidates,
  listPersonalSchemeMembers,
  listPersonalSchemes,
  listPublicationGroups,
  listPublisherCandidates,
  listStaffCandidates,
  listTemplates,
  previewPublicationGroupRecovery,
  runPreflight,
  saveDepartmentEvaluators,
  saveDepartmentParticipation,
  saveEmployeeConfig,
  saveMutualRelations,
  transferPersonalSchemeMembers,
  updateDepartmentScheme,
  updatePersonalScheme,
  updatePublicationGroup,
  type DiscoverPeriodsQuery
} from '@/api/performance-v2-settings'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** 触发一次调用并捕获发往统一 http 通道的请求配置 */
function callOf(fn: () => Promise<unknown>): OaRequestConfig {
  const before = requestMock.mock.calls.length
  void fn()
  expect(requestMock.mock.calls.length).toBe(before + 1)
  return requestMock.mock.calls[before][0] as OaRequestConfig
}

/** 写操作三开关 + 幂等键断言（对照旧各 Api 写函数的 headers/preserveResultError/showError） */
function expectWriteShape(config: OaRequestConfig, key?: string): void {
  expect(config.headers?.['Idempotency-Key']).toBeTruthy()
  if (key !== undefined) {
    expect(config.headers?.['Idempotency-Key']).toBe(key)
  } else {
    expect(String(config.headers?.['Idempotency-Key'])).toMatch(UUID_RE)
  }
  expect(config.preserveResultError).toBe(true)
  expect(config.showError).toBe(false)
}

/** 分类读两开关断言（preserveResultError:true + showError:false，无幂等键） */
function expectClassifiedReadShape(config: OaRequestConfig): void {
  expect(config.preserveResultError).toBe(true)
  expect(config.showError).toBe(false)
  expect(config.headers?.['Idempotency-Key']).toBeUndefined()
}

/** 普通读断言（无 preserveResultError、showError 交由公共层默认 true，无幂等键） */
function expectPlainReadShape(config: OaRequestConfig): void {
  expect(config.preserveResultError).toBeUndefined()
  expect(config.showError).toBeUndefined()
  expect(config.headers?.['Idempotency-Key']).toBeUndefined()
}

describe('T-0038 绩效 V2 设置域接口契约（对照旧 src/api/performanceV2/*.js）', () => {
  beforeEach(() => {
    requestMock.mockReset()
    requestMock.mockResolvedValue({})
  })

  describe('discoverPeriods（对照旧 schemeApi.js:39-56）', () => {
    it('无参时不携带 query，两开关 + 无幂等键，返回完整信封', async () => {
      const envelope = { code: 0, msg: 'ok', data: { items: [], serverDefault: null } }
      // discoverPeriods 经 httpClient.request（axios response）取 response.data = Result 信封
      requestMock.mockResolvedValueOnce({ data: envelope })

      const result = await discoverPeriods()
      const config = requestMock.mock.calls[0][0] as OaRequestConfig
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/periods/discover')
      expect(config.params).toBeUndefined()
      expectClassifiedReadShape(config)
      // 走 httpClient.request（与 http.request 同一 mock 入口）并原样返回信封
      expect(httpClient.request).toBe(requestMock)
      expect(result).toBe(envelope)
    })

    it('仅透传 entryClass/periodType，未知键（过期游标）绝不发送', () => {
      const paramsWithExtra: DiscoverPeriodsQuery & { staleCursor: string } = {
        entryClass: 'CONFIG',
        periodType: 'MONTHLY',
        staleCursor: 'x'
      }
      const config = callOf(() => discoverPeriods(paramsWithExtra))
      expect(config.params).toEqual({ entryClass: 'CONFIG', periodType: 'MONTHLY' })
    })

    it('仅有 periodType（部门 HANDLING 页）时只带 periodType', () => {
      const config = callOf(() => discoverPeriods({ periodType: 'QUARTERLY' }))
      expect(config.params).toEqual({ periodType: 'QUARTERLY' })
    })
  })

  describe('个人方案 8 函数（对照旧 schemeApi.js:81-242）', () => {
    it('listPersonalSchemes：GET /schemes/personal，普通读口径', () => {
      const params = { periodType: 'MONTHLY', periodKey: '2026-08', page: 1, pageSize: 10 }
      const config = callOf(() => listPersonalSchemes(params))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/personal')
      expect(config.params).toBe(params)
      expectPlainReadShape(config)
    })

    it('getPersonalScheme：GET /schemes/personal/{id}，version 走 query 只读历史', () => {
      const config = callOf(() =>
        getPersonalScheme(9, { periodType: 'MONTHLY', periodKey: '2026-08', version: 3 })
      )
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/personal/9')
      expect(config.params).toEqual({ periodType: 'MONTHLY', periodKey: '2026-08', version: 3 })
      expectPlainReadShape(config)
    })

    it('createPersonalScheme：POST，自动生成 UUID 幂等键 + 三开关', () => {
      const body = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        name: '方案A',
        items: [{ minInclusive: 0, maxInclusive: 60, grade: 'C', coefficient: '1.0000', sort: 1 }]
      }
      const config = callOf(() => createPersonalScheme(body))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/personal')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })

    it('createPersonalScheme：显式传入幂等键时原样使用（未知结果重放复用同键）', () => {
      const key = '11111111-1111-4111-8111-111111111111'
      const config = callOf(() =>
        createPersonalScheme(
          {
            effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
            name: 'x',
            items: []
          },
          key
        )
      )
      expectWriteShape(config, key)
    })

    it('updatePersonalScheme：PUT /schemes/personal/{id}，body 含 expectedVersion', () => {
      const body = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        name: '方案A',
        items: [],
        expectedVersion: 4
      }
      const config = callOf(() => updatePersonalScheme(9, body))
      expect(config.method).toBe('PUT')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/personal/9')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })

    it('enablePersonalScheme：POST .../enable，body.confirm 原样透传', () => {
      const body = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        expectedVersion: 4,
        confirm: true
      }
      const config = callOf(() => enablePersonalScheme(9, body))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/personal/9/enable')
      expect(config.data).toEqual({
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        expectedVersion: 4,
        confirm: true
      })
      expectWriteShape(config)
    })

    it('disablePersonalScheme：POST .../disable，reason/expectedVersion 原样透传', () => {
      const body = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        reason: '不再使用',
        expectedVersion: 4
      }
      const config = callOf(() => disablePersonalScheme(9, body))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/personal/9/disable')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })

    it('deletePersonalScheme：DELETE 且携带请求体（effectiveFromPeriod/reason/expectedVersion）', () => {
      const body = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        reason: '草稿废弃',
        expectedVersion: 2
      }
      const config = callOf(() => deletePersonalScheme(9, body))
      expect(config.method).toBe('DELETE')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/personal/9')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })
  })

  describe('部门方案 7 函数（对照旧 schemeApi.js:267-422，与个人方案同构 + create 额外 threshold）', () => {
    it('listDepartmentSchemes：GET /schemes/department', () => {
      const config = callOf(() => listDepartmentSchemes({ status: 'ENABLED' }))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/department')
      expect(config.params).toEqual({ status: 'ENABLED' })
      expectPlainReadShape(config)
    })

    it('getDepartmentScheme：GET /schemes/department/{id}', () => {
      const config = callOf(() =>
        getDepartmentScheme(11, { periodType: 'MONTHLY', periodKey: '2026-08' })
      )
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/department/11')
      expectPlainReadShape(config)
    })

    it('createDepartmentScheme：POST，body.threshold 原样透传', () => {
      const body = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        name: '部门方案A',
        threshold: 3,
        items: [{ code: 'GOOD', name: '良好', coefficient: '1.1000', category: 'REWARD', sort: 1 }]
      }
      const config = callOf(() => createDepartmentScheme(body))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/department')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })

    it('updateDepartmentScheme：PUT /schemes/department/{id}', () => {
      const body = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        name: '部门方案A',
        threshold: 3,
        items: [],
        expectedVersion: 6
      }
      const config = callOf(() => updateDepartmentScheme(11, body))
      expect(config.method).toBe('PUT')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/department/11')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })

    it('enable/disable/deleteDepartmentScheme：与个人方案同构（enable confirm / disable reason / delete 带 DELETE 请求体）', () => {
      const lifecycle = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        expectedVersion: 6,
        confirm: true
      }
      const reasonBody = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        reason: '停用',
        expectedVersion: 6
      }

      const enable = callOf(() => enableDepartmentScheme(11, lifecycle))
      expect(enable.url).toBe('/performance/appraisal/v2/schemes/department/11/enable')
      expectWriteShape(enable)

      const disable = callOf(() => disableDepartmentScheme(11, reasonBody))
      expect(disable.method).toBe('POST')
      expect(disable.url).toBe('/performance/appraisal/v2/schemes/department/11/disable')
      expectWriteShape(disable)

      const del = callOf(() => deleteDepartmentScheme(11, reasonBody))
      expect(del.method).toBe('DELETE')
      expect(del.data).toBe(reasonBody)
      expectWriteShape(del)
    })
  })

  describe('schemeMembership 2 函数（对照旧 schemeMembershipApi.js:49-96）', () => {
    it('listPersonalSchemeMembers：GET /schemes/personal/{id}/members，分类读口径', () => {
      const params = { periodType: 'MONTHLY', periodKey: '2026-08' }
      const config = callOf(() => listPersonalSchemeMembers(9, params))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/personal/9/members')
      expect(config.params).toBe(params)
      expectClassifiedReadShape(config)
    })

    it('transferPersonalSchemeMembers：POST /schemes/personal/transfer，body{period,targetSchemeId,items} + 幂等键三开关', () => {
      const body = {
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        targetSchemeId: 77,
        items: [{ staffId: 501, expectedVersion: 3 }]
      }
      const config = callOf(() => transferPersonalSchemeMembers(body))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/schemes/personal/transfer')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })
  })

  describe('departmentConfig 3 函数（对照旧 departmentConfigApi.js:15-50）', () => {
    it('getDepartmentConfig：GET /departments/config?periodType&periodKey，分类读口径', () => {
      const config = callOf(() =>
        getDepartmentConfig({ periodType: 'MONTHLY', periodKey: '2026-08' })
      )
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/departments/config')
      expect(config.params).toEqual({ periodType: 'MONTHLY', periodKey: '2026-08' })
      expectClassifiedReadShape(config)
    })

    it('getDepartmentConfig(null)：periodType/periodKey 以 null 占位（axios 序列化时跳过）', () => {
      const config = callOf(() => getDepartmentConfig(null))
      expect(config.params).toEqual({ periodType: null, periodKey: null })
    })

    it('saveDepartmentParticipation：PUT /departments/{orgId}/participation，orgId 经 encodeURIComponent', () => {
      const body = {
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        enabled: true,
        schemeId: 77,
        evaluators: [501],
        expectedVersion: 2
      }
      const config = callOf(() => saveDepartmentParticipation('a/b', body))
      expect(config.method).toBe('PUT')
      expect(config.url).toBe('/performance/appraisal/v2/departments/a%2Fb/participation')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })

    it('saveDepartmentEvaluators：PUT /departments/{orgId}/evaluators', () => {
      const body = {
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        evaluatorIds: [501, 502],
        expectedVersion: 2
      }
      const config = callOf(() => saveDepartmentEvaluators(12, body))
      expect(config.method).toBe('PUT')
      expect(config.url).toBe('/performance/appraisal/v2/departments/12/evaluators')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })
  })

  describe('employeeConfig 4 函数（对照旧 employeeConfigApi.js:38-142）', () => {
    it('listEmployeeConfigs：GET /employee-configs，分类读口径', () => {
      const params = { periodType: 'MONTHLY', periodKey: '2026-08', page: 1, pageSize: 10 }
      const config = callOf(() => listEmployeeConfigs(params))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/employee-configs')
      expect(config.params).toBe(params)
      expectClassifiedReadShape(config)
    })

    it('getEmployeeConfig：GET /employee-configs/{staffId}', () => {
      const config = callOf(() =>
        getEmployeeConfig(501, { periodType: 'MONTHLY', periodKey: '2026-08' })
      )
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/employee-configs/501')
      expect(config.params).toEqual({ periodType: 'MONTHLY', periodKey: '2026-08' })
      expectClassifiedReadShape(config)
    })

    it('saveEmployeeConfig：PUT /employee-configs/{staffId}，body 含 expectedVersion 透传', () => {
      const body = {
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        enabled: true,
        cycleType: 'MONTHLY',
        templateId: 881,
        personalSchemeId: 771,
        evaluators: [{ staffId: 502, weight: '0.5000' }],
        departmentImpact: { enabled: false },
        publisherGroupId: 661,
        expectedVersion: 5
      }
      const config = callOf(() => saveEmployeeConfig(501, body))
      expect(config.method).toBe('PUT')
      expect(config.url).toBe('/performance/appraisal/v2/employee-configs/501')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })

    it('batchEmployeeConfigs：POST /employee-configs/batch，body{period,operations,expectedVersionByStaffId}', () => {
      const body = {
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        operations: [{ staffId: 501, patch: { templateId: 881 } }],
        expectedVersionByStaffId: { '501': 5 }
      }
      const config = callOf(() => batchEmployeeConfigs(body))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/employee-configs/batch')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })
  })

  describe('preflight 2 函数（对照旧 preflightApi.js:37-66）', () => {
    it('getCycleDetail：GET /cycles/{periodKey}（路径段编码），分类读口径', () => {
      const config = callOf(() => getCycleDetail('2026-Q3', { periodType: 'QUARTERLY' }))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/cycles/2026-Q3')
      expect(config.params).toEqual({ periodType: 'QUARTERLY' })
      expectClassifiedReadShape(config)

      const encoded = callOf(() => getCycleDetail('2026/08'))
      expect(encoded.url).toBe('/performance/appraisal/v2/cycles/2026%2F08')
    })

    it('runPreflight：POST /cycles/{periodKey}/preflight，请求体严格仅 { expectedVersion }，绝无 runMode', () => {
      const key = '22222222-2222-4222-8222-222222222222'
      const config = callOf(() => runPreflight('2026-Q3', 7, key))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/cycles/2026-Q3/preflight')
      expect(config.data).toEqual({ expectedVersion: 7 })
      expect(Object.keys(config.data as object)).toEqual(['expectedVersion'])
      expect(JSON.stringify(config.data)).not.toContain('runMode')
      expectWriteShape(config, key)
    })
  })

  describe('publicationGroup 7 函数（对照旧 publicationGroupApi.js:54-231）', () => {
    it('listPublicationGroups：GET /publication-groups，分类读口径', () => {
      const params = { periodType: 'MONTHLY', periodKey: '2026-08', page: 1, pageSize: 10 }
      const config = callOf(() => listPublicationGroups(params))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/publication-groups')
      expect(config.params).toBe(params)
      expectClassifiedReadShape(config)
    })

    it('listMemberCandidates：GET /publication-groups/member-candidates，携带周期分页', () => {
      const params = { periodType: 'MONTHLY', periodKey: '2026-08', page: 1, pageSize: 20 }
      const config = callOf(() => listMemberCandidates(params))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/publication-groups/member-candidates')
      expect(config.params).toBe(params)
      expectClassifiedReadShape(config)
    })

    it('listPublisherCandidates：GET /publication-groups/publisher-candidates，绝不携带周期键', () => {
      const config = callOf(() => listPublisherCandidates({ page: 1, pageSize: 20 }))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/publication-groups/publisher-candidates')
      expect(config.params).toEqual({ page: 1, pageSize: 20 })
      expect(config.params).not.toHaveProperty('periodType')
      expect(config.params).not.toHaveProperty('periodKey')
      expectClassifiedReadShape(config)
    })

    it('createPublicationGroup：POST，body 无 expectedVersion，幂等键三开关', () => {
      const body = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        name: '发布组A',
        publisherIds: [501],
        staffIds: [601, 602],
        enabled: true
      }
      const config = callOf(() => createPublicationGroup(body))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/publication-groups')
      expect(config.data).toBe(body)
      expect(Object.keys(config.data as object)).not.toContain('expectedVersion')
      expectWriteShape(config)
    })

    it('updatePublicationGroup：PUT /publication-groups/{groupId}，body 含列表行权威 version', () => {
      const body = {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        name: '发布组A',
        publisherIds: [501],
        staffIds: [601],
        enabled: false,
        expectedVersion: 9
      }
      const config = callOf(() => updatePublicationGroup(33, body))
      expect(config.method).toBe('PUT')
      expect(config.url).toBe('/performance/appraisal/v2/publication-groups/33')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })

    it('previewPublicationGroupRecovery：POST /recovery/preview，绝无 Idempotency-Key 头', () => {
      const body = {
        commandDraft: {
          period: { periodType: 'MONTHLY', periodKey: '2026-08' },
          groups: [{ name: '组A', publisherIds: [501], staffIds: [601] }]
        }
      }
      const config = callOf(() => previewPublicationGroupRecovery(body))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/publication-groups/recovery/preview')
      expect(config.data).toBe(body)
      expect(config.headers?.['Idempotency-Key']).toBeUndefined()
      expect(config.preserveResultError).toBe(true)
      expect(config.showError).toBe(false)
    })

    it('executePublicationGroupRecovery：POST /recovery，幂等键 + body 携带 previewAuthority 引用', () => {
      // 旧契约（旧页面 :2310-2312）：execute body 的 previewAuthority 是
      // preview 响应的 previewAuthority.ref 字符串引用，不是响应对象本身
      const body = {
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        groups: [{ name: '组A', publisherIds: [501], staffIds: [601] }],
        previewAuthority: 'pa-1'
      }
      const config = callOf(() => executePublicationGroupRecovery(body))
      expect(config.method).toBe('POST')
      expect(config.url).toBe('/performance/appraisal/v2/publication-groups/recovery')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })
  })

  describe('directory 3 函数（对照旧 directoryApi.js:9-34）', () => {
    it('getOrganizationTree：GET /sm/org/tree（旧实现以空对象 query 发起）', () => {
      const config = callOf(() => getOrganizationTree())
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/sm/org/tree')
      expect(config.params).toEqual({})
      expectPlainReadShape(config)
    })

    it('getOrganizationDetail：GET /sm/org/info?orgId=', () => {
      const config = callOf(() => getOrganizationDetail(88))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/sm/org/info')
      expect(config.params).toEqual({ orgId: 88 })
      expectPlainReadShape(config)
    })

    it('listStaffCandidates：固定注入 state:1/deleteMark:0/valid:0/hasUser:true，默认 pageNo=1/pageSize=8', () => {
      const config = callOf(() => listStaffCandidates({ staffName: '张三' }))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/staff/base/page')
      expect(config.params).toEqual({
        pageNo: 1,
        pageSize: 8,
        staffName: '张三',
        state: 1,
        deleteMark: 0,
        valid: 0,
        hasUser: true
      })
    })

    it('listStaffCandidates：调用方 pageNo/pageSize 原样透传，口径键不变', () => {
      const config = callOf(() =>
        listStaffCandidates({ pageNo: 2, pageSize: 20, staffName: '李四' })
      )
      expect(config.params).toEqual({
        pageNo: 2,
        pageSize: 20,
        staffName: '李四',
        state: 1,
        deleteMark: 0,
        valid: 0,
        hasUser: true
      })
    })

    it('listStaffCandidates：data 为空时以 { list: [], total: 0 } 兜底（旧 directoryApi.js:33）', async () => {
      requestMock.mockResolvedValueOnce(null)
      const page = await listStaffCandidates()
      expect(page).toEqual({ list: [], total: 0 })
    })
  })

  describe('listTemplates（对照旧 templateApi.js:73-81；模板管理其余接口由 T-0041 承接，见 template-api-contract.spec.ts）', () => {
    it('GET /performance/appraisal/v2/templates，普通读口径', () => {
      const params = { periodType: 'MONTHLY', periodKey: '2026-08', staffName: '王五' }
      const config = callOf(() => listTemplates(params))
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/templates')
      expect(config.params).toBe(params)
      expectPlainReadShape(config)
    })
  })

  describe('mutualRelation 2 函数（对照旧 mutualRelationApi.js:37-74，Departments.vue:356 实际消费）', () => {
    it('getMutualRelations：GET /mutual-relations?periodType&periodKey，分类读口径', () => {
      const config = callOf(() =>
        getMutualRelations({ periodType: 'MONTHLY', periodKey: '2026-08' })
      )
      expect(config.method).toBe('GET')
      expect(config.url).toBe('/performance/appraisal/v2/mutual-relations')
      expect(config.params).toEqual({ periodType: 'MONTHLY', periodKey: '2026-08' })
      expectClassifiedReadShape(config)
    })

    it('saveMutualRelations：PUT /mutual-relations，全量替换体 + 幂等键三开关', () => {
      const body = {
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        relations: [{ sourceOrgId: 1, targetOrgId: 2 }],
        expectedVersion: 0
      }
      const config = callOf(() => saveMutualRelations(body))
      expect(config.method).toBe('PUT')
      expect(config.url).toBe('/performance/appraisal/v2/mutual-relations')
      expect(config.data).toBe(body)
      expectWriteShape(config)
    })
  })

  describe('generateIdempotencyKey（对照旧 idempotencyKey.js:10-21）', () => {
    it('优先 crypto.randomUUID，返回 UUID v4', () => {
      const key = generateIdempotencyKey()
      expect(key).toMatch(UUID_RE)
    })

    it('crypto 不可用时回退随机 UUID v4（语义同旧实现）', () => {
      vi.stubGlobal('crypto', undefined)
      try {
        const key = generateIdempotencyKey()
        expect(key).toMatch(UUID_RE)
      } finally {
        vi.unstubAllGlobals()
      }
    })
  })

  describe('路由契约（src/modules/performance-v2-settings/routes.ts 对照旧 router/performance/index.js:256-314）', () => {
    // 说明：views/*.vue 由页面子代理在本卡后续交付，此处以源码结构断言校验
    // routes.ts，避免在 view 文件尚未落盘时因动态 import 解析失败而误报。
    function readModuleSource(relativePath: string): string {
      return readFileSync(resolve(process.cwd(), relativePath), 'utf-8')
    }

    it('8 条子路由的 name/path/meta.title 与旧路由逐条一致，父路由 redirect 至个人方案（templates 由 T-0041 追加）', () => {
      const source = readModuleSource('src/modules/performance-v2-settings/routes.ts')
      expect(source).toContain("path: '/performance/settings'")
      expect(source).toContain("redirect: '/performance/settings/personal-schemes'")
      // name/path/meta.title 三元组按旧 index.js:256-314 顺序逐条出现
      const triples = [
        ["path: 'personal-schemes'", "name: 'PersonalSchemes'", "title: '个人考核系数设置'"],
        ["path: 'department-schemes'", "name: 'DepartmentSchemes'", "title: '部门考核系数设置'"],
        ["path: 'departments'", "name: 'PerformanceV2Departments'", "title: '部门考核设置'"],
        ["path: 'employees'", "name: 'EmployeeConfigsV2'", "title: '员工考核设置'"],
        ["path: 'employees/:staffId'", "name: 'EmployeeConfigEditorV2'", "title: '员工考核配置'"],
        ["path: 'preflight'", "name: 'PerfV2Preflight'", "title: '配置完整性检查'"],
        ["path: 'publication-groups'", "name: 'PublicationGroupsV2'", "title: '发布组设置'"],
        // T-0041：templates 路由由本卡正式追加（T-0038 时的拆卡边界已收口）
        ["path: 'templates'", "name: 'PerfV2Templates'", "title: '考核表模板管理'"]
      ]
      let cursor = -1
      for (const triple of triples.flat()) {
        const found = source.indexOf(triple)
        expect(found, `缺失路由声明片段: ${triple}`).toBeGreaterThan(cursor)
        cursor = found
      }
    })

    it('8 条子路由均为懒加载 views 组件引用', () => {
      const source = readModuleSource('src/modules/performance-v2-settings/routes.ts')
      const lazyImports =
        source.match(
          /import\('@\/modules\/performance-v2-settings\/views\/[A-Za-z]+View\.vue'\)/g
        ) || []
      expect(lazyImports.length).toBe(8)
    })

    it('router.ts 挂载行存在且位于 bid-detection 之后、:pathMatch 兜底之前（源码断言）', () => {
      const source = readModuleSource('src/app/router.ts')
      expect(source).toContain(
        "import { performanceV2SettingsRoutes } from '@/modules/performance-v2-settings/routes'"
      )
      const mountIndex = source.indexOf('...performanceV2SettingsRoutes')
      const bidIndex = source.indexOf('...bidDetectionRoutes')
      const fallbackIndex = source.indexOf("path: ':pathMatch(.*)*'")
      expect(bidIndex).toBeGreaterThan(0)
      expect(mountIndex).toBeGreaterThan(bidIndex)
      expect(fallbackIndex).toBeGreaterThan(mountIndex)
    })
  })
})
