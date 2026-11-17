/**
 * T-0039 部门最终评定 —— 视图与编排层单测
 *
 * 对照旧 FinalRating.vue（1095 行）行为面（76d3468 基准）：接口一律
 * vi.spyOn 注入式 mock（不依赖后端，D19）；memory router + ElementPlus +
 * Pinia 挂载真实视图。覆盖：
 * - 权限门（无 canRead 时 fail-closed，不发起任何周期请求）
 * - HANDLING 周期发现（初始只认 pinned serverDefault、类型切换契约、
 *   权威缺失 fail-closed）
 * - 目标列表行状态标签（已评定/草稿完整/未完整/未评定）
 * - 抽屉回填顺序（currentDraft 优先 → officialResult → 空串）
 * - 版本链（PUT expectedVersion=deptPeriod.version；POST draftVersion=
 *   currentDraft.draftVersion + expectedVersion + confirm:true）
 * - 未知结果冻结（同 body + 同 Idempotency-Key 原样重放）
 * - 陈旧版本复核警示与 PERF_ALREADY_COMPLETED 分流
 * - 防陈旧三件套（draftRequestSeq / periodGeneration / 周期身份复核）
 * - dirty 联动（提交按钮禁用、周期切换丢弃确认、关抽屉确认）
 *
 * 环境说明：jsdom 下 Element Plus 2.14.7 el-drawer 内部 watcher 存在环境性
 * 崩溃（与视图 props 无关的最小复现可复现差异，详见审查汇报），本测试以
 * DrawerStub 桩替换 el-drawer（保留 v-model/title/default 插槽语义），
 * 抽屉守卫逻辑经 page.handleDrawerClose 直调覆盖。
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
import type { FinalDraftData, FinalTargetsData } from '@/api/performance-v2-eval'

/** el-drawer 测试桩：保留 modelValue/title/default 插槽语义，关闭时不渲染 */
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

/** 手工可控的 deferred promise */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const HANDLING_DISCOVER = {
  code: 0,
  data: {
    items: [
      { periodType: 'MONTHLY', periodKey: '2026-09', periodStatus: 'OPEN' },
      { periodType: 'MONTHLY', periodKey: '2026-10', periodStatus: 'OPEN' },
      { periodType: 'QUARTERLY', periodKey: '2026-Q3', periodStatus: 'OPEN' }
    ],
    serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' }
  }
}

/** 合法目标行（写窗口全开、草稿未完整） */
function makeRow(overrides?: Record<string, unknown>) {
  return {
    orgId: 7,
    orgName: '工程一部',
    deptPeriod: { id: 3, version: 11 },
    stageState: 'MUTUAL_CLOSED',
    draftRoot: { exists: true, status: 'DRAFT', id: 21 },
    currentDraft: {
      draftVersion: 4,
      completeness: { levelComplete: true, commentComplete: false },
      levelCode: 'A',
      comment: null,
      updatedAt: null
    },
    officialResult: {
      exists: false,
      status: '',
      deptResultVersion: null,
      levelCode: null,
      comment: null,
      effectiveAt: null
    },
    writeWindow: { saveLegal: true, submitLegal: true, blockedReason: null },
    ...overrides
  }
}

function targetsData(items: Record<string, unknown>[]): FinalTargetsData {
  return {
    items: items as FinalTargetsData['items'],
    total: items.length,
    page: 1,
    pageSize: 50,
    hasNext: false
  }
}

/** 合法详情 data 载荷（草稿完整 + 两条等级选项 + 互评证据） */
function makeDraftData(overrides?: Record<string, unknown>): FinalDraftData {
  return {
    deptPeriod: { id: 3, version: 11 },
    draftRoot: { exists: true, status: 'DRAFT', id: 21 },
    currentDraft: {
      draftVersion: 4,
      levelCode: 'A',
      comment: '良好',
      payloadSha256: null,
      createdAt: null
    },
    completeness: { levelComplete: true, commentComplete: true },
    gradeOptions: [
      { code: 'A', name: '优秀', category: 'RANK', coefficient: '1.2', description: '' },
      { code: 'B', name: '良好', category: 'RANK', coefficient: '1.0', description: '' }
    ],
    mutualEvidenceSummary: {
      submittedCards: [
        {
          evaluatingOrgId: 2,
          evaluatingOrgName: '工程二部',
          evaluatorName: '李四',
          levelCode: 'A',
          comment: '支持',
          submittedAt: '2026-09-01'
        }
      ],
      missingSources: [{ evaluatingOrgId: 3, reason: '' }]
    },
    stageStatus: 'MUTUAL_CLOSED',
    ...overrides
  } as FinalDraftData
}

let router: Router
let wrapper: VueWrapper | null = null

function findButton(host: VueWrapper, text: string) {
  return host.findAll('button').find((item) => item.text().trim() === text)
}

function findBodyButton(text: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find(
    (b) => b.textContent!.trim() === text
  )
}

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
  await flushPromises()
  wrapper = w
  const page = (w.vm as unknown as { page: FinalRatingPage }).page
  return { w, page }
}

function grantPerms(perms: string[]) {
  configurePermissionAccessor({ getPermissions: () => perms, getMenuList: () => [] })
}

beforeEach(() => {
  vi.clearAllMocks()
  grantPerms(['perf:final:read', 'perf:final:save', 'perf:final:submit'])
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'info').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  vi.spyOn(periodDiscoveryApi, 'discoverPeriods').mockResolvedValue(HANDLING_DISCOVER as never)
  vi.spyOn(finalRatingApi, 'getAllFinalTargets').mockResolvedValue(targetsData([makeRow()]))
  vi.spyOn(finalRatingApi, 'getFinalDraft').mockResolvedValue(makeDraftData())
  vi.spyOn(finalRatingApi, 'saveFinalDraft').mockResolvedValue({})
  vi.spyOn(finalRatingApi, 'submitFinalResult').mockResolvedValue({})
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

describe('T-0039 权限门与周期发现', () => {
  it('无 canRead：fail-closed 渲染无访问权限块，不发起任何周期/业务请求', async () => {
    grantPerms([])
    const { w } = await mountView()
    expect(w.text()).toContain('无访问权限')
    expect(w.text()).toContain('您没有查看部门最终评定任务的权限')
    expect(periodDiscoveryApi.discoverPeriods).not.toHaveBeenCalled()
    expect(finalRatingApi.getAllFinalTargets).not.toHaveBeenCalled()
  })

  it('有 canRead：discover 以 entryClass=HANDLING 发起，钉死 serverDefault 后加载目标列表', async () => {
    const { w, page } = await mountView()
    expect(periodDiscoveryApi.discoverPeriods).toHaveBeenCalledWith({ entryClass: 'HANDLING' })
    expect(page.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(finalRatingApi.getAllFinalTargets).toHaveBeenCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-09'
    })
    expect(w.text()).toContain('工程一部')
    expect(page.state.canRead).toBe(true)
  })

  it('权威缺失 fail-closed：无回退选择、不发列表请求', async () => {
    vi.mocked(periodDiscoveryApi.discoverPeriods).mockResolvedValueOnce({
      code: 0,
      data: { items: [{ periodType: 'MONTHLY', periodKey: '2026-09' }], serverDefault: null }
    } as never)
    const { w } = await mountView()
    expect(finalRatingApi.getAllFinalTargets).not.toHaveBeenCalled()
    expect(w.text()).toContain('请选择已发现的考核周期')
    expect(w.text()).toContain('当前考核办理周期不可用，请稍后重试')
  })

  it('同页类型切换：重新 discover {entryClass:HANDLING, periodType}，列表按新周期重拉', async () => {
    const { page } = await mountView()
    vi.mocked(periodDiscoveryApi.discoverPeriods).mockResolvedValueOnce({
      code: 0,
      data: {
        items: [{ periodType: 'QUARTERLY', periodKey: '2026-Q3', periodStatus: 'OPEN' }],
        serverDefault: { periodType: 'QUARTERLY', periodKey: '2026-Q3' }
      }
    } as never)
    await page.onHandlingTypeSwitch('QUARTERLY')
    await flushPromises()
    expect(periodDiscoveryApi.discoverPeriods).toHaveBeenLastCalledWith({
      entryClass: 'HANDLING',
      periodType: 'QUARTERLY'
    })
    expect(page.selectedPeriod).toEqual({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })
    expect(finalRatingApi.getAllFinalTargets).toHaveBeenLastCalledWith({
      periodType: 'QUARTERLY',
      periodKey: '2026-Q3'
    })
  })
})

describe('T-0039 目标列表行状态标签与打开详情', () => {
  it('行标签：已评定(查看详情)/草稿(未完整)/未评定，互评阶段缺省 MUTUAL_CLOSED', async () => {
    vi.mocked(finalRatingApi.getAllFinalTargets).mockResolvedValue(
      targetsData([
        makeRow({
          orgId: 1,
          orgName: '已评部门',
          officialResult: {
            exists: true,
            status: 'EFFECTIVE',
            deptResultVersion: 2,
            levelCode: 'B',
            comment: null,
            effectiveAt: null
          }
        }),
        makeRow({ orgId: 2, orgName: '草稿部门' }),
        makeRow({
          orgId: 3,
          orgName: '未评部门',
          draftRoot: { exists: false, status: '', id: null },
          currentDraft: null
        })
      ])
    )
    const { w } = await mountView()
    expect(w.text()).toContain('已评定')
    expect(w.text()).toContain('草稿(未完整)')
    expect(w.text()).toContain('未评定')
    expect(w.text()).toContain('MUTUAL_CLOSED')
    expect(w.text()).toContain('版本: 4')
    expect(w.text()).toContain('未完整')
    expect(findButton(w, '查看详情')).toBeTruthy()
    expect(findButton(w, '评定')).toBeTruthy()
  })

  it('打开抽屉：getFinalDraft 以 (orgId, 选中周期) 调用；currentDraft 优先回填表单', async () => {
    const { w, page } = await mountView()
    await findButton(w, '评定')!.trigger('click')
    await flushPromises()
    expect(finalRatingApi.getFinalDraft).toHaveBeenCalledWith(7, {
      periodType: 'MONTHLY',
      periodKey: '2026-09'
    })
    expect(page.state.openDraft).not.toBeNull()
    expect(page.state.openDraft!.orgName).toBe('工程一部')
    expect(page.state.formLevelCode).toBe('A')
    expect(page.state.formComment).toBe('良好')
    expect(page.state.drawerVisible).toBe(true)
    expect(page.isTargetReadOnlyForm).toBe(false)
    expect(w.text()).toContain('部门最终评定 - 工程一部')
  })

  it('回填顺序：无草稿但已生效时用 officialResult 字段回填并转入只读', async () => {
    vi.mocked(finalRatingApi.getFinalDraft).mockResolvedValue(
      makeDraftData({
        currentDraft: null,
        completeness: { levelComplete: true, commentComplete: true }
      })
    )
    vi.mocked(finalRatingApi.getAllFinalTargets).mockResolvedValue(
      targetsData([
        makeRow({
          officialResult: {
            exists: true,
            status: 'EFFECTIVE',
            deptResultVersion: 5,
            levelCode: 'B',
            comment: '历史',
            effectiveAt: null
          }
        })
      ])
    )
    const { w, page } = await mountView()
    await findButton(w, '查看详情')!.trigger('click')
    await flushPromises()
    expect(page.state.formLevelCode).toBe('B')
    expect(page.state.formComment).toBe('历史')
    expect(page.isTargetReadOnlyForm).toBe(true)
    expect(w.text()).toContain('该部门已有正式生效评定结果，处于只读状态')
    expect(findButton(w, '保存草稿')).toBeUndefined()
    expect(findButton(w, '提交正式结果')).toBeUndefined()
  })
})

describe('T-0039 版本链（保存/提交）', () => {
  async function openWritableDrawer(page: FinalRatingPage, w: VueWrapper) {
    await findButton(w, '评定')!.trigger('click')
    await flushPromises()
    expect(page.state.openDraft).not.toBeNull()
  }

  it('保存草稿：PUT body expectedVersion=deptPeriod.version + 幂等键；成功后重拉列表并重开详情', async () => {
    const { w, page } = await mountView()
    await openWritableDrawer(page, w)
    await findButton(w, '保存草稿')!.trigger('click')
    await flushPromises()
    expect(finalRatingApi.saveFinalDraft).toHaveBeenCalledTimes(1)
    const call = vi.mocked(finalRatingApi.saveFinalDraft).mock.calls[0]
    expect(call[0]).toBe(7)
    expect(call[1]).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      expectedVersion: 11,
      levelCode: 'A',
      comment: '良好'
    })
    expect(typeof call[2]).toBe('string')
    expect((call[2] as string).length).toBeGreaterThan(0)
    expect(page.state.isDrawerDirty).toBe(false)
    // 保存成功联动：重拉列表 + 按 orgId 重开详情
    expect(finalRatingApi.getAllFinalTargets).toHaveBeenCalledTimes(2)
    expect(finalRatingApi.getFinalDraft).toHaveBeenCalledTimes(2)
    expect(ElMessage.success).toHaveBeenCalledWith('评定草稿已保存')
  })

  it('提交正式结果：POST body {period, draftVersion, expectedVersion, confirm:true}；未勾选确认时按钮禁用', async () => {
    const { w, page } = await mountView()
    await openWritableDrawer(page, w)
    await findButton(w, '提交正式结果')!.trigger('click')
    await flushPromises()
    expect(page.state.submitModal.visible).toBe(true)
    expect(finalRatingApi.submitFinalResult).not.toHaveBeenCalled()
    page.state.submitModal.confirmed = true
    await flushPromises()
    const confirmBtn = findBodyButton('确认提交')
    expect(confirmBtn).toBeTruthy()
    confirmBtn!.click()
    await flushPromises()
    expect(finalRatingApi.submitFinalResult).toHaveBeenCalledTimes(1)
    const call = vi.mocked(finalRatingApi.submitFinalResult).mock.calls[0]
    expect(call[0]).toBe(7)
    expect(call[1]).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      draftVersion: 4,
      expectedVersion: 11,
      confirm: true
    })
    expect(page.state.submitModal.visible).toBe(false)
    expect(page.state.unknownCommand).toBeNull()
    expect(ElMessage.success).toHaveBeenCalledWith('部门最终评定正式结果已提交生效')
    expect(finalRatingApi.getAllFinalTargets).toHaveBeenCalledTimes(2)
  })
})

describe('T-0039 未知结果冻结与错误恢复分流', () => {
  it('保存传输层未知：冻结 {action,orgId,body,key}；重试原命令同 body + 同 key 重放', async () => {
    const { w, page } = await mountView()
    await findButton(w, '评定')!.trigger('click')
    await flushPromises()
    // 真实链路：传输失败 reject BusinessError{code:数值, raw=axios 错误}
    vi.mocked(finalRatingApi.saveFinalDraft).mockImplementationOnce(() =>
      Promise.reject(
        new BusinessError(-1, '网络中断', {
          code: 'ERR_BAD_RESPONSE',
          message: 'Request failed with status code 502'
        })
      )
    )
    await findButton(w, '保存草稿')!.trigger('click')
    await flushPromises()
    expect(page.state.unknownCommand).toMatchObject({ action: 'save', orgId: 7 })
    expect(w.text()).toContain('上次操作结果未知，已冻结')
    const firstCall = vi.mocked(finalRatingApi.saveFinalDraft).mock.calls[0]
    await findButton(w, '重试原命令')!.trigger('click')
    await flushPromises()
    expect(finalRatingApi.saveFinalDraft).toHaveBeenCalledTimes(2)
    const secondCall = vi.mocked(finalRatingApi.saveFinalDraft).mock.calls[1]
    expect(secondCall[1]).toEqual(firstCall[1])
    expect(secondCall[2]).toBe(firstCall[2])
    expect(page.state.unknownCommand).toBeNull()
    expect(ElMessage.success).toHaveBeenCalledWith('评定草稿已保存')
  })

  it('保存成功但刷新期传输失败：同一 .catch 分流再次冻结（旧 .then().catch() 链形）', async () => {
    const { w, page } = await mountView()
    await findButton(w, '评定')!.trigger('click')
    await flushPromises()
    // 保存命令本身成功；紧随的列表刷新传输失败 → 成功阶段 rejection 进入同一 catch 分流
    vi.mocked(finalRatingApi.getAllFinalTargets).mockImplementationOnce(() =>
      Promise.reject(
        new BusinessError(-1, '刷新失败', { code: 'ERR_NETWORK', message: 'Network Error' })
      )
    )
    await findButton(w, '保存草稿')!.trigger('click')
    await flushPromises()
    expect(ElMessage.success).toHaveBeenCalledWith('评定草稿已保存')
    expect(page.state.unknownCommand).toMatchObject({ action: 'save', orgId: 7 })
    expect(page.state.targetsError).toBe('刷新失败')
  })

  it('PERF_STALE_VERSION：清冻结 + reviewRequired，复核完成后解除', async () => {
    const { w, page } = await mountView()
    await findButton(w, '评定')!.trigger('click')
    await flushPromises()
    // 真实链路：业务失败 reject BusinessError{code, message, raw=保留 Result}
    vi.mocked(finalRatingApi.saveFinalDraft).mockImplementationOnce(() =>
      Promise.reject(
        new BusinessError(-1, '并发冲突', {
          code: -1,
          message: '并发冲突',
          data: { reasonCode: 'PERF_STALE_VERSION', details: [] }
        })
      )
    )
    await findButton(w, '保存草稿')!.trigger('click')
    await flushPromises()
    expect(page.state.unknownCommand).toBeNull()
    expect(page.state.reviewRequired).toBe(true)
    expect(w.text()).toContain('评定数据已被更新，请重新核对后再操作')
    expect(page.reviewConfirmEnabled).toBe(true)
    await findButton(w, '我已重新核对')!.trigger('click')
    expect(page.state.reviewRequired).toBe(false)
  })

  it('PERF_ALREADY_COMPLETED：清冻结并刷新转只读', async () => {
    const { w, page } = await mountView()
    await findButton(w, '评定')!.trigger('click')
    await flushPromises()
    vi.mocked(finalRatingApi.saveFinalDraft).mockImplementationOnce(() =>
      Promise.reject(
        new BusinessError(-1, '已生效', {
          code: -1,
          message: '已生效',
          data: { reasonCode: 'PERF_ALREADY_COMPLETED', details: [] }
        })
      )
    )
    await findButton(w, '保存草稿')!.trigger('click')
    await flushPromises()
    expect(page.state.unknownCommand).toBeNull()
    expect(page.state.reviewRequired).toBe(false)
    expect(finalRatingApi.getAllFinalTargets).toHaveBeenCalledTimes(2)
    expect(ElMessage.error).toHaveBeenCalled()
  })
})

describe('T-0039 防陈旧三件套', () => {
  it('draftRequestSeq：关抽屉递增使在途详情 GET 失效', async () => {
    const { page } = await mountView()
    const d = deferred<FinalDraftData>()
    vi.mocked(finalRatingApi.getFinalDraft).mockImplementationOnce(() => d.promise)
    void page.openTargetDetail(page.state.targets[0])
    await flushPromises()
    expect(page.state.drawerLoading).toBe(true)
    const seqBefore = page.state.draftRequestSeq
    page.handleDrawerClose(() => {})
    expect(page.state.draftRequestSeq).toBe(seqBefore + 1)
    d.resolve(makeDraftData())
    await flushPromises()
    expect(page.state.openDraft).toBeNull()
  })

  it('periodGeneration：详情响应落地时发现代际已变化即丢弃', async () => {
    const { page } = await mountView()
    const d = deferred<FinalDraftData>()
    vi.mocked(finalRatingApi.getFinalDraft).mockImplementationOnce(() => d.promise)
    void page.openTargetDetail(page.state.targets[0])
    await flushPromises()
    page.periodDiscovery.periodGeneration += 1
    d.resolve(makeDraftData())
    await flushPromises()
    expect(page.state.openDraft).toBeNull()
  })

  it('目标列表：seq 递增 + 周期身份复核，过期响应一律丢弃', async () => {
    // onPeriodChanged 内部重拉使用兜底 mock：置空，避免污染断言
    vi.mocked(finalRatingApi.getAllFinalTargets).mockResolvedValue(targetsData([]))
    const { page } = await mountView()
    const d = deferred<FinalTargetsData>()
    vi.mocked(finalRatingApi.getAllFinalTargets).mockImplementationOnce(() => d.promise)
    void page.loadTargets()
    await flushPromises()
    page.onPeriodChanged()
    d.resolve(targetsData([makeRow()]))
    await flushPromises()
    expect(page.state.targets).toHaveLength(0)

    const d2 = deferred<FinalTargetsData>()
    vi.mocked(finalRatingApi.getAllFinalTargets).mockImplementationOnce(() => d2.promise)
    void page.loadTargets()
    await flushPromises()
    page.selectedPeriod.periodKey = '2026-10'
    d2.resolve(targetsData([makeRow()]))
    await flushPromises()
    expect(page.state.targets).toHaveLength(0)
  })
})

describe('T-0039 dirty 联动与关闭守卫', () => {
  it('输入触发 dirty：提交按钮隐藏、保存按钮保留；周期切换要求丢弃确认，取消保持原周期', async () => {
    const { w, page } = await mountView()
    await findButton(w, '评定')!.trigger('click')
    await flushPromises()
    expect(findButton(w, '提交正式结果')).toBeTruthy()
    await w.find('textarea').setValue('未保存的新评语')
    expect(page.state.isDrawerDirty).toBe(true)
    expect(findButton(w, '提交正式结果')).toBeUndefined()
    expect(findButton(w, '保存草稿')).toBeTruthy()

    vi.mocked(ElMessageBox.confirm).mockRejectedValueOnce('cancel')
    const switched = await page.switchHandlingPeriod({
      periodType: 'MONTHLY',
      periodKey: '2026-10'
    })
    expect(switched).toBe(false)
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      expect.stringContaining('切换考核周期将丢弃未保存的修改'),
      '切换考核周期',
      expect.objectContaining({ confirmButtonText: '丢弃并切换' })
    )
    expect(page.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
  })

  it('before-close：dirty 时确认丢弃，确认后关闭并递增 seq；页脚「关闭」直关不经确认', async () => {
    const { w, page } = await mountView()
    await findButton(w, '评定')!.trigger('click')
    await flushPromises()
    await w.find('textarea').setValue('脏数据')
    const seqBefore = page.state.draftRequestSeq
    const done = vi.fn()
    page.handleDrawerClose(done)
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '当前评定修改尚未保存，确认关闭吗？',
      '提示',
      expect.objectContaining({ confirmButtonText: '确定关闭', cancelButtonText: '继续编辑' })
    )
    expect(done).toHaveBeenCalled()
    expect(page.state.draftRequestSeq).toBe(seqBefore + 1)
    expect(page.state.isDrawerDirty).toBe(false)

    // 页脚「关闭」按钮：直写 drawerVisible=false（旧行为原样保留，不经 before-close，但复位草稿脏标记）
    await page.openTargetDetail(page.state.targets[0])
    await flushPromises()
    await w.find('textarea').setValue('再次编辑但点页脚关闭')
    expect(page.state.isDrawerDirty).toBe(true)
    vi.mocked(ElMessageBox.confirm).mockClear()
    await findButton(w, '关闭')!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(page.state.drawerVisible).toBe(false)
    expect(page.state.isDrawerDirty).toBe(false)
  })

  it('P1-2 防回归：首次打开详情失败（openDraft=null）时点击抽屉「重试」可按 lastTarget 重新请求详情', async () => {
    const { w, page } = await mountView()
    vi.mocked(finalRatingApi.getFinalDraft).mockRejectedValueOnce(
      new Error('首次读取超时') as never
    )
    await findButton(w, '评定')!.trigger('click')
    await flushPromises()
    expect(page.state.openDraft).toBeNull()
    expect(page.state.drawerError).toBe('首次读取超时')

    vi.mocked(finalRatingApi.getFinalDraft).mockResolvedValueOnce(makeDraftData() as never)
    page.reloadOpenDraft()
    await flushPromises()
    expect(page.state.drawerError).toBeNull()
    expect(page.state.openDraft).not.toBeNull()
    expect(page.state.openDraft?.orgId).toBe(7)
  })
})
