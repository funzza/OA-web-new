/**
 * 流程上下文与全局顶栏反馈事件桥联动（T-0104 对接 T-0103 useFeedbackBridge.ts）
 * - 挂载及流程元信息/状态变更时通过 `oa:flow-context-change` 实时上报 flowContext；
 * - 卸载时派发 `detail: null` 清理残留上下文；
 * - 暴露 `openGlobalFeedback()` 经 `oa:open-feedback` 唤起全局反馈弹窗（供 H5 窄屏轻量入口复用）；
 * - 零反向依赖 `src/layouts/`，仅通过全局 CustomEvent 契约解耦通信。
 */

import { computed, onMounted, onUnmounted, watch, type ComputedRef } from 'vue'
import type { FeedbackDialogFlowContext } from '@/components/FeedbackDialog/useFeedbackForm'
import type { FeedbackMode } from '@/core/feedback'

export const OA_OPEN_FEEDBACK_EVENT = 'oa:open-feedback'
export const OA_FLOW_CONTEXT_CHANGE_EVENT = 'oa:flow-context-change'

export interface FlowFeedbackContextSource {
  title: string
  wfId?: number | string | null
  wfInstId?: number | string | null
  procInstId?: number | string | null
  taskId?: number | string | null
  nodeName?: string
}

function isNonEmptyId(val: number | string | null | undefined): val is number | string {
  return val !== undefined && val !== null && String(val).trim() !== ''
}

function buildFlowFeedbackContext(source: FlowFeedbackContextSource): FeedbackDialogFlowContext {
  const title = source.title.trim()
  const nodeName = source.nodeName?.trim()
  const ctx: FeedbackDialogFlowContext = {}
  if (title) {
    ctx.flowTitle = title
    ctx.flowName = title
  }
  if (isNonEmptyId(source.wfId)) ctx.wfId = source.wfId
  if (isNonEmptyId(source.wfInstId)) ctx.wfInstId = source.wfInstId
  if (isNonEmptyId(source.procInstId)) ctx.procInstId = source.procInstId
  if (isNonEmptyId(source.taskId)) ctx.taskId = source.taskId
  if (nodeName) ctx.nodeName = nodeName
  return ctx
}

export function dispatchFlowContextChange(ctx: FeedbackDialogFlowContext | null): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return
  window.dispatchEvent(new CustomEvent(OA_FLOW_CONTEXT_CHANGE_EVENT, { detail: ctx }))
}

export function dispatchOpenGlobalFeedback(
  flowContext?: FeedbackDialogFlowContext,
  initialMode: FeedbackMode = 'bug'
): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return
  window.dispatchEvent(
    new CustomEvent(OA_OPEN_FEEDBACK_EVENT, {
      detail: {
        initialMode,
        flowContext
      }
    })
  )
}

export function useFlowFeedbackContext(getSource: () => FlowFeedbackContextSource): {
  flowFeedbackContext: ComputedRef<FeedbackDialogFlowContext>
  openGlobalFeedback: (mode?: FeedbackMode) => void
} {
  const flowFeedbackContext = computed<FeedbackDialogFlowContext>(() =>
    buildFlowFeedbackContext(getSource())
  )

  const contextSignature = computed(() => JSON.stringify(flowFeedbackContext.value))

  onMounted(() => {
    dispatchFlowContextChange(flowFeedbackContext.value)
  })

  watch(contextSignature, () => {
    dispatchFlowContextChange(flowFeedbackContext.value)
  })

  onUnmounted(() => {
    dispatchFlowContextChange(null)
  })

  function openGlobalFeedback(mode: FeedbackMode = 'bug'): void {
    dispatchOpenGlobalFeedback(flowFeedbackContext.value, mode)
  }

  return {
    flowFeedbackContext,
    openGlobalFeedback
  }
}
