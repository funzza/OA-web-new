/**
 * 双模式问题报错 / 优化建议表单状态管理（T-0074 / T-0102 精修）
 * 通过 createInitialForm() 保证弹窗每次重开全量重置，严禁局部覆盖残留旧态。
 */

import { computed, reactive, ref } from 'vue'
import {
  FEEDBACK_BUG_TAGS,
  FEEDBACK_MAX_LENGTH,
  FEEDBACK_TRUNCATED_SUFFIX,
  buildFeedbackPayload,
  collectEnvironmentSnapshot,
  formatFlowContextSummary,
  sanitizeDiagnosticText,
  truncateUtf16Safe,
  type FeedbackEnvironmentSnapshot,
  type FeedbackFlowContext,
  type FeedbackMode
} from '@/core/feedback'

/** 反馈弹窗接收的流程上下文（兼容既有 flowTitle 与 T-0103/T-0104 透传的 flowName / nodeName） */
export interface FeedbackDialogFlowContext extends FeedbackFlowContext {
  /** 流程名称别名（未提供 flowTitle 时自动归一化至 flowTitle） */
  flowName?: string
  /** 当前审批节点名称 */
  nodeName?: string
}

export interface FeedbackFormState {
  /** 当前模式：问题报错 / 优化建议 */
  mode: FeedbackMode
  /** 已选中的快捷问题标签（仅 bug 模式生效） */
  selectedTags: string[]
  /** 用户填写的补充描述或优化建议正文 */
  content: string
  /** 是否附带脱敏现场诊断上下文（bug 默认开启，suggestion 默认关闭） */
  includeDiagnostics: boolean
}

export interface FeedbackResetOptions {
  routePath?: string
  flowContext?: FeedbackDialogFlowContext
  contextHint?: string
}

/**
 * 工厂函数：每次调用返回全新表单初值，确保弹窗重开全字段重置
 */
export function createInitialForm(initialMode: FeedbackMode = 'bug'): FeedbackFormState {
  return {
    mode: initialMode,
    selectedTags: [],
    content: '',
    includeDiagnostics: initialMode === 'bug'
  }
}

function normalizeFlowContext(
  flowContext?: FeedbackDialogFlowContext
): FeedbackFlowContext | undefined {
  if (!flowContext) {
    return undefined
  }
  const resolvedTitle =
    (flowContext.flowTitle && flowContext.flowTitle.trim()) ||
    (flowContext.flowName && flowContext.flowName.trim()) ||
    undefined
  return {
    flowTitle: resolvedTitle,
    wfId: flowContext.wfId,
    wfInstId: flowContext.wfInstId,
    procInstId: flowContext.procInstId,
    taskId: flowContext.taskId
  }
}

function appendExtraDiagnosticLines(basePayload: string, extraLines: string[]): string {
  if (extraLines.length === 0) {
    return basePayload
  }
  const extraBlock = `\n${extraLines.join('\n')}`
  const merged = `${basePayload}${extraBlock}`
  if (merged.length <= FEEDBACK_MAX_LENGTH) {
    return merged
  }
  if (
    basePayload.length >= FEEDBACK_MAX_LENGTH ||
    basePayload.endsWith(FEEDBACK_TRUNCATED_SUFFIX)
  ) {
    return truncateUtf16Safe(basePayload, FEEDBACK_MAX_LENGTH)
  }
  const budget = FEEDBACK_MAX_LENGTH - FEEDBACK_TRUNCATED_SUFFIX.length
  if (budget <= 0) {
    return truncateUtf16Safe(merged, FEEDBACK_MAX_LENGTH)
  }
  const clipped = truncateUtf16Safe(merged, budget)
  return `${clipped}${FEEDBACK_TRUNCATED_SUFFIX}`
}

export function useFeedbackForm(initialMode: FeedbackMode = 'bug') {
  const form = reactive<FeedbackFormState>(createInitialForm(initialMode))
  const submitting = ref<boolean>(false)
  const showDiagnosticsDetail = ref<boolean>(false)
  const environmentSnapshot = ref<FeedbackEnvironmentSnapshot>(collectEnvironmentSnapshot())
  const sanitizedContextHint = ref<string>('')
  const sanitizedNodeName = ref<string>('')

  const isBugMode = computed<boolean>(() => form.mode === 'bug')

  const canSubmit = computed<boolean>(() => {
    const hasText = form.content.trim().length > 0
    if (form.mode === 'bug') {
      return form.selectedTags.length > 0 || hasText
    }
    return hasText
  })

  const flowContextSummary = computed<string>(() => {
    const baseSummary = formatFlowContextSummary(environmentSnapshot.value.flowContext)
    if (!sanitizedNodeName.value) {
      return baseSummary
    }
    return baseSummary
      ? `${baseSummary}, 节点=${sanitizedNodeName.value}`
      : `节点=${sanitizedNodeName.value}`
  })

  const previewPayload = computed<string>(() => {
    const basePayload = buildFeedbackPayload({
      mode: form.mode,
      tags: form.selectedTags,
      content: form.content,
      includeDiagnostics: form.mode === 'bug' && form.includeDiagnostics,
      environment: environmentSnapshot.value
    })

    if (form.mode !== 'bug' || !form.includeDiagnostics) {
      return basePayload
    }

    const extraLines: string[] = []
    if (sanitizedNodeName.value) {
      extraLines.push(`当前节点: ${sanitizedNodeName.value}`)
    }
    if (sanitizedContextHint.value) {
      extraLines.push(`异常上下文: ${sanitizedContextHint.value}`)
    }

    return appendExtraDiagnosticLines(basePayload, extraLines)
  })

  const payloadLength = computed<number>(() => previewPayload.value.length)

  function setMode(nextMode: FeedbackMode): void {
    if (form.mode === nextMode) {
      return
    }
    form.mode = nextMode
    form.includeDiagnostics = nextMode === 'bug'
    if (nextMode === 'suggestion') {
      showDiagnosticsDetail.value = false
    }
  }

  function toggleTag(tag: string): void {
    const idx = form.selectedTags.indexOf(tag)
    if (idx === -1) {
      form.selectedTags.push(tag)
    } else {
      form.selectedTags.splice(idx, 1)
    }
  }

  function refreshEnvironment(options?: FeedbackResetOptions): void {
    environmentSnapshot.value = collectEnvironmentSnapshot({
      routePath: options?.routePath,
      flowContext: normalizeFlowContext(options?.flowContext)
    })
    sanitizedNodeName.value = options?.flowContext?.nodeName
      ? sanitizeDiagnosticText(options.flowContext.nodeName)
      : ''
    sanitizedContextHint.value = options?.contextHint
      ? sanitizeDiagnosticText(options.contextHint)
      : ''
  }

  function resetForm(mode: FeedbackMode = 'bug', options?: FeedbackResetOptions): void {
    const fresh = createInitialForm(mode)
    form.mode = fresh.mode
    form.selectedTags = [...fresh.selectedTags]
    form.content = fresh.content
    form.includeDiagnostics = fresh.includeDiagnostics
    submitting.value = false
    showDiagnosticsDetail.value = false
    refreshEnvironment(options)
  }

  return {
    bugTags: FEEDBACK_BUG_TAGS,
    maxLength: FEEDBACK_MAX_LENGTH,
    form,
    submitting,
    showDiagnosticsDetail,
    environmentSnapshot,
    sanitizedContextHint,
    sanitizedNodeName,
    isBugMode,
    canSubmit,
    flowContextSummary,
    previewPayload,
    payloadLength,
    setMode,
    toggleTag,
    refreshEnvironment,
    resetForm
  }
}
