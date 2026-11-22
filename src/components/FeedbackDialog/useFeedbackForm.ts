/**
 * 双模式问题报错 / 优化建议表单状态管理（T-0074）
 * 通过 createInitialForm() 保证弹窗每次重开全量重置，严禁局部覆盖残留旧态。
 */

import { computed, reactive, ref } from 'vue'
import {
  FEEDBACK_BUG_TAGS,
  FEEDBACK_MAX_LENGTH,
  buildFeedbackPayload,
  collectEnvironmentSnapshot,
  formatFlowContextSummary,
  type FeedbackEnvironmentSnapshot,
  type FeedbackFlowContext,
  type FeedbackMode
} from '@/core/feedback'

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

export function useFeedbackForm(initialMode: FeedbackMode = 'bug') {
  const form = reactive<FeedbackFormState>(createInitialForm(initialMode))
  const submitting = ref<boolean>(false)
  const showDiagnosticsDetail = ref<boolean>(false)
  const environmentSnapshot = ref<FeedbackEnvironmentSnapshot>(collectEnvironmentSnapshot())

  const isBugMode = computed<boolean>(() => form.mode === 'bug')

  const canSubmit = computed<boolean>(() => {
    const hasText = form.content.trim().length > 0
    if (form.mode === 'bug') {
      return form.selectedTags.length > 0 || hasText
    }
    return hasText
  })

  const flowContextSummary = computed<string>(() => {
    return formatFlowContextSummary(environmentSnapshot.value.flowContext)
  })

  const previewPayload = computed<string>(() => {
    return buildFeedbackPayload({
      mode: form.mode,
      tags: form.selectedTags,
      content: form.content,
      includeDiagnostics: form.mode === 'bug' && form.includeDiagnostics,
      environment: environmentSnapshot.value
    })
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

  function refreshEnvironment(options?: {
    routePath?: string
    flowContext?: FeedbackFlowContext
  }): void {
    environmentSnapshot.value = collectEnvironmentSnapshot(options)
  }

  function resetForm(
    mode: FeedbackMode = 'bug',
    options?: { routePath?: string; flowContext?: FeedbackFlowContext }
  ): void {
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
