/**
 * 部门互评撤回候选加载 composable（任务卡 T-0039）
 *
 * 自旧 `src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue`
 * loadCandidates（只读参照 76d3468 基准，:461-505）拆分移植（400 行门禁），
 * 行为零改动：请求序号自增 + 周期 periodType/periodKey 双键比对丢弃过期
 * 响应；拒绝读取的权限失败把错误文案覆盖为「无权限访问当前周期互评撤回
 * 候选」。候选只来自 GET /mutual/withdrawal-targets（api 层已按 pageSize=50
 * 跨页聚合并 fail-closed），绝不调用 GET /progress。
 *
 * 旧 candidatesErrorCode 死状态（旧 :367,474,498，模板与逻辑从不读取）不
 * 移植，已在核对表「疑似旧问题」登记。
 */
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import { getAllWithdrawalTargets } from '@/api/performance-v2-eval'
import type { PerfV2Period } from '@/api/performance-v2-eval'
import { isPermissionError, messageOf } from '@/modules/performance-shared'
import { parseWithdrawalTargetsData } from './mutualWithdrawModel'
import { preservedResultOf } from './mutualWithdrawGuards'
import type { WithdrawalCandidatesParsed, WithdrawalCandidateRow } from './mutualWithdrawModel'
import type { SelectedPeriodState } from '@/modules/performance-shared'

export interface UseWithdrawCandidatesDeps {
  /** 当前选中周期（reactive，双键比对与请求参数来源） */
  selectedPeriod: SelectedPeriodState
  /** 是否已选中发现周期（未选中时不发候选读取） */
  hasValidPeriod: ComputedRef<boolean>
}

export function useWithdrawCandidates(deps: UseWithdrawCandidatesDeps) {
  const candidatesLoading = ref(false)
  const candidatesError = ref<string | null>(null)
  const candidates = ref<WithdrawalCandidateRow[]>([])
  // 请求序号：纯内部防乱序计数，非渲染态（旧 candidatesRequestSeq）
  let candidatesRequestSeq = 0

  /**
   * 加载当期可撤回候选（旧 :461-505）。过期响应（序号落后或周期已切换）
   * 直接丢弃，不改 candidates；权限失败覆盖展示文案后仍向上传播。
   */
  function loadCandidates(): Promise<
    WithdrawalCandidatesParsed | { items: WithdrawalCandidateRow[] } | undefined
  > {
    if (!deps.hasValidPeriod.value) return Promise.resolve(undefined)

    const periodType = deps.selectedPeriod.periodType
    const periodKey = deps.selectedPeriod.periodKey
    candidatesRequestSeq += 1
    const seq = candidatesRequestSeq
    candidatesLoading.value = true
    candidatesError.value = null

    // hasValidPeriod 守卫通过后双键必非空（写法同 useFinalRating 的周期断言口径）
    return getAllWithdrawalTargets(deps.selectedPeriod as PerfV2Period)
      .then((data) => {
        if (seq !== candidatesRequestSeq) {
          return { items: candidates.value }
        }
        if (
          deps.selectedPeriod.periodType !== periodType ||
          deps.selectedPeriod.periodKey !== periodKey
        ) {
          return { items: candidates.value }
        }
        const parsed = parseWithdrawalTargetsData(data)
        candidates.value = parsed.items
        candidatesLoading.value = false
        return parsed
      })
      .catch((error: unknown) => {
        if (seq !== candidatesRequestSeq) {
          return Promise.reject(error)
        }
        if (
          deps.selectedPeriod.periodType !== periodType ||
          deps.selectedPeriod.periodKey !== periodKey
        ) {
          return Promise.reject(error)
        }
        candidatesLoading.value = false
        candidatesError.value = messageOf(error)
        if (isPermissionError(preservedResultOf(error))) {
          candidatesError.value = '无权限访问当前周期互评撤回候选'
        }
        return Promise.reject(error)
      })
  }

  /**
   * 使在途候选请求全部过期（旧 :519 resetWithdrawContext 内的序号自增）。
   * 供页面上下文重置调用，保证迟到响应不回填旧候选。
   */
  function invalidateCandidatesRequests(): void {
    candidatesRequestSeq += 1
  }

  return {
    candidates,
    candidatesLoading,
    candidatesError,
    loadCandidates,
    invalidateCandidatesRequests
  }
}

/** 候选加载 composable 返回面 */
export type UseWithdrawCandidatesReturn = ReturnType<typeof useWithdrawCandidates>
