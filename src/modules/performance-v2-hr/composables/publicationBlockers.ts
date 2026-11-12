/**
 * 结果待发布 blocker 描述子（T-0040，自旧 publicationModel.js 拆分 4/4）
 *
 * 移植自旧 `publicationModel.js:715-793`（行为零改动）：
 * - describePreviewBlocker：当前页面状态与选择不能发起新预览的编码原因，
 *   canPreviewNow 恰为「无 blocker」，按钮态与原因永不背离；
 * - describeExecuteBlocker：已授权发布命令在当前页面状态与预览下不能执行
 *   的编码原因（喂给确认对话框：可执行预览被前端拒绝必有解释，绝不留下
 *   无声禁用按钮，F-1），canExecuteNow 恰为「无 blocker」。
 */
import { PublicationCodedError, isPeriodIdentity } from './publicationGuards'
import {
  PUBLICATION_MODES,
  type PublicationReadyItem,
  type PublicationReadySet
} from './publicationModel'
import {
  assertSelectionForPreview,
  buildExecuteBody,
  type PublicationMode
} from './publicationCommands'
import { extractPreviewAuthorityRef, type PublicationPreview } from './publicationReceipts'

function isValidMode(value: unknown): value is PublicationMode {
  return value === PUBLICATION_MODES.SELECTED || value === PUBLICATION_MODES.ALL_READY
}

/**
 * 当前页面状态与选择不能发起新预览的编码原因，或 null（旧 :722-758）。
 */
export function describePreviewBlocker(
  readySet: PublicationReadySet | null,
  canPublish: boolean,
  period: unknown,
  busy: boolean,
  mode: PublicationMode,
  selectedItems: PublicationReadyItem[],
  abnormalReason: string | undefined
): PublicationCodedError | null {
  if (!canPublish) {
    return new PublicationCodedError('PERF_FORBIDDEN', '您没有执行该操作的权限')
  }
  if (busy) {
    return new PublicationCodedError('PERF_OPERATION_IN_PROGRESS', '操作进行中，请稍候再试')
  }
  if (!readySet) {
    return new PublicationCodedError('PERF_RESULT_NOT_READY', '请先加载本人当期发布组的就绪结果')
  }
  // §4.2/§7：仅精确契约版本且 publicationEnabled===true 可发起新预览；
  // COMPAT/缺失/未知一律不发命令。
  if (readySet.publicationAvailable !== true) {
    return new PublicationCodedError('PERF_PUBLICATION_PAUSED', '发布功能暂不可用，请稍后再试')
  }
  if (!isValidMode(mode)) {
    return new PublicationCodedError(
      'PERF_PUBLICATION_SET_MISMATCH',
      '发布模式无效：必须是选中发布或全部就绪发布'
    )
  }
  if (!isPeriodIdentity(period)) {
    return new PublicationCodedError('PERF_PERIOD_REQUIRED', '请选择考核周期后重试')
  }
  if (mode === PUBLICATION_MODES.ALL_READY) {
    if (!Array.isArray(readySet.items) || readySet.items.length === 0) {
      return new PublicationCodedError(
        'PERF_RESULT_NOT_READY',
        '当前发布组没有就绪结果，不能整体发布'
      )
    }
    return null
  }
  if (!Array.isArray(selectedItems) || selectedItems.length === 0) {
    return new PublicationCodedError(
      'PERF_PUBLICATION_SET_MISMATCH',
      '发布模式为选中发布时至少选择一名就绪员工'
    )
  }
  try {
    assertSelectionForPreview(readySet, mode, selectedItems, abnormalReason)
    return null
  } catch (error) {
    return error as PublicationCodedError
  }
}

/** canPreviewNow 恰为「无 blocker」（旧 :760-762） */
export function canPreviewNow(
  readySet: PublicationReadySet | null,
  canPublish: boolean,
  period: unknown,
  busy: boolean,
  mode: PublicationMode,
  selectedItems: PublicationReadyItem[],
  abnormalReason: string | undefined
): boolean {
  return (
    describePreviewBlocker(
      readySet,
      canPublish,
      period,
      busy,
      mode,
      selectedItems,
      abnormalReason
    ) === null
  )
}

/**
 * 已授权发布命令在当前页面状态与预览下不能执行的编码原因，或 null
 * （旧 :773-793）。
 */
export function describeExecuteBlocker(
  readySet: PublicationReadySet | null,
  canPublish: boolean,
  period: unknown,
  busy: boolean,
  mode: PublicationMode,
  selectedItems: PublicationReadyItem[],
  abnormalReason: string | undefined,
  preview: PublicationPreview | null
): PublicationCodedError | null {
  const blocker = describePreviewBlocker(
    readySet,
    canPublish,
    period,
    busy,
    mode,
    selectedItems,
    abnormalReason
  )
  if (blocker) return blocker
  if (!preview || preview.executable !== true) {
    return new PublicationCodedError('PERF_PREVIEW_STALE', '预览不可执行，请重新预览后再发布')
  }
  if (!extractPreviewAuthorityRef(preview)) {
    return new PublicationCodedError('PERF_PREVIEW_STALE', '缺少可用的预览授权，请重新预览后再发布')
  }
  try {
    buildExecuteBody(
      readySet,
      period,
      (readySet && readySet.publisherGroupId) as number,
      mode,
      selectedItems,
      abnormalReason,
      preview
    )
    return null
  } catch (error) {
    return error as PublicationCodedError
  }
}

export function canExecuteNow(
  readySet: PublicationReadySet | null,
  canPublish: boolean,
  period: unknown,
  busy: boolean,
  mode: PublicationMode,
  selectedItems: PublicationReadyItem[],
  abnormalReason: string | undefined,
  preview: PublicationPreview | null
): boolean {
  return (
    describeExecuteBlocker(
      readySet,
      canPublish,
      period,
      busy,
      mode,
      selectedItems,
      abnormalReason,
      preview
    ) === null
  )
}
