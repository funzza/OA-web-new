/**
 * 恢复草案行纯助手（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）恢复草案段：草案行形状与权威列表行种子
 * （recoveryGroupFromListRow :1883-1898）、新增空组（:2151-2162）、组内
 * 发布人/成员勾选与移除（toggleRecoveryPublisher/Member :2179-2214、
 * removeRecoveryPublisher/Member :2215-2240）。Vue 3 响应式下直接对传入
 * （reactive 代理的）草案行做属性增删即可，无需 Vue 2 的 $set/$delete。
 * wire 行归一化与校验在 models/publication-group-recovery。
 */
import type { OaId, PublicationGroupItem } from '@/api/performance-v2-settings'
import type { CandidateRow } from './publication-group-core'
import { isPresentValue } from './valueGuards'

/** 恢复草案行：ids 为 wire 选择、rows 为展示行（含服务端事实） */
export interface RecoveryDraftRow {
  name: string
  publisherIds: Array<OaId>
  staffIds: Array<OaId>
  publisherRows: Record<string, CandidateRow>
  memberRows: Record<string, CandidateRow>
}

/** 空草案行（旧 addRecoveryGroup push 的形状 :2153-2159） */
export function createEmptyDraftRow(): RecoveryDraftRow {
  return { name: '', publisherIds: [], staffIds: [], publisherRows: {}, memberRows: {} }
}

/**
 * 权威列表行 → 草案行（旧 :1883-1898）：ids 携带 wire 选择，rows 保留
 * 展示事实（发布人含 publicationPermissionValid 失效事实）。
 */
export function recoveryGroupFromListRow(row: PublicationGroupItem): RecoveryDraftRow {
  const group = createEmptyDraftRow()
  group.name = row.name || ''
  ;(row.publishers || []).forEach(function (publisher) {
    if (!isPresentValue(publisher.staffId)) return
    group.publisherIds.push(publisher.staffId)
    group.publisherRows[String(publisher.staffId)] = {
      staffId: publisher.staffId,
      name: publisher.name,
      publicationPermissionValid: publisher.publicationPermissionValid
    }
  })
  ;(row.members || []).forEach(function (member) {
    if (!isPresentValue(member.staffId)) return
    group.staffIds.push(member.staffId)
    group.memberRows[String(member.staffId)] = { staffId: member.staffId, name: member.name }
  })
  return group
}

/** 勾选/取消一个组内身份（旧 toggle 段的共性段 :2183-2196/:2203-2212） */
export function toggleDraftIdentity(
  group: RecoveryDraftRow,
  kind: 'publisher' | 'member',
  row: CandidateRow
): void {
  const staffId = row.staffId
  if (!isPresentValue(staffId)) return
  const ids = kind === 'publisher' ? group.publisherIds : group.staffIds
  const rows = kind === 'publisher' ? group.publisherRows : group.memberRows
  const index = ids.findIndex(function (id) {
    return String(id) === String(staffId)
  })
  if (index === -1) {
    ids.push(staffId)
    rows[String(staffId)] =
      kind === 'publisher'
        ? {
            staffId: staffId,
            name: row.name,
            publicationPermissionValid: row.publicationPermissionValid
          }
        : { staffId: staffId, name: row.name }
  } else {
    ids.splice(index, 1)
    delete rows[String(staffId)]
  }
}

/** 从已选 chips 移除一个组内身份（旧 remove 段 :2215-2240） */
export function removeDraftIdentity(
  group: RecoveryDraftRow,
  kind: 'publisher' | 'member',
  staffId: unknown
): void {
  const ids = kind === 'publisher' ? group.publisherIds : group.staffIds
  const rows = kind === 'publisher' ? group.publisherRows : group.memberRows
  const index = ids.findIndex(function (id) {
    return String(id) === String(staffId)
  })
  if (index !== -1) {
    ids.splice(index, 1)
    delete rows[String(staffId)]
  }
}
