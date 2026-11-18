/**
 * 发布组周期恢复（FE-V2-PUBLICATION-RECOVERY-ENTRY-20261012）：恢复草案
 * 归一化、校验、预览/执行载荷与预览快照漂移检测（T-0038 移植）。
 *
 * 移植自旧 `src/views/performance/v2/publicationGroups/publicationGroupModel.js`
 * 后半部（只读参照 76d3468 基准 :379-618，行为零改动）。恢复消费两条已
 * 合入的后端路由（BE PR232）：preview `{ commandDraft: { period, groups } }`
 * 与幂等 execute `{ period, groups, previewAuthority }`。期望分组是目标周期
 * 的完整分组——每组带完整发布人与成员集合；服务端 preview/execute 门禁
 * （覆盖、身份、冻结或已开考周期、authority 绑定）对资格保持最终权威。
 * 客户端绝不臆造所需人员、绝不手写 JSON 或 staffIds 当业务输入、绝不
 * 自行推导服务端哈希。
 */

import type {
  PeriodRef,
  RecoveryBlockerItem,
  RecoveryCurrentGroupItem,
  RecoveryExecuteBody,
  RecoveryGroupRow,
  RecoveryPreviewBody,
  RecoveryPreviewData,
  RecoveryProposedGroupItem,
  RecoveryTargetCycle
} from '@/api/performance-v2-settings'
import { validateGroupForm, type GroupFormError } from './publication-group-core'

export type { RecoveryGroupRow }

/** 恢复草案错误项（跨组重复错误额外携带 staffId，口径与旧实现一致） */
export interface RecoveryDraftError extends GroupFormError {
  staffId?: string
}

/** 恢复草案校验结果 */
export interface RecoveryDraftValidation {
  valid: boolean
  errors: RecoveryDraftError[]
}

/** 预览 authority（服务端签发的透明引用，展示模型仅保留 ref/expiresAt/period） */
export interface RecoveryPreviewAuthority {
  ref: string
  expiresAt: string | null
  period: PeriodRef | null
}

/** 预览当前分组行（复用 API 契约类型，含 groupVersionId/groupCode/effectivePeriodType） */
export type RecoveryPreviewCurrentGroup = RecoveryCurrentGroupItem

/** 预览拟恢复分组行（复用 API 契约类型） */
export type RecoveryPreviewProposedGroup = RecoveryProposedGroupItem

/** 预览数据的展示模型（服务端哈希与 before 绑定 JSON 不进展示模型） */
export interface RecoveryPreviewModel {
  executable: boolean
  targetCycle: RecoveryTargetCycle | null
  currentGroups: RecoveryPreviewCurrentGroup[]
  proposedGroups: RecoveryPreviewProposedGroup[]
  affectedEmployeeCount: number
  affectedConfigCount: number
  affectedResultCount: number
  affectedMemberCount: number
  blockers: RecoveryBlockerItem[]
  previewAuthority: RecoveryPreviewAuthority | null
}

/** 预览响应输入形状（复用 RecoveryPreviewData 精确业务类型，对计数字段保留字符串容错输入） */
export interface RecoveryPreviewDataInput extends Omit<
  RecoveryPreviewData,
  | 'executable'
  | 'affectedEmployeeCount'
  | 'affectedConfigCount'
  | 'affectedResultCount'
  | 'affectedMemberCount'
> {
  executable?: boolean | null
  affectedEmployeeCount?: number | string | null
  affectedConfigCount?: number | string | null
  affectedResultCount?: number | string | null
  affectedMemberCount?: number | string | null
}

/** 一次预览请求的前端快照（漂移检测的比较对象） */
export interface RecoveryPreviewRequestSnapshot {
  periodType: string | null
  periodKey: string | null
  groups: RecoveryGroupRow[]
}

/**
 * 把一个期望组归一化为冻结 wire 行（旧 :400-410）：name trim、id 按权威
 * 选择原样透传。绝不多带字段——后端在两条恢复路由上都拒绝未知字段。
 */
export function buildRecoveryGroupRow(
  group: RecoveryGroupRow | null | undefined
): RecoveryGroupRow {
  const record = group ?? null
  return {
    name: String((record && record.name) || '').trim(),
    publisherIds: (record && Array.isArray(record.publisherIds) ? record.publisherIds : []).map(
      function (id) {
        return id
      }
    ),
    staffIds: (record && Array.isArray(record.staffIds) ? record.staffIds : []).map(function (id) {
      return id
    })
  }
}

/** 把完整期望分组归一化为 wire 行，保持顺序（旧 :417-420）。 */
export function buildRecoveryGroups(
  groups: Array<RecoveryGroupRow | null | undefined> | null | undefined
): RecoveryGroupRow[] {
  if (!Array.isArray(groups)) return []
  return groups.map(buildRecoveryGroupRow)
}

/** 构造恢复 PREVIEW 请求体 `{ commandDraft: { period, groups } }`（旧 :428-438）。 */
export function buildRecoveryPreviewPayload(
  period: Partial<PeriodRef> | null | undefined,
  groups: Array<RecoveryGroupRow | null | undefined> | null | undefined
): RecoveryPreviewBody {
  return {
    commandDraft: {
      period: {
        periodType: (period && period.periodType) ?? '',
        periodKey: (period && period.periodKey) ?? ''
      },
      groups: buildRecoveryGroups(groups)
    }
  }
}

/**
 * 构造恢复 EXECUTE 请求体 `{ period, groups, previewAuthority }`（旧
 * :449-458）：与产生预览的同一份期望分组 + 服务端签发的透明 authority
 * 引用（previewAuthority.ref）。
 */
export function buildRecoveryExecutePayload(
  period: Partial<PeriodRef> | null | undefined,
  groups: Array<RecoveryGroupRow | null | undefined> | null | undefined,
  previewAuthorityRef: unknown
): RecoveryExecuteBody {
  return {
    period: {
      periodType: (period && period.periodType) ?? '',
      periodKey: (period && period.periodKey) ?? ''
    },
    groups: buildRecoveryGroups(groups),
    previewAuthority: String(previewAuthorityRef || '')
  }
}

/**
 * 任何预览请求前校验完整恢复草案（旧 :471-512）。即时客户端反馈，服务端
 * preview/execute 门禁保持权威。组编辑器规则之外：
 * - 必须显式选择目标周期；
 * - 至少一个组（期望分组永不为空）；
 * - 同一员工不得属于两个组（完整分组是一次划分）。
 */
export function validateRecoveryDraft(
  period: Partial<PeriodRef> | null | undefined,
  groups: RecoveryGroupRow[] | null | undefined
): RecoveryDraftValidation {
  const errors: RecoveryDraftError[] = []
  const seenStaff: Record<string, boolean> = {}

  if (!period || !period.periodType || !period.periodKey) {
    errors.push({ code: 'PERF_PERIOD_REQUIRED', message: '请先选择恢复目标考核期' })
  }
  if (!Array.isArray(groups) || groups.length === 0) {
    errors.push({ code: 'PERF_GROUP_MEMBER_REQUIRED', message: '恢复草案至少需要一个发布组' })
    return { valid: false, errors: errors }
  }

  groups.forEach(function (group, index) {
    const groupLabel = '发布组 ' + (index + 1)
    const validation = validateGroupForm(group)
    validation.errors.forEach(function (error) {
      errors.push({
        code: error.code,
        message: groupLabel + '：' + error.message
      })
    })
    ;(group.staffIds || []).forEach(function (staffId) {
      const key = String(staffId)
      if (seenStaff[key]) {
        // 每个重复成员一条诊断，按下述条件去重。
        if (
          !errors.some(function (error) {
            return error.code === 'PERF_STAFF_GROUP_DUPLICATE' && error.staffId === key
          })
        ) {
          errors.push({
            code: 'PERF_STAFF_GROUP_DUPLICATE',
            staffId: key,
            message: '同一员工不能同时属于恢复草案中的多个发布组'
          })
        }
      }
      seenStaff[key] = true
    })
  })

  return { valid: errors.length === 0, errors: errors }
}

/**
 * 解析恢复预览数据为展示模型（旧 :523-557）。服务端哈希（requestHash、
 * affectedSetHash）与原始 before 绑定 JSON 属内部诊断：它们不进展示模型，
 * 也绝不被渲染。
 */
export function parseRecoveryPreviewData(
  data: RecoveryPreviewDataInput | null | undefined
): RecoveryPreviewModel | null {
  if (!data || typeof data !== 'object') return null
  const rawAuthority =
    data.previewAuthority && typeof data.previewAuthority === 'object'
      ? data.previewAuthority
      : null
  const authority: RecoveryPreviewAuthority | null =
    rawAuthority && rawAuthority.ref
      ? {
          ref: rawAuthority.ref,
          expiresAt: rawAuthority.expiresAt || null,
          period:
            rawAuthority.period && rawAuthority.period.periodType
              ? {
                  periodType: rawAuthority.period.periodType,
                  periodKey: rawAuthority.period.periodKey
                }
              : null
        }
      : null
  const rawCycle =
    data.targetCycle && typeof data.targetCycle === 'object' ? data.targetCycle : null
  return {
    executable: data.executable === true,
    targetCycle:
      rawCycle && rawCycle.periodType
        ? {
            cycleId: rawCycle.cycleId,
            periodType: rawCycle.periodType,
            periodKey: rawCycle.periodKey,
            state: rawCycle.state || null
          }
        : null,
    currentGroups: Array.isArray(data.currentGroups) ? data.currentGroups.slice() : [],
    proposedGroups: Array.isArray(data.proposedGroups) ? data.proposedGroups.slice() : [],
    affectedEmployeeCount:
      typeof data.affectedEmployeeCount === 'number' ? data.affectedEmployeeCount : 0,
    affectedConfigCount:
      typeof data.affectedConfigCount === 'number' ? data.affectedConfigCount : 0,
    affectedResultCount:
      typeof data.affectedResultCount === 'number' ? data.affectedResultCount : 0,
    affectedMemberCount:
      typeof data.affectedMemberCount === 'number' ? data.affectedMemberCount : 0,
    blockers: Array.isArray(data.blockers) ? data.blockers.slice() : [],
    previewAuthority: authority
  }
}

/**
 * 一次已签发预览的前端请求快照（旧 :568-574）：预览请求所携带的确切周期
 * 与归一化分组。漂移检测比较本快照与当前草案——服务端 request/affected-set
 * 哈希属内部诊断，绝不在浏览器里重算。
 */
export function recoveryPreviewRequestOf(
  period: Partial<PeriodRef> | null | undefined,
  groups: Array<RecoveryGroupRow | null | undefined> | null | undefined
): RecoveryPreviewRequestSnapshot {
  return {
    periodType: (period && period.periodType) || null,
    periodKey: (period && period.periodKey) || null,
    groups: buildRecoveryGroups(groups)
  }
}

/**
 * 当前草案是否仍匹配预览的请求快照（旧 :586-590）。目标周期、组名、发布
 * 人或成员的任何变化都使预览失效：旧 authority 不能再执行，需要新预览。
 * 保持旧实现的 JSON 快照比较语义（键序依赖构造顺序，已登记候选问题）。
 */
export function recoveryPreviewMatchesDraft(
  snapshot: RecoveryPreviewRequestSnapshot | null | undefined,
  period: Partial<PeriodRef> | null | undefined,
  groups: Array<RecoveryGroupRow | null | undefined> | null | undefined
): boolean {
  if (!snapshot) return false
  return JSON.stringify(recoveryPreviewRequestOf(period, groups)) === JSON.stringify(snapshot)
}
