/**
 * 绩效 V2 HR 评分撤回执行与冻结命令层（T-0040）
 *
 * 移植自旧 ScoreWithdraw.vue :641-652,715-793 的执行/冻结子集
 * （只读参照 76d3468 基准）。状态引用由 useScoreWithdraw 装配传入：
 * - 冲突家族（isWithdrawStaleError）→ handleStaleWithdraw「重新核对」冻结：
 *   清 unknownCommand、关弹窗、弃预览、置 reviewRequired、重读候选，
 *   绝不自动重试；
 * - 传输结果未知（isUnknownResultError）→ 冻结保留 {body,key} 于
 *   unknownCommand，重试仅同键原 body 重放；
 * - 「我已重新核对」需刷新已完成（reviewConfirmEnabled）。
 */

import { computed, type Ref } from 'vue'
import { isUnknownResultError, pageErrorText } from '@/modules/performance-shared'
import type {
  ScoreWithdrawExecuteBody,
  ScoreWithdrawPeriod,
  ScoreWithdrawScope,
  UnknownWithdrawCommand
} from '@/api/performance-v2-hr/score-withdraw'
import { SCORE_WITHDRAW_ERROR_TEXTS, isWithdrawStaleError } from './scoreWithdrawModel'
import type { ParsedScoreWithdrawPreview, ParsedWithdrawalTarget } from './scoreWithdrawModel'
import { buildExecuteBody, getPreviewSelectorForCandidate } from './scoreWithdrawCommand'
import type { ScoreWithdrawNotify } from './useScoreWithdraw'

/** 执行层依赖（由 useScoreWithdraw 装配） */
export interface UseWithdrawExecuteOptions {
  execute: (body: ScoreWithdrawExecuteBody, idempotencyKey?: string) => Promise<unknown>
  generateKey: () => string
  notify: ScoreWithdrawNotify
  currentPeriod: () => ScoreWithdrawPeriod
  candidate: Ref<ParsedWithdrawalTarget | null>
  preview: Ref<ParsedScoreWithdrawPreview | null>
  formReason: Ref<string>
  executing: Ref<boolean>
  reviewRequired: Ref<boolean>
  unknownCommand: Ref<UnknownWithdrawCommand | null>
  executeModal: { visible: boolean; confirmed: boolean }
  candidateLoading: Ref<boolean>
  candidateError: Ref<string | null>
  /** 执行门禁（canExecuteButton 计算属性） */
  canExecuteButton: () => boolean
  discardPreviewAuthority: () => void
  abandonPreviewRequest: () => void
  /** 冻结流程的重读候选（含无候选时全量重置语义） */
  refreshCandidateAndReopen: () => Promise<unknown>
}

export function useWithdrawExecute(options: UseWithdrawExecuteOptions) {
  const reviewRefreshInFlight = computed(() => options.candidateLoading.value)
  const reviewRefreshFailed = computed(() => Boolean(options.candidateError.value))
  const reviewConfirmEnabled = computed(
    () => options.reviewRequired.value && !reviewRefreshInFlight.value && !reviewRefreshFailed.value
  )

  /** 冲突家族 → 「重新核对」冻结（旧 :641-652） */
  function handleStaleWithdraw(): Promise<unknown> {
    options.unknownCommand.value = null
    options.executeModal.visible = false
    options.executeModal.confirmed = false
    options.abandonPreviewRequest()
    options.reviewRequired.value = true
    options.notify.warning('撤回目标或预览已更新，未执行任何撤回；请刷新后重新预览')
    return options.refreshCandidateAndReopen()
  }

  /** 确认执行 / 同键重放（旧 :715-782） */
  function confirmExecuteAction(): Promise<unknown> {
    const candidate = options.candidate.value
    let body: ScoreWithdrawExecuteBody
    let key: string
    let scope: ScoreWithdrawScope

    const frozen = options.unknownCommand.value
    if (frozen && frozen.action !== 'execute') return Promise.resolve()

    if (frozen && frozen.action === 'execute') {
      body = frozen.body
      key = frozen.key
      scope = frozen.scope
    } else {
      if (!candidate || !options.canExecuteButton()) return Promise.resolve()
      try {
        const selectorForPreview = getPreviewSelectorForCandidate(candidate)
        body = buildExecuteBody(
          options.currentPeriod(),
          candidate.scope,
          selectorForPreview,
          options.formReason.value,
          options.preview.value
        )
      } catch (error) {
        options.notify.error(
          pageErrorText(error, SCORE_WITHDRAW_ERROR_TEXTS, '操作未完成，请稍后重试')
        )
        return Promise.resolve()
      }
      // 幂等键执行前生成；未知结果时保留同键重放
      key = options.generateKey()
      scope = candidate.scope
    }

    if (!scope) return Promise.resolve()

    options.executing.value = true
    return options.execute(body, key).then(
      function () {
        options.executing.value = false
        options.unknownCommand.value = null
        options.executeModal.visible = false
        options.discardPreviewAuthority()
        options.notify.success('评分已撤回，相关待办已重建')
        // 每次执行成功后按同周期同选择器重读候选
        return options.refreshCandidateAndReopen().catch(function () {
          return null
        })
      },
      function (error) {
        options.executing.value = false
        if (isUnknownResultError(error)) {
          options.unknownCommand.value = {
            action: 'execute',
            method: 'POST',
            path: '/scores/withdraw',
            scope,
            body,
            key
          }
          return undefined
        }
        if (isWithdrawStaleError(error)) {
          return handleStaleWithdraw()
        }
        options.notify.error(
          pageErrorText(error, SCORE_WITHDRAW_ERROR_TEXTS, '操作未完成，请稍后重试')
        )
        return undefined
      }
    )
  }

  /** 重试原命令：打开弹窗并立即同键重放（旧 :783-788） */
  function retryUnknownCommand(): Promise<unknown> {
    const cmd = options.unknownCommand.value
    if (!cmd || cmd.action !== 'execute') return Promise.resolve()
    options.executeModal.visible = true
    return confirmExecuteAction()
  }

  /** 「我已重新核对」解锁（需刷新已完成，旧 :789-793） */
  function acknowledgeReview(): void {
    options.reviewRequired.value = false
    options.discardPreviewAuthority()
    options.notify.info('核对完成，请重新预览后再执行撤回')
  }

  return {
    reviewRefreshInFlight,
    reviewRefreshFailed,
    reviewConfirmEnabled,
    handleStaleWithdraw,
    confirmExecuteAction,
    retryUnknownCommand,
    acknowledgeReview
  }
}

export type UseWithdrawExecuteReturn = ReturnType<typeof useWithdrawExecute>
