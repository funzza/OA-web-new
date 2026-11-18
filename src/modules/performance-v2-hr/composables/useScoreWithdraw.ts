/**
 * 绩效 V2 HR 评分撤回页面装配 composable（T-0040）
 *
 * 移植自旧 `src/views/performance/v2/scoreWithdraw/ScoreWithdraw.vue`
 * script 部分（只读参照 76d3468 基准，:284-795，Vue2 → Vue3 composable）。
 * 400 行门禁拆分：候选读取见 useWithdrawCandidate.ts，执行与冻结命令见
 * useWithdrawExecute.ts，纯函数见 scoreWithdrawModel.ts /
 * scoreWithdrawCommand.ts；本文件做状态装配、预览流程与周期接线。
 *
 * 关键语义（行为零改动）：
 * - 预览请求绑定 buildPreviewRequestContext/previewRequestMatchesPage：
 *   周期/范围/选择器/原因任一变化即弃预览授权；
 * - created 直调 loadDiscoveredPeriods（不经 retryDiscovery 映射）为旧页
 *   行为，原样承接（核对表九-1 已登记）；
 * - 冻结期（unknownCommand/executing）beforePeriodChange 拒绝切周期。
 */

import { computed, reactive, ref } from 'vue'
import type { LocationQuery } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  discoverScoreWithdrawPeriods,
  executeScoreWithdraw,
  generateScoreWithdrawIdempotencyKey,
  getScoreWithdrawalTarget,
  previewScoreWithdraw
} from '@/api/performance-v2-hr/score-withdraw'
import type {
  ScoreWithdrawCommandDraft,
  ScoreWithdrawExecuteBody,
  ScoreWithdrawLookupSelector,
  ScoreWithdrawPeriod,
  ScoreWithdrawPreviewBody,
  ScoreWithdrawScope,
  UnknownWithdrawCommand,
  WithdrawalTargetDataWire
} from '@/api/performance-v2-hr/score-withdraw'
import {
  formatHandlingPeriodLabel,
  isPermissionError,
  pageErrorText
} from '@/modules/performance-shared'
import { usePeriodDiscovery } from '@/modules/performance-shared/usePeriodDiscovery'
import {
  SCORE_WITHDRAW_ERROR_TEXTS,
  SCORE_WITHDRAW_SCOPES,
  isWithdrawStaleError,
  parsePreviewEnvelope
} from './scoreWithdrawModel'
import type { ParsedScoreWithdrawPreview } from './scoreWithdrawModel'
import {
  buildPreviewBody,
  buildPreviewRequestContext,
  canExecuteNow,
  canPreviewNow,
  getPreviewSelectorForCandidate,
  previewRequestMatchesPage
} from './scoreWithdrawCommand'
import type { PreviewRequestContext } from './scoreWithdrawCommand'
import { useWithdrawCandidate } from './useWithdrawCandidate'
import { useWithdrawExecute } from './useWithdrawExecute'

/** 注入的接口面（默认指向 api 层实现，单测可替换） */
export interface ScoreWithdrawApiFacade {
  getTarget: (
    period: ScoreWithdrawPeriod | null,
    selector: ScoreWithdrawLookupSelector | null
  ) => Promise<WithdrawalTargetDataWire>
  preview: (body: ScoreWithdrawCommandDraft | ScoreWithdrawPreviewBody) => Promise<unknown>
  execute: (body: ScoreWithdrawExecuteBody, idempotencyKey?: string) => Promise<unknown>
  generateKey: () => string
}

/** 消息通知面（默认 ElMessage，单测注入 spy） */
export interface ScoreWithdrawNotify {
  warning: (message: string) => void
  error: (message: string) => void
  success: (message: string) => void
  info: (message: string) => void
}

export interface UseScoreWithdrawOptions {
  /** 当前路由（共享层按 path 解析 entryClass=HANDLING） */
  route: { path?: string; query?: LocationQuery } | null
  /** 权限判定（usePermission().hasPermission） */
  hasPermission: (code: string | string[]) => boolean
  api?: Partial<ScoreWithdrawApiFacade>
  notify?: ScoreWithdrawNotify
}

const DEFAULT_API: ScoreWithdrawApiFacade = {
  getTarget: getScoreWithdrawalTarget,
  preview: previewScoreWithdraw,
  execute: executeScoreWithdraw,
  generateKey: generateScoreWithdrawIdempotencyKey
}

function defaultNotify(): ScoreWithdrawNotify {
  return {
    warning: (message) => ElMessage.warning(message),
    error: (message) => ElMessage.error(message),
    success: (message) => ElMessage.success(message),
    info: (message) => ElMessage.info(message)
  }
}

export function useScoreWithdraw(options: UseScoreWithdrawOptions) {
  const api = { ...DEFAULT_API, ...options.api }
  const notify = options.notify ?? defaultNotify()

  const canWithdraw = ref(false)
  const lookupScope = ref<ScoreWithdrawScope>(SCORE_WITHDRAW_SCOPES.ONE_COPY)
  const lookupIdInput = ref('')
  const formReason = ref('')
  const preview = ref<ParsedScoreWithdrawPreview | null>(null)
  const previewRequest = ref<PreviewRequestContext | null>(null)
  const previewing = ref(false)
  const executing = ref(false)
  const reviewRequired = ref(false)
  const unknownCommand = ref<UnknownWithdrawCommand | null>(null)
  const executeModal = reactive({ visible: false, confirmed: false })
  // 预览竞态守卫（旧 data 声明仅作计数用，非响应式闭包变量）
  let previewSeq = 0

  function discardPreviewAuthority(): void {
    preview.value = null
    previewRequest.value = null
  }

  function abandonPreviewRequest(): void {
    previewSeq += 1
    previewing.value = false
    discardPreviewAuthority()
  }

  function isActivePreviewSeq(seq: number): boolean {
    return seq === previewSeq
  }

  const period = usePeriodDiscovery({
    discover: discoverScoreWithdrawPeriods,
    route: options.route,
    // 未知命令冻结期拒绝切周期；放行前丢弃撤回上下文（旧 :478-482）
    beforePeriodChange: () => {
      if (unknownCommand.value || executing.value) return false
      resetWithdrawContext()
      return true
    },
    onPeriodChanged: () => {
      resetWithdrawContext()
    },
    unknownCommand: () => Boolean(unknownCommand.value)
  })

  const selectedPeriod = period.selectedPeriod

  /** 供 api 调用的当前周期身份（hasValidPeriod 门禁后必为字符串） */
  function currentPeriod(): ScoreWithdrawPeriod {
    return {
      periodType: selectedPeriod.periodType || '',
      periodKey: selectedPeriod.periodKey || ''
    }
  }

  // ---- 候选读取层（旧 :486-640） ----
  const candidateState = useWithdrawCandidate({
    getTarget: api.getTarget,
    currentPeriod,
    selectedPeriod,
    hasValidPeriod: () => period.hasValidPeriod.value,
    abandonPreviewRequest,
    lookupScope,
    lookupIdInput,
    canLookupNow: () => canLookupNow.value,
    formReason
  })

  const canLookupNow = computed(() => {
    const id = Number(lookupIdInput.value)
    if (!period.hasValidPeriod.value) return false
    if (candidateState.candidateLoading.value || executing.value) return false
    if (!isFinite(id) || Math.floor(id) !== id || id <= 0) return false
    return true
  })

  const lookupLabel = computed(() => {
    if (lookupScope.value === SCORE_WITHDRAW_SCOPES.ONE_COPY) return '评分记录编号'
    if (lookupScope.value === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) return '考核人批次编号'
    return '员工编号'
  })

  const lookupPlaceholder = computed(() => {
    if (lookupScope.value === SCORE_WITHDRAW_SCOPES.ONE_COPY) return '请输入评分记录编号'
    if (lookupScope.value === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
      return '请输入考核人批次编号'
    }
    return '请输入员工编号'
  })

  const canPreviewButton = computed(() =>
    canPreviewNow(
      candidateState.candidate.value,
      canWithdraw.value,
      selectedPeriod,
      previewing.value || executing.value,
      formReason.value
    )
  )

  const canExecuteButton = computed(() =>
    canExecuteNow(
      candidateState.candidate.value,
      canWithdraw.value,
      selectedPeriod,
      previewing.value || executing.value,
      formReason.value,
      preview.value
    )
  )

  /** 清空撤回上下文（不动 unknownCommand 与查询输入，旧 :499-511） */
  function resetWithdrawContext(): void {
    candidateState.discardCandidate()
    formReason.value = ''
    abandonPreviewRequest()
    executeModal.visible = false
    executeModal.confirmed = false
    reviewRequired.value = false
  }

  /** 冻结流程的重读候选：无候选时按旧语义全量重置（旧 :597-600） */
  function refreshCandidateForExecute(): Promise<unknown> {
    if (!candidateState.candidate.value) {
      resetWithdrawContext()
      return Promise.resolve(null)
    }
    return candidateState.refreshCandidateAndReopen()
  }

  // ---- 执行与冻结命令层（旧 :641-652,715-793） ----
  const executeState = useWithdrawExecute({
    execute: api.execute,
    generateKey: api.generateKey,
    notify,
    currentPeriod,
    candidate: candidateState.candidate,
    preview,
    formReason,
    executing,
    reviewRequired,
    unknownCommand,
    executeModal,
    candidateLoading: candidateState.candidateLoading,
    candidateError: candidateState.candidateError,
    canExecuteButton: () => canExecuteButton.value,
    discardPreviewAuthority,
    abandonPreviewRequest,
    refreshCandidateAndReopen: refreshCandidateForExecute
  })

  /** 周期发现重试：页面级错误文案映射（旧 :454-465） */
  function retryDiscovery(): Promise<unknown> {
    return period.loadDiscoveredPeriods().catch(function (error) {
      if (isPermissionError(error)) {
        period.periodDiscovery.error = '无权限访问评分撤回周期'
        return undefined
      }
      // 共享层记录原始失败；面向用户文案由页面拥有，后端英文绝不进选择器
      period.periodDiscovery.error = pageErrorText(
        error,
        SCORE_WITHDRAW_ERROR_TEXTS,
        '周期发现失败，请稍后重试'
      )
      return undefined
    })
  }

  /** 同页月/季切换：同样的页面级文案映射（旧 :466-477） */
  function onHandlingTypeSwitch(periodType: string): Promise<unknown> {
    return period.switchHandlingPeriodType(periodType).catch(function (error) {
      if (isPermissionError(error)) {
        period.periodDiscovery.error = '无权限访问评分撤回周期'
        return undefined
      }
      period.periodDiscovery.error = pageErrorText(
        error,
        SCORE_WITHDRAW_ERROR_TEXTS,
        '切换考核周期失败，请稍后重试'
      )
      return undefined
    })
  }

  function isPreviewRequestCurrent(requestContext: PreviewRequestContext | null): boolean {
    return previewRequestMatchesPage(
      requestContext,
      selectedPeriod,
      candidateState.candidate.value,
      formReason.value
    )
  }

  function onReasonInputChanged(): void {
    abandonPreviewRequest()
  }

  /** 预览撤回（旧 :656-709） */
  function previewAction(): Promise<unknown> {
    const current = candidateState.candidate.value
    let body: ScoreWithdrawPreviewBody
    if (!current || !canPreviewButton.value) return Promise.resolve()
    if (unknownCommand.value) return Promise.resolve()

    try {
      const selectorForPreview = getPreviewSelectorForCandidate(current)
      body = buildPreviewBody(currentPeriod(), current.scope, selectorForPreview, formReason.value)
    } catch (error) {
      notify.error(pageErrorText(error, SCORE_WITHDRAW_ERROR_TEXTS, '操作未完成，请稍后重试'))
      return Promise.resolve()
    }

    const requestContext = buildPreviewRequestContext(currentPeriod(), current, body.commandDraft)
    previewSeq += 1
    const activeSeq = previewSeq
    preview.value = null
    previewRequest.value = requestContext
    previewing.value = true
    return api.preview(body).then(
      function (data) {
        if (!isActivePreviewSeq(activeSeq)) return null
        if (!isPreviewRequestCurrent(requestContext)) {
          previewing.value = false
          discardPreviewAuthority()
          return null
        }
        const parsed = parsePreviewEnvelope(data)
        preview.value = parsed
        previewRequest.value = requestContext
        previewing.value = false
        if (!parsed.executable) {
          notify.warning('预览不可执行，不能提交撤回')
        }
        return parsed
      },
      function (error) {
        if (!isActivePreviewSeq(activeSeq)) return null
        previewing.value = false
        discardPreviewAuthority()
        if (isWithdrawStaleError(error)) {
          return executeState.handleStaleWithdraw()
        }
        notify.error(pageErrorText(error, SCORE_WITHDRAW_ERROR_TEXTS, '操作未完成，请稍后重试'))
        return undefined
      }
    )
  }

  function openExecuteModalAction(): void {
    if (!canExecuteButton.value) return
    executeModal.confirmed = false
    executeModal.visible = true
  }

  /**
   * 初始化（旧 created :409-414）：先同步权限，有权限才加载周期；
   * 直调 loadDiscoveredPeriods（不经 retryDiscovery 文案映射）为旧页原行为。
   */
  function init(): void {
    canWithdraw.value = options.hasPermission('perf:score:withdraw')
    if (canWithdraw.value) {
      // 失败已由共享层记入 periodDiscovery.error；此处吞掉 rejection 避免
      // 未处理告警（旧页为未捕获 rejection，控制台噪音差异不影响行为）
      void period.loadDiscoveredPeriods().catch(function () {
        return undefined
      })
    }
  }

  return {
    // 周期（共享层）
    period,
    periodDiscovery: period.periodDiscovery,
    selectedPeriod,
    formatPeriodLabel: formatHandlingPeriodLabel,
    hasValidPeriod: period.hasValidPeriod,
    noPeriodsAvailable: period.noPeriodsAvailable,
    activeHandlingType: period.activeHandlingType,
    handlingTypeBusy: period.handlingTypeBusy,
    handlingTypeAvailable: period.handlingTypeAvailable,
    handlingTypeUnavailableText: period.handlingTypeUnavailableText,
    // 状态
    canWithdraw,
    lookupScope,
    lookupIdInput,
    formReason,
    candidate: candidateState.candidate,
    candidateLoading: candidateState.candidateLoading,
    candidateError: candidateState.candidateError,
    candidateErrorCode: candidateState.candidateErrorCode,
    preview,
    previewRequest,
    previewing,
    executing,
    reviewRequired,
    unknownCommand,
    executeModal,
    // 计算属性
    lookupLabel,
    lookupPlaceholder,
    canLookupNow,
    canPreviewButton,
    canExecuteButton,
    reviewRefreshInFlight: executeState.reviewRefreshInFlight,
    reviewRefreshFailed: executeState.reviewRefreshFailed,
    reviewConfirmEnabled: executeState.reviewConfirmEnabled,
    // 动作
    init,
    retryDiscovery,
    onHandlingTypeSwitch,
    switchHandlingPeriod: period.switchHandlingPeriod,
    onLookupInputChanged: candidateState.onLookupInputChanged,
    lookupCandidate: candidateState.lookupCandidate,
    resetLookup: candidateState.resetLookup,
    resetWithdrawContext,
    refreshCandidateAndReopen: candidateState.refreshCandidateAndReopen,
    handleStaleWithdraw: executeState.handleStaleWithdraw,
    onReasonInputChanged,
    previewAction,
    openExecuteModalAction,
    confirmExecuteAction: executeState.confirmExecuteAction,
    retryUnknownCommand: executeState.retryUnknownCommand,
    acknowledgeReview: executeState.acknowledgeReview
  }
}

export type UseScoreWithdrawReturn = ReturnType<typeof useScoreWithdraw>
