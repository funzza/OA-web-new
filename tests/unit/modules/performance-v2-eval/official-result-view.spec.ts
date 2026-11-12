/**
 * T-0039 部门正式结果 —— 视图编排单测
 * 视图以整模块工厂 mock（@/api/performance-v2-eval）+ memory router +
 * ElementPlus + Pinia 挂载，不依赖后端（D19）。覆盖：
 * - 权限门（perf:final:read / perf:final:correct 仅 created 同步一次）
 * - HISTORY 周期发现语义（entryClass=HISTORY、serverDefault 初始选择）与
 *   共享适配器解析异常时的页面级兜底 error 态（复核修正项）
 * - 列表聚合渲染、未知状态静默回退 EFFECTIVE、权限拒绝文案覆盖
 * - 打开条目默认值与等级选项（draft GET）及权限覆盖文案、真实抽屉动作行
 * - 预览命令体与授权引用、输入变更弃预览权、过期预览静默弃权
 * - 执行命令（expectedVersion/previewAuthority.ref/幂等键）、未知结果冻结同键重放
 * - 版本陈旧族恢复（reviewRequired + 刷新列表并重开抽屉）
 *
 * 失败分支全部以真实 @/core/http 的 rejection 形状驱动（复核修正项）：
 * 业务失败为 BusinessError{code, message, raw=Result}（instance.ts:164-167），
 * 传输失败为 BusinessError{code, message, raw=axios错误}（instance.ts:205-211）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { createPinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { configurePermissionAccessor } from '@/core/permission'
import * as officialApi from '@/api/performance-v2-eval'
import type { OfficialResultPage } from '@/modules/performance-v2-eval/composables/useOfficialResultPage'
import OfficialResultView from '@/modules/performance-v2-eval/views/OfficialResultView.vue'

/**
 * jsdom 无 matchMedia，且 @wangeditor（经 performance-shared →
 * flow/dynamic-form 引入）内置的 ssr-window extend 会把缺失的 matchMedia
 * 补成返回空对象的替身，EP el-drawer 的 useMediaQuery 消费该替身即崩
 * （复核修正项，归因见 official-result-overlay.spec.ts 头注）。此处补最小
 * 可用 stub，使真实抽屉/确认框可在 jsdom 中完整挂载与断言（集成测试恢复）。
 */
window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false
})) as typeof window.matchMedia

/** 业务失败 rejection：真实 core 形状 BusinessError{code,message,raw=Result} */
function businessReject(message: string, reasonCode: string): unknown {
  return {
    code: -1,
    message: message,
    name: 'BusinessError',
    raw: { code: -1, message: message, data: { reasonCode: reasonCode, details: [] } }
  }
}

/** 传输失败 rejection：真实 core 形状 BusinessError{code,message,raw=axios错误} */
function transportReject(rawMessage: string): unknown {
  return {
    code: -1,
    message: 'Network Error',
    name: 'BusinessError',
    raw: new Error(rawMessage)
  }
}

/**
 * api 模块整模块工厂 mock：视图编排用例全部经 mock 驱动（D19），不依赖后端。
 * 用工厂而非 vi.spyOn——编排 composable 对桶导出的解构绑定在跨重放调用间
 * 曾出现 spy 记录缺失，工厂 mock 对所有消费者确定生效。
 */
vi.mock('@/api/performance-v2-eval', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/performance-v2-eval')>()
  return {
    ...actual,
    discoverPeriods: vi.fn(),
    getAllOfficialResults: vi.fn(),
    getOfficialDraftReference: vi.fn(),
    previewCorrection: vi.fn(),
    executeCorrection: vi.fn(),
    generateIdempotencyKey: vi.fn(() => 'key-0001')
  }
})

/**
 * 本地最小路由表：不导入模块 routes.ts（其中兄弟页面的懒加载 import 在视图
 * 未齐时会因 vite 静态解析失败，见 routes.spec.ts 头注）；本页 useRoute 仅
 * 消费 path/query，memory router 注册本页路径即可。
 */
const OFFICIAL_TEST_ROUTES = [
  {
    path: '/performance/department/official',
    name: 'PerfV2OfficialResult',
    component: OfficialResultView
  }
]

/** 当前测试账号权限集合（权限仅页面 created 同步一次，重挂载生效） */
let permissions: string[] = ['perf:final:read', 'perf:final:correct']

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }
const DISCOVERY_RESULT = {
  code: 0,
  data: {
    items: [
      { periodType: 'MONTHLY', periodKey: '2026-09' },
      { periodType: 'MONTHLY', periodKey: '2026-10' }
    ],
    serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' }
  }
}
const LIST_RESULT = {
  items: [
    {
      orgId: 101,
      orgName: '工程一部',
      levelCode: 'B',
      levelName: '良好',
      rawCoefficient: '1.0',
      category: '施工',
      streakCount: 3,
      comment: '稳健',
      status: '',
      deptResultVersion: 7,
      versionNo: 2,
      mutualEvidence: { submittedCards: [], missingSources: [] }
    },
    {
      orgId: 102,
      orgName: '工程二部',
      levelCode: 'A',
      levelName: '优秀',
      rawCoefficient: '1.2',
      category: '施工',
      streakCount: null,
      comment: '',
      status: 'EFFECTIVE',
      deptResultVersion: 9,
      versionNo: null,
      mutualEvidence: { submittedCards: [], missingSources: [] }
    }
  ],
  total: 2,
  page: 1,
  pageSize: 2,
  hasNext: false
}
const DRAFT_RESULT = {
  gradeOptions: [
    { code: 'A', name: '优秀', coefficient: '1.2' },
    { code: 'B', name: '良好', coefficient: '1.0' }
  ]
}
const PREVIEW_RESULT = {
  executable: true,
  reasonCode: null,
  sourceVersions: {
    deptPeriodVersion: 42,
    sourceResultVersion: 7,
    streakVersion: 3,
    affectedEmployeeResultVersions: []
  },
  affectedSet: { affectedCount: 5 },
  publicationGroups: [],
  confirmations: [],
  hardLockConflictSummary: { lockedCount: 0, anyLocked: false },
  previewAuthority: { ref: 'auth-ref-1' },
  safePostStateSummary: { nextDeptResultVersion: 8, streakAfter: null }
}

let router: Router
let wrapper: VueWrapper | null = null

/**
 * 真实弹层完整挂载（复核修正项）：jsdom 的 matchMedia 已在本文件顶部补
 * stub，EP el-drawer/el-dialog 不再因 mediaQuery 替身崩溃，视图与真实弹层
 * 的集成（含动作行渲染）直接在本文件断言；teleport 到 body 的内容经
 * document 查询断言。
 */
function mountView(): { wrapper: VueWrapper; page: OfficialResultPage } {
  const mounted = mount(OfficialResultView, {
    global: { plugins: [ElementPlus, createPinia(), router] },
    attachTo: document.body
  })
  return { wrapper: mounted, page: (mounted.vm as { page: OfficialResultPage }).page }
}

async function mountReady(): Promise<{ wrapper: VueWrapper; page: OfficialResultPage }> {
  router = createRouter({ history: createMemoryHistory(), routes: OFFICIAL_TEST_ROUTES })
  await router.push('/performance/department/official')
  await router.isReady()
  const view = mountView()
  wrapper = view.wrapper
  await flushPromises()
  return view
}

function findButton(text: string): HTMLButtonElement | null {
  const buttons = wrapper ? wrapper.findAll('button') : []
  const found = buttons.find((item) => item.text().trim() === text)
  return found ? (found.element as HTMLButtonElement) : null
}

beforeEach(() => {
  // resetAllMocks：清空调用记录并移除上一用例的 Once 队列与实现，防跨用例泄漏
  vi.resetAllMocks()
  document.body.innerHTML = ''
  permissions = ['perf:final:read', 'perf:final:correct']
  configurePermissionAccessor({
    getPermissions: () => permissions,
    getMenuList: () => []
  })
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'info').mockImplementation(() => ({}) as never)
  vi.mocked(officialApi.discoverPeriods).mockResolvedValue(DISCOVERY_RESULT as never)
  vi.mocked(officialApi.getAllOfficialResults).mockResolvedValue(LIST_RESULT as never)
  vi.mocked(officialApi.getOfficialDraftReference).mockResolvedValue(DRAFT_RESULT as never)
  vi.mocked(officialApi.generateIdempotencyKey).mockReturnValue('key-0001')
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('权限门与周期发现', () => {
  it('无 perf:final:read：整页无访问权限 + 返回按钮，不发起周期发现', async () => {
    permissions = []
    const { page } = await mountReady()
    expect(page.canRead).toBe(false)
    expect(officialApi.discoverPeriods).not.toHaveBeenCalled()
    expect(wrapper!.text()).toContain('无访问权限')
    expect(findButton('返回')).not.toBeNull()
  })

  it('有读权限：discover 携带 entryClass=HISTORY，初始选中 serverDefault 并加载列表', async () => {
    const { page } = await mountReady()
    expect(officialApi.discoverPeriods).toHaveBeenCalledWith({ entryClass: 'HISTORY' })
    expect(page.hasValidPeriod).toBe(true)
    expect(page.selectedPeriod).toEqual(PERIOD)
    expect(officialApi.getAllOfficialResults).toHaveBeenCalledWith(PERIOD)
    expect(wrapper!.text()).toContain('共 2 个部门')
    expect(wrapper!.text()).toContain('工程一部')
    expect(page.officials[0].status).toBe('')
  })

  it('周期发现失败：错误 alert + 重试按钮；重试成功后恢复', async () => {
    vi.mocked(officialApi.discoverPeriods).mockRejectedValueOnce(
      new Error('周期发现失败，请稍后重试')
    )
    const { page } = await mountReady()
    expect(page.periodDiscovery.error).toBe('周期发现失败，请稍后重试')
    expect(wrapper!.text()).toContain('周期发现失败，请稍后重试')
    vi.mocked(officialApi.discoverPeriods).mockResolvedValue(DISCOVERY_RESULT as never)
    page.retryDiscovery()
    await flushPromises()
    expect(page.periodDiscovery.error).toBeNull()
    expect(officialApi.getAllOfficialResults).toHaveBeenCalled()
  })

  it('周期发现响应解析异常：页面级兜底落 error 态并出现重试（复核修正项）', async () => {
    // T-0035 共享适配器成功处理器内的解析异常（HISTORY 严格校验：serverDefault
    // 不在 items 内）不进入其失败处理器，页面须兜底对齐旧 mixin catch 行为
    vi.mocked(officialApi.discoverPeriods).mockResolvedValue({
      code: 0,
      data: {
        items: [{ periodType: 'MONTHLY', periodKey: '2026-09' }],
        serverDefault: { periodType: 'MONTHLY', periodKey: '2099-12' }
      }
    } as never)
    const { page, wrapper: w } = await mountReady()
    expect(page.periodDiscovery.loading).toBe(false)
    expect(page.periodDiscovery.discovered).toBe(true)
    expect(page.periodDiscovery.error).toContain('默认考核周期不在当前可读周期中')
    expect(page.hasValidPeriod).toBe(false)
    expect(w!.text()).toContain('默认考核周期不在当前可读周期中')
    expect(findButton('重试')).not.toBeNull()
    // 兜底后重试成功可恢复
    vi.mocked(officialApi.discoverPeriods).mockResolvedValue(DISCOVERY_RESULT as never)
    page.retryDiscovery()
    await flushPromises()
    expect(page.periodDiscovery.error).toBeNull()
    expect(page.hasValidPeriod).toBe(true)
  })

  it('列表读取被拒（PERF_FORBIDDEN）：文案覆盖为固定中文', async () => {
    vi.mocked(officialApi.getAllOfficialResults).mockRejectedValueOnce(
      businessReject('backend raw', 'PERF_FORBIDDEN')
    )
    const { page, wrapper: w } = await mountReady()
    expect(page.officialsError).toBe('无权限访问当前周期正式部门结果')
    expect(w!.text()).toContain('无权限访问当前周期正式部门结果')
    expect(w!.text()).not.toContain('backend raw')
  })

  it('切换周期：handlePeriodSelectChange 拆分 | 拼接值并按新周期重拉列表', async () => {
    const { page } = await mountReady()
    page.handlePeriodSelectChange('MONTHLY|2026-10')
    await flushPromises()
    expect(officialApi.getAllOfficialResults).toHaveBeenLastCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-10'
    })
    expect(page.selectedPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
  })

  it('无正式结果空态文案（诚实空态而非错误）', async () => {
    vi.mocked(officialApi.getAllOfficialResults).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 0,
      hasNext: false
    } as never)
    await mountReady()
    expect(wrapper!.text()).toContain('当前周期没有已生效的正式部门结果')
    expect(wrapper!.text()).toContain('本页只列出当期已经生效的正式结果')
  })
})

describe('打开条目与等级选项', () => {
  async function openItem() {
    const view = await mountReady()
    await view.page.openOfficialItem(view.page.officials[0])
    await flushPromises()
    return view
  }

  it('打开条目：draft GET 引用、抽屉标题、默认值填充、状态回退 EFFECTIVE、动作行集成', async () => {
    const { page, wrapper: w } = await openItem()
    expect(officialApi.getOfficialDraftReference).toHaveBeenCalledWith(101, PERIOD)
    expect(page.drawerVisible).toBe(true)
    expect(page.drawerTitle).toBe('部门正式结果 - 工程一部')
    expect(page.formLevelCode).toBe('B')
    expect(page.formComment).toBe('稳健')
    expect(page.formReason).toBe('')
    expect(page.gradeOptions.map((opt) => opt.code)).toEqual(['A', 'B'])
    expect(page.drawerLoading).toBe(false)
    // 主区表格状态列对未知状态回退 EFFECTIVE
    expect(w!.text()).toContain('EFFECTIVE')
    expect(page.openItem?.mutualEvidence).toEqual({ submittedCards: [], missingSources: [] })
    // 真实抽屉集成（matchMedia stub 后不再 stub 弹层）：动作行留在默认 body
    const footer = document.querySelector('.drawer-footer')
    expect(footer).not.toBeNull()
    const footerTexts = Array.from(footer!.querySelectorAll('button')).map((b) =>
      (b.textContent || '').trim()
    )
    expect(footerTexts).toContain('关闭')
    // 未达预览/执行条件时无预览/执行按钮
    expect(footerTexts).not.toContain('预览更正')
    expect(footerTexts).not.toContain('确认执行')
    // 抽屉内容卡（teleport 到 body）真实渲染
    expect(document.body.textContent || '').toContain('互评依据参考')
    expect(document.body.textContent || '').toContain('当前正式结果')
  })

  it('draft 读取被拒（PERF_DATA_SCOPE_DENIED）：等级选项错误文案覆盖，条目仍可查看', async () => {
    vi.mocked(officialApi.getOfficialDraftReference).mockRejectedValueOnce(
      businessReject('backend raw', 'PERF_DATA_SCOPE_DENIED')
    )
    const { page } = await mountReady()
    await page.openOfficialItem(page.officials[0])
    await flushPromises()
    expect(page.gradeOptionsError).toBe('无权限读取该部门等级选项')
    expect(page.drawerLoading).toBe(false)
    expect(page.openItem).not.toBeNull()
  })

  it('无 perf:final:correct：canPreviewButton/canExecuteButton 恒 false', async () => {
    permissions = ['perf:final:read']
    const { page } = await openItem()
    page.setFormLevelCode('A')
    page.setFormComment('评语')
    page.setFormReason('原因')
    expect(page.canCorrect).toBe(false)
    expect(page.canPreviewButton).toBe(false)
    expect(page.canExecuteButton).toBe(false)
  })
})

describe('预览命令与授权生命周期', () => {
  async function openReadyToPreview() {
    const view = await mountReady()
    const page = view.page
    await page.openOfficialItem(page.officials[0])
    await flushPromises()
    page.setFormLevelCode('A')
    page.setFormComment('新评语')
    page.setFormReason('更正原因')
    return view
  }

  it('预览命令体恰为 {commandDraft}，落地点亮执行按钮（路径版本一致性）', async () => {
    vi.mocked(officialApi.previewCorrection).mockResolvedValue(PREVIEW_RESULT as never)
    const { page } = await openReadyToPreview()
    expect(page.canPreviewButton).toBe(true)
    await page.previewAction()
    await flushPromises()
    expect(officialApi.previewCorrection).toHaveBeenCalledWith(101, 7, {
      commandDraft: {
        period: PERIOD,
        newLevelCode: 'A',
        newComment: '新评语',
        reason: '更正原因'
      }
    })
    expect(page.preview?.executable).toBe(true)
    expect(page.preview?.previewAuthority.ref).toBe('auth-ref-1')
    expect(page.canExecuteButton).toBe(true)
  })

  it('输入齐备前无预览按钮；输入变更即弃预览授权', async () => {
    vi.mocked(officialApi.previewCorrection).mockResolvedValue(PREVIEW_RESULT as never)
    const { page } = await openReadyToPreview()
    await page.previewAction()
    await flushPromises()
    const seqBefore = page.previewSeq
    page.setFormComment('改了评语')
    expect(page.preview).toBeNull()
    expect(page.previewRequest).toBeNull()
    expect(page.previewSeq).toBe(seqBefore + 1)
    expect(page.canExecuteButton).toBe(false)
  })

  it('在途预览响应遇输入变化：seq 守卫静默弃权（不落地不弹错）', async () => {
    let resolvePreview: (value: unknown) => void = () => {}
    vi.mocked(officialApi.previewCorrection).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePreview = resolve
        }) as never
    )
    const { page } = await openReadyToPreview()
    const pending = page.previewAction()
    page.setFormReason('临时改动')
    resolvePreview(PREVIEW_RESULT)
    await flushPromises()
    await pending
    expect(page.preview).toBeNull()
    expect(page.previewing).toBe(false)
    expect(ElMessage.warning).not.toHaveBeenCalled()
    expect(page.canExecuteButton).toBe(false)
  })

  it('预览不可执行：仍落地展示但 warning 且执行按钮不点亮', async () => {
    vi.mocked(officialApi.previewCorrection).mockResolvedValue({
      ...PREVIEW_RESULT,
      executable: false,
      reasonCode: 'PERF_PUBLICATION_PAUSED'
    } as never)
    const { page } = await openReadyToPreview()
    await page.previewAction()
    await flushPromises()
    expect(page.preview?.executable).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('预览不可执行，不能提交更正')
    expect(page.canExecuteButton).toBe(false)
  })

  it('预览返回版本陈旧族：弃权 + reviewRequired + 刷新列表并重开抽屉', async () => {
    vi.mocked(officialApi.previewCorrection).mockRejectedValueOnce(
      businessReject('预览已过期', 'PERF_PREVIEW_EXPIRED')
    )
    const { page } = await openReadyToPreview()
    const listCalls = (officialApi.getAllOfficialResults as ReturnType<typeof vi.fn>).mock.calls
      .length
    const draftCalls = (officialApi.getOfficialDraftReference as ReturnType<typeof vi.fn>).mock
      .calls.length
    await page.previewAction()
    await flushPromises()
    expect(page.unknownCommand).toBeNull()
    expect(page.reviewRequired).toBe(true)
    expect(ElMessage.warning).toHaveBeenCalledWith('预览已过期')
    expect((officialApi.getAllOfficialResults as ReturnType<typeof vi.fn>).mock.calls.length).toBe(
      listCalls + 1
    )
    expect(
      (officialApi.getOfficialDraftReference as ReturnType<typeof vi.fn>).mock.calls.length
    ).toBe(draftCalls + 1)
    expect(page.preview).toBeNull()
  })

  it('reviewRequired 告警：刷新中禁确认；完成后「我已重新核对」恢复', async () => {
    vi.mocked(officialApi.previewCorrection).mockRejectedValueOnce(
      businessReject('stale', 'PERF_STALE_VERSION')
    )
    const { page, wrapper: w } = await openReadyToPreview()
    await page.previewAction()
    await flushPromises()
    expect(page.reviewRequired).toBe(true)
    expect(page.reviewConfirmEnabled).toBe(true)
    expect(w!.text()).toContain('正式结果已被更新，请重新预览后再更正')
    page.acknowledgeReview()
    expect(page.reviewRequired).toBe(false)
    expect(ElMessage.info).toHaveBeenCalledWith('核对完成，请重新预览后再执行更正')
  })
})

describe('执行命令、未知结果冻结与重放', () => {
  async function openReadyToExecute() {
    const view = await mountReady()
    const page = view.page
    await page.openOfficialItem(page.officials[0])
    await flushPromises()
    page.setFormLevelCode('A')
    page.setFormComment('新评语')
    page.setFormReason('更正原因')
    vi.mocked(officialApi.previewCorrection).mockResolvedValue(PREVIEW_RESULT as never)
    await page.previewAction()
    await flushPromises()
    return view
  }

  it('执行命令：expectedVersion=42、previewAuthority.ref、全新幂等键；成功后刷新并重开', async () => {
    vi.mocked(officialApi.executeCorrection).mockResolvedValue({} as never)
    const { page } = await openReadyToExecute()
    expect(page.canExecuteButton).toBe(true)
    page.openExecuteModalAction()
    expect(page.executeModal.visible).toBe(true)
    page.setExecuteConfirmed(true)
    const listCalls = (officialApi.getAllOfficialResults as ReturnType<typeof vi.fn>).mock.calls
      .length
    await page.confirmExecuteAction()
    await flushPromises()
    expect(officialApi.executeCorrection).toHaveBeenCalledTimes(1)
    const [orgId, version, body, key] = (officialApi.executeCorrection as ReturnType<typeof vi.fn>)
      .mock.calls[0] as [number, number, Record<string, unknown>, string]
    expect(orgId).toBe(101)
    expect(version).toBe(7)
    expect(body).toEqual({
      period: PERIOD,
      newLevelCode: 'A',
      newComment: '新评语',
      reason: '更正原因',
      expectedVersion: 42,
      previewAuthority: { ref: 'auth-ref-1' }
    })
    expect(key).toBe('key-0001')
    expect(page.executeModal.visible).toBe(false)
    expect(page.unknownCommand).toBeNull()
    expect(ElMessage.success).toHaveBeenCalledWith('部门正式结果更正已生效')
    expect((officialApi.getAllOfficialResults as ReturnType<typeof vi.fn>).mock.calls.length).toBe(
      listCalls + 1
    )
    expect(page.preview).toBeNull()
  })

  it('传输层未知结果：冻结命令快照，重试复用同一 body + 同一 key', async () => {
    vi.mocked(officialApi.executeCorrection).mockRejectedValueOnce(transportReject('network down'))
    const { page } = await openReadyToExecute()
    page.openExecuteModalAction()
    page.setExecuteConfirmed(true)
    await page.confirmExecuteAction()
    await flushPromises()
    const frozen = page.unknownCommand
    expect(frozen).not.toBeNull()
    expect(frozen!.action).toBe('execute')
    expect(frozen!.method).toBe('POST')
    expect(frozen!.path).toBe('/departments/101/final-results/7/correction')
    expect(frozen!.orgId).toBe(101)
    expect(frozen!.resultVersionId).toBe(7)
    expect(frozen!.body.expectedVersion).toBe(42)
    expect(frozen!.key).toBe('key-0001')
    // 旧样保真：冻结告警在执行确认框打开期间不显示（旧 OR.vue:60），关闭后显示
    expect(page.executeModal.visible).toBe(true)
    expect(wrapper!.text()).not.toContain('上次更正结果未知，已冻结')
    page.setExecuteModalVisible(false)
    await flushPromises()
    expect(wrapper!.text()).toContain('上次更正结果未知，已冻结')

    // 冻结期间拒绝切换周期
    page.handlePeriodSelectChange('MONTHLY|2026-10')
    await flushPromises()
    expect(page.selectedPeriod).toEqual(PERIOD)

    // 同键重放成功后解除冻结
    vi.mocked(officialApi.executeCorrection).mockResolvedValueOnce({} as never)
    await page.retryUnknownCommand()
    await flushPromises()
    expect(officialApi.executeCorrection).toHaveBeenCalledTimes(2)
    const [, , , retryKey] = (officialApi.executeCorrection as ReturnType<typeof vi.fn>).mock
      .calls[1] as [number, number, Record<string, unknown>, string]
    expect(retryKey).toBe('key-0001')
    expect(page.unknownCommand).toBeNull()
    expect(page.executeModal.visible).toBe(false)
  })

  it('执行返回版本陈旧族：清冻结与确认框、弃预览权、reviewRequired + 刷新重开', async () => {
    vi.mocked(officialApi.executeCorrection).mockRejectedValueOnce(
      businessReject('结果已被他人更正', 'PERF_CONCURRENT_UPDATE')
    )
    const { page } = await openReadyToExecute()
    page.openExecuteModalAction()
    page.setExecuteConfirmed(true)
    await page.confirmExecuteAction()
    await flushPromises()
    expect(page.unknownCommand).toBeNull()
    expect(page.executeModal.visible).toBe(false)
    expect(page.reviewRequired).toBe(true)
    expect(page.preview).toBeNull()
    expect(ElMessage.warning).toHaveBeenCalledWith('结果已被他人更正')
    expect(officialApi.getOfficialDraftReference).toHaveBeenCalledTimes(2)
  })

  it('执行返回普通业务失败：仅提示错误，不进入冻结与 review 流程', async () => {
    vi.mocked(officialApi.executeCorrection).mockRejectedValueOnce(
      businessReject('后端拒绝', 'PERF_PERIOD_FROZEN')
    )
    const { page } = await openReadyToExecute()
    page.openExecuteModalAction()
    page.setExecuteConfirmed(true)
    await page.confirmExecuteAction()
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('后端拒绝')
    expect(page.unknownCommand).toBeNull()
    expect(page.reviewRequired).toBe(false)
    expect(page.preview).not.toBeNull()
  })
})
