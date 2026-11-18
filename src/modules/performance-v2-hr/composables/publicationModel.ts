/**
 * 结果待发布模型层：常量、类型与读取面解析（T-0040，自旧 publicationModel.js 拆分 1/4）
 *
 * 移植自旧 `src/views/performance/v2/publication/publicationModel.js`（只读参照，
 * 880 行，行为零改动）：ready-set GET 是就绪集合、readySetVersion/readySetHash
 * 与逐条 resultRowVersion/publicationMode 的唯一来源；页面原样渲染
 * items[].publicationMode（NORMAL/ABNORMAL），绝不在本地推导异常性、截止
 * 时间或哈希。能力字段（contractVersion/Enabled）缺失或畸形时给出诚实的
 * 不可用答案，不硬失败（兼容无能力后端）。
 * 预览/执行回执解析见 publicationReceipts.ts；命令体构建见
 * publicationCommands.ts；错误文案与刷新判定见 publicationRefresh.ts。
 */
import type {
  PublicationItemModeValue,
  PublicationModeValue,
  PublicationPeriodIdentity
} from '@/api/performance-v2-hr/publication'
import {
  PublicationCodedError,
  PublicationResponseError,
  capabilityValueOf,
  envelopeData,
  isNonblankString,
  isNonNegativeInteger,
  isPositiveInteger,
  type PublicationCapabilityCarrier
} from './publicationGuards'

export { PublicationCodedError, PublicationResponseError }

/** 发布模式（旧 :28-31） */
export const PUBLICATION_MODES: Record<'SELECTED' | 'ALL_READY', PublicationModeValue> = {
  SELECTED: 'SELECTED',
  ALL_READY: 'ALL_READY'
}

/** 就绪条目发布方式（旧 :33-36） */
export const PUBLICATION_ITEM_MODES: Record<'NORMAL' | 'ABNORMAL', PublicationItemModeValue> = {
  NORMAL: 'NORMAL',
  ABNORMAL: 'ABNORMAL'
}

/**
 * 简单发布契约的冻结能力标识（旧 :45）。
 * 仅版本精确匹配且 publicationEnabled===true 才可发起新预览；COMPAT 后端
 * （enabled=false）、能力字段缺失与未知版本一律渲染暂停面，绝不发命令。
 */
export const PUBLICATION_CONTRACT_VERSION = 'simple-publication.v1'

/** 激活后提交的落点状态（旧 :54）：发布停于 PUBLISHED_PENDING_CONFIRMATION */
export const PUBLICATION_PENDING_CONFIRMATION_STATUS = 'PUBLISHED_PENDING_CONFIRMATION'

/** 发布组候选读的冻结 schema 标识（旧 :72-73），其他版本按未知契约 fail closed */
export const PUBLICATION_GROUP_CANDIDATES_SCHEMA_VERSION =
  'publisher-publication-group-candidates.v1'

/** 能力分类（旧 :75-80） */
export const PUBLICATION_CAPABILITY = {
  AVAILABLE: 'AVAILABLE',
  DISABLED: 'DISABLED',
  CAPABILITY_MISSING: 'CAPABILITY_MISSING',
  UNKNOWN_CONTRACT_VERSION: 'UNKNOWN_CONTRACT_VERSION'
} as const

export type PublicationCapabilityReason =
  (typeof PUBLICATION_CAPABILITY)[keyof typeof PUBLICATION_CAPABILITY]

/** 就绪条目（parseReadySetEnvelope 的输出条目） */
export interface PublicationReadyItem {
  resultId: number
  staffId: number
  resultRowVersion: number
  publicationMode: PublicationItemModeValue
}

/** ready-set 解析投影 */
export interface PublicationReadySet {
  publisherGroupId: number
  publisherGroupVersion: number | null
  publishGroupRootVersion: number
  readySetVersion: number
  readySetHash: string
  items: PublicationReadyItem[]
  publicationContractVersion: string | null
  publicationEnabled: boolean | null
  publicationAvailable: boolean
}

/** 发布组候选投影 */
export interface PublicationGroupCandidateItem {
  publisherGroupId: number
  publisherGroupName: string
}

export interface PublicationGroupCandidates {
  schemaVersion: string
  period: PublicationPeriodIdentity
  items: PublicationGroupCandidateItem[]
}

/** 候选下拉选项（同名组加序号提示，绝不出示内部 id） */
export interface PublicationCandidateOption extends PublicationGroupCandidateItem {
  label: string
}

/** 能力分类结果（旧 :145-178） */
export interface PublicationCapability {
  available: boolean
  reason: PublicationCapabilityReason
  contractVersion: string | null
  enabled: boolean | null
}

/**
 * 分类 ready-set 的能力字段（旧 :145-178）：仅精确契约版本且
 * publicationEnabled===true 为可用；COMPAT（enabled=false）、能力字段缺失、
 * 未知版本各映射独立不可用原因。字段是服务端报告的结果，非客户端开关。
 */
export function publicationCapabilityOf(readySet: {
  publicationContractVersion: string | null
  publicationEnabled: boolean | null
}): PublicationCapability {
  const version = readySet.publicationContractVersion
  const enabled = readySet.publicationEnabled
  if (version === PUBLICATION_CONTRACT_VERSION) {
    if (enabled === true) {
      return {
        available: true,
        reason: PUBLICATION_CAPABILITY.AVAILABLE,
        contractVersion: version,
        enabled: true
      }
    }
    return {
      available: false,
      reason: PUBLICATION_CAPABILITY.DISABLED,
      contractVersion: version,
      enabled: enabled === false ? false : null
    }
  }
  if (isNonblankString(version)) {
    return {
      available: false,
      reason: PUBLICATION_CAPABILITY.UNKNOWN_CONTRACT_VERSION,
      contractVersion: version,
      enabled: enabled === true || enabled === false ? enabled : null
    }
  }
  return {
    available: false,
    reason: PUBLICATION_CAPABILITY.CAPABILITY_MISSING,
    contractVersion: null,
    enabled: enabled === true || enabled === false ? enabled : null
  }
}

function isReadyItem(value: unknown): value is PublicationReadyItem {
  const item = value as PublicationReadyItem | null
  return Boolean(
    item &&
    typeof item === 'object' &&
    isPositiveInteger(item.resultId) &&
    isPositiveInteger(item.staffId) &&
    isNonNegativeInteger(item.resultRowVersion) &&
    (item.publicationMode === PUBLICATION_ITEM_MODES.NORMAL ||
      item.publicationMode === PUBLICATION_ITEM_MODES.ABNORMAL)
  )
}

interface PublicationReadySetDataWire extends PublicationCapabilityCarrier {
  publisherGroupId?: unknown
  publisherGroupVersion?: unknown
  publishGroupRootVersion?: unknown
  readySetVersion?: unknown
  readySetHash?: unknown
  items?: unknown
}

interface PublicationGroupCandidatesDataWire {
  schemaVersion?: unknown
  period?: unknown
  items?: unknown
}

/**
 * 解析 GET /publication-groups/{groupId}/ready-set 信封（旧 :190-223）。
 * 仅渲染冻结 B-class 面；能力字段缺失/畸形保持诚实的不可用投影
 * （buildReadySetProjection 旧 :316-329）。
 */
export function parseReadySetEnvelope(envelope: unknown): PublicationReadySet {
  const data = envelopeData<PublicationReadySetDataWire>(envelope)
  if (!isPositiveInteger(data.publisherGroupId)) {
    throw new PublicationResponseError('发布候选缺少有效的发布组标识')
  }
  if (!isNonNegativeInteger(data.publishGroupRootVersion)) {
    throw new PublicationResponseError('发布候选缺少有效的组 root version')
  }
  if (!isNonNegativeInteger(data.readySetVersion)) {
    throw new PublicationResponseError('发布候选缺少有效的 ready-set 版本')
  }
  if (!isNonblankString(data.readySetHash)) {
    throw new PublicationResponseError('发布候选缺少有效的 ready-set hash')
  }
  if (!Array.isArray(data.items)) {
    throw new PublicationResponseError('发布候选列表无效，请稍后重试')
  }
  const items = data.items.map(function (item): PublicationReadyItem {
    if (!isReadyItem(item)) {
      throw new PublicationResponseError(
        '发布候选条目缺少有效的 resultId/staffId/resultRowVersion 或 publicationMode'
      )
    }
    return {
      resultId: item.resultId,
      staffId: item.staffId,
      resultRowVersion: item.resultRowVersion,
      publicationMode: item.publicationMode
    }
  })
  const publicationContractVersion =
    (capabilityValueOf(data, 'publicationContractVersion') as string | null) || null
  const publicationEnabled = capabilityValueOf(data, 'publicationEnabled') as boolean | null
  return {
    publisherGroupId: data.publisherGroupId,
    publisherGroupVersion: isNonNegativeInteger(data.publisherGroupVersion)
      ? data.publisherGroupVersion
      : null,
    publishGroupRootVersion: data.publishGroupRootVersion,
    readySetVersion: data.readySetVersion,
    readySetHash: data.readySetHash,
    items,
    publicationContractVersion,
    publicationEnabled,
    // 能力分类只依赖上两键（旧 buildReadySetProjection :316-329 同口径）
    publicationAvailable: publicationCapabilityOf({
      publicationContractVersion,
      publicationEnabled
    }).available
  }
}

/**
 * 解析 GET /publications/group-candidates 信封（旧 :247-283）。
 * 保持服务端顺序（名先于 id），绝不合并同名组；id 仅为内部参数。
 */
export function parseGroupCandidatesEnvelope(envelope: unknown): PublicationGroupCandidates {
  const data = envelopeData<PublicationGroupCandidatesDataWire>(envelope)
  const period = data.period as PublicationPeriodIdentity | null | undefined
  if (data.schemaVersion !== PUBLICATION_GROUP_CANDIDATES_SCHEMA_VERSION) {
    throw new PublicationResponseError('发布组候选响应版本无法识别，请刷新后重试')
  }
  if (
    !period ||
    typeof period !== 'object' ||
    !isNonblankString(period.periodType) ||
    !isNonblankString(period.periodKey)
  ) {
    throw new PublicationResponseError('发布组候选缺少有效的考核周期')
  }
  if (!Array.isArray(data.items)) {
    throw new PublicationResponseError('发布组候选列表无效，请稍后重试')
  }
  const items = data.items.map(function (item): PublicationGroupCandidateItem {
    const candidate = item as PublicationGroupCandidateItem | null
    if (
      !candidate ||
      typeof candidate !== 'object' ||
      !isPositiveInteger(candidate.publisherGroupId) ||
      !isNonblankString(candidate.publisherGroupName)
    ) {
      throw new PublicationResponseError('发布组候选条目缺少有效的发布组标识或名称')
    }
    return {
      publisherGroupId: candidate.publisherGroupId,
      publisherGroupName: candidate.publisherGroupName
    }
  })
  return { schemaVersion: data.schemaVersion, period, items }
}

/**
 * 候选下拉选项（旧 :294-314）：同名组保持独立候选，仅加不敏感序号提示
 * 「（同名 i/N）」，绝不出示内部 id；唯一名原样通过，保持服务端顺序。
 */
export function buildCandidateOptions(
  items: PublicationGroupCandidateItem[]
): PublicationCandidateOption[] {
  const nameCounts: Record<string, number> = {}
  const nameSeen: Record<string, number> = {}
  if (!Array.isArray(items)) return []
  items.forEach(function (item) {
    const name = item && item.publisherGroupName
    nameCounts[name] = (nameCounts[name] || 0) + 1
  })
  return items.map(function (item) {
    let label = item.publisherGroupName
    if (nameCounts[label] > 1) {
      nameSeen[label] = (nameSeen[label] || 0) + 1
      label = label + '（同名 ' + nameSeen[label] + '/' + nameCounts[label] + '）'
    }
    return {
      publisherGroupId: item.publisherGroupId,
      publisherGroupName: item.publisherGroupName,
      label
    }
  })
}

/** 是否异常发布条目（旧 :441-447） */
export function isAbnormalItem(item: { publicationMode?: string } | null): boolean {
  return Boolean(item && item.publicationMode === PUBLICATION_ITEM_MODES.ABNORMAL)
}

/** 所选是否含异常发布条目（旧 :445-447） */
export function isAbnormalSelected(
  selectedItems: Array<{ publicationMode?: string }> | null | undefined
): boolean {
  return Boolean(Array.isArray(selectedItems) && selectedItems.some(isAbnormalItem))
}
