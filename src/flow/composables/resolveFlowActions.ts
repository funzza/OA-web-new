/**
 * 流程操作栏按钮显隐解析器
 * 对照旧前端：HolidayApply.vue:17-24 与 WorkflowActionBar.vue:10-19
 */

import type { FlowState, FlowActionOverrides, FlowActionVisibility } from '../types'

/**
 * 纯函数：根据当前流程状态与业务扩展项解析各操作按钮显隐
 */
export function resolveFlowActions(
  state: FlowState,
  overrides?: FlowActionOverrides
): FlowActionVisibility {
  const accountInvalid = Boolean(overrides?.accountInvalidFlag)
  const isCashier = Boolean(overrides?.isCashier)
  const isSubmitPaper = Boolean(overrides?.isSubmitPaperDocuments)

  // 打印按钮显隐（WorkflowActionBar.vue:10 支持出纳/交单节点或业务显式 canPrint）
  const showPrint =
    overrides?.canPrint !== undefined ? Boolean(overrides.canPrint) : isCashier || isSubmitPaper

  // 处于归档只读态时，除打印外全部业务动作均不可见 (HolidayApply.vue:17)
  if (state.isH) {
    return {
      showSave: false,
      showSubmit: false,
      showFinishProc: false,
      showBackDirect: false,
      showRecall: false,
      showCancel: false,
      showPrint
    }
  }

  // 保存与提交：仅在编辑态且未被显式禁用时显示 (HolidayApply.vue:22-23)
  const showSave = state.isFormEdit && !overrides?.disableSave
  const showSubmit = state.isFormEdit && !overrides?.disableSubmit

  // 审批提交调度：处于操作态、非出纳节点且账户无异常 (WorkflowActionBar.vue:15)
  const showFinishProc = state.isOprate && !accountInvalid && !isCashier

  // 回退：处于操作态且账户无异常 (WorkflowActionBar.vue:14)
  const showBackDirect = state.isOprate && !accountInvalid

  // 撤回：处于可撤回态 (HolidayApply.vue:19, WorkflowActionBar.vue:13)
  const showRecall = state.isRecall

  // 撤销：处于可撤销态且账户无异常 (HolidayApply.vue:18, WorkflowActionBar.vue:12)
  const showCancel = state.isCancel && !accountInvalid

  return {
    showSave,
    showSubmit,
    showFinishProc,
    showBackDirect,
    showRecall,
    showCancel,
    showPrint
  }
}
