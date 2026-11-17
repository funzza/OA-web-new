/**
 * T-0039 个人工作汇报视图集成单测
 * vi.spyOn 整模块 mock 全部接口（不依赖后端，D19）；memory router + ElementPlus
 * + Pinia 挂载真实视图。覆盖：权限门、单 pending 自动打开、渲染器与总分投影、
 * dirty 守卫、保存命令体与幂等键、未知结果同键重放、stale-version 复核、
 * 行级提交拦截、先保存再提交流与提交后冻结对账。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { configurePermissionAccessor } from '@/core/permission'
import * as perfApi from '@/api/performance-v2-eval'
import SelfFormView from '@/modules/performance-v2-eval/views/SelfFormView.vue'
import VFormJsonRenderer from '@/flow/dynamic-form/VFormJsonRenderer.vue'
import scaffold from '../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'

// 本页单条路由（与 routes.ts:20-25 的注册逐字一致；整桶导入会连带解析兄弟
// 页面尚未落盘的懒加载视图，故测试内只挂本页路由）
const selfFormRoute = {
  path: '/performance/my/report',
  name: 'PerfV2SelfForm',
  component: SelfFormView,
  meta: { title: '工作内容及进度汇报' }
}

type RendererExpose = {
  getWidgetRef(name: string): { $el?: HTMLElement } | null
  formDataModel: Record<string, unknown>
}

const period = { periodType: 'MONTHLY', periodKey: '2026-10' }
const pendingEntry = {
  periodType: 'MONTHLY',
  periodKey: '2026-10',
  formId: 3,
  state: 'DRAFT',
  selfReportDeadlineAt: '2026-10-31T18:00:00',
  hardLockAt: null,
  readOnlyReason: ''
}

const draftEnvelope = () => ({
  form: { version: 7, templateVersion: 3, state: 'DRAFT' },
  templateSnapshot: { document: JSON.stringify(scaffold) },
  selfContent: {
    kpiItems: [{ key: 'self_kpi_1_score', score: 61, completion: '已完成' }],
    bonus: 5,
    bonusReason: '提前交付',
    deduction: 2,
    deductionReason: '延期',
    remark: '备注内容'
  },
  computedScore: { kpiScore: 61, bonus: 5, deduction: 2, totalScore: 64 }
})

const entriesPayload = (pending: unknown[], history: unknown[] = []) => ({
  pending,
  history,
  issues: []
})

function allPermissions() {
  configurePermissionAccessor({
    getPermissions: () => ['perf:self:read', 'perf:self:report'],
    getMenuList: () => []
  })
}

async function mountView(): Promise<{ wrapper: VueWrapper; router: Router }> {
  const router = createRouter({ history: createMemoryHistory(), routes: [selfFormRoute] })
  await router.push('/performance/my/report')
  await router.isReady()
  const wrapper = mount(SelfFormView, {
    global: { plugins: [ElementPlus, createPinia(), router] }
  })
  await flushPromises()
  await nextTick()
  await flushPromises()
  return { wrapper, router }
}

function rendererOf(wrapper: VueWrapper): RendererExpose {
  const renderer = wrapper.findComponent(VFormJsonRenderer)
  expect(renderer.exists()).toBe(true)
  return renderer.vm as unknown as RendererExpose
}

function textareaOf(wrapper: VueWrapper, binding: string): DOMWrapper<HTMLTextAreaElement> | null {
  const ctrl = rendererOf(wrapper).getWidgetRef(binding)
  const el = ctrl && ctrl.$el
  const textarea = el ? (el.querySelector('textarea') as HTMLTextAreaElement | null) : null
  return textarea ? new DOMWrapper(textarea) : null
}

async function editScore(wrapper: VueWrapper, value: string): Promise<void> {
  const textarea = textareaOf(wrapper, 'self_kpi_1_score')
  expect(textarea).not.toBeNull()
  await textarea!.setValue(value)
  await textarea!.trigger('change')
  await nextTick()
  await nextTick()
}

function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

beforeEach(() => {
  vi.clearAllMocks()
  allPermissions()
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(perfApi, 'listMyFormEntries').mockResolvedValue(entriesPayload([pendingEntry]) as never)
  vi.spyOn(perfApi, 'getSelfForm').mockResolvedValue(draftEnvelope() as never)
  vi.spyOn(perfApi, 'saveSelfDraft').mockResolvedValue({ version: 8, totalScore: 66 } as never)
  vi.spyOn(perfApi, 'submitSelfForm').mockResolvedValue({} as never)
})

describe('权限门（旧 created :524-528）', () => {
  it('无 perf:self:read 整页 el-result 且不发任何请求', async () => {
    configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('无访问权限')
    expect(wrapper.text()).toContain('您没有查看员工自评表的权限')
    expect(perfApi.listMyFormEntries).not.toHaveBeenCalled()
    expect(perfApi.getSelfForm).not.toHaveBeenCalled()
  })

  it('有 read 无 report：表单只读展示「无填报权限」，无保存/提交按钮', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:self:read'],
      getMenuList: () => []
    })
    const { wrapper } = await mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('无填报权限')
    expect(findButton(wrapper, '保存草稿')).toBeUndefined()
    expect(findButton(wrapper, '提交填报')).toBeUndefined()
    expect(findButton(wrapper, '刷新')).toBeDefined()
  })
})

describe('加载与渲染管线', () => {
  it('单 pending 自动打开：GET /forms/me 携显式周期，渲染器渲染且总分投影进总分行', async () => {
    const { wrapper } = await mountView()
    expect(perfApi.getSelfForm).toHaveBeenCalledWith(period)
    expect(wrapper.findComponent(VFormJsonRenderer).exists()).toBe(true)
    // 自助可编辑值经 setFormData 写入渲染器内部 model
    const model = rendererOf(wrapper).formDataModel
    expect(model.self_kpi_1_score).toBe(61)
    expect(model.self_kpi_1_completion).toBe('已完成')
    expect(model.self_bonus_score).toBe(5)
    // 总分行投影为实时预览值（61 + 5 - 2 = 64）
    expect(model.self_kpi_score_total).toBe(61)
    expect(model.self_adjustment_score_total).toBe(3)
    expect(model.self_total_score).toBe(64)
    // 自评值渲染进 DOM textarea
    const textarea = textareaOf(wrapper, 'self_kpi_1_score')
    expect(textarea?.element.value).toBe('61')
    // 复核修复：工作区刷新按钮恢复 formLoading 禁用门控（旧 :195），prop 接线断言。
    // 工作区整体挂载于 `form && !formLoading` 之下，可见期间 formLoading 恒为
    // false，故按钮此时应可点（无 disabled 属性）；formLoading=true 时整块卸载、
    // 由「加载考核表...」loading 块替代（与旧页同一模板结构）。
    const workArea = wrapper.findComponent({ name: 'SelfFormWorkArea' })
    expect(workArea.exists()).toBe(true)
    expect(workArea.props('formLoading')).toBe(false)
    const refreshButton = wrapper.findAll('button').find((item) => item.text().trim() === '刷新')
    expect(refreshButton).toBeDefined()
    expect(refreshButton!.attributes('disabled')).toBeUndefined()
  })

  it('dirty 守卫：编辑后总分带实时更新；服务端不一致提示被 dirty 掩蔽（旧版同款边界）', async () => {
    // 服务端 totalScore 与本地预览刻意不一致：加载即触发总分行投影改值，旧版
    // finishApplyingForm 复位时序会把 dirty 误置 true（核对表「疑似旧问题」登记
    // 的边界，本移植按旧序保真不修），核对提示因此被掩蔽。
    const envelope = draftEnvelope()
    envelope.computedScore = { kpiScore: 61, bonus: 5, deduction: 2, totalScore: 99 }
    vi.mocked(perfApi.getSelfForm).mockResolvedValue(envelope as never)
    const { wrapper } = await mountView()
    expect(wrapper.text()).not.toContain('当前总分与已保存的总分不一致')
    // 用户编辑 → dirty；总分带实时更新为 61→80 后的 83
    await editScore(wrapper, '80')
    expect(wrapper.find('.score-value').text()).toBe('83')
    expect(wrapper.text()).not.toContain('当前总分与已保存的总分不一致')
  })
})

describe('保存草稿（命令体与幂等键）', () => {
  it('保存体取渲染器实时值，expectedVersion=form.version，保存后重读表单', async () => {
    const { wrapper } = await mountView()
    await editScore(wrapper, '80')
    vi.mocked(perfApi.getSelfForm).mockClear()
    await findButton(wrapper, '保存草稿')!.trigger('click')
    await flushPromises()
    expect(perfApi.saveSelfDraft).toHaveBeenCalledTimes(1)
    const [body, key] = vi.mocked(perfApi.saveSelfDraft).mock.calls[0]
    expect(key).toEqual(expect.any(String))
    expect(body.expectedVersion).toBe(7)
    expect(body.templateVersion).toBe(3)
    expect(body.period).toEqual(period)
    // 保存体读渲染器实时值（collectWorkingFormData 优先 getFormData(false)）
    expect(body.kpiItems).toEqual([{ key: 'self_kpi_1_score', score: 80, completion: '已完成' }])
    expect(body.bonus).toBe(5)
    expect(body.deduction).toBe(2)
    expect(body.remark).toBe('备注内容')
    // 总分投影键绝不进保存体
    expect(JSON.stringify(body)).not.toContain('self_total_score')
    // 成功后 loadForm 重读
    expect(perfApi.getSelfForm).toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('草稿已保存')
  })

  it('未知结果（传输层失败）冻结并保留原命令+同键重放', async () => {
    vi.mocked(perfApi.saveSelfDraft).mockRejectedValue(new Error('network down') as never)
    const { wrapper } = await mountView()
    await findButton(wrapper, '保存草稿')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('上次保存或提交结果未知，已冻结')
    const firstCall = vi.mocked(perfApi.saveSelfDraft).mock.calls[0]
    // 冻结期保存/提交门只放行同 action 重放
    await findButton(wrapper, '重试这一次操作')!.trigger('click')
    await flushPromises()
    expect(perfApi.saveSelfDraft).toHaveBeenCalledTimes(2)
    const secondCall = vi.mocked(perfApi.saveSelfDraft).mock.calls[1]
    expect(secondCall[1]).toBe(firstCall[1])
    expect(secondCall[0]).toEqual(firstCall[0])
  })

  it('stale-version 置 reviewRequired + 重读表单，「我已重新核对」解除', async () => {
    vi.mocked(perfApi.saveSelfDraft).mockRejectedValue({
      code: -1,
      message: 'conflict',
      data: { reasonCode: 'PERF_STALE_VERSION', details: [] }
    } as never)
    const { wrapper } = await mountView()
    const readCallsBefore = vi.mocked(perfApi.getSelfForm).mock.calls.length
    await findButton(wrapper, '保存草稿')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('表单已被更新，请重新核对后再操作')
    expect(vi.mocked(perfApi.getSelfForm).mock.calls.length).toBeGreaterThan(readCallsBefore)
    await findButton(wrapper, '我已重新核对')!.trigger('click')
    expect(wrapper.text()).not.toContain('表单已被更新，请重新核对后再操作')
  })
})

describe('提交流（先保存再提交）', () => {
  it('行级拦截：不完整分数点击提交弹行级提示、零请求、不弹确认框', async () => {
    const { wrapper } = await mountView()
    await editScore(wrapper, '')
    await findButton(wrapper, '提交填报')!.trigger('click')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith(
      '存在 1 个未填写或无效的分数项，请先处理后再提交'
    )
    expect(wrapper.find('.el-dialog').exists()).toBe(false)
    expect(perfApi.saveSelfDraft).not.toHaveBeenCalled()
    expect(perfApi.submitSelfForm).not.toHaveBeenCalled()
  })

  it('dirty 提交：先 save（新键）再 submit（expectedVersion=save 响应版本），成功后冻结并重载任务', async () => {
    const { wrapper } = await mountView()
    await editScore(wrapper, '80')
    // 提交成功后任务移入 history：pending 清空、history 追加 SUBMITTED
    vi.mocked(perfApi.listMyFormEntries).mockClear()
    vi.mocked(perfApi.listMyFormEntries).mockResolvedValue(
      entriesPayload([], [{ ...pendingEntry, state: 'SUBMITTED' }]) as never
    )
    vi.mocked(perfApi.getSelfForm).mockClear()
    const submittedEnvelope = draftEnvelope()
    submittedEnvelope.form = { version: 8, templateVersion: 3, state: 'SUBMITTED' }
    vi.mocked(perfApi.getSelfForm).mockResolvedValue(submittedEnvelope as never)

    await findButton(wrapper, '提交填报')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.find('.el-dialog')
    expect(dialog.exists()).toBe(true)
    expect(dialog.text()).toContain('先保存当前内容（含未保存的修改）')
    expect(dialog.text()).toContain('我确认保存并提交本期自评')
    await dialog.find('input[type="checkbox"]').setValue(true)
    await findButton(wrapper, '确认提交')!.trigger('click')
    await flushPromises()
    await flushPromises()

    // 第一步：save（新幂等键）
    expect(perfApi.saveSelfDraft).toHaveBeenCalledTimes(1)
    const saveCall = vi.mocked(perfApi.saveSelfDraft).mock.calls[0]
    expect(saveCall[0].expectedVersion).toBe(7)
    expect(saveCall[0].kpiItems[0].score).toBe(80)
    // 第二步：submit 使用 save 响应的 data.version=8，无表单内容
    expect(perfApi.submitSelfForm).toHaveBeenCalledTimes(1)
    const submitCall = vi.mocked(perfApi.submitSelfForm).mock.calls[0]
    expect(submitCall[0]).toEqual({
      period,
      expectedVersion: 8,
      confirm: true
    })
    expect(submitCall[1]).toEqual(expect.any(String))
    expect(submitCall[1]).not.toBe(saveCall[1])
    // 成功提示 + 任务重载（loadEntries({reloadOpenedForm:true}) 为 composable 层
    // 选项；GET /forms/me/entries 本身无业务参数，契约与旧 selfFormApi.js:34-41 一致）。
    // reloadOpenedForm 语义的行为证据：重载触发 history 对账 → resetFormSurface
    // + loadForm 重读（getSelfForm 在 clear 后再次被调用）并切到 history 只读。
    expect(ElMessage.success).toHaveBeenCalledWith('提交成功')
    expect(vi.mocked(perfApi.listMyFormEntries)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(perfApi.getSelfForm)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(perfApi.getSelfForm).mock.calls[0][0]).toEqual(period)
    // 对账后切换 history 只读（entry.readOnlyReason 缺省 → form SUBMITTED 给「已提交，不可再改」）
    await flushPromises()
    expect(wrapper.text()).toContain('已提交')
    expect(wrapper.text()).toContain('已提交，不可再改')
    expect(findButton(wrapper, '保存草稿')).toBeUndefined()
  })

  it('P0-2 防回归：提交成功后即使 entries 重载慢响应，lockSubmittedSurface 跨 nextTick 仍保持已填报内容不被抹空', async () => {
    const { wrapper } = await mountView()
    await editScore(wrapper, '85')
    // 让提交后的 listMyFormEntries 挂起，单独检验 lockSubmittedSurface -> applyFrozenDocument 的跨 tick 保持性
    vi.mocked(perfApi.listMyFormEntries).mockImplementation(() => new Promise(() => {}) as never)

    await findButton(wrapper, '提交填报')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.find('.el-dialog')
    await dialog.find('input[type="checkbox"]').setValue(true)
    await findButton(wrapper, '确认提交')!.trigger('click')
    await flushPromises()
    await flushPromises()

    const inputValues = wrapper
      .findAll('input, textarea')
      .map((el) => (el.element as HTMLInputElement | HTMLTextAreaElement).value)
    expect(inputValues).toContain('85')
    expect(inputValues).toContain('已完成')
  })
})
