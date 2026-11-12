/**
 * 绩效 V2 HR 评分撤回候选读取层（T-0040）
 *
 * 移植自旧 ScoreWithdraw.vue :486-640 的候选查询/重置/重读子集
 * （只读参照 76d3468 基准）。状态引用由 useScoreWithdraw 装配传入，
 * 本文件只做 withdrawal-targets 读取编排：
 * - lookupCandidate：输入驱动的查询（seq 竞态守卫 + 周期变化守卫）；
 * - lookupCandidateWithSelector：以既有选择器重读（keepReason 保留原因）；
 * - refreshCandidateAndReopen：复用产出候选的同一选择器重读（冻结流程消费）。
 */

import { ref, type Ref } from 'vue'
import { isPermissionError, pageErrorText, reasonOf } from '@/modules/performance-shared'
import type {
  ScoreWithdrawLookupSelector,
  ScoreWithdrawPeriod,
  ScoreWithdrawScope,
  WithdrawalTargetDataWire
} from '@/api/performance-v2-hr/score-withdraw'
import {
  SCORE_WITHDRAW_ERROR_TEXTS,
  SCORE_WITHDRAW_SCOPES,
  parseWithdrawalTargetEnvelope
} from './scoreWithdrawModel'
import type { ParsedWithdrawalTarget } from './scoreWithdrawModel'

/** 候选读取依赖（由 useScoreWithdraw 装配） */
export interface UseWithdrawCandidateOptions {
  getTarget: (
    period: ScoreWithdrawPeriod | null,
    selector: ScoreWithdrawLookupSelector | null
  ) => Promise<WithdrawalTargetDataWire>
  /** 当前周期身份（hasValidPeriod 门禁后必为字符串） */
  currentPeriod: () => ScoreWithdrawPeriod
  /** 共享 selectedPeriod（周期变化守卫读取） */
  selectedPeriod: { periodType: string | null; periodKey: string | null }
  hasValidPeriod: () => boolean
  /** 发起新查询前弃预览授权（旧 lookupCandidate 内联） */
  abandonPreviewRequest: () => void
  /** 查询输入面 */
  lookupScope: Ref<ScoreWithdrawScope>
  lookupIdInput: Ref<string>
  canLookupNow: () => boolean
  /** 撤回原因（lookupCandidateWithSelector 按 keepReason 决定是否清空） */
  formReason: Ref<string>
}

export function useWithdrawCandidate(options: UseWithdrawCandidateOptions) {
  const candidate = ref<ParsedWithdrawalTarget | null>(null)
  const candidateLoading = ref(false)
  const candidateError = ref<string | null>(null)
  const candidateErrorCode = ref<string | null>(null)
  // 竞态守卫（旧 data 声明仅作计数用，非响应式闭包变量）
  let candidateRequestSeq = 0

  /** 统一的候选读取失败落账（旧 :556-571 / :628-639） */
  function recordCandidateError(error: unknown): void {
    candidateLoading.value = false
    candidateErrorCode.value = reasonOf(error)
    candidateError.value = pageErrorText(
      error,
      SCORE_WITHDRAW_ERROR_TEXTS,
      '查询撤回目标失败，请重试'
    )
    if (isPermissionError(error)) {
      candidateError.value = '无权限访问当前周期的评分撤回候选'
    }
  }

  /** 周期已变化则拒绝落账（旧 :560-563 / :629-632 的守卫） */
  function periodChanged(periodType: string | null, periodKey: string | null): boolean {
    return (
      options.selectedPeriod.periodType !== periodType ||
      options.selectedPeriod.periodKey !== periodKey
    )
  }

  /** 输入驱动的候选查询（旧 :512-572） */
  function lookupCandidate(): Promise<unknown> {
    const selector: ScoreWithdrawLookupSelector = {}
    if (!options.hasValidPeriod()) return Promise.resolve()
    if (!options.canLookupNow()) {
      candidateError.value = '请输入正整数的选择器后再查询'
      candidateErrorCode.value = 'PERF_WITHDRAW_SELECTOR_INVALID'
      return Promise.resolve()
    }
    const idVal = Number(options.lookupIdInput.value)
    if (options.lookupScope.value === SCORE_WITHDRAW_SCOPES.ONE_COPY) selector.scoreCopyId = idVal
    else if (options.lookupScope.value === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
      selector.submissionBatchId = idVal
    } else selector.staffId = idVal

    const periodType = options.selectedPeriod.periodType
    const periodKey = options.selectedPeriod.periodKey
    candidateRequestSeq += 1
    const seq = candidateRequestSeq
    candidateLoading.value = true
    candidateError.value = null
    candidateErrorCode.value = null
    options.abandonPreviewRequest()
    candidate.value = null

    return options.getTarget(options.currentPeriod(), selector).then(
      function (data) {
        if (seq !== candidateRequestSeq) return { candidate: candidate.value }
        if (periodChanged(periodType, periodKey)) return { candidate: candidate.value }
        const parsed = parseWithdrawalTargetEnvelope(data)
        // 服务端返回的 scope 原样保留（即使与查询范围不同也不改写，旧 :549-555）
        candidate.value = parsed
        candidateLoading.value = false
        return parsed
      },
      function (error) {
        if (seq !== candidateRequestSeq) return Promise.reject(error)
        if (periodChanged(periodType, periodKey)) return Promise.reject(error)
        recordCandidateError(error)
        return Promise.reject(error)
      }
    )
  }

  /** 以既有选择器重读候选（keepReason=true 保留撤回原因，旧 :611-640） */
  function lookupCandidateWithSelector(
    selector: ScoreWithdrawLookupSelector,
    keepReason: boolean
  ): Promise<unknown> {
    const periodType = options.selectedPeriod.periodType
    const periodKey = options.selectedPeriod.periodKey
    candidateLoading.value = true
    candidateError.value = null
    candidateErrorCode.value = null
    return options.getTarget(options.currentPeriod(), selector).then(
      function (data) {
        if (periodChanged(periodType, periodKey)) return null
        const parsed = parseWithdrawalTargetEnvelope(data)
        candidate.value = parsed
        if (!keepReason) options.formReason.value = ''
        candidateLoading.value = false
        return parsed
      },
      function (error) {
        if (periodChanged(periodType, periodKey)) return Promise.reject(error)
        recordCandidateError(error)
        return Promise.reject(error)
      }
    )
  }

  /** 复用产出候选的同一选择器重读（旧 :593-610） */
  function refreshCandidateAndReopen(): Promise<unknown> {
    const selector: ScoreWithdrawLookupSelector = {}
    if (!candidate.value) {
      discardCandidate()
      return Promise.resolve(null)
    }
    if (candidate.value.scope === SCORE_WITHDRAW_SCOPES.ONE_COPY) {
      selector.scoreCopyId = candidate.value.selector.scoreCopyId as number
    } else if (candidate.value.scope === SCORE_WITHDRAW_SCOPES.BATCH_BY_EVALUATOR) {
      selector.submissionBatchId = candidate.value.selector.submissionBatchId as number
    } else {
      selector.staffId = candidate.value.selector.staffId as number
    }
    return lookupCandidateWithSelector(selector, true)
  }

  /** 查询输入变化仅清错误态，不自动丢弃候选（旧 :486-490） */
  function onLookupInputChanged(): void {
    candidateError.value = null
    candidateErrorCode.value = null
  }

  /** 重置查询（旧 :491-498） */
  function resetLookup(): void {
    candidateRequestSeq += 1
    options.lookupIdInput.value = ''
    candidate.value = null
    candidateError.value = null
    candidateErrorCode.value = null
    options.abandonPreviewRequest()
  }

  /** 仅丢弃候选态并作废在途响应（resetWithdrawContext 的候选部分） */
  function discardCandidate(): void {
    candidateRequestSeq += 1
    candidate.value = null
    candidateError.value = null
    candidateErrorCode.value = null
  }

  return {
    candidate,
    candidateLoading,
    candidateError,
    candidateErrorCode,
    lookupCandidate,
    lookupCandidateWithSelector,
    refreshCandidateAndReopen,
    onLookupInputChanged,
    resetLookup,
    discardCandidate
  }
}

export type UseWithdrawCandidateReturn = ReturnType<typeof useWithdrawCandidate>
