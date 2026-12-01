/**
 * 顶栏反馈轻胶囊状态、跨层 oa:open-feedback 事件桥与流程上下文自动注入（T-0103）
 * - 对接 T-0102 OaErrorState（mode + contextHint）与 T-0104 FlowShell（flowContext / flowName / nodeName）；
 * - 灰度期 14 天内展示一次性提示小点，点击后经 swStorage 按用户永久记已点消失；
 * - 严禁直调 localStorage，统一走 swStorage；卸载完整解绑 window 事件监听。
 */

import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { FeedbackDialogFlowContext } from '@/components/FeedbackDialog/useFeedbackForm'
import type { FeedbackMode } from '@/core/feedback'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'

export const OA_OPEN_FEEDBACK_EVENT = 'oa:open-feedback'
export const OA_FLOW_CONTEXT_CHANGE_EVENT = 'oa:flow-context-change'

/** 灰度期反馈胶囊提示点有效窗口：14 天 */
export const FEEDBACK_PILL_DOT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000

const FEEDBACK_SEEN_KEY_PREFIX = 'oa_feedback_pill_seen_v1:'
const FEEDBACK_FIRST_SEEN_KEY_PREFIX = 'oa_feedback_pill_first_seen_v1:'

/** 流程列表/大厅路由（非具体流程表单页，不自动推导流程单上下文） */
const NON_FORM_FLOW_PATHS: ReadonlySet<string> = new Set([
  '/flow',
  '/flow/new',
  '/flow/newmod',
  '/flow/index',
  '/flow/waitdeal',
  '/flow/dealed',
  '/flow/search',
  '/flow/control',
  '/flow/mod',
  '/flow/type',
  '/flow/typemod',
  '/flow/wf',
  '/flow/wfmod',
  '/flow/tache',
  '/flow/procmod',
  '/flow/wfapp',
  '/flow/rulegroup'
])

export interface OpenFeedbackEventDetail {
  initialMode?: FeedbackMode
  mode?: FeedbackMode
  contextHint?: string
  routePath?: string
  flowContext?: FeedbackDialogFlowContext
}

const activeFlowContextRef = ref<FeedbackDialogFlowContext | null>(null)

/** 供流程页/FlowShell（T-0104）直接注册或清理当前流程上下文 */
export function setActiveFlowFeedbackContext(ctx: FeedbackDialogFlowContext | null): void {
  activeFlowContextRef.value = ctx ? { ...ctx } : null
}

/** 供流程页卸载或单测复位清理上下文 */
export function clearActiveFlowFeedbackContext(): void {
  activeFlowContextRef.value = null
}

/** 读取当前已注册的流程反馈上下文（只读快照） */
export function getActiveFlowFeedbackContext(): FeedbackDialogFlowContext | null {
  return activeFlowContextRef.value
}

function resolveFeedbackUserKey(
  userInfo: {
    userId?: number | string
    staffId?: number | string
    loginCode?: string
  } | null
): string {
  const id = userInfo?.userId ?? userInfo?.staffId ?? userInfo?.loginCode
  const text = id !== undefined && id !== null ? String(id).trim() : ''
  return text || 'guest'
}

function readQueryScalar(raw: unknown): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (value === undefined || value === null) return undefined
  const text = String(value).trim()
  return text !== '' ? text : undefined
}

function normalizeMode(raw: unknown): FeedbackMode {
  return raw === 'suggestion' ? 'suggestion' : 'bug'
}

function parseFlowContext(raw: unknown): FeedbackDialogFlowContext | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const candidate = raw as Partial<FeedbackDialogFlowContext>
  const result: FeedbackDialogFlowContext = {}
  if (typeof candidate.flowTitle === 'string' && candidate.flowTitle.trim()) {
    result.flowTitle = candidate.flowTitle.trim()
  }
  if (typeof candidate.flowName === 'string' && candidate.flowName.trim()) {
    result.flowName = candidate.flowName.trim()
  }
  if (typeof candidate.nodeName === 'string' && candidate.nodeName.trim()) {
    result.nodeName = candidate.nodeName.trim()
  }
  if (candidate.wfId !== undefined && candidate.wfId !== null && candidate.wfId !== '') {
    result.wfId = candidate.wfId
  }
  if (
    candidate.wfInstId !== undefined &&
    candidate.wfInstId !== null &&
    candidate.wfInstId !== ''
  ) {
    result.wfInstId = candidate.wfInstId
  }
  if (
    candidate.procInstId !== undefined &&
    candidate.procInstId !== null &&
    candidate.procInstId !== ''
  ) {
    result.procInstId = candidate.procInstId
  }
  if (candidate.taskId !== undefined && candidate.taskId !== null && candidate.taskId !== '') {
    result.taskId = candidate.taskId
  }
  return Object.keys(result).length > 0 ? result : undefined
}

function parseOpenFeedbackDetail(raw: unknown): OpenFeedbackEventDetail {
  if (!raw || typeof raw !== 'object') return {}
  const obj = raw as {
    initialMode?: unknown
    mode?: unknown
    contextHint?: unknown
    routePath?: unknown
    flowContext?: unknown
  }
  const detail: OpenFeedbackEventDetail = {}
  if (obj.initialMode !== undefined) {
    detail.initialMode = normalizeMode(obj.initialMode)
  } else if (obj.mode !== undefined) {
    detail.initialMode = normalizeMode(obj.mode)
  }
  if (typeof obj.contextHint === 'string') {
    detail.contextHint = obj.contextHint
  }
  if (typeof obj.routePath === 'string' && obj.routePath.trim()) {
    detail.routePath = obj.routePath.trim()
  }
  const parsedFlow = parseFlowContext(obj.flowContext)
  if (parsedFlow) {
    detail.flowContext = parsedFlow
  }
  return detail
}

export function useFeedbackBridge() {
  const route = useRoute()
  const authStore = useAuthStore()

  const feedbackDialogVisible = ref<boolean>(false)
  const feedbackInitialMode = ref<FeedbackMode>('bug')
  const feedbackContextHint = ref<string>('')
  const feedbackRoutePath = ref<string>('')
  const feedbackFlowContext = ref<FeedbackDialogFlowContext | undefined>(undefined)
  const showFeedbackNewDot = ref<boolean>(false)

  const userKey = computed<string>(() => resolveFeedbackUserKey(authStore.userInfo))

  function refreshFeedbackDotState(): void {
    const seenKey = `${FEEDBACK_SEEN_KEY_PREFIX}${userKey.value}`
    if (swStorage.get<boolean>(seenKey) === true) {
      showFeedbackNewDot.value = false
      return
    }
    const firstSeenKey = `${FEEDBACK_FIRST_SEEN_KEY_PREFIX}${userKey.value}`
    const now = Date.now()
    const firstSeen = swStorage.get<number>(firstSeenKey)
    if (typeof firstSeen !== 'number' || !Number.isFinite(firstSeen)) {
      swStorage.set(firstSeenKey, now)
      showFeedbackNewDot.value = true
      return
    }
    showFeedbackNewDot.value = now - firstSeen < FEEDBACK_PILL_DOT_WINDOW_MS
  }

  function markFeedbackPillSeen(): void {
    const seenKey = `${FEEDBACK_SEEN_KEY_PREFIX}${userKey.value}`
    swStorage.set(seenKey, true)
    showFeedbackNewDot.value = false
  }

  /** 当前位于流程表单路由时，若无显式注册上下文则自动从路由提取兜底流程上下文 */
  function deriveRouteFlowContext(): FeedbackDialogFlowContext | undefined {
    const lowerPath = route.path.toLowerCase()
    if (!lowerPath.startsWith('/flow/') || NON_FORM_FLOW_PATHS.has(lowerPath)) {
      return undefined
    }
    const query = route.query ?? {}
    const metaTitle = typeof route.meta?.title === 'string' ? route.meta.title.trim() : ''
    const ctx: FeedbackDialogFlowContext = {
      flowTitle: metaTitle || undefined,
      wfId: readQueryScalar(query.wfId),
      wfInstId: readQueryScalar(query.wfInstId),
      procInstId: readQueryScalar(query.procInstId),
      taskId: readQueryScalar(query.taskId)
    }
    const hasField = Boolean(
      ctx.flowTitle || ctx.wfId || ctx.wfInstId || ctx.procInstId || ctx.taskId
    )
    return hasField ? ctx : undefined
  }

  function openFeedbackDialog(detail?: OpenFeedbackEventDetail): void {
    markFeedbackPillSeen()
    feedbackInitialMode.value = normalizeMode(detail?.initialMode ?? detail?.mode)
    feedbackContextHint.value = detail?.contextHint?.trim() ?? ''
    feedbackRoutePath.value = detail?.routePath?.trim() || route.path
    feedbackFlowContext.value =
      detail?.flowContext ?? activeFlowContextRef.value ?? deriveRouteFlowContext()
    feedbackDialogVisible.value = true
  }

  function handleOpenFeedbackEvent(event: Event): void {
    const detail = event instanceof CustomEvent ? parseOpenFeedbackDetail(event.detail) : {}
    openFeedbackDialog(detail)
  }

  function handleFlowContextEvent(event: Event): void {
    if (!(event instanceof CustomEvent)) return
    if (event.detail == null) {
      activeFlowContextRef.value = null
      return
    }
    const parsed = parseFlowContext(event.detail)
    activeFlowContextRef.value = parsed ?? null
  }

  watch(userKey, () => {
    refreshFeedbackDotState()
  })

  watch(
    () => route.path,
    (nextPath) => {
      if (!nextPath.toLowerCase().startsWith('/flow/')) {
        activeFlowContextRef.value = null
      }
    }
  )

  watch(feedbackDialogVisible, (visible) => {
    if (!visible) {
      feedbackInitialMode.value = 'bug'
      feedbackContextHint.value = ''
      feedbackRoutePath.value = ''
      feedbackFlowContext.value = undefined
    }
  })

  onMounted(() => {
    refreshFeedbackDotState()
    if (typeof window !== 'undefined') {
      window.addEventListener(OA_OPEN_FEEDBACK_EVENT, handleOpenFeedbackEvent)
      window.addEventListener(OA_FLOW_CONTEXT_CHANGE_EVENT, handleFlowContextEvent)
    }
  })

  onUnmounted(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener(OA_OPEN_FEEDBACK_EVENT, handleOpenFeedbackEvent)
      window.removeEventListener(OA_FLOW_CONTEXT_CHANGE_EVENT, handleFlowContextEvent)
    }
  })

  return {
    feedbackDialogVisible,
    feedbackInitialMode,
    feedbackContextHint,
    feedbackRoutePath,
    feedbackFlowContext,
    showFeedbackNewDot,
    openFeedbackDialog,
    markFeedbackPillSeen
  }
}
