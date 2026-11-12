/**
 * T-0040 员工考核结果查询视图挂载单测
 *
 * 覆盖：无权限整页块、周期发现（HISTORY）→ 列表首屏渲染、INVALIDATED 行
 * 过滤、信封解析失败 fail closed、列表错误三分类（无权限/周期失效/通用）、
 * 筛选变更回第 1 页重查、详情弹窗双形态渲染。全部接口经 vi.spyOn mock，
 * 不依赖真实后端（D19）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import ElementPlus from 'element-plus'
import * as resultQueryApi from '@/api/performance-v2-hr/result-query'
import * as directoryApi from '@/api/performance-v2-hr/directory'
import { configurePermissionAccessor } from '@/core/permission'
import ResultQueryView from '@/modules/performance-v2-hr/views/ResultQueryView.vue'

/* ---------------- 测试基础设施 ---------------- */

let router: Router

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/performance/results',
        name: 'PerfV2ResultQuery',
        component: ResultQueryView
      }
    ]
  })
}

function grantReadPermission(): void {
  configurePermissionAccessor({
    getPermissions: () => ['perf:result:read'],
    getMenuList: () => []
  })
}

/** 周期发现 data（HISTORY：items + serverDefault 同期） */
const DISCOVER_DATA = {
  items: [{ periodType: 'MONTHLY', periodKey: '2026-09' }],
  serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' }
}

/** 已发布行 + INVALIDATED 缺席行 */
const PUBLISHED_ROW = {
  resultId: 101,
  staffId: 1001,
  staffName: '张三',
  orgId: 3,
  orgName: '工程部',
  period: { periodType: 'MONTHLY', periodKey: '2026-09' },
  status: 'PUBLISHED',
  published: true,
  resultVersion: 2,
  weightedKpiScore: 90,
  weightedAppliedAdjustment: -1.5,
  weightedRawScore: 88.5,
  personalCoefficient: { value: 1, displayValue: '1.0' },
  personalGrade: 'B'
}
const INVALIDATED_ROW = {
  resultId: 102,
  staffId: 1002,
  staffName: '王二',
  status: 'INVALIDATED'
}
const LIST_DATA = {
  items: [PUBLISHED_ROW, INVALIDATED_ROW],
  total: 2,
  page: 1,
  hasNext: false
}
const DETAIL_DATA = {
  ...PUBLISHED_ROW,
  publishedAt: '2026-10-08 10:00:00',
  evaluators: [{ displayName: '王考核', weight: 0.6, totalScore: 92 }],
  department: { linked: true, orgName: '工程部', finalGrade: 'A', coefficient: { value: 1.1 } },
  comprehensiveReference: { value: 1.05, displayValue: '1.05', formula: '个人×部门' }
}

type ListImpl = (
  period: unknown,
  options: unknown
) => Promise<{ items: unknown[]; total: number; page: number; hasNext: boolean }>

function setupSpies(listImpl?: ListImpl, detailImpl?: (resultId: number) => Promise<unknown>) {
  const discover = vi
    .spyOn(resultQueryApi, 'discoverResultQueryPeriodsApi')
    .mockResolvedValue({ data: DISCOVER_DATA })
  const list = vi
    .spyOn(resultQueryApi, 'listResultQueryResultsApi')
    .mockImplementation(
      (listImpl ??
        (() =>
          Promise.resolve(LIST_DATA))) as unknown as typeof resultQueryApi.listResultQueryResultsApi
    )
  const detail = vi
    .spyOn(resultQueryApi, 'getResultQueryDetailApi')
    .mockImplementation(
      (detailImpl ??
        (() =>
          Promise.resolve(DETAIL_DATA))) as unknown as typeof resultQueryApi.getResultQueryDetailApi
    )
  const orgTree = vi.spyOn(directoryApi, 'getOrgTreeApi').mockResolvedValue([])
  return { discover, list, detail, orgTree }
}

async function mountView() {
  router = buildRouter()
  await router.push('/performance/results')
  await router.isReady()
  const wrapper = mount(ResultQueryView, { global: { plugins: [ElementPlus, router] } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.restoreAllMocks()
  grantReadPermission()
})

afterEach(() => {
  configurePermissionAccessor({
    getPermissions: () => [],
    getMenuList: () => []
  })
  document.body.innerHTML = ''
})

/* ---------------- 用例 ---------------- */

describe('T-0040 ResultQueryView：权限与周期发现', () => {
  it('无 perf:result:read 权限时整页无访问权限块，不发任何请求', async () => {
    configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
    const spies = setupSpies()
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('无访问权限')
    expect(wrapper.text()).toContain('您没有查询员工考核结果的权限')
    expect(spies.discover).not.toHaveBeenCalled()
    expect(spies.list).not.toHaveBeenCalled()
  })

  it('HISTORY 周期发现成功后按 serverDefault 选中并加载列表第 1 页', async () => {
    const spies = setupSpies()
    const wrapper = await mountView()
    expect(spies.discover).toHaveBeenCalledWith({ entryClass: 'HISTORY' })
    expect(spies.list).toHaveBeenCalledTimes(1)
    const [periodArg, optionsArg] = spies.list.mock.calls[0]
    expect(periodArg).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(optionsArg).toEqual({ page: 1, pageSize: 10 })
    // 页头副标题与周期下拉
    expect(wrapper.text()).toContain('2026-09 (月度)')
    expect(wrapper.find('.period-select').exists()).toBe(true)
  })
})

describe('T-0040 ResultQueryView：列表渲染与过滤', () => {
  it('渲染已发布行并过滤 INVALIDATED 缺席行', async () => {
    setupSpies()
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('工程部')
    expect(wrapper.text()).toContain('88.5')
    expect(wrapper.text()).toContain('已发布')
    // INVALIDATED 行永不渲染（旧 resultRowDisplay 返回 null）
    expect(wrapper.text()).not.toContain('王二')
  })

  it('信封解析失败 fail closed：错误块展示页面兜底文案，技术消息不进 UI', async () => {
    // 旧 catch 链 pageErrorText 对解析错误（无 reasonCode）回落页面兜底文案，
    // 解析器消息只进开发者日志（旧 :716 与共享 pageErrorText 行为一致）
    setupSpies(() => Promise.resolve({ ...LIST_DATA, page: 3 }))
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('加载考核结果失败，请重试')
    expect(wrapper.text()).not.toContain('员工考核结果列表分页与请求不一致')
    expect(wrapper.text()).not.toContain('张三')
  })

  it('数据范围拒绝（PERF_FORBIDDEN）展示该周期无权限块', async () => {
    setupSpies(() =>
      Promise.reject({
        code: -1,
        message: '失败',
        data: { reasonCode: 'PERF_FORBIDDEN', details: [] }
      })
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('您没有查询该周期员工考核结果的权限')
  })

  it('周期失效（PERF_PERIOD_NOT_FOUND）展示重新发现周期块', async () => {
    setupSpies(() =>
      Promise.reject({
        code: -1,
        message: '失败',
        data: { reasonCode: 'PERF_PERIOD_NOT_FOUND', details: [] }
      })
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('考核周期不存在或不可用，请重新选择')
    expect(wrapper.text()).toContain('重新发现周期')
  })

  it('未映射失败走页面兜底文案，后端 message 不进 UI', async () => {
    setupSpies(() =>
      Promise.reject({
        code: -1,
        message: 'backend english message',
        data: { reasonCode: 'PERF_SOMETHING', details: [] }
      })
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('加载考核结果失败，请重试')
    expect(wrapper.text()).not.toContain('backend english message')
  })

  it('授权空结果展示空态与重置筛选按钮', async () => {
    setupSpies(() => Promise.resolve({ items: [], total: 0, page: 1, hasNext: false }))
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('当前筛选条件下暂无员工考核结果')
    expect(wrapper.text()).toContain('如果结果太少，请放宽或重置筛选')
  })
})

describe('T-0040 ResultQueryView：筛选变更与详情弹窗', () => {
  it('总分排序变更回第 1 页重查并携带显式 sort 参数', async () => {
    const spies = setupSpies()
    const wrapper = await mountView()
    // 筛选栏内两个下拉：结果状态 / 总分排序，取后者（Element Plus 顺序：先 update:modelValue 再 change）
    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    const sortSelect = selects[selects.length - 1]
    expect(sortSelect).toBeTruthy()
    const sortVm = sortSelect.vm as unknown as {
      $emit: (event: string, ...args: unknown[]) => void
    }
    sortVm.$emit('update:modelValue', 'WEIGHTED_RAW_SCORE_DESC')
    sortVm.$emit('change', 'WEIGHTED_RAW_SCORE_DESC')
    await flushPromises()
    expect(spies.list).toHaveBeenCalledTimes(2)
    const [, secondOptions] = spies.list.mock.calls[1]
    expect(secondOptions).toEqual({ page: 1, pageSize: 10, sort: 'WEIGHTED_RAW_SCORE_DESC' })
  })

  it('点击查看详情仅允许列表返回的 resultId 并渲染发布态详情', async () => {
    const spies = setupSpies()
    const wrapper = await mountView()
    const detailButton = wrapper.findAll('button').find((b) => b.text().trim() === '查看详情')
    expect(detailButton).toBeTruthy()
    await detailButton!.trigger('click')
    await flushPromises()
    expect(spies.detail).toHaveBeenCalledWith(101)
    // 弹窗 append-to-body：在 body 中断言双形态内容（jsdom 无 innerText，用 textContent）
    const bodyText = document.body.textContent || ''
    expect(bodyText).toContain('员工考核结果详情')
    expect(bodyText).toContain('考核人评分（发布后）')
    expect(bodyText).toContain('王考核')
    expect(bodyText).toContain('2026-10-08 10:00:00')
    expect(bodyText).toContain('部门联动')
    expect(bodyText).toContain('综合参考')
  })

  it('详情为未发布行时展示提示与计算分，不渲染考核人评分表', async () => {
    setupSpies(undefined, () =>
      Promise.resolve({
        ...PUBLISHED_ROW,
        published: false,
        status: 'CALCULATED_PENDING_PUBLICATION',
        evaluators: undefined
      })
    )
    const wrapper = await mountView()
    const detailButton = wrapper.findAll('button').find((b) => b.text().trim() === '查看详情')
    await detailButton!.trigger('click')
    await flushPromises()
    const bodyText = document.body.textContent || ''
    expect(bodyText).toContain('本期考核结果已计算完成，尚未发布')
    expect(bodyText).not.toContain('考核人评分（发布后）')
  })
})
