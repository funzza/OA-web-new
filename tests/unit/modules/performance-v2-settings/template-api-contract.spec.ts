/**
 * T-0041 模板管理接口契约单测（接口契约零改动）。
 *
 * 对照旧 `src/api/performanceV2/templateApi.js`（316 行）与
 * `templatePresetApi.js`（233 行）（基准 76d3468）：逐个断言 method/url/
 * params/data/headers（Idempotency-Key）/showError/preserveResultError。
 * 全部 mock http 通道，无网络依赖（D19）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/core/http', () => ({
  http: {
    request: vi.fn()
  }
}))

import { http } from '@/core/http'
import {
  createTemplate,
  createTemplatePreset,
  deleteTemplate,
  disableTemplate,
  disableTemplatePreset,
  enableTemplate,
  getTemplate,
  getTemplatePreset,
  getTemplateReuseSource,
  listTemplatePresets,
  listTemplateReuseSources,
  previewTemplatePush,
  pushTemplate,
  updateTemplate,
  updateTemplatePreset
} from '@/api/performance-v2-settings'
import type {
  TemplateCreateBody,
  TemplateDetail,
  TemplateDisableBody,
  TemplateEnableBody,
  TemplatePushResult,
  TemplateUpdateBody
} from '@/api/performance-v2-settings'

const V2 = '/performance/appraisal/v2'

interface MockRequestConfig {
  method?: string
  url?: string
  params?: unknown
  data?: unknown
  headers?: Record<string, string>
  showError?: boolean
  preserveResultError?: boolean
}

/** 取最近一次 request 调用的配置 */
function lastConfig(): MockRequestConfig {
  const mock = vi.mocked(http.request)
  return mock.mock.calls[mock.mock.calls.length - 1][0] as MockRequestConfig
}

beforeEach(() => {
  vi.mocked(http.request).mockReset()
})

describe('模板读接口', () => {
  it('getTemplate：GET …/templates/{id} + periodType/periodKey/version，普通读口径', () => {
    getTemplate(42, { periodType: 'MONTHLY', periodKey: '2026-08' })
    const config = lastConfig()
    expect(config.method).toBe('GET')
    expect(config.url).toBe(V2 + '/templates/42')
    expect(config.params).toEqual({ periodType: 'MONTHLY', periodKey: '2026-08' })
    // 普通读：两个开关都不设（全局拦截器统一弹一次）
    expect(config.showError).toBeUndefined()
    expect(config.preserveResultError).toBeUndefined()
  })

  it('getTemplate 可带 version（不可变历史版本，只读）', () => {
    getTemplate(7, { periodType: 'QUARTERLY', periodKey: '2026-Q3', version: 3 })
    expect(lastConfig().params).toEqual({
      periodType: 'QUARTERLY',
      periodKey: '2026-Q3',
      version: 3
    })
  })

  it('previewTemplatePush：GET …/{id}/push-preview，普通读口径', () => {
    previewTemplatePush(9, { periodType: 'MONTHLY', periodKey: '2026-09' })
    const config = lastConfig()
    expect(config.method).toBe('GET')
    expect(config.url).toBe(V2 + '/templates/9/push-preview')
    expect(config.params).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(config.showError).toBeUndefined()
  })

  it('listTemplatePresets / getTemplatePreset：普通读口径', () => {
    listTemplatePresets({ status: 'ENABLED', page: 2, pageSize: 10 })
    let config = lastConfig()
    expect(config.method).toBe('GET')
    expect(config.url).toBe(V2 + '/template-presets')
    expect(config.params).toEqual({ status: 'ENABLED', page: 2, pageSize: 10 })
    getTemplatePreset(5)
    config = lastConfig()
    expect(config.url).toBe(V2 + '/template-presets/5')
    expect(config.params).toBeUndefined()
    expect(config.showError).toBeUndefined()
  })

  it('reuse-sources 两个读接口', () => {
    listTemplateReuseSources({ orgId: 3, periodType: 'MONTHLY', periodKey: '2026-08' })
    let config = lastConfig()
    expect(config.url).toBe(V2 + '/templates/reuse-sources')
    expect(config.params).toEqual({ orgId: 3, periodType: 'MONTHLY', periodKey: '2026-08' })
    getTemplateReuseSource(11, {
      orgId: 3,
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      versionId: 99
    })
    config = lastConfig()
    expect(config.url).toBe(V2 + '/templates/reuse-sources/11')
    expect(config.params).toEqual({
      orgId: 3,
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      versionId: 99
    })
  })
})

describe('模板写接口（Idempotency-Key + preserveResultError + showError:false）', () => {
  // 写接口请求体：补全为满足契约类型的完整形状（字段值仍为占位值），
  // 同时钉住旧 templateApi.js:121-127 与 templateModel.js:121-146 的体形状
  const createBody: TemplateCreateBody = {
    effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
    name: 'x',
    contentType: 'SCORE_TABLE',
    evaluationType: 'SCORE',
    templateDocument: {},
    declaredKpiTotal: 100
  }

  // 更新体：五字段白名单 patch + 权威 expectedVersion（create 不带版本号）
  const updateBody: TemplateUpdateBody = {
    effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
    patch: {
      name: 'x',
      contentType: 'SCORE_TABLE',
      evaluationType: 'SCORE',
      templateDocument: {},
      declaredKpiTotal: 100
    },
    expectedVersion: 3
  }

  // 启用体：周期 + expectedVersion + confirm 必须为 true（旧 templateApi.js:176-179）
  const enableBody: TemplateEnableBody = {
    effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
    expectedVersion: 3,
    confirm: true
  }

  // 停用体：周期 + expectedVersion + 非空白 reason（旧 templateApi.js:200-203）
  const disableBody: TemplateDisableBody = {
    effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
    expectedVersion: 3,
    reason: 'r'
  }

  it('createTemplate：POST …/templates，体为完整创建体', () => {
    createTemplate(createBody, 'key-1')
    const config = lastConfig()
    expect(config.method).toBe('POST')
    expect(config.url).toBe(V2 + '/templates')
    expect(config.data).toBe(createBody)
    expect(config.headers).toEqual({ 'Idempotency-Key': 'key-1' })
    expect(config.preserveResultError).toBe(true)
    expect(config.showError).toBe(false)
  })

  it('updateTemplate：PUT …/templates/{id}', () => {
    updateTemplate(42, updateBody, 'key-2')
    const config = lastConfig()
    expect(config.method).toBe('PUT')
    expect(config.url).toBe(V2 + '/templates/42')
    expect(config.data).toBe(updateBody)
    expect(config.headers).toEqual({ 'Idempotency-Key': 'key-2' })
    expect(config.preserveResultError).toBe(true)
    expect(config.showError).toBe(false)
  })

  it('enableTemplate：POST …/{id}/enable', () => {
    enableTemplate(42, enableBody, 'k')
    expect(lastConfig().url).toBe(V2 + '/templates/42/enable')
  })

  it('disableTemplate：POST …/{id}/disable', () => {
    disableTemplate(42, disableBody, 'k')
    expect(lastConfig().url).toBe(V2 + '/templates/42/disable')
  })

  it('deleteTemplate：DELETE …/templates/{id} 且携请求体（旧 :231-241）', () => {
    deleteTemplate(42, { expectedVersion: 3, reason: 'r' }, 'k')
    const config = lastConfig()
    expect(config.method).toBe('DELETE')
    expect(config.url).toBe(V2 + '/templates/42')
    expect(config.data).toEqual({ expectedVersion: 3, reason: 'r' })
    expect(config.headers).toEqual({ 'Idempotency-Key': 'k' })
    expect(config.preserveResultError).toBe(true)
    expect(config.showError).toBe(false)
  })

  it('pushTemplate：POST …/{id}/push', () => {
    pushTemplate(
      42,
      { periodType: 'MONTHLY', periodKey: '2026-09', confirm: true, reason: 'r' },
      'k'
    )
    const config = lastConfig()
    expect(config.method).toBe('POST')
    expect(config.url).toBe(V2 + '/templates/42/push')
    expect(config.data).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      confirm: true,
      reason: 'r'
    })
    expect(config.headers).toEqual({ 'Idempotency-Key': 'k' })
  })
})

describe('预设写接口', () => {
  it('createTemplatePreset：POST …/template-presets（无 expectedVersion、无 period）', () => {
    createTemplatePreset({ name: 'n', templateDocument: {} }, 'k')
    const config = lastConfig()
    expect(config.method).toBe('POST')
    expect(config.url).toBe(V2 + '/template-presets')
    expect(config.data).toEqual({ name: 'n', templateDocument: {} })
    expect(config.headers).toEqual({ 'Idempotency-Key': 'k' })
    expect(config.preserveResultError).toBe(true)
    expect(config.showError).toBe(false)
  })

  it('updateTemplatePreset：PUT …/template-presets/{id}', () => {
    updateTemplatePreset(8, { expectedVersion: 2, name: 'n', templateDocument: {} }, 'k')
    const config = lastConfig()
    expect(config.method).toBe('PUT')
    expect(config.url).toBe(V2 + '/template-presets/8')
    expect(config.data).toEqual({ expectedVersion: 2, name: 'n', templateDocument: {} })
    expect(config.headers).toEqual({ 'Idempotency-Key': 'k' })
  })

  it('disableTemplatePreset：POST …/{id}/disable', () => {
    disableTemplatePreset(8, { expectedVersion: 2, confirm: true, reason: 'r' }, 'k')
    const config = lastConfig()
    expect(config.url).toBe(V2 + '/template-presets/8/disable')
    expect(config.data).toEqual({ expectedVersion: 2, confirm: true, reason: 'r' })
  })

  it('enableTemplate/disableTemplate/deleteTemplate/pushTemplate 收紧返回类型（TemplateDetail / TemplatePushResult）', async () => {
    const detailStub: TemplateDetail = { templateId: 42, status: 'ENABLED', rootVersion: 4 }
    const pushStub: TemplatePushResult = {
      templateRootId: 42,
      targetTemplateVersion: 3,
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      cycleId: 101,
      configVersionsCreated: 2,
      subjectsRebound: 2,
      formsReset: 1,
      formsNotStartedReset: 1,
      formsDraftReset: 0,
      formsRejectedReset: 0,
      draftsCleared: 0,
      protectedFormsSkipped: 0,
      alreadyOnTargetForms: 0
    }
    vi.mocked(http.request)
      .mockResolvedValueOnce(detailStub)
      .mockResolvedValueOnce(detailStub)
      .mockResolvedValueOnce(detailStub)
      .mockResolvedValueOnce(pushStub)

    const enabled: TemplateDetail = await enableTemplate(
      42,
      {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        expectedVersion: 3,
        confirm: true
      },
      'k1'
    )
    const disabled: TemplateDetail = await disableTemplate(
      42,
      {
        effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
        expectedVersion: 4,
        reason: 'r'
      },
      'k2'
    )
    const deleted: TemplateDetail = await deleteTemplate(
      42,
      { expectedVersion: 5, reason: 'r' },
      'k3'
    )
    const pushed: TemplatePushResult = await pushTemplate(
      42,
      { periodType: 'MONTHLY', periodKey: '2026-09', confirm: true, reason: 'r' },
      'k4'
    )

    expect(enabled.templateId).toBe(42)
    expect(disabled.status).toBe('ENABLED')
    expect(deleted.rootVersion).toBe(4)
    expect(pushed.templateRootId).toBe(42)
    expect(pushed.formsReset).toBe(1)
  })
})
