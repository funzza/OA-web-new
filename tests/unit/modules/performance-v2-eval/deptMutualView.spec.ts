/**
 * T-0039 部门互评视图单测
 * 对照旧 MutualEvaluation.vue（76d3468 基准，只读参照）行为面：
 * 无 read 权限 fail-closed 不发请求、主状态链、批次/卡片渲染与底部文案、
 * 保存/报送命令体版本来源与幂等键、未知结果冻结与同键重放、stale 重核
 * 解锁、脏卡保留、月/季切换守卫与过期响应丢弃。
 * 全部接口经 vi.spyOn mock（memory router + ElementPlus + Pinia，D19）。
 */
import { describe, expect, it, vi, beforeEach, type MockInstance } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as perfApi from '@/api/performance-v2-eval'
import type { MutualEvaluationsData, PerfV2DiscoveryResult } from '@/api/performance-v2-eval'
import DeptV2MutualView from '@/modules/performance-v2-eval/views/DeptV2MutualView.vue'
import MutualSubmitDialog from '@/modules/performance-v2-eval/components/mutualEvaluation/MutualSubmitDialog.vue'
import { useAuthStore } from '@/stores/auth'

/** 组装发现回包（成功解包后的 Result.data 外再包最小 Result，见 api 层口径） */
function discoverResult(
  items: Array<{ periodType: string; periodKey: string }>,
  serverDefault: { periodType: string; periodKey: string } | null
): PerfV2DiscoveryResult {
  return { code: 0, data: { items, serverDefault } }
}

const ALL_ITEMS = [
  { periodType: 'MONTHLY', periodKey: '2026-09' },
  { periodType: 'QUARTERLY', periodKey: '2026-Q3' }
]

/** 组装互评读响应 data 载荷（新 core http 成功解包后形状） */
function envelope(batches: Array<Record<string, unknown>>): MutualEvaluationsData {
  return {
    period: { periodType: 'MONTHLY', periodKey: '2026-09' },
    batches
  } as MutualEvaluationsData
}

function cardFixture(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    evaluatedOrgId: 101,
    evaluatedOrgName: '工程一部',
    itemId: 1,
    cardVersion: 7,
    itemVersion: 2,
    state: 'DRAFT',
    currentDraft: { levelCode: '', comment: '' },
    gradeOptions: [
      { code: 'A', name: '优秀', coefficient: '1.2', description: '' },
      { code: 'B', name: '良好', coefficient: '1.0', description: '' }
    ],
    ...overrides
  }
}

function batchFixture(
  cards: Array<Record<string, unknown>>,
  overrides: Record<string, unknown> = {}
) {
  return {
    evaluatingOrgId: 5,
    evaluatingOrgName: '评价部门甲',
    batchId: 11,
    batchVersion: 3,
    batchState: 'NOT_STARTED',
    stageState: 'MUTUAL_OPEN',
    departmentCompletionState: 'NONE_SUBMITTED',
    cards,
    ...overrides
  }
}

/** 空草稿卡 + 完整草稿卡的标准批次 */
function standardEnvelope(): MutualEvaluationsData {
  return envelope([
    batchFixture([
      cardFixture({ evaluatedOrgId: 101, evaluatedOrgName: '工程一部' }),
      cardFixture({
        evaluatedOrgId: 102,
        evaluatedOrgName: '工程二部',
        cardVersion: 8,
        currentDraft: { levelCode: 'B', comment: '已有草稿' }
      })
    ])
  ])
}

let pinia: Pinia
let router: Router
let wrapper: VueWrapper
/** perfApi 成员 spy 类型（自 api 模块推断签名，避免手写签名漂移） */
type PerfApiSpy<K extends keyof typeof perfApi> = MockInstance<(typeof perfApi)[K]>
let discoverSpy: PerfApiSpy<'discoverPeriods'>
let evalSpy: PerfApiSpy<'getMutualEvaluations'>
let saveSpy: PerfApiSpy<'saveMutualCardDraft'>
let submitSpy: PerfApiSpy<'submitMutualBatch'>
let keySeq = 0

const STALE_RESULT = { code: -1, message: '版本已变化', data: { reasonCode: 'PERF_STALE_VERSION' } }
const FORBIDDEN_RESULT = {
  code: -1,
  message: 'backend denied',
  data: { reasonCode: 'PERF_FORBIDDEN' }
}
/** 新 core 传输失败真实拒绝形状（instance.ts:206-211：BusinessError.code 恒数值、raw=axios 错误） */
const TRANSPORT_ERROR = {
  code: -1,
  message: '网络请求失败',
  raw: { code: 'ERR_NETWORK', message: 'Network Error' }
}

async function mountView(): Promise<VueWrapper> {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/performance/department/mutual',
        name: 'PerfV2Mutual',
        component: DeptV2MutualView
      },
      { path: '/', name: 'home', component: { template: '<div>home</div>' } }
    ]
  })
  await router.push('/performance/department/mutual')
  await router.isReady()
  const mounted = mount(DeptV2MutualView, {
    global: { plugins: [ElementPlus, pinia, router] }
  })
  await flushPromises()
  return mounted
}

function findButton(text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/** 页面上的等级下拉（排除周期切换控件内的选择器） */
function gradeSelects() {
  return wrapper
    .findAllComponents({ name: 'ElSelect' })
    .filter((select) => select.classes().includes('grade-select'))
}

function textareas() {
  return wrapper.findAll('textarea')
}

beforeEach(() => {
  vi.clearAllMocks()
  keySeq = 0
  pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.permissions = ['perf:mutual:read', 'perf:mutual:save', 'perf:mutual:submit']

  discoverSpy = vi
    .spyOn(perfApi, 'discoverPeriods')
    .mockResolvedValue(discoverResult(ALL_ITEMS, { periodType: 'MONTHLY', periodKey: '2026-09' }))
  evalSpy = vi.spyOn(perfApi, 'getMutualEvaluations').mockResolvedValue(standardEnvelope())
  saveSpy = vi.spyOn(perfApi, 'saveMutualCardDraft').mockResolvedValue({})
  submitSpy = vi.spyOn(perfApi, 'submitMutualBatch').mockResolvedValue({})
  vi.spyOn(perfApi, 'generateIdempotencyKey').mockImplementation(() => 'key-' + ++keySeq)

  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'info').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
})

describe('T-0039 部门互评：权限 fail-closed 与主状态链', () => {
  it('无 read 权限：只渲染无权限态，不发起周期发现与互评读取', async () => {
    const auth = useAuthStore()
    auth.permissions = []
    wrapper = await mountView()
    expect(discoverSpy).not.toHaveBeenCalled()
    expect(evalSpy).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('无访问权限')
    expect(wrapper.text()).toContain('您没有查看部门互评任务的权限')
  })

  it('周期发现失败：error alert + 重试按钮，重试成功后进入主内容', async () => {
    discoverSpy.mockRejectedValueOnce(new Error('周期发现失败，请稍后重试'))
    wrapper = await mountView()
    expect(wrapper.text()).toContain('周期发现失败，请稍后重试')
    const retry = findButton('重试')
    expect(retry).toBeTruthy()
    await retry!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('评价部门：评价部门甲')
  })

  it('发现成功但 serverDefault 缺失：fail-closed 不选周期、不发互评读取', async () => {
    discoverSpy.mockResolvedValue(discoverResult(ALL_ITEMS, null))
    wrapper = await mountView()
    expect(discoverSpy).toHaveBeenCalledTimes(1)
    expect(evalSpy).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('请选择已发现的考核周期')
  })

  it('主内容渲染：批次头/卡片/版本/文案链按完成度展示', async () => {
    wrapper = await mountView()
    expect(discoverSpy).toHaveBeenCalledWith({ entryClass: 'HANDLING' })
    expect(evalSpy.mock.calls[0][0]).toEqual({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(wrapper.text()).toContain('部门互评')
    expect(wrapper.text()).toContain('2026年9月考核')
    expect(wrapper.text()).toContain('评价部门：评价部门甲')
    expect(wrapper.text()).toContain('批次版本 batchVersion: 3')
    expect(wrapper.text()).toContain('工程一部')
    expect(wrapper.text()).toContain('工程二部')
    expect(wrapper.text()).toContain('v7')
    expect(wrapper.text()).toContain('v8')
    // 未完整：底部文案与按钮门
    expect(wrapper.text()).toContain('需完成所有互评部门的等级选择和评语填写后方可报送')
    expect(findButton('报送互评')!.attributes('disabled')).toBeDefined()
    // 卡 1 未完整不可保存；卡 2 有完整草稿可保存
    const saveButtons = wrapper.findAll('button').filter((b) => b.text().trim() === '保存草稿')
    expect(saveButtons.length).toBe(2)
    expect(saveButtons[0].attributes('disabled')).toBeDefined()
    expect(saveButtons[1].attributes('disabled')).toBeUndefined()
    expect(findButton('刷新任务')!.attributes('disabled')).toBeUndefined()
  })
})

describe('T-0039 部门互评：行内编辑与保存草稿', () => {
  it('等级/评语编辑置脏并解锁保存；保存成功按 cardVersion 与幂等键发 PUT', async () => {
    wrapper = await mountView()
    // 编辑卡 1：等级 A + 评语
    await gradeSelects()[0].setValue?.('A')
    const select0 = gradeSelects()[0]
    select0.vm.$emit('change', 'A')
    await flushPromises()
    await textareas()[0].setValue('草稿A')
    await flushPromises()
    // 卡 2 评语补齐（等级已有 B）
    await textareas()[1].setValue('草稿B')
    await flushPromises()

    expect(wrapper.text()).toContain('本批次存在未保存的修改，请先保存草稿')
    expect(gradeSelects()[0].props('modelValue')).toBe('A')
    const saveButtons = wrapper.findAll('button').filter((b) => b.text().trim() === '保存草稿')
    expect(saveButtons[0].attributes('disabled')).toBeUndefined()

    await saveButtons[0].trigger('click')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    const [orgId, body, key] = saveSpy.mock.calls[0]
    expect(orgId).toBe(101)
    expect(body).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      levelCode: 'A',
      comment: '草稿A',
      expectedVersion: 7
    })
    expect(key).toBe('key-1')
    expect(ElMessage.success).toHaveBeenCalledWith('互评草稿已保存')
  })

  it('保存成功重载保留脏卡编辑：已存卡以服务端为准，未存脏卡保留本地', async () => {
    wrapper = await mountView()
    // 两卡都置脏
    gradeSelects()[0].vm.$emit('change', 'A')
    await flushPromises()
    await textareas()[0].setValue('草稿A')
    await textareas()[1].setValue('草稿B')
    await flushPromises()

    // 重载回包：服务端清空了两卡的 currentDraft
    evalSpy.mockResolvedValueOnce(
      envelope([
        batchFixture([
          cardFixture({ evaluatedOrgId: 101, currentDraft: { levelCode: '', comment: '' } }),
          cardFixture({
            evaluatedOrgId: 102,
            cardVersion: 8,
            currentDraft: { levelCode: '', comment: '' }
          })
        ])
      ])
    )
    const saveButtons = wrapper.findAll('button').filter((b) => b.text().trim() === '保存草稿')
    await saveButtons[0].trigger('click')
    await flushPromises()

    expect(evalSpy).toHaveBeenCalledTimes(2)
    // 已存卡 1：脏位已清，重载以服务端（空）覆盖
    expect(gradeSelects()[0].props('modelValue')).toBe('')
    expect(textareas()[0].element.value).toBe('')
    // 未存卡 2：脏卡保留本地编辑
    expect(textareas()[1].element.value).toBe('草稿B')
  })

  it('stale 拒绝：置 reviewRequired + 冻结编辑，重载后「我已重新核对」解锁', async () => {
    wrapper = await mountView()
    saveSpy.mockRejectedValueOnce(STALE_RESULT)
    const saveButtons = wrapper.findAll('button').filter((b) => b.text().trim() === '保存草稿')
    await saveButtons[1].trigger('click')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('版本已变化')
    expect(wrapper.text()).toContain('互评任务或卡片已被更新，请重新核对后再操作')
    // 冻结：行内输入与保存/报送全部禁用
    expect(gradeSelects()[0].props('disabled')).toBe(true)
    expect(textareas()[0].attributes('disabled')).toBeDefined()
    expect(findButton('报送互评')!.attributes('disabled')).toBeDefined()

    const ack = findButton('我已重新核对')
    expect(ack).toBeTruthy()
    expect(ack!.attributes('disabled')).toBeUndefined()
    await ack!.trigger('click')
    await flushPromises()
    expect(ElMessage.info).toHaveBeenCalledWith('核对完成，可继续进行互评操作')
    expect(wrapper.text()).not.toContain('互评任务或卡片已被更新')
    // 解锁后可继续操作
    expect(gradeSelects()[0].props('disabled')).toBe(false)
  })

  it('保存未知传输结果：冻结命令，「重试原命令」以同 body+同 key 重放', async () => {
    wrapper = await mountView()
    // 真实新 core 传输失败形状：BusinessError{code 数值, raw=axios 错误}
    saveSpy.mockRejectedValueOnce(TRANSPORT_ERROR)
    const saveButtons = wrapper.findAll('button').filter((b) => b.text().trim() === '保存草稿')
    await saveButtons[1].trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('上次操作结果未知，已冻结')
    expect(gradeSelects()[0].props('disabled')).toBe(true)
    expect(findButton('刷新任务')!.attributes('disabled')).toBeDefined()
    expect(findButton('报送互评')!.attributes('disabled')).toBeDefined()

    await findButton('重试原命令')!.trigger('click')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(2)
    // 同 body + 同 Idempotency-Key（key-1），绝不换键换体
    expect(saveSpy.mock.calls[1][1]).toEqual(saveSpy.mock.calls[0][1])
    expect(saveSpy.mock.calls[1][2]).toBe(saveSpy.mock.calls[0][2])
    expect(saveSpy.mock.calls[1][2]).toBe('key-1')
    expect(wrapper.text()).not.toContain('上次操作结果未知，已冻结')
  })
})

describe('T-0039 部门互评：报送互评', () => {
  async function openSubmitModalOfCompleteBatch() {
    evalSpy.mockResolvedValue(
      envelope([batchFixture([cardFixture({ currentDraft: { levelCode: 'A', comment: '完整' } })])])
    )
    wrapper = await mountView()
    expect(wrapper.text()).toContain('所有互评卡片已填写完成，可以整体报送')
    await findButton('报送互评')!.trigger('click')
    await flushPromises()
  }

  it('完整批次可报送：弹窗确认后按 batchVersion + confirm:true + 幂等键发 POST', async () => {
    await openSubmitModalOfCompleteBatch()
    const dialog = wrapper.findComponent(MutualSubmitDialog)
    expect(dialog.props('visible')).toBe(true)
    // 未勾选时确认按钮禁用
    const confirmBtn = findButton('确认报送')
    expect(confirmBtn!.attributes('disabled')).toBeDefined()
    wrapper.findComponent({ name: 'ElCheckbox' }).vm.$emit('change', true)
    await flushPromises()
    expect(findButton('确认报送')!.attributes('disabled')).toBeUndefined()
    await findButton('确认报送')!.trigger('click')
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(1)
    const [body, key] = submitSpy.mock.calls[0]
    expect(body).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      batchId: 11,
      expectedVersion: 3,
      confirm: true
    })
    expect(key).toBe('key-1')
    expect(ElMessage.success).toHaveBeenCalledWith('部门互评已成功报送')
    expect(wrapper.findComponent(MutualSubmitDialog).props('visible')).toBe(false)
    // 报送成功全量重载
    expect(evalSpy).toHaveBeenCalledTimes(2)
  })

  it('报送未知传输结果：弹窗内重试态，复用冻结 body+key 重放', async () => {
    await openSubmitModalOfCompleteBatch()
    wrapper.findComponent({ name: 'ElCheckbox' }).vm.$emit('change', true)
    await flushPromises()
    // 真实新 core 传输失败形状：BusinessError{code 数值, raw=axios 错误}
    submitSpy.mockRejectedValueOnce(TRANSPORT_ERROR)
    await findButton('确认报送')!.trigger('click')
    await flushPromises()

    // 弹窗未关，出现未知报送警示；复选框冻结；按钮变「重试报送」
    const dialog = wrapper.findComponent(MutualSubmitDialog)
    expect(dialog.props('visible')).toBe(true)
    expect(dialog.props('unknownSubmit')).toBe(true)
    expect(wrapper.text()).toContain('上次报送结果未知')
    expect(wrapper.findComponent({ name: 'ElCheckbox' }).props('disabled')).toBe(true)
    expect(findButton('重试报送')).toBeTruthy()

    await findButton('重试报送')!.trigger('click')
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(2)
    expect(submitSpy.mock.calls[1][0]).toEqual(submitSpy.mock.calls[0][0])
    expect(submitSpy.mock.calls[1][1]).toBe(submitSpy.mock.calls[0][1])
    expect(submitSpy.mock.calls[1][1]).toBe('key-1')
    expect(wrapper.findComponent(MutualSubmitDialog).props('visible')).toBe(false)
  })

  it('已报送批次只读：success 横幅 + 底部文案 + 输入与报送禁用', async () => {
    evalSpy.mockResolvedValue(
      envelope([
        batchFixture([cardFixture({ state: 'SUBMITTED' })], {
          batchState: 'SUBMITTED',
          departmentCompletionState: 'ALL_SUBMITTED'
        })
      ])
    )
    wrapper = await mountView()
    expect(wrapper.text()).toContain('该互评批次已报送，处于只读状态')
    expect(wrapper.text()).toContain('该批次互评已完成报送')
    expect(wrapper.text()).toContain('已报送')
    expect(gradeSelects()[0].props('disabled')).toBe(true)
    expect(findButton('报送互评')!.attributes('disabled')).toBeDefined()
    const saveButtons = wrapper.findAll('button').filter((b) => b.text().trim() === '保存草稿')
    expect(saveButtons[0].attributes('disabled')).toBeDefined()
  })

  it('无报送权限：底部文案切换且按钮禁用', async () => {
    const auth = useAuthStore()
    auth.permissions = ['perf:mutual:read', 'perf:mutual:save']
    wrapper = await mountView()
    expect(wrapper.text()).toContain('无报送权限')
    expect(findButton('报送互评')!.attributes('disabled')).toBeDefined()
  })
})

describe('T-0039 部门互评：读取失败分类与重试', () => {
  it('权限拒绝读取：覆写为「无权限访问当前周期互评任务」', async () => {
    evalSpy.mockRejectedValue(FORBIDDEN_RESULT)
    wrapper = await mountView()
    expect(wrapper.text()).toContain('无权限访问当前周期互评任务')
    expect(wrapper.text()).not.toContain('backend denied')
  })

  it('读取失败展示 Result message，重试成功恢复内容', async () => {
    evalSpy.mockRejectedValueOnce(new Error('加载互评失败'))
    wrapper = await mountView()
    expect(wrapper.text()).toContain('加载互评失败')
    await findButton('重试')!.trigger('click')
    await flushPromises()
    expect(evalSpy).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('评价部门：评价部门甲')
  })

  it('响应结构校验失败：错误落 UI、loading 复位、重试恢复（不永久挂起）', async () => {
    // 成功回包但 batches 结构非法：解析 throw 必须进入失败路径展示并复位 loading
    evalSpy.mockResolvedValueOnce({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      batches: 'not-an-array'
    } as unknown as MutualEvaluationsData)
    wrapper = await mountView()
    expect(wrapper.text()).toContain('互评批次列表无效，请稍后重试')
    expect(wrapper.text()).not.toContain('加载互评任务...')
    expect(findButton('重试')).toBeTruthy()
    await findButton('重试')!.trigger('click')
    await flushPromises()
    expect(evalSpy).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('评价部门：评价部门甲')
  })

  it('业务失败拒绝（含 raw 的 BusinessError）不判未知：走 stale 流而非冻结', async () => {
    // 新 core 业务失败真实形状：BusinessError{code 数值, raw=Result}；
    // 解 raw 后 stale 六码命中 → reviewRequired，绝不误入冻结分支
    evalSpy.mockResolvedValue(standardEnvelope())
    saveSpy.mockRejectedValueOnce({
      code: -1,
      message: '版本已变化',
      raw: STALE_RESULT
    })
    wrapper = await mountView()
    const saveButtons = wrapper.findAll('button').filter((b) => b.text().trim() === '保存草稿')
    await saveButtons[1].trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('互评任务或卡片已被更新，请重新核对后再操作')
    expect(wrapper.text()).not.toContain('上次操作结果未知，已冻结')
  })
})

describe('T-0039 部门互评：月/季切换与竞态保护', () => {
  async function clickQuarterly() {
    const radio = wrapper
      .findAll('input[type="radio"]')
      .find((item) => item.attributes('value') === 'QUARTERLY')
    expect(radio).toBeTruthy()
    await radio!.setValue('QUARTERLY')
    await flushPromises()
  }

  it('显式切换月→季：带 periodType 重新发现并按新周期重读互评', async () => {
    wrapper = await mountView()
    discoverSpy.mockResolvedValueOnce(
      discoverResult([{ periodType: 'QUARTERLY', periodKey: '2026-Q3' }], {
        periodType: 'QUARTERLY',
        periodKey: '2026-Q3'
      })
    )
    await clickQuarterly()
    expect(discoverSpy).toHaveBeenLastCalledWith({
      entryClass: 'HANDLING',
      periodType: 'QUARTERLY'
    })
    expect(evalSpy).toHaveBeenLastCalledWith({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })
    expect(wrapper.text()).toContain('2026年第3季度考核')
  })

  it('存在脏编辑时切换：先弹丢弃确认，确认后清空并重读', async () => {
    wrapper = await mountView()
    await textareas()[0].setValue('脏评语')
    discoverSpy.mockResolvedValueOnce(
      discoverResult([{ periodType: 'QUARTERLY', periodKey: '2026-Q3' }], {
        periodType: 'QUARTERLY',
        periodKey: '2026-Q3'
      })
    )
    await clickQuarterly()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      expect.stringContaining('存在未保存的互评修改'),
      '切换考核周期',
      expect.objectContaining({ type: 'warning' })
    )
    // 切换后本地脏编辑被清空，按新周期重读
    expect(textareas()[0].element.value).toBe('')
    expect(evalSpy).toHaveBeenLastCalledWith({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })
  })

  it('取消丢弃确认：保持当前周期与本地编辑，不发新请求', async () => {
    wrapper = await mountView()
    await textareas()[0].setValue('脏评语')
    const evalCalls = evalSpy.mock.calls.length
    const discoverCalls = discoverSpy.mock.calls.length
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValueOnce(new Error('cancel'))
    await clickQuarterly()
    expect(evalSpy.mock.calls.length).toBe(evalCalls)
    expect(discoverSpy.mock.calls.length).toBe(discoverCalls)
    expect(wrapper.text()).toContain('2026年9月考核')
    expect(textareas()[0].element.value).toBe('脏评语')
  })

  it('过期响应丢弃：切换后的旧周期响应绝不回填页面', async () => {
    // 初始（旧周期）读取挂起在途
    let resolveOld: (value: MutualEvaluationsData) => void = () => {}
    evalSpy.mockImplementationOnce(
      () =>
        new Promise<MutualEvaluationsData>((resolve) => {
          resolveOld = resolve
        })
    )
    wrapper = await mountView()
    expect(wrapper.text()).toContain('加载互评任务...')
    // 切到季度：新周期响应 batchId 99
    discoverSpy.mockResolvedValueOnce(
      discoverResult([{ periodType: 'QUARTERLY', periodKey: '2026-Q3' }], {
        periodType: 'QUARTERLY',
        periodKey: '2026-Q3'
      })
    )
    evalSpy.mockResolvedValue(
      envelope([batchFixture([cardFixture({ evaluatedOrgId: 201 })], { batchId: 99 })])
    )
    await clickQuarterly()
    expect(wrapper.text()).toContain('批次版本 batchVersion: 3')
    // 迟到的旧周期响应不得回填
    resolveOld(envelope([batchFixture([], { batchId: 1 })]))
    await flushPromises()
    expect(wrapper.text()).not.toContain('批次版本 batchVersion: 1')
    expect(wrapper.text()).toContain('批次版本 batchVersion: 3')
  })
})
