/**
 * 恢复弹窗目标期候选区（T-0038 G7 移植；useRecoveryFlow 的内部分解）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）恢复候选段 :936-955、:1069-1114、:1943-2146 与
 * 组内选择动作 :2169-2240：成员候选带目标期周期双键、发布人候选无周期键，
 * 两路候选流均挂 recoverySeq 轮次守卫（useCandidateStream 的 roundOf）；
 * 组内勾选/移除直接落在 flow.activeGroup 的 ids + rows 展示行上。
 * 状态与取数由 useRecoveryFlow 注入，本文件只承载候选区逻辑。
 */
import { computed } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { PeriodRef } from '../models/publication-group-core'
import {
  candidateRowsForDisplay,
  filterCandidateRowsByKeyword,
  type CandidateRow
} from '../models/publication-group-core'
import type { RecoveryDraftRow } from '../models/recovery-draft'
import { toggleDraftIdentity, removeDraftIdentity } from '../models/recovery-draft'
import { useCandidateStream, type CandidateStreamController } from './useCandidateStream'

/** 注入的状态与取数（useRecoveryFlow 创建） */
export interface RecoveryCandidateAreaDeps {
  seq: Ref<number>
  recoveryPeriod: Ref<PeriodRef | null>
  activeGroup: Ref<RecoveryDraftRow | null>
  recoveryLocked: Ref<boolean>
  /** 草案变更回调（toggle/remove 后调用，旧 recoveryDraftChanged） */
  onDraftChanged: () => void
  /** 成员候选取数（周期双键必填；返回已解包分页 data） */
  fetchMemberCandidates: (period: PeriodRef, page: number, pageSize: number) => Promise<unknown>
  /** 发布人候选取数（无周期键；返回已解包分页 data） */
  fetchPublisherCandidates: (page: number, pageSize: number) => Promise<unknown>
}

/** 目标期候选区返回面（原始 refs/computed；并入 useRecoveryFlow reactive 门面解包） */
export interface RecoveryCandidateArea {
  memberStream: CandidateStreamController
  publisherStream: CandidateStreamController
  activeGroupPublisherRows: ComputedRef<CandidateRow[]>
  activeGroupMemberRows: ComputedRef<CandidateRow[]>
  displayPublisherRows: ComputedRef<CandidateRow[]>
  displayMemberRows: ComputedRef<CandidateRow[]>
  recoveryPublisherSelected(staffId: unknown): boolean
  recoveryMemberSelected(staffId: unknown): boolean
  toggleRecoveryPublisher(row: CandidateRow): void
  toggleRecoveryMember(row: CandidateRow): void
  removeRecoveryPublisher(staffId: unknown): void
  removeRecoveryMember(staffId: unknown): void
  resetStreams(): void
}

export function useRecoveryCandidateArea(deps: RecoveryCandidateAreaDeps): RecoveryCandidateArea {
  // ===== 目标期候选流（独立于编辑器候选态；轮次守卫绑定 seq） =====
  const memberStream: CandidateStreamController = useCandidateStream({
    permissionMessage: '无权限读取员工候选',
    roundOf: function () {
      return deps.seq.value
    },
    fetchPage: function (page, pageSize) {
      const period = deps.recoveryPeriod.value as PeriodRef
      return deps.fetchMemberCandidates(period, page, pageSize).then(function (data) {
        return { data: data }
      })
    }
  })
  const publisherStream: CandidateStreamController = useCandidateStream({
    permissionMessage: '无权限读取发布人候选',
    roundOf: function () {
      return deps.seq.value
    },
    fetchPage: function (page, pageSize) {
      return deps.fetchPublisherCandidates(page, pageSize).then(function (data) {
        return { data: data }
      })
    }
  })

  const activeGroupPublisherRows = computed(function () {
    return deps.activeGroup.value
      ? Object.keys(deps.activeGroup.value.publisherRows).map(function (key) {
          return deps.activeGroup.value!.publisherRows[key]
        })
      : []
  })
  const activeGroupMemberRows = computed(function () {
    return deps.activeGroup.value
      ? Object.keys(deps.activeGroup.value.memberRows).map(function (key) {
          return deps.activeGroup.value!.memberRows[key]
        })
      : []
  })
  const displayPublisherRows = computed(function () {
    return filterRows(
      publisherStream,
      deps.activeGroup.value ? deps.activeGroup.value.publisherRows : {}
    )
  })
  const displayMemberRows = computed(function () {
    return filterRows(memberStream, deps.activeGroup.value ? deps.activeGroup.value.memberRows : {})
  })

  /** 展示行 = 累计候选 + 缺席已选行，再按关键字过滤（旧 :1089-1108） */
  function filterRows(
    stream: CandidateStreamController,
    rows: Record<string, CandidateRow>
  ): CandidateRow[] {
    const display = candidateRowsForDisplay(stream.items, rows)
    if (stream.keyword) return filterCandidateRowsByKeyword(display, stream.keyword)
    return display
  }

  function recoveryPublisherSelected(staffId: unknown): boolean {
    const group = deps.activeGroup.value
    return (group ? group.publisherIds : []).some(function (id) {
      return String(id) === String(staffId)
    })
  }

  function recoveryMemberSelected(staffId: unknown): boolean {
    const group = deps.activeGroup.value
    return (group ? group.staffIds : []).some(function (id) {
      return String(id) === String(staffId)
    })
  }

  function toggleRecoveryPublisher(row: CandidateRow): void {
    const group = deps.activeGroup.value
    if (!group || deps.recoveryLocked.value) return
    toggleDraftIdentity(group, 'publisher', row)
    deps.onDraftChanged()
  }

  function toggleRecoveryMember(row: CandidateRow): void {
    const group = deps.activeGroup.value
    if (!group || deps.recoveryLocked.value) return
    toggleDraftIdentity(group, 'member', row)
    deps.onDraftChanged()
  }

  function removeRecoveryPublisher(staffId: unknown): void {
    const group = deps.activeGroup.value
    if (!group || deps.recoveryLocked.value) return
    removeDraftIdentity(group, 'publisher', staffId)
    deps.onDraftChanged()
  }

  function removeRecoveryMember(staffId: unknown): void {
    const group = deps.activeGroup.value
    if (!group || deps.recoveryLocked.value) return
    removeDraftIdentity(group, 'member', staffId)
    deps.onDraftChanged()
  }

  // 返回原始 refs/computed/函数（不预包 reactive）：由 useRecoveryFlow 的
  // reactive 门面统一解包，避免 computed 被快照成静态值。
  return {
    memberStream,
    publisherStream,
    activeGroupPublisherRows,
    activeGroupMemberRows,
    displayPublisherRows,
    displayMemberRows,
    recoveryPublisherSelected,
    recoveryMemberSelected,
    toggleRecoveryPublisher,
    toggleRecoveryMember,
    removeRecoveryPublisher,
    removeRecoveryMember,
    resetStreams: function (): void {
      memberStream.reset()
      publisherStream.reset()
    }
  }
}
