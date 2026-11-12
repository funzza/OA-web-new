/**
 * 绩效 V2 部门考评人替换候选加载（T-0040 移植）
 *
 * 自旧 DepartmentReplace.vue 的 loadCandidates/refreshCandidatesAndReopen
 * （只读参照 76d3468 基准，旧 :503-547,632-653，行为零改动）：
 * 候选来自跨页聚合 getAllDepartmentAssignmentTargets（api 层 pageSize=50
 * 递归取全），竞态以单调 candidatesRequestSeq + 周期快照双重复核保护；
 * 刷新后按 orgId+evaluatorId 重开当前候选行，找不到即整页重置。
 */
import type { Ref } from 'vue'
import { getAllDepartmentAssignmentTargets } from '@/api/performance-v2-hr/department-replace'
import { isPermissionError, messageOf, reasonOf } from '@/modules/performance-shared'
import { findDepartmentTarget, parseDepartmentTargetsEnvelope } from './departmentReplaceModel'
import type { DepartmentReplaceTarget, DepartmentTargetsParsed } from './departmentReplaceModel'

export type CandidatesResult =
  DepartmentTargetsParsed | { items: DepartmentReplaceTarget[] } | undefined

/** 候选加载依赖（由 useDepartmentReplace 装配注入） */
export interface DepartmentCandidatesDeps {
  candidates: Ref<DepartmentReplaceTarget[]>
  candidatesLoading: Ref<boolean>
  candidatesError: Ref<string | null>
  candidatesErrorCode: Ref<string | number | null>
  openCandidateItem: Ref<DepartmentReplaceTarget | null>
  toQuery: Ref<string>
  toEvaluatorId: Ref<number | null>
  toEvaluatorName: Ref<string>
  formReason: Ref<string>
  hasValidPeriod: () => boolean
  selectedPeriod: () => { periodType: string | null; periodKey: string | null } | null
  /** 整页替换上下文重置（找不到重开行时兜底） */
  resetReplaceContext: () => void
}

export function createDepartmentCandidatesLoader(deps: DepartmentCandidatesDeps) {
  // 非响应式竞态序号（旧 candidatesRequestSeq）
  let candidatesRequestSeq = 0

  /** 作废在途候选请求（旧 resetReplaceContext :592 的 seq 递增） */
  function invalidateCandidatesRequest(): void {
    candidatesRequestSeq += 1
  }

  /** 加载当期候选（旧 :503-547）：seq + 周期快照双重复核 */
  function loadCandidates(): Promise<CandidatesResult> {
    if (!deps.hasValidPeriod()) return Promise.resolve(undefined)
    const snapshot = deps.selectedPeriod()
    candidatesRequestSeq = (candidatesRequestSeq || 0) + 1
    const seq = candidatesRequestSeq
    deps.candidatesLoading.value = true
    deps.candidatesError.value = null
    deps.candidatesErrorCode.value = null

    const periodUnchanged = () => {
      const current = deps.selectedPeriod()
      // 周期被清空必经 resetReplaceContext（seq 已推进），此处防御放行由 seq 拦截
      return (
        !current ||
        (current.periodType === snapshot!.periodType && current.periodKey === snapshot!.periodKey)
      )
    }

    return getAllDepartmentAssignmentTargets({
      // hasValidPeriod() 已通过（双键齐备），此处仅类型收窄
      periodType: snapshot!.periodType as string,
      periodKey: snapshot!.periodKey as string
    })
      .then((envelope) => {
        if (seq !== candidatesRequestSeq || !periodUnchanged()) {
          return { items: deps.candidates.value }
        }
        const parsed = parseDepartmentTargetsEnvelope(envelope)
        deps.candidates.value = parsed.items
        deps.candidatesLoading.value = false
        return parsed
      })
      .catch((error: unknown) => {
        if (seq !== candidatesRequestSeq || !periodUnchanged()) {
          return Promise.reject(error)
        }
        deps.candidatesLoading.value = false
        deps.candidatesErrorCode.value =
          reasonOf(error) ||
          (((error as { code?: unknown } | null)?.code ?? null) as string | number | null)
        deps.candidatesError.value = messageOf(error)
        if (isPermissionError(error)) {
          deps.candidatesError.value = '无权限访问当前周期部门替换候选'
        }
        return Promise.reject(error)
      })
  }

  /** 刷新候选并按 orgId+evaluatorId 重开当前行（旧 :632-653） */
  function refreshCandidatesAndReopen(
    evaluatingOrgId: number | null,
    evaluatorId: number | null
  ): Promise<CandidatesResult> {
    let opened = false
    return loadCandidates().then((parsed) => {
      if (evaluatingOrgId != null && evaluatorId != null && deps.openCandidateItem.value) {
        const updated = findDepartmentTarget(
          parsed ? parsed.items : null,
          evaluatingOrgId,
          evaluatorId
        )
        if (updated) {
          opened = true
          deps.openCandidateItem.value = updated
          deps.toQuery.value = ''
          deps.toEvaluatorId.value = null
          deps.toEvaluatorName.value = ''
          deps.formReason.value = ''
        }
      }
      if (!opened) {
        deps.resetReplaceContext()
      }
      return parsed
    })
  }

  return { loadCandidates, refreshCandidatesAndReopen, invalidateCandidatesRequest }
}
