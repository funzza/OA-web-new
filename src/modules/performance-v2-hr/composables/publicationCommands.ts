/**
 * 结果待发布命令层：选择校验与请求体构建（T-0040，自旧 publicationModel.js 拆分 3/4）
 *
 * 移植自旧 `publicationModel.js:449-548,567-663,813-850`（行为零改动）：
 * - collectResultIds：预览与执行共用的「去重 + 数值升序」冻结 resultIds；
 * - assertSelectionForPreview：SELECTED 需非空唯一子集，ALL_READY 必须等于
 *   完整 ready set，所选含 ABNORMAL 必须 abnormalReason；
 * - buildPreviewBody / buildExecuteBody：命令体逐字段冻结（执行体 items 逐条
 *   expectedVersion = 预览该条 resultRowVersion，expectedPublisherGroupVersion =
 *   预览 publishGroupRootVersion，readySetVersion/Hash = 预览 sourceVersions，
 *   previewAuthority = 预览 ref）；预览后子集变化、周期/组不一致一律拒绝；
 * - buildPreviewRequestContext / previewRequestMatchesPage：预览请求上下文
 *   守卫，防陈旧预览回填当前页面。
 * blocker 描述子见 publicationBlockers.ts。
 */
import type {
  PublicationExecuteBody,
  PublicationExecuteItem,
  PublicationPeriodIdentity,
  PublicationPreviewBody
} from '@/api/performance-v2-hr/publication'
import {
  PublicationCodedError,
  isNonNegativeInteger,
  isNonblankString,
  isPeriodIdentity,
  isPositiveInteger,
  trimNonblank
} from './publicationGuards'
import {
  PUBLICATION_MODES,
  isAbnormalSelected,
  type PublicationReadyItem,
  type PublicationReadySet
} from './publicationModel'
import {
  extractPreviewAuthorityRef,
  previewMatchesSimplePublication,
  type PublicationPreview
} from './publicationReceipts'

export type PublicationMode = (typeof PUBLICATION_MODES)[keyof typeof PUBLICATION_MODES]

/** 预览请求上下文（旧 :813-828 buildPreviewRequestContext 的输出） */
export interface PublicationPreviewRequestContext {
  periodType: string
  periodKey: string
  publisherGroupId: number
  mode: PublicationMode
  resultIds: number[]
  abnormalReason: string
}

function isValidMode(value: unknown): value is PublicationMode {
  return value === PUBLICATION_MODES.SELECTED || value === PUBLICATION_MODES.ALL_READY
}

/** 去重、数值升序的冻结 resultIds（旧 :449-463） */
export function collectResultIds(
  selectedItems: Array<{ resultId?: number }> | null | undefined
): number[] {
  if (!Array.isArray(selectedItems)) return []
  const ids = selectedItems
    .map(function (item) {
      return item && item.resultId
    })
    .filter(function (id): id is number {
      return isPositiveInteger(id)
    })
  return ids
    .filter(function (id, index, all) {
      return all.indexOf(id) === index
    })
    .sort(function (left, right) {
      return left - right
    })
}

/**
 * 断言冻结的预览选择规则（旧 :472-500）并返回 trim 后的 abnormalReason。
 */
export function assertSelectionForPreview(
  readySet: PublicationReadySet | null,
  mode: PublicationMode,
  selectedItems: PublicationReadyItem[],
  abnormalReason: string | undefined
): string {
  if (!readySet || !Array.isArray(readySet.items)) {
    throw new PublicationCodedError(
      'PERF_PUBLICATION_SET_MISMATCH',
      '缺少 ready-set，请先加载发布组候选'
    )
  }
  if (!isValidMode(mode)) {
    throw new PublicationCodedError(
      'PERF_PUBLICATION_SET_MISMATCH',
      '发布模式无效：必须是 SELECTED 或 ALL_READY'
    )
  }
  const readyIds = collectResultIds(readySet.items)
  const ids = collectResultIds(selectedItems)
  if (mode === PUBLICATION_MODES.ALL_READY) {
    if (readyIds.length === 0) {
      throw new PublicationCodedError(
        'PERF_RESULT_NOT_READY',
        '当前发布组没有就绪结果，不能整体发布'
      )
    }
    if (ids.length === 0) {
      ids.push(...readyIds)
    }
    if (
      ids.length !== readyIds.length ||
      ids.some(function (id, index) {
        return id !== readyIds[index]
      })
    ) {
      throw new PublicationCodedError(
        'PERF_PUBLICATION_SET_MISMATCH',
        'ALL_READY 必须等于当前完整 ready set，集合已变化请刷新'
      )
    }
  } else if (ids.length === 0) {
    throw new PublicationCodedError(
      'PERF_PUBLICATION_SET_MISMATCH',
      '发布模式为 SELECTED 时至少选择一名就绪员工'
    )
  }
  if (isAbnormalSelected(selectedItems) && !isNonblankString(abnormalReason)) {
    throw new PublicationCodedError(
      'PERF_ABNORMAL_REASON_REQUIRED',
      '所选员工包含异常发布项，必须填写异常发布原因'
    )
  }
  return trimNonblank(abnormalReason)
}

/**
 * 构建 POST /publications/preview 请求体（旧 :516-548）：
 * 恰为 {commandDraft:{period,publisherGroupId,mode,resultIds,abnormalReason?},
 * selection:{readySetVersion,readySetHash}}，resultIds 绑定精确选择。
 */
export function buildPreviewBody(
  readySet: PublicationReadySet,
  period: unknown,
  publisherGroupId: number,
  mode: PublicationMode,
  selectedItems: PublicationReadyItem[],
  abnormalReason: string | undefined
): PublicationPreviewBody {
  if (!isPeriodIdentity(period)) {
    throw new PublicationCodedError(
      'PERF_PERIOD_REQUIRED',
      '发布预览需要显式考核周期 (periodType, periodKey)'
    )
  }
  if (!isPositiveInteger(publisherGroupId)) {
    throw new PublicationCodedError(
      'PERF_CROSS_GROUP_PUBLISH',
      '发布组无效：必须是本人的正整数发布组标识'
    )
  }
  const reason = assertSelectionForPreview(readySet, mode, selectedItems, abnormalReason)
  let ids = collectResultIds(selectedItems)
  if (mode === PUBLICATION_MODES.ALL_READY && ids.length === 0) {
    ids = collectResultIds(readySet.items)
  }
  const draft: PublicationPreviewBody['commandDraft'] = {
    period: { periodType: period.periodType, periodKey: period.periodKey },
    publisherGroupId,
    mode,
    resultIds: ids
  }
  if (reason) draft.abnormalReason = reason
  return {
    commandDraft: draft,
    selection: { readySetVersion: readySet.readySetVersion, readySetHash: readySet.readySetHash }
  }
}

/**
 * 构建规范 POST /publications 执行体（旧 :567-663）。
 * 每个效果字段与预览负载相等：items[].expectedVersion 是预览
 * resultRowVersion，expectedPublisherGroupVersion 是预览
 * publishGroupRootVersion，readySetVersion/readySetHash 是预览
 * sourceVersions，abnormalReason 是同一 trim 后原因，previewAuthority
 * 是预览 ref；预览后子集变化即拒绝（PERF_PUBLICATION_SET_MISMATCH）。
 */
export function buildExecuteBody(
  readySet: PublicationReadySet | null,
  period: unknown,
  publisherGroupId: number,
  mode: PublicationMode,
  selectedItems: PublicationReadyItem[],
  abnormalReason: string | undefined,
  preview: PublicationPreview | null
): PublicationExecuteBody {
  if (!isPeriodIdentity(period)) {
    throw new PublicationCodedError(
      'PERF_PERIOD_REQUIRED',
      '发布执行需要显式考核周期 (periodType, periodKey)'
    )
  }
  if (!isPositiveInteger(publisherGroupId)) {
    throw new PublicationCodedError(
      'PERF_CROSS_GROUP_PUBLISH',
      '发布组无效：必须是本人的正整数发布组标识'
    )
  }
  if (!preview || preview.executable !== true) {
    throw new PublicationCodedError('PERF_PUBLICATION_SET_MISMATCH', '预览不可执行，不能提交发布')
  }
  if (!previewMatchesSimplePublication(preview)) {
    // §7：发布后影响与激活契约不符（精确版本、每条结果一项确认义务与一条
    // 站内待确认提醒、PUBLISHED_PENDING_CONFIRMATION）的预览绝不进入执行，
    // 由用户重新预览；编码原因由页面呈现而非吞进禁用按钮。
    throw new PublicationCodedError(
      'PERF_PREVIEW_CONTRACT_MISMATCH',
      '预览的发布后影响与本期发布要求不一致，未发布任何结果，请重新预览后再确认'
    )
  }
  const scope = preview.scope as { groupId?: number | null } | null
  if (scope && scope.groupId != null && scope.groupId !== publisherGroupId) {
    throw new PublicationCodedError('PERF_CROSS_GROUP_PUBLISH', '执行发布组与预览发布组不一致')
  }
  const authorityPeriod = (preview.previewAuthority as { period?: PublicationPeriodIdentity })
    .period
  if (
    authorityPeriod &&
    authorityPeriod.periodType !== (period as PublicationPeriodIdentity).periodType
  ) {
    throw new PublicationCodedError('PERF_PREVIEW_STALE', '执行周期与预览周期不一致，请重新预览')
  }
  if (
    authorityPeriod &&
    authorityPeriod.periodKey !== (period as PublicationPeriodIdentity).periodKey
  ) {
    throw new PublicationCodedError('PERF_PREVIEW_STALE', '执行周期与预览周期不一致，请重新预览')
  }
  const sourceVersions = preview.sourceVersions
  if (!sourceVersions || !isNonNegativeInteger(sourceVersions.publishGroupRootVersion)) {
    throw new PublicationCodedError(
      'PERF_EXPECTED_VERSION_REQUIRED',
      '缺少预览返回的组 root version'
    )
  }
  if (
    !sourceVersions ||
    !isNonNegativeInteger(sourceVersions.readySetVersion) ||
    !isNonblankString(sourceVersions.readySetHash)
  ) {
    throw new PublicationCodedError(
      'PERF_PUBLICATION_SET_MISMATCH',
      '缺少预览返回的 ready-set 版本/hash'
    )
  }
  if (!Array.isArray(preview.items) || preview.items.length === 0) {
    throw new PublicationCodedError(
      'PERF_PUBLICATION_SET_MISMATCH',
      '预览未返回逐项版本，不能提交发布'
    )
  }
  const ref = extractPreviewAuthorityRef(preview)
  if (!ref) {
    throw new PublicationCodedError('PERF_PREVIEW_STALE', '缺少可用的预览授权')
  }
  // 预览后子集不得变化：预览条目必须等于当前选择。
  let selectedIds = collectResultIds(selectedItems)
  if (mode === PUBLICATION_MODES.ALL_READY && selectedIds.length === 0) {
    selectedIds = collectResultIds(readySet && readySet.items)
  }
  const previewIds = preview.items
    .map(function (item) {
      return (item as { resultId?: number }) && (item as { resultId?: number }).resultId
    })
    .filter(function (id): id is number {
      return isPositiveInteger(id)
    })
    .slice()
    .sort(function (left, right) {
      return left - right
    })
  if (
    selectedIds.length !== previewIds.length ||
    selectedIds.some(function (id, index) {
      return id !== previewIds[index]
    })
  ) {
    throw new PublicationCodedError(
      'PERF_PUBLICATION_SET_MISMATCH',
      '发布子集在预览后发生变化，请重新预览'
    )
  }
  const expectedByResultId: Record<number, number> = {}
  preview.items.forEach(function (item) {
    const entry = item as { resultId?: number; resultRowVersion?: number }
    if (!isPositiveInteger(entry.resultId) || !isNonNegativeInteger(entry.resultRowVersion)) {
      throw new PublicationCodedError(
        'PERF_EXPECTED_VERSION_REQUIRED',
        '预览条目缺少有效的 resultId/resultRowVersion'
      )
    }
    expectedByResultId[entry.resultId as number] = entry.resultRowVersion as number
  })
  const items: PublicationExecuteItem[] = selectedIds.map(function (resultId) {
    return { resultId, expectedVersion: expectedByResultId[resultId] }
  })
  const reason = assertSelectionForPreview(readySet, mode, selectedItems, abnormalReason)
  const body: PublicationExecuteBody = {
    period: {
      periodType: (period as PublicationPeriodIdentity).periodType,
      periodKey: (period as PublicationPeriodIdentity).periodKey
    },
    publisherGroupId,
    mode,
    items,
    readySetVersion: sourceVersions.readySetVersion as number,
    readySetHash: sourceVersions.readySetHash as string,
    expectedPublisherGroupVersion: sourceVersions.publishGroupRootVersion as number,
    previewAuthority: { ref }
  }
  if (reason) body.abnormalReason = reason
  return body
}

/** 预览请求上下文（旧 :813-828）：无效身份返回 null */
export function buildPreviewRequestContext(
  period: unknown,
  publisherGroupId: number,
  mode: PublicationMode,
  selectedItems: PublicationReadyItem[],
  abnormalReason: string | undefined
): PublicationPreviewRequestContext | null {
  if (!isPeriodIdentity(period) || !isPositiveInteger(publisherGroupId) || !isValidMode(mode)) {
    return null
  }
  const ids = collectResultIds(selectedItems)
  if (mode === PUBLICATION_MODES.ALL_READY && ids.length === 0) return null
  return {
    periodType: period.periodType,
    periodKey: period.periodKey,
    publisherGroupId,
    mode,
    resultIds: ids,
    abnormalReason: trimNonblank(abnormalReason)
  }
}

/**
 * 页面是否仍呈现发起预览时的同周期、组、模式、选择与原因（旧 :834-850）。
 */
export function previewRequestMatchesPage(
  requestContext: PublicationPreviewRequestContext | null,
  period: unknown,
  publisherGroupId: number | null,
  mode: PublicationMode,
  selectedItems: PublicationReadyItem[],
  abnormalReason: string | undefined
): boolean {
  if (!requestContext || !isPeriodIdentity(period) || !isPositiveInteger(publisherGroupId)) {
    return false
  }
  if (
    period.periodType !== requestContext.periodType ||
    period.periodKey !== requestContext.periodKey ||
    publisherGroupId !== requestContext.publisherGroupId ||
    mode !== requestContext.mode
  ) {
    return false
  }
  if (trimNonblank(abnormalReason) !== requestContext.abnormalReason) return false
  const current = collectResultIds(selectedItems)
  if (mode === PUBLICATION_MODES.ALL_READY && current.length === 0) return false
  if (current.length !== requestContext.resultIds.length) return false
  return current.every(function (id, index) {
    return id === requestContext.resultIds[index]
  })
}
