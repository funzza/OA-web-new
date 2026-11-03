import { describe, it, expect } from 'vitest'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import type { FlowState } from '@/flow/types'

describe('流程动作按钮显隐解析 (resolveFlowActions)', () => {
  const baseState: FlowState = {
    isAdmin: false,
    isH: false,
    isFormEdit: false,
    isRecall: false,
    isOprate: false,
    isCancel: false,
    statusBadgeText: '查看中',
    showOpinionBox: false
  }

  it('归档态 (isH = true)：全部业务操作隐藏，仅保留打印控制', () => {
    const state: FlowState = { ...baseState, isH: true, isFormEdit: true, isOprate: true }
    const actions = resolveFlowActions(state, { canPrint: true })

    expect(actions.showSave).toBe(false)
    expect(actions.showSubmit).toBe(false)
    expect(actions.showFinishProc).toBe(false)
    expect(actions.showBackDirect).toBe(false)
    expect(actions.showRecall).toBe(false)
    expect(actions.showCancel).toBe(false)
    expect(actions.showPrint).toBe(true)
  })

  it('编辑态 (isFormEdit = true)：展示保存与提交申请按钮', () => {
    const state: FlowState = { ...baseState, isFormEdit: true }
    const actions = resolveFlowActions(state)

    expect(actions.showSave).toBe(true)
    expect(actions.showSubmit).toBe(true)
    expect(actions.showFinishProc).toBe(false)
    expect(actions.showBackDirect).toBe(false)
  })

  it('编辑态禁用保存/提交覆盖项生效', () => {
    const state: FlowState = { ...baseState, isFormEdit: true }
    const actions = resolveFlowActions(state, { disableSave: true, disableSubmit: true })

    expect(actions.showSave).toBe(false)
    expect(actions.showSubmit).toBe(false)
  })

  it('操作态 (isOprate = true)：展示提交(调度)、回退与撤销', () => {
    const state: FlowState = { ...baseState, isOprate: true, isCancel: true }
    const actions = resolveFlowActions(state)

    expect(actions.showFinishProc).toBe(true)
    expect(actions.showBackDirect).toBe(true)
    expect(actions.showCancel).toBe(true)
    expect(actions.showSave).toBe(false)
  })

  it('报销扩展：accountInvalidFlag 为 true 时阻断提交、回退与撤销', () => {
    const state: FlowState = { ...baseState, isOprate: true, isCancel: true }
    const actions = resolveFlowActions(state, { accountInvalidFlag: true })

    expect(actions.showFinishProc).toBe(false)
    expect(actions.showBackDirect).toBe(false)
    expect(actions.showCancel).toBe(false)
  })

  it('出纳节点：isCashier 为 true 时隐藏普通审批提交，展示打印', () => {
    const state: FlowState = { ...baseState, isOprate: true }
    const actions = resolveFlowActions(state, { isCashier: true })

    expect(actions.showFinishProc).toBe(false)
    expect(actions.showBackDirect).toBe(true)
    expect(actions.showPrint).toBe(true)
  })

  it('打印权限支持 isSubmitPaperDocuments 与显式 canPrint 开启', () => {
    const state: FlowState = { ...baseState }
    expect(resolveFlowActions(state, { isSubmitPaperDocuments: true }).showPrint).toBe(true)
    expect(resolveFlowActions(state, { canPrint: true }).showPrint).toBe(true)
    expect(resolveFlowActions(state, { canPrint: false, isCashier: true }).showPrint).toBe(false)
  })

  it('撤回态 (isRecall = true)：展示撤回按钮', () => {
    const state: FlowState = { ...baseState, isRecall: true }
    const actions = resolveFlowActions(state)

    expect(actions.showRecall).toBe(true)
    expect(actions.showFinishProc).toBe(false)
  })
})
