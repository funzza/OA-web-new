/**
 * T-0039 我的异议处理视图与页面编排单测
 * 对照旧 ObjectionHandle.vue（76d3468 基准，行为零改动）：接口整模块
 * vi.spyOn mock（D19 不依赖后端），memory router + ElementPlus + Pinia 挂载
 * 视图；harness 组件直达 useObjectionHandle 状态编排（周期切换守卫、
 * HISTORY 发现注入、resetItemsSurface、保留命令计算属性）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, ElSelect } from 'element-plus'
import * as perfApi from '@/api/performance-v2-eval'
import type { HandlingItemRow, HandlingItemsData } from '@/api/performance-v2-eval'
import ObjectionHandleView from '@/modules/performance-v2-eval/views/ObjectionHandleView.vue'
import HandleItemDialog from '@/modules/performance-v2-eval/components/objectionHandle/HandleItemDialog.vue'
import { useObjectionHandle } from '@/modules/performance-v2-eval/composables/useObjectionHandle'
import { useAuthStore } from '@/stores/auth'
import { configurePermissionAccessor } from '@/core/permission'
import { asDirtyBackendPayload, mockElMessage, mockElMessageBoxConfirm } from '../../../helpers'

type ObjectionHandleApi = ReturnType<typeof useObjectionHandle>

const PERIOD_VALUE = 'MONTHLY|2026-09'

/**
 * 内联最小路由表：routes.ts 的 9 处懒加载 import 在兄弟视图未落地时无法
 * 被 vite 静态解析（routes.spec.ts 已按源码文本断言本页注册，故此处不复用）。
 * 路径须与冻结路由一致，供 entryClassForPath 解析 HISTORY。
 */
const viewRoute = {
  path: '/performance/employee/objections',
  name: 'PerfV2ObjectionHandle',
  component: ObjectionHandleView
}

function pendingRow(overrides: Record<string, unknown> = {}): HandlingItemRow {
  return {
    itemId: 11,
    objectionId: 3,
    objectionStatus: 'OBJECTION_PROCESSING',
    employeeStaffId: 5,
    employeeStaffName: '张三',
    status: 'PENDING',
    itemVersion: 4,
    resolutionNoteWritten: false,
    ...overrides
  }
}

function lateRow(overrides: Record<string, unknown> = {}): HandlingItemRow {
  return pendingRow({
    status: 'OVERDUE_UNRESOLVED',
    objectionStatus: 'OBJECTION_OVERDUE_UNRESOLVED_LOCKED',
    itemId: 12,
    itemVersion: 7,
    ...overrides
  })
}

function itemsPayload(rows: HandlingItemRow[], hasNext = false): HandlingItemsData {
  return { items: { items: rows, page: 1, pageSize: 200, total: rows.length, hasNext } }
}

let ownedPermissions: string[]
let router: Router
let mockUserStaffId: number | string | null = 77

function createAuthedPinia() {
  const pinia = createPinia()
  const authStore = useAuthStore(pinia)
  authStore.userInfo =
    mockUserStaffId === null ? null : ({ staffId: mockUserStaffId } as typeof authStore.userInfo)
  configurePermissionAccessor({
    getPermissions: () => ownedPermissions,
    getMenuList: () => []
  })
  return pinia
}

function setupApiDefaults() {
  vi.spyOn(perfApi, 'discoverPeriods').mockResolvedValue({
    code: 0,
    data: {
      items: [
        { periodType: 'MONTHLY', periodKey: '2026-09', label: '2026年9月考核' },
        { periodType: 'MONTHLY', periodKey: '2026-10', label: '2026年10月考核' }
      ],
      serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' }
    }
  })
  vi.spyOn(perfApi, 'getMyHandlingItems').mockResolvedValue(itemsPayload([pendingRow()]))
  vi.spyOn(perfApi, 'handleMyObjectionItem').mockResolvedValue({
    itemId: 11,
    objectionId: 3,
    state: 'MAINTAINED',
    waitingForOtherItems: false,
    finalConclusion: { objectionState: 'OBJECTION_MAINTAINED' }
  })
  vi.spyOn(perfApi, 'appendMyLateResolutionNote').mockResolvedValue({
    itemId: 12,
    objectionId: 3,
    itemVersion: 8,
    lateNoteByStaffId: 77,
    lateNotedAt: '2026-09-30'
  })
  vi.spyOn(perfApi, 'generateIdempotencyKey').mockReturnValue('KEY-FIXED')
}

async function mountHarness(): Promise<{ wrapper: VueWrapper; oh: ObjectionHandleApi }> {
  let capturedOh: ObjectionHandleApi | null = null
  const Harness = defineComponent({
    name: 'ObjectionHandleHarness',
    setup() {
      capturedOh = useObjectionHandle()
      return () => h('div')
    }
  })
  router = createRouter({ history: createMemoryHistory(), routes: [viewRoute] })
  await router.push('/performance/employee/objections')
  await router.isReady()
  const wrapper = mount(Harness, {
    global: { plugins: [ElementPlus, createAuthedPinia(), router] }
  })
  await flushPromises()
  if (!capturedOh) {
    throw new Error('ObjectionHandleHarness setup did not initialize composable')
  }
  return { wrapper, oh: capturedOh }
}

async function mountView(): Promise<VueWrapper> {
  router = createRouter({ history: createMemoryHistory(), routes: [viewRoute] })
  await router.push('/performance/employee/objections')
  await router.isReady()
  const wrapper = mount(ObjectionHandleView, {
    global: { plugins: [ElementPlus, createAuthedPinia(), router] },
    attachTo: document.body
  })
  await flushPromises()
  return wrapper
}

function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

beforeEach(() => {
  ownedPermissions = ['perf:objection:handle']
  configurePermissionAccessor({
    getPermissions: () => ownedPermissions,
    getMenuList: () => []
  })
  mockUserStaffId = 77
  setupApiDefaults()
  mockElMessage()
  mockElMessageBoxConfirm('confirm')
})

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('路由与权限门禁', () => {
  it('无 perf:objection:handle 权限：整页降级无权限面板，不发起周期发现', async () => {
    ownedPermissions = []
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('您没有处理员工绩效异议的权限')
    expect(perfApi.discoverPeriods).not.toHaveBeenCalled()
    expect(perfApi.getMyHandlingItems).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('周期发现（HISTORY 语义）与列表加载', () => {
  it('周期发现按路由解析 entryClass=HISTORY，初始周期取 serverDefault', async () => {
    const { wrapper, oh } = await mountHarness()
    expect(perfApi.discoverPeriods).toHaveBeenCalledWith({ entryClass: 'HISTORY' })
    expect(oh.periodControl.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(oh.selectedPeriodValue.value).toBe(PERIOD_VALUE)
    wrapper.unmount()
  })

  it('列表加载渲染冻结行字段：员工名/双状态 tag/处理说明列', async () => {
    const wrapper = await mountView()
    expect(perfApi.getMyHandlingItems).toHaveBeenCalledWith(
      { periodType: 'MONTHLY', periodKey: '2026-09' },
      { page: 1, pageSize: 200 }
    )
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('待处理')
    expect(wrapper.text()).toContain('异议处理中')
    expect(wrapper.text()).toContain('共 1 项（仅本人处理项）')
    wrapper.unmount()
  })

  it('周期切换走 applyPeriodFromDiscovery：resetItemsSurface 后以新周期重新加载', async () => {
    const { wrapper, oh } = await mountHarness()
    expect(oh.page.items).toHaveLength(1)
    oh.handlePeriodSelectChange('MONTHLY|2026-10')
    await flushPromises()
    expect(oh.periodControl.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(perfApi.getMyHandlingItems).toHaveBeenCalledWith(
      { periodType: 'MONTHLY', periodKey: '2026-10' },
      { page: 1, pageSize: 200 }
    )
    wrapper.unmount()
  })

  it('写提交在途：beforePeriodChange 否决切换并告警，选中周期保持不变', async () => {
    const { wrapper, oh } = await mountHarness()
    oh.page.writeSubmitting = true
    oh.handlePeriodSelectChange('MONTHLY|2026-10')
    await flushPromises()
    expect(oh.periodControl.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(ElMessage.warning).toHaveBeenCalledWith('异议处理请求进行中，请等待完成后再切换考核周期')
    wrapper.unmount()
  })

  it('考核人编号无效：evaluatorStaffIdValid=false，全部写入口关闭但读取照常', async () => {
    mockUserStaffId = 'not-a-number'
    const { wrapper, oh } = await mountHarness()
    expect(oh.evaluatorStaffIdValid.value).toBe(false)
    expect(oh.page.evaluatorStaffId).toBeNull()
    expect(perfApi.getMyHandlingItems).toHaveBeenCalled()
    const view = await mountView()
    const handleButton = findButton(view, '处理')
    expect(handleButton?.attributes('disabled')).toBeDefined()
    view.unmount()
    wrapper.unmount()
  })

  it('P1-3 防回归：authStore.userInfo.staffId 为正整数字符串（如 "77"）时正常识别为有效考核人编号', async () => {
    mockUserStaffId = '77'
    const { wrapper, oh } = await mountHarness()
    expect(oh.evaluatorStaffIdValid.value).toBe(true)
    expect(oh.page.evaluatorStaffId).toBe(77)
    wrapper.unmount()
  })
})

describe('列表失败态与分页', () => {
  it('读取权限拒绝：itemsDenied 面板（PERF_FORBIDDEN，本地守卫形状）', async () => {
    const error = new Error('无权读取') as Error & { code: number; data: { reasonCode: string } }
    error.code = -1
    error.data = { reasonCode: 'PERF_FORBIDDEN' }
    vi.spyOn(perfApi, 'getMyHandlingItems').mockRejectedValue(error)
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('您没有读取该周期异议处理项的权限')
    wrapper.unmount()
  })

  it('读取权限拒绝为 BusinessError{raw=Result}（新 core 真实形状）同样进 itemsDenied 面板', async () => {
    // instance.ts:166：preserveResultError 下业务失败 reject
    // BusinessError{code,message,raw=原始 Result}，reasonCode 在 raw.data 上
    const error = new Error('无权读取') as Error & { code: number; raw: unknown }
    error.code = -1
    error.raw = {
      code: -1,
      message: '无权读取',
      data: { reasonCode: 'PERF_DATA_SCOPE_DENIED', details: [] }
    }
    vi.spyOn(perfApi, 'getMyHandlingItems').mockRejectedValue(error)
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('您没有读取该周期异议处理项的权限')
    wrapper.unmount()
  })

  it('GET 行 fail-closed 解析抛错：错误提示可重试，绝不卡死在加载态', async () => {
    // 成功应答但载荷畸形（items 缺失）→ parseHandlingItemsEnvelope 抛错，
    // 旧 VUE:511-537 的 .catch 必须接住：loading 复位、首页清空、错误可重试
    vi.spyOn(perfApi, 'getMyHandlingItems').mockResolvedValue(
      asDirtyBackendPayload<HandlingItemsData>({ broken: true })
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('异议处理项响应无效，请稍后重试')
    expect(wrapper.findComponent(ElSelect).props('disabled')).toBe(false)
    vi.spyOn(perfApi, 'getMyHandlingItems').mockResolvedValue(itemsPayload([pendingRow()]))
    await findButton(wrapper, '重试')?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).not.toContain('异议处理项响应无效')
    wrapper.unmount()
  })

  it('普通读取失败：错误 alert 可重试', async () => {
    vi.spyOn(perfApi, 'getMyHandlingItems').mockRejectedValue(new Error('读取失败'))
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('读取失败')
    vi.spyOn(perfApi, 'getMyHandlingItems').mockResolvedValue(itemsPayload([pendingRow()]))
    await findButton(wrapper, '重试')?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('张三')
    wrapper.unmount()
  })

  it('hasNext 时加载更多按 itemsPage+1 追加且不清旧数据', async () => {
    const listSpy = vi
      .spyOn(perfApi, 'getMyHandlingItems')
      .mockResolvedValueOnce(itemsPayload([pendingRow({ itemId: 1 })], true))
      .mockResolvedValueOnce({
        items: {
          items: [pendingRow({ itemId: 2 })],
          page: 2,
          pageSize: 200,
          total: 2,
          hasNext: false
        }
      })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('加载更多')
    await findButton(wrapper, '加载更多')?.trigger('click')
    await flushPromises()
    expect(listSpy).toHaveBeenLastCalledWith(
      { periodType: 'MONTHLY', periodKey: '2026-09' },
      { page: 2, pageSize: 200 }
    )
    expect(wrapper.text()).toContain('共 2 项（仅本人处理项）')
    wrapper.unmount()
  })
})

describe('处理命令（MAINTAIN/CORRECT）', () => {
  it('提交维持：确认后按行坐标发送命令，expectedVersion=行 itemVersion', async () => {
    const wrapper = await mountView()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent(HandleItemDialog)
    expect(dialog.props('open')).toBe(true)
    expect(dialog.props('row')).toMatchObject({ itemId: 11, objectionId: 3 })
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('维持结论：评分无误')
    await findButton(wrapper, '提交维持')?.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      expect.stringContaining('将维持原评分'),
      '维持原评分',
      expect.objectContaining({ type: 'warning' })
    )
    expect(perfApi.handleMyObjectionItem).toHaveBeenCalledTimes(1)
    expect(perfApi.handleMyObjectionItem).toHaveBeenCalledWith(
      3,
      77,
      { periodType: 'MONTHLY', periodKey: '2026-09' },
      'MAINTAIN',
      '维持结论：评分无误',
      null,
      4,
      'KEY-FIXED'
    )
    wrapper.unmount()
  })

  it('处理说明空白：阻断提交并报错，不发请求', async () => {
    const wrapper = await mountView()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    await findButton(wrapper, '提交维持')?.trigger('click')
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('请填写处理说明后再提交')
    expect(perfApi.handleMyObjectionItem).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('提交更正：携带归一化 correction；服务端差异表原样渲染', async () => {
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockResolvedValue({
      itemId: 11,
      state: 'CORRECTED',
      waitingForOtherItems: false,
      finalConclusion: { objectionState: 'OBJECTION_CORRECTED' },
      correction: {
        previous: { kpiScore: 90, bonus: 0, deduction: 0, totalScore: 90, scoreVersionNo: 1 },
        corrected: { kpiScore: 95, bonus: 2, deduction: 1, totalScore: 96, scoreVersionNo: 2 }
      }
    })
    const wrapper = await mountView()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    const correctRadio = wrapper
      .findAll('.el-radio')
      .find((item) => item.text().includes('更正本人评分'))
    await correctRadio?.trigger('click')
    await flushPromises()
    const kpiKey = wrapper.find('.kpi-key input')
    await kpiKey.setValue('kpi.a')
    const kpiScore = wrapper.find('.kpi-score input')
    await kpiScore.setValue('95')
    await kpiScore.trigger('blur')
    expect(wrapper.text()).toContain('添加 KPI')
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('更正本人 KPI')
    await findButton(wrapper, '提交更正')?.trigger('click')
    await flushPromises()
    expect(perfApi.handleMyObjectionItem).toHaveBeenCalledWith(
      3,
      77,
      { periodType: 'MONTHLY', periodKey: '2026-09' },
      'CORRECT',
      '更正本人 KPI',
      { kpiItems: [{ key: 'kpi.a', score: 95 }], bonus: 0, deduction: 0, remark: null },
      4,
      'KEY-FIXED'
    )
    await flushPromises()
    expect(wrapper.text()).toContain('更正前后差异')
    expect(wrapper.text()).toContain('包含更正：统一重算，新结果版本已回原发布组待发布')
    wrapper.unmount()
  })

  it('更正 KPI 键为空：本地校验阻断、不发请求', async () => {
    const wrapper = await mountView()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    const correctRadio = wrapper
      .findAll('.el-radio')
      .find((item) => item.text().includes('更正本人评分'))
    await correctRadio?.trigger('click')
    await flushPromises()
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('更正本人 KPI')
    await findButton(wrapper, '提交更正')?.trigger('click')
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('更正的 KPI 评分必须填写 KPI 键')
    expect(perfApi.handleMyObjectionItem).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('unknown 传输失败：保留命令横幅出现，按原请求重试复用同键同内容', async () => {
    vi.spyOn(perfApi, 'handleMyObjectionItem')
      .mockRejectedValueOnce(new Error('网络中断'))
      .mockResolvedValueOnce({ itemId: 11, state: 'MAINTAINED', waitingForOtherItems: false })
    const wrapper = await mountView()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('维持结论')
    await findButton(wrapper, '提交维持')?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('异议处理请求结果未知（异议 3，动作 维持）')
    expect(wrapper.text()).toContain('重试不会重复提交')
    expect(findButton(wrapper, '按原请求重试')).toBeTruthy()
    await findButton(wrapper, '按原请求重试')?.trigger('click')
    await flushPromises()
    const calls = vi.mocked(perfApi.handleMyObjectionItem).mock.calls
    expect(calls).toHaveLength(2)
    expect(calls[0][7]).toBe('KEY-FIXED')
    expect(calls[1][7]).toBe('KEY-FIXED')
    expect(calls[1]).toEqual(calls[0])
    wrapper.unmount()
  })

  it('保留命令存活：打开处理对话框被前置拦截；放弃命令清横幅', async () => {
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValueOnce(new Error('网络中断'))
    const wrapper = await mountView()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('维持结论')
    await findButton(wrapper, '提交维持')?.trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(HandleItemDialog).props('open')).toBe(false)
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(HandleItemDialog).props('open')).toBe(false)
    await findButton(wrapper, '放弃该命令')?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('异议处理请求结果未知')
    wrapper.unmount()
  })

  it('P1-3 防回归：提交更正遇后端确定性校验错误关闭后，重开同一处理项保留已填草稿，点取消则清空', async () => {
    const validationErr = Object.assign(new Error('KPI 键未完全覆盖'), {
      code: -1,
      raw: {
        code: -1,
        message: 'KPI 键未完全覆盖',
        data: { reasonCode: 'PERF_KPI_KEY_MISMATCH', details: [] }
      }
    })
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValueOnce(validationErr)
    const wrapper = await mountView()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    const correctRadio = wrapper
      .findAll('.el-radio')
      .find((item) => item.text().includes('更正本人评分'))
    await correctRadio?.trigger('click')
    await flushPromises()
    await wrapper.find('.kpi-key input').setValue('kpi.1')
    await wrapper.findAll('textarea')[0]?.setValue('更正说明草稿')
    await findButton(wrapper, '提交更正')?.trigger('click')
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('KPI 键未完全覆盖')
    expect(wrapper.findComponent(HandleItemDialog).props('open')).toBe(false)

    // 重新点击同一行的「处理」，草稿保留
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    expect((wrapper.find('.kpi-key input').element as HTMLInputElement).value).toBe('kpi.1')
    expect((wrapper.findAll('textarea')[0]?.element as HTMLTextAreaElement).value).toBe(
      '更正说明草稿'
    )

    // 点击「取消」后再次打开则重置为空
    await findButton(wrapper, '取消')?.trigger('click')
    await flushPromises()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    expect((wrapper.findAll('textarea')[0]?.element as HTMLTextAreaElement).value).toBe('')
    wrapper.unmount()
  })
})

describe('补录线下处理说明', () => {
  it('锁定且未写过说明的行可补录：确认后发送一次性说明命令', async () => {
    vi.spyOn(perfApi, 'getMyHandlingItems').mockResolvedValue(itemsPayload([lateRow()]))
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('逾期未处理：仅登记线下处理，不可更正锁定结果')
    await findButton(wrapper, '补录线下处理说明')?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('仅登记线下处理，不可更正锁定结果')
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('线下已沟通处理')
    await findButton(wrapper, '登记说明')?.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      expect.stringContaining('仅登记线下处理说明'),
      '补录线下处理说明',
      expect.objectContaining({ type: 'warning' })
    )
    expect(perfApi.appendMyLateResolutionNote).toHaveBeenCalledWith(
      3,
      { periodType: 'MONTHLY', periodKey: '2026-09' },
      12,
      '线下已沟通处理',
      7,
      'KEY-FIXED'
    )
    expect(wrapper.text()).toContain('线下处理说明已登记（不可变更）')
    wrapper.unmount()
  })

  it('已写过说明的行补录入口关闭（说明一次性）', async () => {
    vi.spyOn(perfApi, 'getMyHandlingItems').mockResolvedValue(
      itemsPayload([lateRow({ resolutionNoteWritten: true })])
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('逾期未处理：已补录线下处理说明（不可变更）')
    expect(findButton(wrapper, '补录线下处理说明')).toBeUndefined()
    expect(perfApi.appendMyLateResolutionNote).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('操作列与保留命令的按钮可用性', () => {
  it('写提交在途：周期下拉/刷新/处理按钮全部禁用', async () => {
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockImplementation(
      () => new Promise<never>(() => {})
    )
    const wrapper = await mountView()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('维持结论')
    await findButton(wrapper, '提交维持')?.trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(ElSelect).props('disabled')).toBe(true)
    expect(findButton(wrapper, '刷新')?.attributes('disabled')).toBeDefined()
    expect(findButton(wrapper, '处理')?.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('保留命令存活时行内写按钮禁用', async () => {
    vi.spyOn(perfApi, 'getMyHandlingItems').mockResolvedValue(
      itemsPayload([pendingRow(), lateRow()])
    )
    vi.spyOn(perfApi, 'handleMyObjectionItem').mockRejectedValueOnce(new Error('网络中断'))
    const wrapper = await mountView()
    await findButton(wrapper, '处理')?.trigger('click')
    await flushPromises()
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('维持结论')
    await findButton(wrapper, '提交维持')?.trigger('click')
    await flushPromises()
    expect(findButton(wrapper, '处理')?.attributes('disabled')).toBeDefined()
    expect(findButton(wrapper, '补录线下处理说明')?.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})
