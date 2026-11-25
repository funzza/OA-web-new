/**
 * T-0039 员工绩效评分视图集成单测
 * vi.spyOn 整模块 mock 全部接口（不依赖后端，D19）；memory router +
 * ElementPlus + Pinia 挂载真实视图。覆盖：权限四码门、HANDLING 周期发现
 * 钉死、任务列表三态、双读详情与 PERF_SCORE_NOT_VISIBLE 业务态、dirty
 * 基线、保存门零请求、保存体 expectedVersion=scoreVersion、unknown-result
 * 同键重放、stale 复核与 acknowledgeReview、closedByServer 只读、驳回体
 * expectedVersion=form.version、报送 dirty 先保存后原子报送（items 取目录
 * 身份）、漂移停送、报送 unknown 冻结重放。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { configurePermissionAccessor } from '@/core/permission'
import * as perfApi from '@/api/performance-v2-eval'
import EvaluatorScoreView from '@/modules/performance-v2-eval/views/EvaluatorScoreView.vue'
import VFormJsonRenderer from '@/flow/dynamic-form/VFormJsonRenderer.vue'
import scaffold from '../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import type { EvaluatorScorePageApi } from '@/modules/performance-v2-eval/composables/useEvaluatorScore'
import { mockElMessage, mockElMessageBoxConfirm } from '../../../helpers'
import {
  createDiscoveryResult,
  createScoreAssignmentItem,
  createScoreAssignmentsData
} from './evalTestFixtures'

const evaluatorScoreRoute = {
  path: '/performance/evaluator/score',
  name: 'PerfV2EvaluatorScore',
  component: EvaluatorScoreView,
  meta: { title: '员工绩效评分' }
}

const period: perfApi.PerfV2Period = { periodType: 'MONTHLY', periodKey: '2026-10' }
const SET_VERSION = '18446744073709551615'

const ALL_PERMS = ['perf:score:read', 'perf:score:save', 'perf:score:reject', 'perf:score:submit']

function grantPerms(perms: string[]) {
  configurePermissionAccessor({ getPermissions: () => perms, getMenuList: () => [] })
}

/** 目录行（A=42 张三 DRAFT 待报 / B=43 李四 DRAFT 待报，均自评已提交） */
function row(
  staffId: number,
  name: string,
  overrides: Partial<perfApi.ScoreAssignmentItem> = {}
): perfApi.ScoreAssignmentItem {
  return createScoreAssignmentItem({
    staffId,
    staffName: name,
    scoreCopyId: staffId === 42 ? 7 : 8,
    expectedVersion: staffId === 42 ? 3 : 4,
    ...overrides
  })
}

function dir(items: perfApi.ScoreAssignmentItem[]): perfApi.ScoreAssignmentsData {
  return createScoreAssignmentsData(items, { assignmentSetVersion: SET_VERSION })
}

/** 考核表 envelope（templateSnapshot 携 scaffold，canRejectEmployeeForm 开） */
function formEnvelope(): perfApi.EvaluatorFormEnvelope {
  return {
    form: {
      version: 11,
      templateVersion: 3,
      staffName: '张三',
      evaluatorDeadlineAt: '2026-10-31T18:00:00'
    },
    templateSnapshot: { document: JSON.stringify(scaffold) },
    selfContent: {
      kpiItems: [{ key: 'self_kpi_1_score', score: 61, completion: '已完成' }],
      bonus: 5,
      bonusReason: '提前交付',
      deduction: 2,
      deductionReason: '延期',
      remark: '员工备注'
    },
    selfReferenceScore: { kpiScore: 61, totalScore: 64, bonus: 5, deduction: 2 },
    assignment: { canRejectEmployeeForm: true }
  }
}

/** 评分副本 envelope；complete=true 时草稿已填满（报送流刷新后保持可报送） */
function scoreEnvelope(
  complete = false,
  overrides: Partial<perfApi.ScoreEnvelope> = {}
): perfApi.ScoreEnvelope {
  return {
    staffId: 42,
    scoreCopy: { status: 'DRAFT' },
    scoreVersion: 5,
    templateSnapshot: { document: JSON.stringify(scaffold) },
    currentDraft: {
      kpiItems: [{ key: 'evaluator_kpi_1_score', score: complete ? 81 : null, remark: '' }],
      bonus: complete ? 5 : null,
      bonusReason: complete ? '' : null,
      deduction: complete ? 2 : null,
      deductionReason: complete ? '' : null,
      remark: '',
      computedScore: {
        kpiScore: complete ? 81 : null,
        bonus: complete ? 5 : null,
        deduction: complete ? 2 : null,
        totalScore: complete ? 84 : null
      }
    },
    ...overrides
  }
}

/** 保留失败 Result（业务拒收；reasonOf/isStale 族按 data.reasonCode 分类） */
function failedResult(reasonCode: string, details?: unknown[]) {
  return { code: -1, message: '业务拒收', data: { reasonCode, details } }
}

function findButton(host: VueWrapper, text: string) {
  return host.findAll('button').find((item) => item.text().trim() === text)
}

function findBodyButton(text: string) {
  return Array.from(document.body.querySelectorAll('button')).find(
    (b) => b.textContent!.trim() === text
  )
}

/** 弹窗确认复选框（旧 :473-477 确认门）：按文案定位并勾选 */
async function tickBodyCheckbox(text: string) {
  const box = Array.from(document.body.querySelectorAll('.el-checkbox')).find((el) =>
    (el.textContent || '').includes(text)
  )
  expect(box).toBeTruthy()
  await new DOMWrapper(box as HTMLElement).trigger('click')
  await nextTick()
}

async function settle() {
  await flushPromises()
  await nextTick()
  await nextTick()
  await flushPromises()
}

async function mountView(): Promise<{ w: VueWrapper; page: EvaluatorScorePageApi }> {
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [evaluatorScoreRoute]
  })
  await router.push('/performance/evaluator/score')
  await router.isReady()
  const w = mount(EvaluatorScoreView, {
    global: { plugins: [ElementPlus, createPinia(), router] },
    attachTo: document.body
  })
  await settle()
  return { w, page: w.vm.page }
}

function rendererOf(w: VueWrapper) {
  const renderer = w.findComponent(VFormJsonRenderer)
  expect(renderer.exists()).toBe(true)
  return renderer.vm
}

/** 通过渲染器 widget DOM 编辑一个绑定（同 selfFormView.spec 的编辑口径） */
async function editBinding(w: VueWrapper, binding: string, value: string) {
  const ctrl = rendererOf(w).getWidgetRef(binding)
  expect(ctrl && ctrl.$el).toBeTruthy()
  const textarea = ctrl!.$el!.querySelector('textarea')
  expect(textarea).not.toBeNull()
  await new DOMWrapper(textarea!).setValue(value)
  await new DOMWrapper(textarea!).trigger('change')
  await nextTick()
  await nextTick()
}

const defaultDir = () => dir([row(42, '张三'), row(43, '李四')])

beforeEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
  grantPerms(ALL_PERMS)
  mockElMessage()
  mockElMessageBoxConfirm('confirm')
  vi.spyOn(perfApi, 'discoverPeriods').mockResolvedValue(
    createDiscoveryResult([{ periodType: 'MONTHLY', periodKey: '2026-10' }])
  )
  vi.spyOn(perfApi, 'getScoreAssignments').mockResolvedValue(defaultDir())
  vi.spyOn(perfApi, 'getEvaluatorForm').mockResolvedValue(formEnvelope())
  vi.spyOn(perfApi, 'getScore').mockResolvedValue(scoreEnvelope())
  vi.spyOn(perfApi, 'saveScoreDraft').mockResolvedValue({ version: 6, totalScore: 88 })
  vi.spyOn(perfApi, 'rejectScore').mockResolvedValue({})
  vi.spyOn(perfApi, 'submitScores').mockResolvedValue({})
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('权限四码门与周期发现（旧 created :937-949 / mixin HANDLING）', () => {
  it('无 perf:score:read 整页无访问权限，不发起任何接口', async () => {
    grantPerms([])
    const { w } = await mountView()
    expect(w.text()).toContain('无访问权限')
    expect(w.text()).toContain('您没有查看考核人评分任务的权限')
    expect(perfApi.discoverPeriods).not.toHaveBeenCalled()
    expect(perfApi.getScoreAssignments).not.toHaveBeenCalled()
  })

  it('discover 以 entryClass=HANDLING 发起，钉死 serverDefault 后加载任务目录', async () => {
    const { w, page } = await mountView()
    expect(perfApi.discoverPeriods).toHaveBeenCalledWith({ entryClass: 'HANDLING' })
    expect(page.selectedPeriod).toEqual(period)
    expect(perfApi.getScoreAssignments).toHaveBeenCalledWith(period)
    expect(w.text()).toContain('张三')
    expect(w.text()).toContain('李四')
    expect(w.text()).toContain('共 2 人')
    expect(findButton(w, '报送评分（2人待报）')).toBeTruthy()
    expect(page.canSave).toBe(true)
    expect(page.canSubmit).toBe(true)
  })
})

describe('详情双读与业务态（旧 loadTarget :1211-1262）', () => {
  it('打开评分：view=EVALUATOR 双读落地，渲染器渲染，dirty 初始为 false', async () => {
    const { w, page } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    expect(page.scoreViewOpen).toBe(true)
    expect(perfApi.getEvaluatorForm).toHaveBeenCalledWith(42, period)
    expect(perfApi.getScore).toHaveBeenCalledWith(42, period)
    expect(w.findComponent(VFormJsonRenderer).exists()).toBe(true)
    expect(page.dirty).toBe(false)
    expect(w.text()).toContain('张三')
    expect(w.text()).toContain('员工备注')
  })

  it('getScore 拒收 PERF_SCORE_NOT_VISIBLE：scoreUnavailable 业务态而非错误', async () => {
    vi.spyOn(perfApi, 'getScore').mockRejectedValue(failedResult('PERF_SCORE_NOT_VISIBLE'))
    const { w, page } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    expect(page.scoreUnavailable).toBe(true)
    expect(w.text()).toContain('该员工尚未提交自评，暂不能评分')
    expect(w.text()).toContain('张三')
  })
})

describe('dirty 基线与保存命令（旧 PR#136 / buildScoreSaveCommand）', () => {
  it('编辑分数与备注后 dirty，三输入齐后实时总分 84；不完整时保存零请求', async () => {
    const { w, page } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    expect(page.dirty).toBe(false)
    await findButton(w, '保存草稿')!.trigger('click')
    await settle()
    expect(perfApi.saveScoreDraft).not.toHaveBeenCalled()
    await editBinding(w, 'evaluator_kpi_1_score', '81')
    expect(page.dirty).toBe(true)
    await editBinding(w, 'evaluator_bonus_score', '5')
    await editBinding(w, 'evaluator_deduction_score', '2')
    expect(page.liveScore.total).toBe(84)
    expect(w.text()).toContain('84')
  })

  it('保存成功：PUT 体 expectedVersion=scoreVersion(5)、kpiItems 只含考核人键、幂等键为字符串', async () => {
    const { w } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    await editBinding(w, 'evaluator_kpi_1_score', '80')
    await editBinding(w, 'evaluator_bonus_score', '5')
    await editBinding(w, 'evaluator_deduction_score', '2')
    await findButton(w, '保存草稿')!.trigger('click')
    await settle()
    await settle()
    expect(perfApi.saveScoreDraft).toHaveBeenCalledTimes(1)
    const call = vi.mocked(perfApi.saveScoreDraft).mock.calls[0]
    expect(call[0]).toBe(42)
    expect(call[1]).toMatchObject({
      period,
      kpiItems: [{ key: 'evaluator_kpi_1_score', score: 80, remark: null }],
      bonus: 5,
      deduction: 2,
      expectedVersion: 5
    })
    expect(JSON.stringify(call[1])).not.toContain('totalScore')
    expect(typeof call[2]).toBe('string')
    // 写成功后以 reopen=true 刷新任务目录（重开当前目标）
    expect(perfApi.getScoreAssignments).toHaveBeenCalledTimes(2)
  })

  it('传输层失败（非数字 code）冻结原命令；同键重放成功后解冻', async () => {
    const saveSpy = vi
      .spyOn(perfApi, 'saveScoreDraft')
      .mockRejectedValueOnce(new Error('网络中断'))
      .mockResolvedValueOnce({ version: 6, totalScore: 87 })
    const { w, page } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    await editBinding(w, 'evaluator_kpi_1_score', '70')
    await editBinding(w, 'evaluator_bonus_score', '5')
    await editBinding(w, 'evaluator_deduction_score', '2')
    await findButton(w, '保存草稿')!.trigger('click')
    await settle()
    expect(page.unknownCommand).not.toBeNull()
    expect(page.unknownCommand!.action).toBe('save')
    const frozenKey = saveSpy.mock.calls[0][2]
    expect(page.unknownCommand!.key).toBe(frozenKey)
    await page.retryUnknownCommand()
    await settle()
    await settle()
    expect(saveSpy).toHaveBeenCalledTimes(2)
    expect(saveSpy.mock.calls[1][2]).toBe(frozenKey)
    expect(page.unknownCommand).toBeNull()
  })

  it('stale 拒收置复核冻结并刷新；两路刷新落定后 acknowledgeReview 解除', async () => {
    vi.spyOn(perfApi, 'saveScoreDraft').mockRejectedValue(failedResult('PERF_STALE_VERSION'))
    const { w, page } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    await editBinding(w, 'evaluator_kpi_1_score', '60')
    await editBinding(w, 'evaluator_bonus_score', '5')
    await editBinding(w, 'evaluator_deduction_score', '2')
    await findButton(w, '保存草稿')!.trigger('click')
    await settle()
    await settle()
    expect(page.reviewRequired).toBe(true)
    expect(w.text()).toContain('我已重新核对')
    expect(page.reviewConfirmEnabled).toBe(true)
    page.acknowledgeReview()
    expect(page.reviewRequired).toBe(false)
  })

  it('PERF_PERIOD_CLOSED 拒收置 closedByServer 只读并触发刷新恢复（刷新挂起时标志保持）', async () => {
    vi.spyOn(perfApi, 'saveScoreDraft').mockRejectedValue(failedResult('PERF_PERIOD_CLOSED'))
    // 刷新恢复请求挂起：捕获 reopen 重置前的 closedByServer 瞬态
    // （旧 resetTargetSurface 在重开成功后清 closedByServer，同旧行为）。
    vi.spyOn(perfApi, 'getScoreAssignments')
      .mockResolvedValueOnce(defaultDir())
      .mockImplementation(() => new Promise<perfApi.ScoreAssignmentsData>(() => {}))
    const { w, page } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    await editBinding(w, 'evaluator_kpi_1_score', '60')
    await editBinding(w, 'evaluator_bonus_score', '5')
    await editBinding(w, 'evaluator_deduction_score', '2')
    await findButton(w, '保存草稿')!.trigger('click')
    await settle()
    expect(page.closedByServer).toBe(true)
    expect(page.readOnly).toBe(true)
    expect(perfApi.getScoreAssignments).toHaveBeenCalledTimes(2)
  })

  it('P0-4 防回归：saveScoreDraft 以 BusinessError(raw=Result) 拒绝时，结构化 details 正常解包到 serverScoreIssues', async () => {
    const businessErr = Object.assign(new Error('评分说明未填写'), {
      code: -1,
      raw: {
        code: -1,
        message: '评分说明未填写',
        data: {
          reasonCode: 'PERF_SCORE_EXPLANATION_REQUIRED',
          details: [
            {
              staffId: 42,
              code: 'PERF_SCORE_EXPLANATION_REQUIRED'
            }
          ]
        }
      }
    })
    vi.spyOn(perfApi, 'saveScoreDraft').mockRejectedValueOnce(businessErr)
    const { w, page } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    await editBinding(w, 'evaluator_kpi_1_score', '60')
    await editBinding(w, 'evaluator_bonus_score', '5')
    await editBinding(w, 'evaluator_deduction_score', '2')
    await findButton(w, '保存草稿')!.trigger('click')
    await settle()
    expect(page.serverScoreIssues).toHaveLength(1)
    expect(page.serverScoreIssues[0]).toMatchObject({
      staffId: 42,
      name: '张三',
      reasonCode: 'PERF_SCORE_EXPLANATION_REQUIRED'
    })
  })
})

describe('驳回（旧 confirmReject :1489-1516）', () => {
  async function openRejectDialog(w: VueWrapper) {
    await findButton(w, '驳回')!.trigger('click')
    await nextTick()
    const textarea = document.body.querySelector(
      'textarea[placeholder="请填写驳回原因（必填）"]'
    ) as HTMLTextAreaElement | null
    expect(textarea).not.toBeNull()
    return textarea!
  }

  it('reason 必填：空原因警告且不发请求', async () => {
    const { w } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    await openRejectDialog(w)
    await findBodyButton('确认驳回')!.click()
    await settle()
    expect(perfApi.rejectScore).not.toHaveBeenCalled()
  })

  it('驳回体：expectedVersion=form.version(11)、staffId/period/reason 零改动', async () => {
    const { w } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    const textarea = await openRejectDialog(w)
    await new DOMWrapper(textarea).setValue('材料不实')
    await findBodyButton('确认驳回')!.click()
    await settle()
    await settle()
    expect(perfApi.rejectScore).toHaveBeenCalledTimes(1)
    const call = vi.mocked(perfApi.rejectScore).mock.calls[0]
    expect(call[0]).toEqual({
      period,
      staffId: 42,
      reason: '材料不实',
      expectedVersion: 11
    })
    expect(typeof call[1]).toBe('string')
  })
})

describe('报送总流程（旧 runOverallSubmitFlow :1903-2010）', () => {
  it('单人报送：dirty 当前评分先保存再原子报送，items 取目录身份的 expectedVersion', async () => {
    vi.spyOn(perfApi, 'getScore').mockResolvedValue(scoreEnvelope(true))
    const { w } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    await editBinding(w, 'evaluator_kpi_1_score', '82')
    await findButton(w, '报送')!.trigger('click')
    await nextTick()
    await tickBodyCheckbox('我确认报送当前员工的评分')
    await findBodyButton('确认报送')!.click()
    await settle()
    await settle()
    await settle()
    expect(perfApi.saveScoreDraft).toHaveBeenCalledTimes(1)
    expect(vi.mocked(perfApi.saveScoreDraft).mock.calls[0][1]).toMatchObject({ expectedVersion: 5 })
    expect(perfApi.submitScores).toHaveBeenCalledTimes(1)
    const submitCall = vi.mocked(perfApi.submitScores).mock.calls[0]
    expect(submitCall[0]).toEqual({
      period,
      assignmentSetVersion: SET_VERSION,
      items: [{ staffId: 42, scoreCopyId: 7, expectedVersion: 3 }],
      confirm: true
    })
    expect(typeof submitCall[1]).toBe('string')
  })

  it('漂移停送：刷新后确认名单中有人已离开必报集合，整个流程停止', async () => {
    vi.spyOn(perfApi, 'getScore').mockResolvedValue(scoreEnvelope(true))
    vi.spyOn(perfApi, 'getScoreAssignments')
      .mockResolvedValueOnce(dir([row(42, '张三'), row(43, '李四')]))
      .mockResolvedValue(dir([row(42, '张三')]))
    const { w, page } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    await editBinding(w, 'evaluator_kpi_1_score', '83')
    // 批量弹窗：候选恒为完整必报集合（两人全选）
    page.openSubmitModal()
    await nextTick()
    expect(page.submitModal.selectedStaffIds).toEqual([42, 43])
    await tickBodyCheckbox('我确认报送已勾选的 2 名员工评分')
    await findBodyButton('确认报送')!.click()
    await settle()
    await settle()
    await settle()
    expect(perfApi.saveScoreDraft).toHaveBeenCalledTimes(1)
    expect(perfApi.submitScores).not.toHaveBeenCalled()
    expect(page.submitBlockers).toHaveLength(1)
    expect(page.submitBlockers[0]).toMatchObject({ staffId: 43, source: 'drift' })
    // 漂移员工已离开目录：staffNameOf 解析不到，按旧口径显示中性占位
    expect(page.submitBlockers[0].name).toBe('未命名员工')
  })

  it('报送传输层失败冻结命令；弹窗重放按冻结范围同键重试', async () => {
    // 干净且完整的当前草稿：不触发行级阻断，流程直达原子 POST
    vi.spyOn(perfApi, 'getScore').mockResolvedValue(scoreEnvelope(true))
    const submitSpy = vi
      .spyOn(perfApi, 'submitScores')
      .mockRejectedValueOnce(new Error('网络中断'))
      .mockResolvedValueOnce({})
    const { w, page } = await mountView()
    await findButton(w, '打开评分')!.trigger('click')
    await settle()
    page.openSubmitModal()
    await nextTick()
    await tickBodyCheckbox('我确认报送已勾选的 2 名员工评分')
    await findBodyButton('确认报送')!.click()
    await settle()
    await settle()
    expect(page.unknownCommand).not.toBeNull()
    expect(page.unknownCommand!.action).toBe('submit')
    const frozenKey = submitSpy.mock.calls[0][1]
    await page.retryUnknownCommand()
    await nextTick()
    await findBodyButton('重试报送')!.click()
    await settle()
    await settle()
    expect(submitSpy).toHaveBeenCalledTimes(2)
    expect(submitSpy.mock.calls[1][1]).toBe(frozenKey)
    expect(page.unknownCommand).toBeNull()
    expect(page.submitModal.visible).toBe(false)
  })

  it('T-0087 CSP 合规：校验提示条目使用 button.issue-link 替代 javascript: 伪协议且点击可定位', async () => {
    const { w, page } = await mountView()
    page.serverScoreIssues = [
      { staffId: 42, name: '张三', reasonCode: 'PERF_REMARK_REQUIRED', text: '请补齐备注' }
    ]
    page.submitBlockers = [{ staffId: 42, name: '张三', reasons: ['尚未填写'], source: 'current' }]
    await nextTick()
    expect(w.find('a[href^="javascript:"]').exists()).toBe(false)
    const buttons = w.findAll('button.issue-link')
    expect(buttons).toHaveLength(2)
    expect(buttons[0].attributes('type')).toBe('button')
    expect(buttons[1].attributes('type')).toBe('button')
    await buttons[0].trigger('click')
    await settle()
    expect(page.scoreViewOpen).toBe(true)
    expect(w.find('a[href^="javascript:"]').exists()).toBe(false)
  })
})
