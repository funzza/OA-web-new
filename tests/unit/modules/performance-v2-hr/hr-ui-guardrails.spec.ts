/**
 * W3-10B 分片 B（performance-v2-hr）UI 收口单测：
 * - P1-1：ProgressFilterBar 筛选栏防标签折行样式与结构护栏
 * - P1-3：ProgressEmployeeTable / ResultQueryView / SummaryView 3 处分页
 *         空态隐藏（v-if="... > 0"）与非空分页事件/pageSize 契约
 */
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { configurePermissionAccessor } from '@/core/permission'
import * as resultQueryApi from '@/api/performance-v2-hr/result-query'
import * as directoryApi from '@/api/performance-v2-hr/directory'
import * as summaryApi from '@/api/performance-v2-hr/summary'
import ProgressFilterBar from '@/modules/performance-v2-hr/components/ProgressFilterBar.vue'
import ProgressEmployeeTable from '@/modules/performance-v2-hr/components/ProgressEmployeeTable.vue'
import ResultQueryView from '@/modules/performance-v2-hr/views/ResultQueryView.vue'
import SummaryView from '@/modules/performance-v2-hr/views/SummaryView.vue'
import type { EmployeeProgressRow } from '@/modules/performance-v2-hr/composables/progressParse'

const MODULE_ROOT = path.resolve(process.cwd(), 'src/modules/performance-v2-hr')

function readModuleFile(relativePath: string): string {
  return fs.readFileSync(path.join(MODULE_ROOT, relativePath), 'utf8')
}

function extractCssBlock(source: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = source.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\}`))
  return match ? match[1] : ''
}

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

const DISCOVER_DATA = {
  items: [PERIOD],
  serverDefault: PERIOD
}

const SAMPLE_PROGRESS_ROW: EmployeeProgressRow = {
  staffId: 9001,
  staffName: '张三',
  currentOrgId: 10,
  currentOrgName: '工程部',
  progressStatus: 'SCORE_PENDING',
  configurationComplete: true,
  selfAssessmentState: 'SUBMITTED',
  selfScore: { kpiScore: 80, bonus: 5, deduction: null, totalScore: 85 },
  evaluatorProgress: [],
  pendingReasons: ['待考核人评分'],
  departmentMutual: null,
  finalResult: null
}

const SAMPLE_RESULT_ROW = {
  resultId: 101,
  staffId: 1001,
  staffName: '张三',
  orgId: 3,
  orgName: '工程部',
  period: PERIOD,
  status: 'PUBLISHED',
  published: true,
  resultVersion: 2,
  weightedKpiScore: 90,
  weightedAppliedAdjustment: -1.5,
  weightedRawScore: 88.5,
  personalCoefficient: { value: 1, displayValue: '1.0' },
  personalGrade: 'B'
}

const SAMPLE_SUMMARY_ROW = {
  resultId: 201,
  staffId: 2001,
  staffName: '李四',
  orgId: 3,
  orgName: '工程部',
  period: PERIOD,
  status: 'PUBLISHED',
  published: true,
  resultVersion: 1,
  weightedKpiScore: 90,
  weightedAppliedAdjustment: 0,
  weightedRawScore: 90,
  personalCoefficient: { value: 1.0, displayValue: '1.0' },
  personalGrade: 'A'
}

beforeEach(() => {
  vi.restoreAllMocks()
})

afterEach(() => {
  configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
  document.body.innerHTML = ''
})

describe('W3-10B P1-1 ProgressFilterBar：筛选栏防标签折行与结构护栏', () => {
  it('渲染三组筛选标签与独立说明文案，重置按钮触发 reset 事件', async () => {
    const wrapper = mount(ProgressFilterBar, {
      props: {
        orgValue: '',
        progressValue: '',
        evaluatorValue: '',
        orgOptions: [{ orgId: 10, orgName: '工程部' }],
        evaluatorOptions: [],
        optionsLoading: false,
        optionsError: null,
        listLoading: false
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('section.filter-bar').exists()).toBe(true)
    const labels = wrapper.findAll('.filter-label').map((node) => node.text().trim())
    expect(labels).toEqual(['部门', '考核进度', '考核人'])
    expect(wrapper.find('.empty-hint').text()).toContain('考核人完成情况')

    const resetBtn = wrapper.findAll('button').find((btn) => btn.text().trim() === '重置')
    expect(resetBtn).toBeTruthy()
    await resetBtn!.trigger('click')
    expect(wrapper.emitted('reset')).toHaveLength(1)
    wrapper.unmount()
  })

  it('样式规则锁定：filter-bar 允许折行、filter-label 禁折字防压缩、empty-hint 独占整行', () => {
    const source = readModuleFile('components/ProgressFilterBar.vue')
    const barCss = extractCssBlock(source, '.filter-bar')
    const labelCss = extractCssBlock(source, '.filter-label')
    const hintCss = extractCssBlock(source, '.empty-hint')

    expect(barCss).toContain('flex-wrap: wrap;')
    expect(labelCss).toContain('white-space: nowrap;')
    expect(labelCss).toContain('flex-shrink: 0;')
    expect(hintCss).toContain('flex: 1 0 100%;')
  })
})

describe('W3-10B P1-3 ProgressEmployeeTable：空态隐藏分页与翻页事件契约', () => {
  it('total 为 0 时隐藏分页容器，不渲染「共 0 条」', () => {
    const wrapper = mount(ProgressEmployeeTable, {
      props: {
        rows: [],
        total: 0,
        pageSize: 10,
        currentPage: 1,
        listLoading: false,
        evaluatorFilterValue: ''
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.pager-bar').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'ElPagination' }).exists()).toBe(false)
    expect(wrapper.text()).not.toContain('共 0 条')
    wrapper.unmount()
  })

  it('total 大于 0 时展示分页并保持 pageSize 与 page-change 事件契约', () => {
    const wrapper = mount(ProgressEmployeeTable, {
      props: {
        rows: [SAMPLE_PROGRESS_ROW],
        total: 25,
        pageSize: 10,
        currentPage: 1,
        listLoading: false,
        evaluatorFilterValue: ''
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.pager-bar').exists()).toBe(true)
    const pager = wrapper.findComponent({ name: 'ElPagination' })
    expect(pager.exists()).toBe(true)
    expect(pager.props('total')).toBe(25)
    expect(pager.props('pageSize')).toBe(10)
    pager.vm.$emit('current-change', 2)
    expect(wrapper.emitted('page-change')).toEqual([[2]])
    wrapper.unmount()
  })
})

describe('W3-10B P1-3 ResultQueryView：空态隐藏分页与翻页契约', () => {
  async function mountResultQueryView() {
    configurePermissionAccessor({
      getPermissions: () => ['perf:result:read'],
      getMenuList: () => []
    })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/performance/results', component: ResultQueryView }]
    })
    await router.push('/performance/results')
    await router.isReady()
    const wrapper = mount(ResultQueryView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()
    return wrapper
  }

  it('模板分页容器带 v-if="listTotal > 0"，空结果时不渲染分页与「共 0 条」', async () => {
    const source = readModuleFile('views/ResultQueryView.vue')
    expect(source).toContain('<div v-if="listTotal > 0" class="pager-bar">')

    vi.spyOn(resultQueryApi, 'discoverResultQueryPeriodsApi').mockResolvedValue({
      data: DISCOVER_DATA
    })
    vi.spyOn(directoryApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(resultQueryApi, 'listResultQueryResultsApi').mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      hasNext: false
    })

    const wrapper = await mountResultQueryView()
    expect(wrapper.find('.pager-bar').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'ElPagination' }).exists()).toBe(false)
    expect(wrapper.text()).not.toContain('共 0 条')
    wrapper.unmount()
  })

  it('有数据时渲染分页，翻页保持 pageSize=10 契约发起查询', async () => {
    vi.spyOn(resultQueryApi, 'discoverResultQueryPeriodsApi').mockResolvedValue({
      data: DISCOVER_DATA
    })
    vi.spyOn(directoryApi, 'getOrgTreeApi').mockResolvedValue([])
    const listSpy = vi
      .spyOn(resultQueryApi, 'listResultQueryResultsApi')
      .mockResolvedValueOnce({ items: [SAMPLE_RESULT_ROW], total: 25, page: 1, hasNext: true })
      .mockResolvedValueOnce({ items: [SAMPLE_RESULT_ROW], total: 25, page: 2, hasNext: true })

    const wrapper = await mountResultQueryView()
    const pager = wrapper.findComponent({ name: 'ElPagination' })
    expect(wrapper.find('.pager-bar').exists()).toBe(true)
    expect(pager.exists()).toBe(true)
    expect(pager.props('pageSize')).toBe(10)

    pager.vm.$emit('current-change', 2)
    await flushPromises()
    expect(listSpy).toHaveBeenCalledTimes(2)
    expect(listSpy.mock.calls[1]?.[1]).toEqual({ page: 2, pageSize: 10 })
    wrapper.unmount()
  })
})

describe('W3-10B P1-3 SummaryView：空态隐藏分页与翻页契约', () => {
  async function mountSummaryView() {
    configurePermissionAccessor({
      getPermissions: () => ['perf:result:read'],
      getMenuList: () => []
    })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/performance/summaries', component: SummaryView }]
    })
    await router.push('/performance/summaries')
    await router.isReady()
    const wrapper = mount(SummaryView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()
    return wrapper
  }

  it('模板分页容器带 v-if="listState.listTotal > 0"，空结果时不渲染分页与「共 0 条」', async () => {
    const source = readModuleFile('views/SummaryView.vue')
    expect(source).toContain('<div v-if="listState.listTotal > 0" class="pager-bar">')

    vi.spyOn(summaryApi, 'discoverPeriods').mockResolvedValue({
      code: 0,
      message: 'success',
      data: DISCOVER_DATA
    })
    vi.spyOn(summaryApi, 'listSummaries').mockResolvedValue({
      code: 0,
      message: 'success',
      data: { items: [], total: 0, page: 1, hasNext: false }
    })

    const wrapper = await mountSummaryView()
    expect(wrapper.find('.pager-bar').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'ElPagination' }).exists()).toBe(false)
    expect(wrapper.text()).not.toContain('共 0 条')
    wrapper.unmount()
  })

  it('有数据时渲染分页，翻页保持 pageSize=10 契约发起查询', async () => {
    vi.spyOn(summaryApi, 'discoverPeriods').mockResolvedValue({
      code: 0,
      message: 'success',
      data: DISCOVER_DATA
    })
    const listSpy = vi
      .spyOn(summaryApi, 'listSummaries')
      .mockResolvedValueOnce({
        code: 0,
        message: 'success',
        data: { items: [SAMPLE_SUMMARY_ROW], total: 25, page: 1, hasNext: true }
      })
      .mockResolvedValueOnce({
        code: 0,
        message: 'success',
        data: { items: [SAMPLE_SUMMARY_ROW], total: 25, page: 2, hasNext: true }
      })

    const wrapper = await mountSummaryView()
    const pager = wrapper.findComponent({ name: 'ElPagination' })
    expect(wrapper.find('.pager-bar').exists()).toBe(true)
    expect(pager.exists()).toBe(true)
    expect(pager.props('pageSize')).toBe(10)

    pager.vm.$emit('current-change', 2)
    await flushPromises()
    expect(listSpy).toHaveBeenCalledTimes(2)
    expect(listSpy.mock.calls[1]?.[1]).toEqual({ page: 2, pageSize: 10 })
    wrapper.unmount()
  })
})
