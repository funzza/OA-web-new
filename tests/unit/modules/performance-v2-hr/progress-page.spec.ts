/**
 * T-0040 单元测试：考核进度接口参数组装、催办幂等键语义与视图挂载
 * 对照旧源码（基准 76d3468）：
 * - progressApi.js:109-123,228-286,309-333 参数/幂等键契约
 * - Progress.vue:483-522 data、:863-961 催办状态机、:973-1075 列表状态机
 * - Progress.vue:587-593 created 权限门与周期发现
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { configurePermissionAccessor } from '@/core/permission'
import {
  dispatchReminder,
  discoverProgressPeriods,
  generateProgressIdempotencyKey,
  listEmployeeProgress,
  listEmployeeProgressOptions
} from '@/api/performance-v2-hr/progress'
import * as progressApi from '@/api/performance-v2-hr/progress'
import { reasonOf, isUnknownResultError } from '@/modules/performance-shared/resultReasons'
import { useProgressList } from '@/modules/performance-v2-hr/composables/useProgressList'
import { useReminderDispatch } from '@/modules/performance-v2-hr/composables/useReminderDispatch'
import ProgressView from '@/modules/performance-v2-hr/views/ProgressView.vue'

/** 记录的请求（method/url/params/body/headers） */
interface CapturedRequest {
  method: string
  url: string
  params?: unknown
  data?: unknown
  headers?: Record<string, string | undefined>
}

const captured: CapturedRequest[] = []

/** 按 URL 关键字返回响应体；未命中默认空成功 */
const respondBy: Array<{ match: (config: CapturedRequest) => boolean; body: unknown }> = []

function resetAdapter(): void {
  captured.length = 0
  respondBy.length = 0
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const request: CapturedRequest = {
      method: config.method || 'GET',
      url: config.url || '',
      params: config.params,
      data: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
      headers: config.headers as Record<string, string | undefined>
    }
    captured.push(request)
    const hit = respondBy.find((item) => item.match(request))
    if (hit) {
      return { data: hit.body, status: 200, statusText: 'OK', headers: {}, config } as AxiosResponse
    }
    return {
      data: { code: 0, message: 'success', data: null },
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    } as AxiosResponse
  }
}

function lastRequest(urlIncludes: string): CapturedRequest {
  const found = [...captured].reverse().find((item) => item.url.indexOf(urlIncludes) !== -1)
  if (!found) throw new Error('未捕获到请求: ' + urlIncludes)
  return found
}

/** 标准周期与三类成功响应体 */
const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }
const DISCOVER_BODY = {
  code: 0,
  message: 'success',
  data: {
    items: [PERIOD],
    serverDefault: PERIOD
  }
}
const OPTIONS_BODY = {
  code: 0,
  message: 'success',
  data: {
    schemaVersion: 'employee-progress.v1',
    period: PERIOD,
    departments: [{ orgId: 10, orgName: '工程部' }],
    evaluators: [
      {
        evaluatorId: 301,
        evaluatorName: '考核人甲',
        completion: 'COMPLETED',
        expectedTaskCount: 5,
        submittedTaskCount: 5,
        reason: null
      }
    ]
  }
}
const LIST_BODY = {
  code: 0,
  message: 'success',
  data: {
    schemaVersion: 'employee-progress.v1',
    period: PERIOD,
    items: [
      {
        staffId: 9001,
        staffName: '张三',
        currentOrgId: 10,
        currentOrgName: '工程部',
        progressStatus: 'SCORE_PENDING',
        configurationComplete: true,
        selfAssessmentState: 'SUBMITTED',
        selfScore: { kpiScore: 80, bonus: 5, deduction: null, totalScore: 85 },
        evaluatorProgress: [
          {
            assignmentNo: 1,
            evaluatorId: 301,
            evaluatorName: '考核人甲',
            state: 'SUBMITTED',
            score: { kpiScore: 40, bonus: null, deduction: 2, totalScore: 38, submitted: true }
          }
        ],
        pendingReasons: ['待考核人评分'],
        departmentMutual: null,
        finalResult: null
      }
    ],
    page: 1,
    pageSize: 10,
    total: 1,
    hasNext: false
  }
}
const REMINDER_BODY = {
  code: 0,
  message: 'success',
  data: {
    businessDate: '2026-11-11',
    actualPendingCount: 3,
    createdOutboxCount: 3,
    existingSameDayCount: 0,
    skippedCompletedCount: 0
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  resetAdapter()
})

afterEach(() => {
  vi.restoreAllMocks()
  httpClient.defaults.adapter = undefined
  configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

/* ================================================================= 一、API 契约 */

describe('T-0040 API 参数组装（progressApi.js:228-286,109-123）', () => {
  it('listEmployeeProgress 基础：仅 periodType/periodKey/page/pageSize，无筛选键', async () => {
    await listEmployeeProgress(PERIOD, { page: 1, pageSize: 10 })
    const req = lastRequest('/progress/employees')
    expect(req.url).toBe('/performance/appraisal/v2/progress/employees')
    expect(req.method).toBe('get')
    expect(req.params).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      page: 1,
      pageSize: 10
    })
  })

  it('正整数筛选才携带：currentOrgId/evaluatorId/staffId + progressStatus 五枚举', async () => {
    await listEmployeeProgress(PERIOD, {
      page: 2,
      pageSize: 10,
      currentOrgId: 10,
      evaluatorId: 302,
      staffId: 9001,
      progressStatus: 'SELF_PENDING'
    })
    const req = lastRequest('/progress/employees')
    expect(req.params).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      currentOrgId: 10,
      evaluatorId: 302,
      staffId: 9001,
      progressStatus: 'SELF_PENDING',
      page: 2,
      pageSize: 10
    })
  })

  it('0/负数筛选客户端拒绝且不发请求（PERF_PERIOD_SELECTOR_INVALID，旧 :75-80,117-123）', () => {
    let refusal: unknown = null
    try {
      listEmployeeProgress(PERIOD, { page: 1, pageSize: 10, currentOrgId: -5 })
    } catch (error) {
      refusal = error
    }
    expect(reasonOf(refusal)).toBe('PERF_PERIOD_SELECTOR_INVALID')
    expect((refusal as { message?: string }).message).toContain('不得发送 0 或负值')
    expect(captured).toHaveLength(0)
  })

  it('非五枚举 progressStatus 客户端拒绝（PERF_PROGRESS_FILTER_INVALID，旧 :238-243）', () => {
    let refusal: unknown = null
    try {
      listEmployeeProgress(PERIOD, { page: 1, pageSize: 10, progressStatus: 'DRAFT' })
    } catch (error) {
      refusal = error
    }
    expect((refusal as { name?: string }).name).toBe('EmployeeProgressFilterError')
    expect(reasonOf(refusal)).toBe('PERF_PROGRESS_FILTER_INVALID')
    expect(captured).toHaveLength(0)
  })

  it('缺显式周期拒绝（PERF_PERIOD_REQUIRED，旧 :109-115）', () => {
    let refusal: unknown = null
    try {
      listEmployeeProgress({ periodType: '', periodKey: '2026-09' })
    } catch (error) {
      refusal = error
    }
    expect(reasonOf(refusal)).toBe('PERF_PERIOD_REQUIRED')
  })

  it('options 仅转发 periodType/periodKey（任何筛选/分页不转发，旧 :274-286）', async () => {
    await listEmployeeProgressOptions(PERIOD)
    const req = lastRequest('/progress/employees/options')
    expect(req.url).toBe('/performance/appraisal/v2/progress/employees/options')
    expect(req.params).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
  })

  it('discover：HISTORY entryClass 透传（经 usePeriodDiscovery 注入）', async () => {
    await discoverProgressPeriods({ entryClass: 'HISTORY' })
    const req = lastRequest('/periods/discover')
    expect(req.params).toEqual({ entryClass: 'HISTORY' })
  })

  it('discover 无参调用省略 query（后端 COMPAT）', async () => {
    await discoverProgressPeriods()
    const req = lastRequest('/periods/discover')
    expect(req.params).toBeUndefined()
  })
})

describe('T-0040 催办 API：body/幂等键/事件枚举（progressApi.js:309-333）', () => {
  it('body 恰 {period,eventType}，幂等键走请求头 Idempotency-Key', async () => {
    respondBy.push({
      match: (r) => r.url.indexOf('/reminders/dispatch') !== -1,
      body: REMINDER_BODY
    })
    await dispatchReminder(PERIOD, 'PENDING_SELF_SUBMISSION', 'key-0001')
    const req = lastRequest('/reminders/dispatch')
    expect(req.method).toBe('post')
    expect(req.data).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      eventType: 'PENDING_SELF_SUBMISSION'
    })
    expect(req.headers?.['Idempotency-Key']).toBe('key-0001')
    // 无 businessDate/obligation/recipient 字段
    expect(JSON.stringify(req.data)).not.toContain('businessDate')
  })

  it('未提供键时自动生成 UUIDv4', async () => {
    respondBy.push({
      match: (r) => r.url.indexOf('/reminders/dispatch') !== -1,
      body: REMINDER_BODY
    })
    await dispatchReminder(PERIOD, 'PENDING_PUBLICATION')
    const key = lastRequest('/reminders/dispatch').headers?.['Idempotency-Key'] ?? ''
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(generateProgressIdempotencyKey()).not.toBe(generateProgressIdempotencyKey())
  })

  it('非六枚举 eventType 客户端拒绝且不发请求（PERF_REMINDER_EVENT_INVALID，旧 :315-317）', () => {
    let refusal: unknown = null
    try {
      dispatchReminder(PERIOD, 'PENDING_SOMETHING')
    } catch (error) {
      refusal = error
    }
    expect((refusal as { name?: string }).name).toBe('ReminderDispatchError')
    expect(reasonOf(refusal)).toBe('PERF_REMINDER_EVENT_INVALID')
    expect(captured).toHaveLength(0)
  })
})

describe('T-0040 失败形状还原（preserveResultError 语义）', () => {
  it('HTTP 200 业务失败以原始 Result reject（reasonOf 可读）', async () => {
    respondBy.push({
      match: (r) => r.url.indexOf('/progress/employees') !== -1,
      body: { code: -1, message: '越权读取', data: { reasonCode: 'PERF_FORBIDDEN', details: [] } }
    })
    let rejection: unknown = null
    await listEmployeeProgress(PERIOD, { page: 1, pageSize: 10 }).catch((error) => {
      rejection = error
    })
    expect((rejection as { code?: unknown }).code).toBe(-1)
    expect(reasonOf(rejection)).toBe('PERF_FORBIDDEN')
    expect(isUnknownResultError(rejection)).toBe(false)
  })

  it('传输失败以非数值 code 错误 reject（isUnknownResultError 判未知）', async () => {
    httpClient.defaults.adapter = () => Promise.reject(new Error('Network Error'))
    let rejection: unknown = null
    await dispatchReminder(PERIOD, 'PENDING_PUBLICATION', 'k').catch((error) => {
      rejection = error
    })
    expect(isUnknownResultError(rejection)).toBe(true)
    expect((rejection as { message?: string }).message).toBeTruthy()
  })
})

/* ================================================== 二、useProgressList 状态机 */

describe('T-0040 useProgressList：筛选哨兵与错误分类（Progress.vue:973-1075）', () => {
  function setupList() {
    return useProgressList({
      hasValidPeriod: () => true,
      getPeriodParams: () => PERIOD
    })
  }

  it('buildListQuery：空哨兵不发、正整数/枚举才发（旧 :995-1015）', () => {
    const list = setupList()
    expect(list.buildListQuery(1)).toEqual({ page: 1, pageSize: 10 })
    list.orgFilterValue = 10
    list.progressFilterValue = 'SELF_PENDING'
    list.evaluatorFilterValue = 302
    expect(list.buildListQuery(3)).toEqual({
      page: 3,
      pageSize: 10,
      currentOrgId: 10,
      progressStatus: 'SELF_PENDING',
      evaluatorId: 302
    })
  })

  it('装载成功：行/分页落地、请求参数含筛选（旧 :979-1046）', async () => {
    const list = setupList()
    list.orgFilterValue = 10
    list.evaluatorFilterValue = 301
    list.progressFilterValue = 'SCORE_PENDING'
    respondBy.push({
      match: (r) => r.url.indexOf('/progress/employees') !== -1 && r.url.indexOf('options') === -1,
      body: LIST_BODY
    })
    await list.loadProgress(1)
    expect(list.rows).toHaveLength(1)
    expect(list.rows[0].staffName).toBe('张三')
    expect(list.listTotal).toBe(1)
    expect(list.currentPage).toBe(1)
    expect(list.listLoading).toBe(false)
    const req = lastRequest('/progress/employees')
    expect(req.params).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      currentOrgId: 10,
      progressStatus: 'SCORE_PENDING',
      evaluatorId: 301,
      page: 1,
      pageSize: 10
    })
  })

  it('权限拒绝 → listDenied 整页块（旧 :1052-1056）', async () => {
    const list = setupList()
    respondBy.push({
      match: (r) => r.url.indexOf('/progress/employees') !== -1 && r.url.indexOf('options') === -1,
      body: { code: -1, message: '越权', data: { reasonCode: 'PERF_FORBIDDEN', details: [] } }
    })
    await list.loadProgress(1)
    expect(list.listDenied).toBe(true)
    expect(list.listError).toBeNull()
  })

  it('周期失效 → listPeriodInvalid（旧 :1057-1061）', async () => {
    const list = setupList()
    respondBy.push({
      match: (r) => r.url.indexOf('/progress/employees') !== -1 && r.url.indexOf('options') === -1,
      body: {
        code: -1,
        message: '周期缺失',
        data: { reasonCode: 'PERF_PERIOD_REQUIRED', details: [] }
      }
    })
    await list.loadProgress(1)
    expect(list.listPeriodInvalid).toBe(true)
    expect(list.listError).toBe('周期缺失')
  })

  it('非规范 progressStatus → 客户端筛选拒绝态且未发请求（旧 :1016-1032）', async () => {
    const list = setupList()
    list.progressFilterValue = 'DRAFT'
    await list.loadProgress(1)
    expect(list.listFilterInvalid).toBe(true)
    expect(list.listError).toBe('筛选条件无效，请重新选择')
    expect(captured).toHaveLength(0)
  })

  it('周期切换 resetListSurface 清三筛选、resetOptionsSurface 清选项（旧 :686-728）', () => {
    const list = setupList()
    list.orgFilterValue = 10
    list.progressFilterValue = 'SELF_PENDING'
    list.evaluatorFilterValue = 301
    list.resetListSurface()
    expect(list.orgFilterValue).toBe('')
    expect(list.progressFilterValue).toBe('')
    expect(list.evaluatorFilterValue).toBe('')
    expect(list.currentPage).toBe(1)
    list.orgOptions = [{ orgId: 10, orgName: '工程部' }]
    list.resetOptionsSurface()
    expect(list.orgOptions).toEqual([])
    expect(list.optionsError).toBeNull()
  })
})

/* ============================================ 三、useReminderDispatch 幂等键语义 */

describe('T-0040 useReminderDispatch：确认后生成键、未知保留原键重试（Progress.vue:863-961）', () => {
  function setupReminder(overrides?: { periodAfterConfirm?: typeof PERIOD }) {
    const reload = vi.fn()
    let period = PERIOD
    const controller = useReminderDispatch({
      canUrge: () => true,
      getPeriodParams: () => period,
      reloadListFirstPage: reload
    })
    return {
      controller,
      reload,
      switchPeriod() {
        period = overrides?.periodAfterConfirm ?? { periodType: 'MONTHLY', periodKey: '2026-08' }
      }
    }
  }

  const CONFIRM_DATA = Object.assign('confirm' as const, {
    value: '',
    action: 'confirm' as const
  })

  it('成功流：确认弹窗文案含事件类型与周期，dispatch 以确认后生成的键提交并清命令', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRM_DATA)
    const dispatchSpy = vi.spyOn(progressApi, 'dispatchReminder').mockResolvedValue(REMINDER_BODY)
    const { controller, reload } = setupReminder()
    controller.reminderEventType = 'PENDING_SELF_SUBMISSION'
    await controller.requestReminderDispatch()
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining('待自评提交'),
      '确认人工催办',
      expect.objectContaining({ confirmButtonText: '确认催办' })
    )
    expect(confirmSpy.mock.calls[0][0]).toContain('2026年9月考核')
    expect(dispatchSpy).toHaveBeenCalledTimes(1)
    const [periodArg, eventTypeArg, keyArg] = dispatchSpy.mock.calls[0]
    expect(periodArg).toEqual(PERIOD)
    expect(eventTypeArg).toBe('PENDING_SELF_SUBMISSION')
    expect(keyArg).toMatch(/^[0-9a-f-]{36}$/)
    expect(controller.pendingReminderCommand).toBeNull()
    expect(controller.reminderResult?.businessDate).toBe('2026-11-11')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('未选事件类型：警告且不弹确认（旧 :867-871）', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRM_DATA)
    const { controller } = setupReminder()
    await controller.requestReminderDispatch()
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(controller.pendingReminderCommand).toBeNull()
  })

  it('传输结果未知：冻结提示并保留命令，重试仅同键原 body 重放（旧 :945-947,904-914）', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRM_DATA)
    const dispatchSpy = vi
      .spyOn(progressApi, 'dispatchReminder')
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValue(REMINDER_BODY)
    const { controller } = setupReminder()
    controller.reminderEventType = 'PENDING_SCORE_SUBMISSION'
    await controller.requestReminderDispatch()
    expect(controller.reminderUnknown).toBe(true)
    expect(controller.reminderRetryAvailable).toBe(true)
    const retained = controller.pendingReminderCommand
    expect(retained).not.toBeNull()
    // 同键原样重试（绝不铸造第二个逻辑催办）
    await controller.retryReminderDispatch()
    expect(dispatchSpy).toHaveBeenCalledTimes(2)
    expect(dispatchSpy.mock.calls[1]).toEqual(dispatchSpy.mock.calls[0])
    expect(controller.reminderUnknown).toBe(false)
    expect(controller.pendingReminderCommand).toBeNull()
  })

  it('已知失败（PERF_REMINDER_EVENT_INVALID）：清命令、展示文案并刷新读取，绝不虚报成功（旧 :918-953）', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRM_DATA)
    vi.spyOn(progressApi, 'dispatchReminder').mockRejectedValue({
      code: -1,
      message: '事件类型失效',
      data: { reasonCode: 'PERF_REMINDER_EVENT_INVALID', details: [] }
    })
    const { controller, reload } = setupReminder()
    controller.reminderEventType = 'PENDING_PUBLICATION'
    await controller.requestReminderDispatch()
    expect(controller.pendingReminderCommand).toBeNull()
    expect(controller.reminderError).toBe('事件类型失效')
    expect(controller.reminderUnknown).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('确认期间周期切换：警告并放弃本次催办（旧 :885-891）', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockImplementation(async () => {
      switchPeriod()
      return CONFIRM_DATA
    })
    const dispatchSpy = vi.spyOn(progressApi, 'dispatchReminder')
    const { controller, switchPeriod } = setupReminder()
    controller.reminderEventType = 'PENDING_PUBLICATION'
    await controller.requestReminderDispatch()
    expect(dispatchSpy).not.toHaveBeenCalled()
    expect(controller.pendingReminderCommand).toBeNull()
  })
})

/* ============================================================ 四、视图挂载 */

describe('T-0040 ProgressView 挂载（Progress.vue:587-593 created 与整页装配）', () => {
  let router: Router

  async function mountView(permissions: string[]) {
    configurePermissionAccessor({
      getPermissions: () => permissions,
      getMenuList: () => []
    })
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/performance/progress', component: ProgressView },
        { path: '/:pathMatch(.*)*', component: { render: () => null } }
      ]
    })
    router.push('/performance/progress')
    await router.isReady()
    const wrapper = mount(ProgressView, {
      global: { plugins: [router, ElementPlus] }
    })
    await flushPromises()
    return wrapper
  }

  it('有读权限：周期发现(HISTORY)→options→列表 装配渲染（含筛选栏/催办面板/行标签）', async () => {
    respondBy.push(
      { match: (r) => r.url.indexOf('/periods/discover') !== -1, body: DISCOVER_BODY },
      { match: (r) => r.url.indexOf('/progress/employees/options') !== -1, body: OPTIONS_BODY },
      {
        match: (r) =>
          r.url.indexOf('/progress/employees') !== -1 && r.url.indexOf('options') === -1,
        body: LIST_BODY
      }
    )
    const wrapper = await mountView(['perf:progress:read', 'perf:reminder:dispatch'])
    const text = wrapper.text()
    expect(text).toContain('员工考核进度')
    expect(text).toContain('2026年9月考核')
    expect(text).toContain('张三')
    expect(text).toContain('待考核人完成评分')
    expect(text).toContain('自评已提交')
    expect(text).toContain('考核人甲：')
    expect(text).toContain('待考核人评分')
    expect(text).toContain('人工催办')
    expect(text).toContain('发起催办')
    // 三个请求按契约发出
    expect(lastRequest('/periods/discover').params).toEqual({ entryClass: 'HISTORY' })
    expect(lastRequest('/progress/employees/options').params).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09'
    })
    expect(lastRequest('/progress/employees').params).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      page: 1,
      pageSize: 10
    })
    wrapper.unmount()
  })

  it('无读权限：整页无访问权限块且不发任何请求（旧 :28-34,587-593）', async () => {
    const wrapper = await mountView([])
    expect(wrapper.text()).toContain('无访问权限')
    expect(wrapper.text()).toContain('您没有查看员工考核进度的权限')
    expect(captured).toHaveLength(0)
    wrapper.unmount()
  })

  it('仅有读权限（无催办权限）：渲染列表但不渲染人工催办面板（旧 :60,588-589）', async () => {
    respondBy.push(
      { match: (r) => r.url.indexOf('/periods/discover') !== -1, body: DISCOVER_BODY },
      { match: (r) => r.url.indexOf('/progress/employees/options') !== -1, body: OPTIONS_BODY },
      {
        match: (r) =>
          r.url.indexOf('/progress/employees') !== -1 && r.url.indexOf('options') === -1,
        body: LIST_BODY
      }
    )
    const wrapper = await mountView(['perf:progress:read'])
    const text = wrapper.text()
    expect(text).toContain('张三')
    // 筛选栏提示文案天然含「人工催办范围…」（旧 :209），以面板独有控件文案判定
    expect(text).not.toContain('发起催办')
    expect(text).not.toContain('选择催办事件类型')
    wrapper.unmount()
  })
})
