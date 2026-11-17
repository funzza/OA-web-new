/**
 * T-0039 个人考核结果视图集成单测
 *
 * 视图用 vi.spyOn 整模块 spy + memory router + ElementPlus + Pinia 范式
 * （参照 tests/unit/modules/project-contract/projectContractViews.spec.ts）：
 * - 页面权限三码判定与无权限空态；
 * - HISTORY 发现（entryClass=HISTORY、serverDefault 优先、路由 query 还原）；
 * - EMPTY/UNPUBLISHED/PUBLISHED 三视图渲染与操作显隐/封锁说明；
 * - 确认点击链与命令坐标；本人异议进度自动加载；
 * - 写在途 veto 周期切换与切换成功重置（经 usePersonalResult 挂载台）。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as perfApi from '@/api/performance-v2-eval'
import { configurePermissionAccessor } from '@/core/permission'
import PersonalResultView from '@/modules/performance-v2-eval/views/PersonalResultView.vue'
import { usePersonalResult } from '@/modules/performance-v2-eval/composables/usePersonalResult'

type PersonalResultPage = ReturnType<typeof usePersonalResult>

/**
 * 本地最小路由表（不引 routes.ts：其中兄弟页面视图尚由并行任务交付，
 * 懒加载 import 会在收集期解析失败）。本页路由形状以 routes.ts 冻结记录
 * 为准：path /performance/my/result、name PerfV2PersonalResult、meta.title 考核结果。
 */
const personalResultTestRoutes = [
  {
    path: '/performance/my/result',
    name: 'PerfV2PersonalResult',
    component: PersonalResultView,
    meta: { title: '考核结果' }
  }
]

let router: Router
let permissions: string[]

/** 发现项：2026-09（serverDefault）、2026-10 */
const DISCOVER_DATA = {
  items: [
    { periodType: 'MONTHLY', periodKey: '2026-09', label: '2026-09' },
    { periodType: 'MONTHLY', periodKey: '2026-10' }
  ],
  serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' } as unknown
}

function publishedRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    resultId: 12,
    status: 'PUBLISHED_PENDING_CONFIRMATION',
    published: true,
    resultVersion: 99,
    resultRowVersion: 7,
    weightedRawScore: 88.5,
    personalGrade: 'A',
    evaluators: [
      { evaluatorId: 3, displayName: '李四' },
      { evaluatorId: 4, displayName: '王五' }
    ],
    confirmation: { confirmationId: 55, roundNo: 1, status: 'PUBLISHED_PENDING_CONFIRMATION' },
    actions: { canConfirm: true, canObject: true, deadline: '2026-11-05T18:00:00' },
    ...overrides
  }
}

function mockApis(
  options: {
    currentResult?: Record<string, unknown> | null
    discoverData?: Record<string, unknown>
  } = {}
) {
  const discoverSpy = vi.spyOn(perfApi, 'discoverPeriods').mockResolvedValue({
    code: 0,
    message: 'ok',
    data: (options.discoverData || DISCOVER_DATA) as never
  } as never)
  const getSpy = vi.spyOn(perfApi, 'getMyResult').mockResolvedValue({
    staffId: 7,
    period: { periodType: 'MONTHLY', periodKey: '2026-09' },
    currentResult: (options.currentResult === undefined
      ? publishedRow()
      : options.currentResult) as never
  } as never)
  return { discoverSpy, getSpy }
}

function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

async function mountView(path = '/performance/my/result'): Promise<VueWrapper> {
  router = createRouter({ history: createMemoryHistory(), routes: personalResultTestRoutes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(PersonalResultView, {
    global: { plugins: [ElementPlus, createPinia(), router] }
  })
  await flushPromises()
  return wrapper
}

/** usePersonalResult 挂载台：暴露 composable 全量返回面供编排断言 */
const PersonalResultHarness = defineComponent({
  name: 'PersonalResultHarness',
  setup(_props, { expose }) {
    const page = usePersonalResult()
    expose({ page })
    return () => h('div')
  }
})

async function mountHarness(path = '/performance/my/result'): Promise<PersonalResultPage> {
  router = createRouter({ history: createMemoryHistory(), routes: personalResultTestRoutes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(PersonalResultHarness, {
    global: { plugins: [ElementPlus, createPinia(), router] }
  })
  await flushPromises()
  return (wrapper.vm as unknown as { page: PersonalResultPage }).page
}

beforeEach(() => {
  // restore：上一用例的 spyOn 实现不得泄漏到下一用例
  vi.restoreAllMocks()
  permissions = ['perf:self:read', 'perf:self:confirm', 'perf:self:objection']
  configurePermissionAccessor({
    getPermissions: () => permissions,
    getMenuList: () => []
  })
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  vi.spyOn(perfApi, 'generateIdempotencyKey').mockReturnValue('view-key-1')
})

/** 本人异议进度成功应答（单用例按需 mock，避免对同一导出重复 spyOn） */
function mockObjectionsResolved(): void {
  vi.spyOn(perfApi, 'getMyObjections').mockResolvedValue({
    objections: {
      items: [
        {
          objectionId: 2,
          resultId: 12,
          status: 'OBJECTION_MAINTAINED',
          submittedAt: '2026-11-02T09:00:00',
          finalizedAt: '2026-11-03T09:00:00'
        }
      ]
    }
  } as never)
}

/** 评分详情 form-view 成功应答（单用例按需 mock） */
function mockFormViewResolved(): void {
  vi.spyOn(perfApi, 'getMyResultFormView').mockResolvedValue({
    period: { periodType: 'MONTHLY', periodKey: '2026-09' },
    published: true,
    templateSnapshot: {
      templateName: '绩效考核表',
      templateVersion: 3,
      document: JSON.stringify({
        formConfig: {
          modelName: 'formData',
          rulesName: 'rules',
          performanceTemplateSchema: 'KPI_ADJUSTMENT_V1'
        },
        widgetList: [
          {
            type: 'table',
            rows: [
              {
                cols: [
                  {
                    type: 'table-cell',
                    widgetList: [
                      {
                        id: 'w1',
                        type: 'textarea',
                        options: { name: 'self_total_score' }
                      }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      })
    },
    selfContent: {
      kpiItems: [{ key: 'self_kpi_1_score', score: 5, completion: '全部完成' }],
      bonus: 2,
      bonusReason: null,
      deduction: 1,
      deductionReason: null,
      remark: '整体完成良好'
    },
    selfScore: { kpiScore: 5, bonus: 2, deduction: 1, totalScore: 6 },
    evaluators: [
      {
        evaluatorId: 11,
        evaluatorName: '王考核',
        score: { kpiScore: 5, bonus: 2, deduction: 1, totalScore: 6 },
        content: {
          kpiItems: [],
          bonus: null,
          bonusReason: null,
          deduction: null,
          deductionReason: null,
          remark: null
        }
      }
    ]
  } as never)
}

describe('权限与页面门', () => {
  it('canRead=false：只渲染无权限视图，不发起周期发现', async () => {
    permissions = []
    const discoverSpy = vi.spyOn(perfApi, 'discoverPeriods')
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('无访问权限')
    expect(wrapper.text()).toContain('您没有查看个人考核结果的权限')
    expect(discoverSpy).not.toHaveBeenCalled()
    expect(findButton(wrapper, '返回')).toBeTruthy()
  })

  it('周期发现被拒（PERF_FORBIDDEN）→ 页面固定文案「无权限访问个人考核结果周期」', async () => {
    vi.spyOn(perfApi, 'discoverPeriods').mockRejectedValue({
      code: -1,
      message: 'backend',
      data: { reasonCode: 'PERF_FORBIDDEN' }
    } as never)
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('无权限访问个人考核结果周期')
  })
})

describe('HISTORY 发现与三视图', () => {
  it('discover 携带 entryClass=HISTORY；初始选择 serverDefault 并加载结果', async () => {
    const { discoverSpy, getSpy } = mockApis()
    await mountView()
    expect(discoverSpy).toHaveBeenCalledWith({ entryClass: 'HISTORY' })
    expect(getSpy).toHaveBeenCalledWith({ periodType: 'MONTHLY', periodKey: '2026-09' })
  })

  it('PUBLISHED 视图：总分两位小数、等级、状态标签、确认截止', async () => {
    mockApis()
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('88.50')
    expect(wrapper.text()).toContain('个人等级')
    expect(wrapper.text()).toContain('A')
    expect(wrapper.text()).toContain('已发布待确认')
    expect(wrapper.text()).toContain('确认截止：2026-11-05 18:00')
    // roundNo=1 不显示重确认提示
    expect(wrapper.find('[data-test="reconfirmation-round-hint"]').exists()).toBe(false)
  })

  it('重确认提示：双 PUBLISHED_PENDING_CONFIRMATION 且 roundNo>1 才显示', async () => {
    const wrapper = await mountWithRow(
      publishedRow({
        confirmation: { confirmationId: 55, roundNo: 2, status: 'PUBLISHED_PENDING_CONFIRMATION' }
      })
    )
    expect(wrapper.find('[data-test="reconfirmation-round-hint"]').exists()).toBe(true)
  })

  it('确认/异议按钮：权限码 && actions 双严格 true；缺权限显示封锁说明', async () => {
    mockApis()
    mockObjectionsResolved()
    const wrapper = await mountView()
    expect(findButton(wrapper, '确认结果')).toBeTruthy()
    expect(findButton(wrapper, '我有异议')).toBeTruthy()
    expect(wrapper.find('[data-test="confirm-window-blocked"]').exists()).toBe(false)

    permissions = ['perf:self:read']
    // 第二次挂载前清零调用计数，仅统计无权限挂载的表现
    vi.mocked(perfApi.getMyObjections).mockClear()
    const denied = await mountView()
    expect(findButton(denied, '确认结果')).toBeUndefined()
    expect(findButton(denied, '我有异议')).toBeUndefined()
    expect(denied.find('[data-test="confirm-window-blocked"]').text()).toBe(
      '您没有确认或提出异议的权限'
    )
    // 无权限时不自动拉取本人异议进度
    expect(perfApi.getMyObjections).not.toHaveBeenCalled()
  })

  it('后端双动作关闭：按 closedReason 映射封锁说明且不渲染按钮', async () => {
    mockApis({
      currentResult: publishedRow({
        actions: { canConfirm: false, canObject: false, closedReason: 'CONFIRMED', deadline: null }
      })
    })
    const wrapper = await mountView()
    expect(findButton(wrapper, '确认结果')).toBeUndefined()
    expect(wrapper.find('[data-test="confirm-window-blocked"]').text()).toBe('本期结果已确认')
  })

  it('UNPUBLISHED 视图：状态标签与提示语', async () => {
    mockApis({
      currentResult: { resultId: 12, status: 'PENDING_DEPARTMENT_RESULT', published: false }
    })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('待部门结果')
    expect(wrapper.text()).toContain('部门评定尚未完成，本期结果还未形成。')
    expect(wrapper.text()).toContain('结果待发布')
  })

  it('EMPTY 视图：INVALIDATED 渲染「当前周期暂无个人考核结果」', async () => {
    mockApis({
      currentResult: { resultId: 12, status: 'INVALIDATED', published: false }
    })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('当前周期暂无个人考核结果')
  })

  it('PERF_EMPLOYEE_ASSESSMENT_DISABLED 是业务空态而非错误态', async () => {
    mockApis()
    const getSpy = perfApi.getMyResult as ReturnType<typeof vi.fn>
    getSpy.mockRejectedValueOnce({
      code: -1,
      message: 'backend',
      data: { reasonCode: 'PERF_EMPLOYEE_ASSESSMENT_DISABLED' }
    } as never)
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('本期员工考核未开启，暂无考核结果')
    expect(wrapper.findAll('.el-alert--error')).toHaveLength(0)
  })
})

describe('确认链与本人异议进度', () => {
  it('点击确认 → 确认弹窗 → confirmMyResult(resultId, 周期, resultRowVersion, key) → 原周期刷新', async () => {
    const confirmSpy = vi.spyOn(perfApi, 'confirmMyResult').mockResolvedValue({} as never)
    const { getSpy } = mockApis()
    const wrapper = await mountView()
    await findButton(wrapper, '确认结果')!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '请确认您已查看本期个人考核结果。确认后本轮确认不可撤回，是否继续？',
      '确认考核结果',
      { type: 'warning', confirmButtonText: '确认已查看', cancelButtonText: '取消' }
    )
    expect(confirmSpy).toHaveBeenCalledWith(
      12,
      { periodType: 'MONTHLY', periodKey: '2026-09' },
      7,
      'view-key-1'
    )
    // 刷新显式携带命令捕获的原周期（共初始 1 次 + 成功后 1 次）
    expect(
      getSpy.mock.calls.filter((call) => (call[0] as { periodKey: string }).periodKey === '2026-09')
    ).toHaveLength(2)
    expect(ElMessage.success).toHaveBeenCalledWith('考核结果已确认')
  })

  it('published 且有异议权限时自动拉取进度表并渲染异议主状态词表', async () => {
    mockApis()
    mockObjectionsResolved()
    const wrapper = await mountView()
    expect(perfApi.getMyObjections).toHaveBeenCalledTimes(1)
    expect(perfApi.getMyObjections).toHaveBeenCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-09'
    })
    expect(wrapper.text()).toContain('本人异议进度')
    expect(wrapper.text()).toContain('全部维持')
    expect(wrapper.text()).toContain('2026-11-02 09:00')
  })

  it('进度加载失败：固定文案 + 重试按钮', async () => {
    mockApis()
    vi.spyOn(perfApi, 'getMyObjections').mockRejectedValue(new Error('network'))
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('异议进度加载失败，请重试')
    expect(findButton(wrapper, '重试')).toBeTruthy()
  })
})

describe('评分详情弹窗', () => {
  it('查看评分详情 → GET /results/me/form-view 且弹窗渲染只读内容并把 formData 灌入渲染器输入控件', async () => {
    mockApis()
    mockFormViewResolved()
    const wrapper = await mountView()
    await findButton(wrapper, '查看评分详情')!.trigger('click')
    await flushPromises()
    expect(perfApi.getMyResultFormView).toHaveBeenCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-09'
    })
    // 弹窗经 teleport 渲染（VTU 下内联呈现于 wrapper 内）
    expect(wrapper.text()).toContain('评分详情')
    expect(wrapper.text()).toContain('本人自评')
    expect(wrapper.text()).toContain('整体评语：整体完成良好')
    expect(wrapper.text()).toContain('考核人评分：王考核')
    // P0-1 防回归：验证自评与考核人两处 VFormJsonRenderer 挂载后均已接收 setFormData，真实输入控件内回填 '6.00'
    const inputValues = wrapper
      .findAll('input, textarea')
      .map((el) => (el.element as HTMLInputElement | HTMLTextAreaElement).value)
    expect(inputValues.filter((v) => v === '6.00')).toHaveLength(2)
  })
})

describe('周期切换与在途 veto（挂载台）', () => {
  it('写请求在途切换周期被 veto；放弃后切换成功并重置重载', async () => {
    mockApis()
    // 确认请求永不落地 → confirmSubmitting 保持 true；点击 Promise 不等待
    vi.spyOn(perfApi, 'confirmMyResult').mockReturnValue(new Promise(() => {}) as never)
    const page = await mountHarness()
    expect(page.selectedPeriod.periodKey).toBe('2026-09')

    void page.commands.handleConfirmClick()
    await flushPromises()
    expect(page.commands.confirmSubmitting.value).toBe(true)

    // 在途 veto：下拉 change 事件路径被拒、周期不变
    page.handlePeriodSelectChange('MONTHLY|2026-10')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('确认请求处理中，请等待完成后再切换考核周期')
    expect(page.selectedPeriod.periodKey).toBe('2026-09')

    // 放弃保留命令后切换成功：重置结果面并按新周期重载
    await page.commands.abandonConfirmCommand()
    page.handlePeriodSelectChange('MONTHLY|2026-10')
    await flushPromises()
    expect(page.selectedPeriod.periodKey).toBe('2026-10')
    const getSpy = perfApi.getMyResult as ReturnType<typeof vi.fn>
    expect(getSpy).toHaveBeenLastCalledWith({ periodType: 'MONTHLY', periodKey: '2026-10' })
    // 重置后弹窗关闭、表单清空
    expect(page.formView.formView.visible).toBe(false)
    expect(page.commands.objectionReason.value).toBe('')
  })

  it('路由 query 恢复：serverDefault 缺席时还原仍在列表内的 query 周期', async () => {
    const getSpy = vi.spyOn(perfApi, 'getMyResult').mockResolvedValue({
      staffId: 7,
      period: { periodType: 'MONTHLY', periodKey: '2026-10' },
      currentResult: null
    } as never)
    vi.spyOn(perfApi, 'discoverPeriods').mockResolvedValue({
      code: 0,
      message: 'ok',
      data: {
        items: DISCOVER_DATA.items,
        serverDefault: null
      }
    } as never)
    await mountView('/performance/my/result?periodType=MONTHLY&periodKey=2026-10')
    expect(getSpy).toHaveBeenCalledWith({ periodType: 'MONTHLY', periodKey: '2026-10' })
  })
})

/** 以指定 currentResult 行重挂视图 */
async function mountWithRow(row: Record<string, unknown>): Promise<VueWrapper> {
  mockApis({ currentResult: row })
  return mountView()
}
