/**
 * T-0040 汇总接口层差分单测
 * 对照旧 src/api/performanceV2/summaryApi.js（76d3468 基准）：参数白名单、
 * 客户端拒绝、保留失败 Result 解包、导出 Blob 交付分类（失败 JSON 从 Blob
 * 解析已由公共下载通道承接，此处锁定其映射结果）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const onUnauthorized = vi.fn()
const onForbidden = vi.fn()
const notifyError = vi.fn()

vi.mock('@/core/http', () => {
  class BusinessError extends Error {
    constructor(
      public readonly code: number,
      message: string,
      public readonly raw: unknown
    ) {
      super(message)
      this.name = 'BusinessError'
    }
  }
  return {
    BusinessError,
    downloadBlob: vi.fn(),
    saveBlobAsFile: vi.fn(),
    getHttpHooks: () => ({
      getToken: () => 'token',
      onUnauthorized,
      onForbidden,
      notifyError
    }),
    httpClient: { get: vi.fn() }
  }
})

import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { downloadBlob, httpClient, saveBlobAsFile } from '@/core/http'
import {
  discoverPeriods,
  exportSummaries,
  fallbackExportFilename,
  fetchSummaryFormView,
  listSummaries
} from '@/api/performance-v2-hr/summary'
import { BusinessError } from '@/core/http'

const period = { periodType: 'MONTHLY', periodKey: '2026-09' }
const mockedGet = vi.mocked(httpClient.get)
const mockedDownload = vi.mocked(downloadBlob)
const mockedSave = vi.mocked(saveBlobAsFile)

function axiosOk(data: unknown): AxiosResponse {
  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config: {} as InternalAxiosRequestConfig
  }
}

beforeEach(() => {
  mockedGet.mockReset()
  mockedDownload.mockReset()
  mockedSave.mockReset()
  onUnauthorized.mockClear()
  onForbidden.mockClear()
  notifyError.mockClear()
})

describe('T-0040 listSummaries（旧 summaryApi.js:69-108）', () => {
  it('本页请求只带 periodType/periodKey/page/pageSize，preserveResultError 且不弹全局提示', async () => {
    const envelope = { code: 0, data: { items: [], total: 0, page: 1, hasNext: false } }
    mockedGet.mockResolvedValue(axiosOk(envelope))
    await expect(listSummaries(period, { page: 1, pageSize: 10 })).resolves.toBe(envelope)
    expect(mockedGet).toHaveBeenCalledWith('/performance/appraisal/v2/summaries', {
      params: { periodType: 'MONTHLY', periodKey: '2026-09', page: 1, pageSize: 10 },
      preserveResultError: true,
      showError: false
    })
  })

  it('0/负数 staffId 客户端拒绝（PERF_PERIOD_SELECTOR_INVALID），绝不发送', async () => {
    await expect(listSummaries(period, { staffId: 0, page: 1 })).rejects.toMatchObject({
      code: -1,
      data: { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID' }
    })
    await expect(listSummaries(period, { orgId: -3 })).rejects.toMatchObject({
      data: { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID' }
    })
    expect(mockedGet).not.toHaveBeenCalled()
  })

  it('保留失败 Result 解包：BusinessError 还原为原始 Result 供谓词消费', async () => {
    const raw = {
      code: -1,
      message: 'm',
      data: { reasonCode: 'PERF_FORBIDDEN', details: [] }
    }
    mockedGet.mockRejectedValue(new BusinessError(-1, 'm', raw))
    await expect(listSummaries(period, { page: 1 })).rejects.toBe(raw)
  })
})

describe('T-0040 fetchSummaryFormView（旧 summaryApi.js:125-150）', () => {
  it('参数恰为 periodType/periodKey/staffId', async () => {
    mockedGet.mockResolvedValue(axiosOk({ code: 0, data: { staffId: 3001 } }))
    await fetchSummaryFormView(period, 3001)
    expect(mockedGet).toHaveBeenCalledWith('/performance/appraisal/v2/summaries/form-view', {
      params: { periodType: 'MONTHLY', periodKey: '2026-09', staffId: 3001 },
      preserveResultError: true,
      showError: false
    })
  })

  it('非显式周期 / 非正整数 staffId 客户端拒绝', async () => {
    await expect(fetchSummaryFormView(null, 3001)).rejects.toMatchObject({
      data: { reasonCode: 'PERF_PERIOD_REQUIRED' }
    })
    await expect(fetchSummaryFormView(period, 0)).rejects.toMatchObject({
      data: { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID' }
    })
    expect(mockedGet).not.toHaveBeenCalled()
  })
})

describe('T-0040 exportSummaries 交付分类（旧 summaryApi.js:177-213 + Summary.vue:736-775）', () => {
  const OOXML = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

  it('OOXML 工作簿：等待异步 saveBlobAsFile 落盘完成后才返回 workbook', async () => {
    const blob = new Blob(['xlsx'], { type: OOXML })
    mockedDownload.mockResolvedValue({ blob, filename: '绩效汇总表_月度_2026-09.xlsx' })
    let resolveSave!: () => void
    mockedSave.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve
        })
    )
    let settled = false
    const pending = exportSummaries(period).then((res) => {
      settled = true
      return res
    })
    await Promise.resolve()
    await Promise.resolve()
    expect(mockedSave).toHaveBeenCalledWith(blob, '绩效汇总表_月度_2026-09.xlsx')
    expect(settled).toBe(false)
    resolveSave()
    await expect(pending).resolves.toEqual({
      kind: 'workbook',
      filename: '绩效汇总表_月度_2026-09.xlsx'
    })
    expect(mockedDownload).toHaveBeenCalledWith(
      '/performance/appraisal/v2/summaries/export',
      { periodType: 'MONTHLY', periodKey: '2026-09' },
      '绩效汇总表_月度_2026-09.xlsx'
    )
  })

  it('失败 JSON 从 Blob 解析：还原为原始 Result reject，绝不落盘', async () => {
    const raw = {
      code: -1,
      message: '本期考核尚未全部完成',
      data: {
        reasonCode: 'PERF_EXPORT_NOT_READY',
        blockers: [{ reasonCode: 'SCORE_PENDING', count: 2 }]
      }
    }
    mockedDownload.mockRejectedValue(new BusinessError(-1, '本期考核尚未全部完成', raw))
    await expect(exportSummaries(period)).rejects.toBe(raw)
    expect(mockedSave).not.toHaveBeenCalled()
  })

  it('畸形响应体（非 Result）：不落盘、不渲染业务文案，按不可达处理', async () => {
    mockedDownload.mockRejectedValue(
      new BusinessError(-1, '<html>gateway</html>', '<html>gateway</html>')
    )
    await expect(exportSummaries(period)).resolves.toEqual({ kind: 'unreachable' })
    expect(mockedSave).not.toHaveBeenCalled()
  })

  it('非 OOXML 响应体（网关 HTML）：一律不落盘', async () => {
    mockedDownload.mockResolvedValue({
      blob: new Blob(['<html/>'], { type: 'text/html' }),
      filename: '绩效汇总表_月度_2026-09.xlsx'
    })
    await expect(exportSummaries(period)).resolves.toEqual({ kind: 'unreachable' })
    expect(mockedSave).not.toHaveBeenCalled()
  })

  it('平台 code 1/2：触发全局流程后仍以原始 Result reject', async () => {
    mockedDownload.mockRejectedValue(
      new BusinessError(1, '您登录已失效，请重新登录！', {
        code: 1,
        message: '您登录已失效，请重新登录！'
      })
    )
    await expect(exportSummaries(period)).rejects.toMatchObject({ code: 1 })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)

    mockedDownload.mockRejectedValue(
      new BusinessError(2, '没有权限', { code: 2, message: '没有权限' })
    )
    await expect(exportSummaries(period)).rejects.toMatchObject({ code: 2 })
    expect(notifyError).toHaveBeenCalledWith('没有权限')
    expect(onForbidden).toHaveBeenCalledTimes(1)
  })

  it('传输失败：原样透传，不转译业务 Result', async () => {
    const transport = new Error('Network Error')
    mockedDownload.mockRejectedValue(transport)
    await expect(exportSummaries(period)).rejects.toBe(transport)
  })

  it('orgId 仅正整数（页面未传，契约原样保留）', async () => {
    await expect(exportSummaries(period, { orgId: 0 })).rejects.toMatchObject({
      data: { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID' }
    })
    expect(mockedDownload).not.toHaveBeenCalled()
  })
})

describe('T-0040 周期发现与兜底文件名（旧 mixin→schemeApi / summaryExportModel.js:91-96）', () => {
  it('discoverPeriods 返回完整信封并透传 entryClass', async () => {
    const envelope = { code: 0, data: { items: [], serverDefault: null } }
    mockedGet.mockResolvedValue(axiosOk(envelope))
    await expect(discoverPeriods({ entryClass: 'HISTORY' })).resolves.toBe(envelope)
    expect(mockedGet).toHaveBeenCalledWith('/performance/appraisal/v2/periods/discover', {
      params: { entryClass: 'HISTORY' },
      preserveResultError: true,
      showError: false
    })
  })

  it('fallbackExportFilename：绩效汇总表_<月度|季度>_<periodKey>.xlsx', () => {
    expect(fallbackExportFilename({ periodType: 'MONTHLY', periodKey: '2026-09' })).toBe(
      '绩效汇总表_月度_2026-09.xlsx'
    )
    expect(fallbackExportFilename({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '绩效汇总表_季度_2026-Q3.xlsx'
    )
    expect(fallbackExportFilename(null)).toBe('绩效汇总表__.xlsx')
  })
})
