/**
 * T-0057 部门最终评定入口异常降级回归（DEFECT-03）
 *
 * 依据：docs/tasks/T-0057.md §3.2；docs/checklists/stage3-e2e-acceptance-report.md 第四节
 * （/performance/department/final 入口接口返回 PERF_DATA_SCOPE 业务错误成为未捕获
 * pageerror「the current final-evaluator scope does not cover the requested resource」）。
 *
 * 覆盖（对齐同模块 my/report 的 PERF_FORBIDDEN/PERF_DATA_SCOPE 降级方式）：
 * - 周期发现失败：页面渲染周期错误 el-alert + 「重试」，零未捕获 pageerror；重试可恢复；
 * - 目标列表失败（入口链路 onPeriodChanged → loadTargets）：渲染 targetsError el-alert
 *   + 「重试」，零未捕获 pageerror；
 * - loadTargets 的 reject 语义保持不变（命令层刷新失败冻结分流不受影响，既有
 *   finalRatingView.spec.ts 覆盖）。
 *
 * 接口一律 vi.spyOn 注入式 mock（不依赖后端，D19）；el-drawer 以桩替换（jsdom 环境性
 * 崩溃规避，同 finalRatingView.spec.ts 说明）。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, type Component } from 'vue'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as finalRatingApi from '@/api/performance-v2-eval/finalRating'
import * as periodDiscoveryApi from '@/api/performance-v2-eval/periodDiscovery'
import { BusinessError } from '@/core/http'
import { configurePermissionAccessor } from '@/core/permission'
import FinalRatingView from '@/modules/performance-v2-eval/views/FinalRatingView.vue'
import type { FinalRatingPage } from '@/modules/performance-v2-eval/composables/useFinalRating'

/** el-drawer 测试桩：保留 modelValue/title/default 插槽语义 */
const DrawerStub = defineComponent({
  name: 'DrawerStub',
  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, default: '' }
  },
  emits: ['update:modelValue'],
  setup(props, { slots }) {
    return () =>
      props.modelValue
        ? h('div', { class: 'drawer-stub' }, [
            h('div', { class: 'drawer-stub-title' }, props.title),
            h('div', { class: 'drawer-stub-body' }, slots.default ? slots.default() : [])
          ])
        : null
  }
}) as Component

/** 未捕获拒绝监听器：settle 后 seen 为空即证明无 pageerror 泄漏 */
function captureUnhandledRejections() {
  const seen: unknown[] = []
  const handler = (reason: unknown) => {
    seen.push(reason)
  }
  process.on('unhandledRejection', handler)
  return {
    seen,
    async settle(): Promise<void> {
      await flushPromises()
      // 未捕获拒绝在下一个宏任务派发，多等一拍确保监听生效
      await new Promise((resolve) => setTimeout(resolve, 0))
      await flushPromises()
    },
    release(): void {
      process.off('unhandledRejection', handler)
    }
  }
}

/** 账号数据范围拒绝（真机栈：PerformanceV2ApiException PERF_DATA_SCOPE） */
function dataScopeRejection(): BusinessError {
  return new BusinessError(
    -1,
    'the current final-evaluator scope does not cover the requested resource',
    {
      code: -1,
      message: 'the current final-evaluator scope does not cover the requested resource',
      data: { reasonCode: 'PERF_DATA_SCOPE', details: [] }
    }
  )
}

const HANDLING_DISCOVER = {
  code: 0,
  data: {
    items: [
      { periodType: 'MONTHLY', periodKey: '2026-09', periodStatus: 'OPEN' },
      { periodType: 'QUARTERLY', periodKey: '2026-Q3', periodStatus: 'OPEN' }
    ],
    serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' }
  }
}

const EMPTY_TARGETS = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 50,
  hasNext: false
}

let router: Router
let wrapper: VueWrapper | null = null

async function mountView(): Promise<{ w: VueWrapper; page: FinalRatingPage }> {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/performance/department/final', component: FinalRatingView }
    ]
  })
  await router.push('/performance/department/final')
  await router.isReady()
  const w = mount(FinalRatingView, {
    global: { plugins: [ElementPlus, createPinia(), router], stubs: { ElDrawer: DrawerStub } },
    attachTo: document.body
  })
  wrapper = w
  const page = (w.vm as unknown as { page: FinalRatingPage }).page
  return { w, page }
}

beforeEach(() => {
  vi.clearAllMocks()
  configurePermissionAccessor({
    getPermissions: () => ['perf:final:read', 'perf:final:save', 'perf:final:submit'],
    getMenuList: () => []
  })
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'info').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  vi.spyOn(periodDiscoveryApi, 'discoverPeriods').mockResolvedValue(HANDLING_DISCOVER as never)
  vi.spyOn(finalRatingApi, 'getAllFinalTargets').mockResolvedValue(EMPTY_TARGETS as never)
  vi.spyOn(finalRatingApi, 'getFinalDraft').mockResolvedValue({})
  vi.spyOn(finalRatingApi, 'saveFinalDraft').mockResolvedValue({})
  vi.spyOn(finalRatingApi, 'submitFinalResult').mockResolvedValue({})
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
})

describe('T-0057 DEFECT-03 周期发现入口失败降级', () => {
  it('discover 抛 PERF_DATA_SCOPE：渲染周期错误 el-alert + 重试，零未捕获 pageerror', async () => {
    vi.mocked(periodDiscoveryApi.discoverPeriods).mockRejectedValue(dataScopeRejection())
    const tracker = captureUnhandledRejections()
    const { w } = await mountView()
    await tracker.settle()

    expect(tracker.seen, '入口发现失败不得泄漏未捕获拒绝').toEqual([])
    const alert = w.find('.el-alert')
    expect(alert.exists(), '周期错误提示应渲染').toBe(true)
    expect(alert.text()).toContain('final-evaluator scope')
    const retry = w.findAll('button').find((btn) => btn.text().trim() === '重试')
    expect(retry, '错误态应提供重试按钮').toBeTruthy()
    tracker.release()
  })

  it('重试发现成功：错误态清除并加载目标列表（空态）', async () => {
    vi.mocked(periodDiscoveryApi.discoverPeriods).mockRejectedValueOnce(dataScopeRejection())
    const { w, page } = await mountView()
    await flushPromises()
    expect(page.periodDiscovery.error).toBeTruthy()

    await page.retryDiscovery()
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await flushPromises()

    expect(page.periodDiscovery.error).toBeNull()
    expect(w.text()).toContain('当前周期没有需要最终评定的目标部门')
  })
})

describe('T-0057 DEFECT-03 目标列表入口失败降级', () => {
  it('getAllFinalTargets 抛 PERF_DATA_SCOPE：渲染 targetsError el-alert + 重试，零未捕获 pageerror', async () => {
    vi.mocked(finalRatingApi.getAllFinalTargets).mockRejectedValue(dataScopeRejection())
    const tracker = captureUnhandledRejections()
    const { w, page } = await mountView()
    await tracker.settle()

    expect(tracker.seen, '入口列表失败不得泄漏未捕获拒绝').toEqual([])
    expect(page.state.targetsLoading).toBe(false)
    expect(page.state.targetsError).toContain('final-evaluator scope')
    const alert = w.find('.el-alert')
    expect(alert.exists(), '目标列表错误提示应渲染').toBe(true)
    const retry = w.findAll('button').find((btn) => btn.text().trim() === '重试')
    expect(retry, '错误态应提供重试按钮').toBeTruthy()
    tracker.release()
  })

  it('retryLoadTargets 收敛重试失败：不产生第二次未捕获拒绝', async () => {
    vi.mocked(finalRatingApi.getAllFinalTargets).mockRejectedValue(dataScopeRejection())
    const tracker = captureUnhandledRejections()
    const { page } = await mountView()
    await tracker.settle()

    page.retryLoadTargets()
    await tracker.settle()

    expect(tracker.seen, '重试失败同样不得泄漏未捕获拒绝').toEqual([])
    expect(page.state.targetsError).toContain('final-evaluator scope')
    tracker.release()
  })
})
