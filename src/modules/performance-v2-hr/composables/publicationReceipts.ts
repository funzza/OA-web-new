/**
 * 结果待发布回执解析：预览与执行（T-0040，自旧 publicationModel.js 拆分 2/4）
 *
 * 移植自旧 `publicationModel.js:331-439,665-713`（行为零改动）：
 * - parsePreviewEnvelope：防御式窄化 A 类预览响应；
 * - previewMatchesSimplePublication：预览是否兑现激活版简单发布承诺
 *   （精确契约版本 + 自洽激活摘要 + PUBLISHED_PENDING_CONFIRMATION）；
 * - parseExecuteEnvelope：committed===true 必须；区分激活提交与历史幂等
 *   重放（isSimplePublication/allPublished/allPendingConfirmation/
 *   hasConfirmDeadline），两者均为诚实终态。
 */
import type { PublicationPeriodIdentity } from '@/api/performance-v2-hr/publication'
import {
  PublicationResponseError,
  capabilityValueOf,
  envelopeData,
  isNonNegativeInteger,
  isPositiveInteger,
  type PublicationCapabilityCarrier
} from './publicationGuards'
import {
  PUBLICATION_CONTRACT_VERSION,
  PUBLICATION_PENDING_CONFIRMATION_STATUS
} from './publicationModel'

/** 预览条目结构 */
export interface PublicationPreviewItem {
  resultId?: number
  staffId?: number
  resultRowVersion?: number
  publicationMode?: string
}

/** 预览授权结构 */
export interface PublicationPreviewAuthority {
  ref: string | null
  action?: string
  enterpriseId?: number | null
  actorUserId?: number | string | null
  actorStaffId?: number | null
  period?: PublicationPeriodIdentity | null
  requestHash?: string | null
  versions?: unknown
  affectedSetHash?: string | null
  expiresAt?: string | null
}

/** 预览发布后安全状态摘要结构 */
export interface PublicationSafePostStateSummary {
  selectedCount?: number
  normalCount?: number
  abnormalCount?: number
  confirmationTaskCount?: number
  inSiteOutboxCount?: number
  statusAfter?: string
}

/** 预览解析投影 */
export interface PublicationPreview {
  executable: boolean
  reasonCode: string | null
  scope: { groupId?: number | null } | null
  sourceVersions: {
    publishGroupRootVersion: number | null
    readySetVersion: number | null
    readySetHash: string | null
  } | null
  items: PublicationPreviewItem[]
  affectedSetHash: unknown
  affectedCount: number | null
  previewAuthority: PublicationPreviewAuthority
  safePostStateSummary: PublicationSafePostStateSummary | null
  publicationContractVersion: string | null
}

/** 执行回执解析投影（旧 :677-678） */
export interface PublicationExecuteReceipt {
  committed: boolean
  publicationBatchId: unknown
  itemCount: number
  publishedCount: number
  isSimplePublication: boolean
  allPublished: boolean
  allPendingConfirmation: boolean
  hasConfirmDeadline: boolean
}

interface PublicationPreviewSourceVersionsWire {
  publishGroupRootVersion?: unknown
  readySetVersion?: unknown
  readySetHash?: unknown
}

interface PublicationPreviewAuthorityWire {
  ref?: unknown
  action?: unknown
  enterpriseId?: unknown
  actorUserId?: unknown
  actorStaffId?: unknown
  period?: unknown
  requestHash?: unknown
  versions?: unknown
  affectedSetHash?: unknown
  expiresAt?: unknown
}

interface PublicationPreviewDataWire extends PublicationCapabilityCarrier {
  executable?: unknown
  reasonCode?: unknown
  scope?: unknown
  sourceVersions?: unknown
  items?: unknown
  affectedSetHash?: unknown
  affectedCount?: unknown
  previewAuthority?: unknown
  safePostStateSummary?: unknown
}

interface PublicationExecuteItemWire {
  resultId?: unknown
  status?: unknown
  confirmDeadline?: unknown
}

interface PublicationExecuteDataWire extends PublicationCapabilityCarrier {
  committed?: unknown
  publicationBatchId?: unknown
  items?: unknown
}

/** 执行回执可携带的已发布族状态（旧 :62-65）：均为终态事实，绝不重推导 */
const PUBLISHED_STATUSES: Record<string, boolean> = {
  PUBLISHED: true,
  PUBLISHED_PENDING_CONFIRMATION: true
}

/** 读取预览授权 ref（旧 :331-340）：字符串或 {ref} 对象皆可 */
export function extractPreviewAuthorityRef(preview: PublicationPreview | null): string | null {
  if (!preview) return null
  const auth = preview.previewAuthority as { ref?: unknown } | string | null
  if (typeof auth === 'string' && auth.trim()) return auth.trim()
  if (auth && typeof auth === 'object' && typeof auth.ref === 'string' && auth.ref.trim()) {
    return auth.ref.trim()
  }
  return null
}

/** 解析 POST /publications/preview 信封（旧 :348-397） */
export function parsePreviewEnvelope(envelope: unknown): PublicationPreview {
  const data = envelopeData<PublicationPreviewDataWire>(envelope)
  if (data.executable !== true && data.executable !== false) {
    throw new PublicationResponseError('发布预览响应缺少 executable 标志')
  }
  const sourceVersionsRaw = data.sourceVersions as
    PublicationPreviewSourceVersionsWire | null | undefined
  const sourceVersions =
    sourceVersionsRaw && typeof sourceVersionsRaw === 'object'
      ? {
          publishGroupRootVersion: isNonNegativeInteger(sourceVersionsRaw.publishGroupRootVersion)
            ? sourceVersionsRaw.publishGroupRootVersion
            : null,
          readySetVersion: isNonNegativeInteger(sourceVersionsRaw.readySetVersion)
            ? sourceVersionsRaw.readySetVersion
            : null,
          readySetHash:
            typeof sourceVersionsRaw.readySetHash === 'string' &&
            sourceVersionsRaw.readySetHash !== ''
              ? sourceVersionsRaw.readySetHash
              : null
        }
      : null
  const authorityRaw = data.previewAuthority as PublicationPreviewAuthorityWire | null | undefined
  const previewAuthority: PublicationPreviewAuthority =
    authorityRaw && typeof authorityRaw === 'object'
      ? {
          ref:
            typeof authorityRaw.ref === 'string' && authorityRaw.ref !== ''
              ? authorityRaw.ref
              : null,
          action: typeof authorityRaw.action === 'string' ? authorityRaw.action : '',
          enterpriseId:
            typeof authorityRaw.enterpriseId === 'number' ? authorityRaw.enterpriseId : null,
          actorUserId:
            typeof authorityRaw.actorUserId === 'number' ||
            (typeof authorityRaw.actorUserId === 'string' && authorityRaw.actorUserId !== '')
              ? authorityRaw.actorUserId
              : null,
          actorStaffId:
            typeof authorityRaw.actorStaffId === 'number' ? authorityRaw.actorStaffId : null,
          period:
            authorityRaw.period && typeof authorityRaw.period === 'object'
              ? (authorityRaw.period as PublicationPeriodIdentity)
              : null,
          requestHash:
            typeof authorityRaw.requestHash === 'string' && authorityRaw.requestHash !== ''
              ? authorityRaw.requestHash
              : null,
          versions: authorityRaw.versions || null,
          affectedSetHash:
            typeof authorityRaw.affectedSetHash === 'string' && authorityRaw.affectedSetHash !== ''
              ? authorityRaw.affectedSetHash
              : null,
          expiresAt:
            typeof authorityRaw.expiresAt === 'string' && authorityRaw.expiresAt !== ''
              ? authorityRaw.expiresAt
              : null
        }
      : { ref: null, action: '', actorUserId: null, expiresAt: null }
  const summaryRaw = data.safePostStateSummary as PublicationSafePostStateSummary | null | undefined
  const safePostStateSummary =
    summaryRaw && typeof summaryRaw === 'object' ? { ...summaryRaw } : null
  return {
    executable: data.executable === true,
    reasonCode:
      typeof data.reasonCode === 'string' && data.reasonCode !== '' ? data.reasonCode : null,
    scope:
      data.scope && typeof data.scope === 'object'
        ? (data.scope as { groupId?: number | null })
        : null,
    sourceVersions,
    items: Array.isArray(data.items) ? (data.items.slice() as PublicationPreviewItem[]) : [],
    affectedSetHash:
      data.affectedSetHash != null && data.affectedSetHash !== '' ? data.affectedSetHash : null,
    affectedCount: isNonNegativeInteger(data.affectedCount) ? data.affectedCount : null,
    previewAuthority,
    safePostStateSummary,
    publicationContractVersion:
      (capabilityValueOf(data, 'publicationContractVersion') as string | null) || null
  }
}

/**
 * 预览是否兑现激活版简单发布承诺（旧 :421-439）：仅精确契约版本 +
 * 自洽激活摘要（selectedCount==items.length==normal+abnormal==
 * confirmationTaskCount==inSiteOutboxCount，且 statusAfter 为
 * PUBLISHED_PENDING_CONFIRMATION）才可执行；任何偏差（含退役的零义务/
 * PUBLISHED 形状）都是必须重新预览的契约不符，绝不执行。
 */
export function previewMatchesSimplePublication(preview: PublicationPreview | null): boolean {
  if (!preview || typeof preview !== 'object') return false
  if (preview.publicationContractVersion !== PUBLICATION_CONTRACT_VERSION) return false
  const summary = preview.safePostStateSummary as {
    selectedCount?: unknown
    normalCount?: unknown
    abnormalCount?: unknown
    confirmationTaskCount?: unknown
    inSiteOutboxCount?: unknown
    statusAfter?: unknown
  } | null
  if (!summary || typeof summary !== 'object') return false
  if (!isPositiveInteger(summary.selectedCount)) return false
  if (
    !isNonNegativeInteger(summary.normalCount) ||
    !isNonNegativeInteger(summary.abnormalCount) ||
    !isNonNegativeInteger(summary.confirmationTaskCount) ||
    !isNonNegativeInteger(summary.inSiteOutboxCount)
  ) {
    return false
  }
  if (!Array.isArray(preview.items) || preview.items.length !== summary.selectedCount) return false
  return (
    summary.normalCount + summary.abnormalCount === summary.selectedCount &&
    summary.confirmationTaskCount === summary.selectedCount &&
    summary.inSiteOutboxCount === summary.selectedCount &&
    summary.statusAfter === PUBLICATION_PENDING_CONFIRMATION_STATUS
  )
}

/**
 * 解析 POST /publications 回执信封（旧 :680-713）。
 * committed===true 必须；已提交回执要么是激活版简单发布成功，要么是历史
 * 幂等重放（可能无能力字段、旧状态、旧截止时间）——均为诚实终态，页面
 * 按匹配文案展示并刷新读取面，绝不向重放伪造新状态、绝不换新 key。
 */
export function parseExecuteEnvelope(envelope: unknown): PublicationExecuteReceipt {
  const data = envelopeData<PublicationExecuteDataWire>(envelope)
  if (data.committed !== true) {
    throw new PublicationResponseError('发布响应未确认提交，请刷新后核对结果')
  }
  const items = Array.isArray(data.items) ? (data.items as PublicationExecuteItemWire[]) : []
  items.forEach(function (item) {
    if (!item || typeof item !== 'object' || !isPositiveInteger(item.resultId)) {
      throw new PublicationResponseError('发布响应条目缺少有效的 resultId')
    }
  })
  const statusOf = (item: PublicationExecuteItemWire) =>
    PUBLISHED_STATUSES[item.status as string] === true
  return {
    committed: true,
    publicationBatchId:
      data.publicationBatchId != null && data.publicationBatchId !== ''
        ? data.publicationBatchId
        : null,
    itemCount: items.length,
    publishedCount: items.filter(statusOf).length,
    isSimplePublication:
      capabilityValueOf(data, 'publicationContractVersion') === PUBLICATION_CONTRACT_VERSION,
    allPublished: items.length > 0 && items.every(statusOf),
    allPendingConfirmation:
      items.length > 0 &&
      items.every(function (item) {
        return item.status === PUBLICATION_PENDING_CONFIRMATION_STATUS
      }),
    hasConfirmDeadline: items.some(function (item) {
      return Boolean(item && item.confirmDeadline != null && item.confirmDeadline !== '')
    })
  }
}
