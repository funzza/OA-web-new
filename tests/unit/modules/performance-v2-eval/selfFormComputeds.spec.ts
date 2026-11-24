/**
 * T-0039 员工自评页计算属性单测
 * 覆盖实时总分（INCOMPLETE/INVALID/OK）、scoreReconcileNote 的 dirty 掩蔽与
 * 不一致提示、只读原因优先级、保存/提交门与 unknownCommand 兼容、
 * submitFlowWillSaveFirst（dirty || REJECTED）。
 */
import { describe, it, expect } from 'vitest'
import scaffold from '../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import { createSelfFormSaveBody } from './evalTestFixtures'
import { createSelfFormState } from '@/modules/performance-v2-eval/composables/selfFormState'
import type { SelfFormEntryMeta } from '@/modules/performance-v2-eval/composables/selfFormEntries'
import { useSelfFormComputed } from '@/modules/performance-v2-eval/composables/useSelfFormComputed'
import type { VFormDocument } from '@/flow/dynamic-form'

const doc = () => JSON.parse(JSON.stringify(scaffold)) as VFormDocument

const period = { periodType: 'MONTHLY', periodKey: '2026-10' }

const pendingEntry: SelfFormEntryMeta = {
  periodType: 'MONTHLY',
  periodKey: '2026-10',
  formId: 3,
  state: 'DRAFT',
  selfReportDeadlineAt: null,
  hardLockAt: null,
  readOnlyReason: '',
  listKind: 'pending'
}

function wired() {
  const state = createSelfFormState()
  const computeds = useSelfFormComputed(state)
  return { state, computeds }
}

function loadDraftForm(state: ReturnType<typeof createSelfFormState>) {
  state.activeEntry.value = pendingEntry
  state.canReport.value = true
  state.form.value = { version: 7, templateVersion: 3, state: 'DRAFT' }
  state.snapshotDocument.value = doc()
  state.computedScore.value = { kpiScore: 70, bonus: 5, deduction: 2, totalScore: 73 }
  state.formData.value = {
    self_kpi_1_score: 70,
    self_kpi_1_completion: 'x',
    self_bonus_score: 5,
    self_deduction_score: 2,
    self_kpi_score_total: 70,
    self_adjustment_score_total: 3,
    self_total_score: 73
  }
}

describe('实时总分 liveScore（total = max(0, kpiTotal + bonus - deduction)）', () => {
  it('快照缺失恒 INCOMPLETE', () => {
    const { state, computeds } = wired()
    expect(computeds.liveScore.value).toEqual({ status: 'INCOMPLETE', total: null, message: null })
    expect(computeds.liveScoreDisplay.value).toBe('—')
    expect(computeds.liveScoreMessage.value).toBeNull()
    expect(state.canRead.value).toBe(false)
  })

  it('OK：kpiTotal≤100、bonus∈[0,20]、deduction≥0 时给出 total/kpiTotal/adjustment', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    expect(computeds.liveScore.value).toEqual({
      status: 'OK',
      total: 73,
      message: null,
      kpiTotal: 70,
      adjustment: 3
    })
    expect(computeds.liveScoreDisplay.value).toBe(73)
  })

  it('INCOMPLETE：任一必填分数缺失则 total=null', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    state.formData.value = { ...state.formData.value, self_deduction_score: '' }
    expect(computeds.liveScore.value.status).toBe('INCOMPLETE')
    expect(computeds.liveScore.value.total).toBeNull()
    expect(computeds.liveScoreDisplay.value).toBe('—')
  })

  it('INVALID：加分越界给出中文 message 且 total=null', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    state.formData.value = { ...state.formData.value, self_bonus_score: 25 }
    expect(computeds.liveScore.value.status).toBe('INVALID')
    expect(computeds.liveScore.value.total).toBeNull()
    expect(computeds.liveScoreMessage.value).toBe('加分需为 0 ~ 20 的整数')
  })

  it('INVALID：KPI 合计超 100、负数分数、减分为负', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    state.formData.value = { ...state.formData.value, self_kpi_1_score: 120 }
    expect(computeds.liveScore.value.status).toBe('INVALID')
    expect(computeds.liveScoreMessage.value).toBe('各项分数合计不能超过 100')
    state.formData.value = { ...state.formData.value, self_kpi_1_score: -1 }
    expect(computeds.liveScoreMessage.value).toBe('各项分数不能为负数')
    state.formData.value = {
      ...state.formData.value,
      self_kpi_1_score: 70,
      self_deduction_score: -3
    }
    expect(computeds.liveScoreMessage.value).toBe('减分不能为负数')
  })

  it('负总分截为 0', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    state.formData.value = { ...state.formData.value, self_deduction_score: 200 }
    expect(computeds.liveScore.value).toMatchObject({ status: 'OK', total: 0 })
  })
})

describe('行级问题清单 liveScoreIssues', () => {
  it('缺失/无效行给行级中文文案，内部 key 不外露到 message', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    state.formData.value = { self_kpi_1_score: '', self_bonus_score: '', self_deduction_score: '' }
    const items = computeds.liveScoreIssues.value
    expect(items.map((item) => item.message)).toEqual([
      '考核项1分数未填写',
      '加分未填写',
      '减分未填写'
    ])
    expect(items[0].binding).toBe('self_kpi_1_score')
    // 冻结口径（旧 scoreFormValidation.js:167-203 原样）：KPI 行非整数给「需填写整数」，
    // 加分/减分不可解析一律归「未填写」（缺失类）
    state.formData.value = { ...state.formData.value, self_kpi_1_score: 'abc' }
    expect(computeds.liveScoreIssues.value.map((item) => item.message)).toContain(
      '考核项1分数需填写整数'
    )
    state.formData.value = { ...state.formData.value, self_kpi_1_score: '', self_bonus_score: 25 }
    expect(computeds.liveScoreIssues.value.map((item) => item.message)).toContain(
      '加分需为 0 ~ 20 的整数'
    )
  })
})

describe('scoreReconcileNote（非 dirty 才对比服务端 totalScore）', () => {
  it('一致返回空串；dirty 掩蔽；不一致给核对文案', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    expect(computeds.scoreReconcileNote.value).toBe('')
    state.dirty.value = true
    expect(computeds.scoreReconcileNote.value).toBe('')
    state.dirty.value = false
    state.formData.value = { ...state.formData.value, self_kpi_1_score: 80 }
    expect(computeds.scoreReconcileNote.value).toBe(
      '当前总分与已保存的总分不一致（当前 83，已保存 73）。请核对后再继续。'
    )
  })

  it('服务端 totalScore 缺失不做核对', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    state.computedScore.value = { kpiScore: 70, bonus: 5, deduction: 2, totalScore: null }
    expect(computeds.scoreReconcileNote.value).toBe('')
  })
})

describe('只读与原因优先级（旧 readOnlyReason :420-431）', () => {
  it('提交后冻结优先于 history；history 依次 entry.readOnlyReason > SUBMITTED > 只可查看', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    state.postSubmitRefreshPending.value = true
    expect(computeds.readOnly.value).toBe(true)
    expect(computeds.readOnlyReason.value).toBe('提交已完成，正在读取最新任务')

    state.postSubmitRefreshPending.value = false
    state.activeEntry.value = { ...pendingEntry, listKind: 'history', readOnlyReason: '历史原因' }
    expect(computeds.readOnlyReason.value).toBe('历史原因')
    state.activeEntry.value = { ...pendingEntry, listKind: 'history', readOnlyReason: '' }
    expect(computeds.readOnlyReason.value).toBe('当前记录只可查看')
    state.form.value = { ...state.form.value!, state: 'SUBMITTED' }
    expect(computeds.readOnlyReason.value).toBe('已提交，不可再改')
  })

  it('closedByServer > 无填报权限 > 任务不可办理', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    state.closedByServer.value = true
    expect(computeds.readOnlyReason.value).toBe('本期填报已关闭或锁定')
    state.closedByServer.value = false
    state.canReport.value = false
    expect(computeds.readOnlyReason.value).toBe('无填报权限')
    expect(computeds.readOnly.value).toBe(true)
    state.canReport.value = true
    state.activeEntry.value = null
    expect(computeds.readOnlyReason.value).toBe('当前任务不可办理')
  })

  it('historyMode 依 activeEntry.listKind 判定', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    expect(computeds.historyMode.value).toBe(false)
    state.activeEntry.value = { ...pendingEntry, listKind: 'history' }
    expect(computeds.historyMode.value).toBe(true)
    expect(computeds.readOnly.value).toBe(true)
  })
})

describe('保存/提交门与 unknownCommand 兼容（旧 :491-509）', () => {
  it('canSaveNow 要求 form+snapshot+周期就绪且非复核/忙/冻结', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    expect(computeds.canSaveNow.value).toBe(true)
    state.reviewRequired.value = true
    expect(computeds.canSaveNow.value).toBe(false)
    state.reviewRequired.value = false
    state.saving.value = true
    expect(computeds.canSaveNow.value).toBe(false)
    state.saving.value = false
    state.unknownCommand.value = {
      action: 'submit',
      body: { period, expectedVersion: 1, confirm: true },
      key: 'k'
    }
    expect(computeds.canSaveNow.value).toBe(false)
    state.unknownCommand.value = { action: 'save', body: createSelfFormSaveBody(), key: 'k' }
    expect(computeds.canSaveNow.value).toBe(true)
  })

  it('canInvokeSubmit 走 canInvokeSelfSubmit 流程门（完整性在点击时拦截）', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    expect(computeds.canInvokeSubmit.value).toBe(true)
    state.form.value = { ...state.form.value!, state: 'SUBMITTED' }
    expect(computeds.canInvokeSubmit.value).toBe(false)
    state.form.value = { ...state.form.value!, state: 'DRAFT' }
    state.unknownCommand.value = { action: 'save', body: createSelfFormSaveBody(), key: 'k' }
    expect(computeds.canInvokeSubmit.value).toBe(false)
  })

  it('canSubmitNow 叠加本地完整性', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    expect(computeds.canSubmitNow.value).toBe(true)
    state.formData.value = { ...state.formData.value, self_bonus_score: '' }
    expect(computeds.canSubmitNow.value).toBe(false)
  })

  it('submitFlowWillSaveFirst：dirty 或 REJECTED 先保存', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    expect(computeds.submitFlowWillSaveFirst.value).toBe(false)
    state.dirty.value = true
    expect(computeds.submitFlowWillSaveFirst.value).toBe(true)
    state.dirty.value = false
    state.form.value = { ...state.form.value!, state: 'REJECTED' }
    expect(computeds.submitFlowWillSaveFirst.value).toBe(true)
  })
})

describe('任务选择器可见性（旧 :398-409）', () => {
  it('loaded 且无 activeEntry 且无阻塞错误才显示', () => {
    const { state, computeds } = wired()
    expect(computeds.showTaskChooser.value).toBe(false)
    state.entries.loaded = true
    expect(computeds.showTaskChooser.value).toBe(true)
    // 阻塞态要求 !loaded（首次加载失败）；loaded 后的 error 是非阻塞条
    state.entries.error = 'x'
    expect(computeds.showBlockingEntriesState.value).toBe(false)
    expect(computeds.showTaskChooser.value).toBe(true)
    state.entries.loaded = false
    expect(computeds.showBlockingEntriesState.value).toBe(true)
    expect(computeds.showTaskChooser.value).toBe(false)
    state.entries.error = null
    state.entries.loaded = true
    state.activeEntry.value = pendingEntry
    expect(computeds.showTaskChooser.value).toBe(false)
  })

  it('showBackToTasks：activeEntry + 非 history + pending>1', () => {
    const { state, computeds } = wired()
    loadDraftForm(state)
    expect(computeds.showBackToTasks.value).toBe(false)
    state.entries.pending = [pendingEntry, { ...pendingEntry, periodKey: '2026-11' }]
    expect(computeds.showBackToTasks.value).toBe(true)
    state.activeEntry.value = { ...pendingEntry, listKind: 'history' }
    expect(computeds.showBackToTasks.value).toBe(false)
  })
})
