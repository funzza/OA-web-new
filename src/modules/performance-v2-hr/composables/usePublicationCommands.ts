/**
 * 结果待发布命令面：预览、执行与冻结（T-0040，自旧 Publication.vue methods 提取）
 *
 * 移植自旧 `Publication.vue:755-1019`（行为零改动）：
 * - discardPreview / discardPreviewAndAck：换选择/模式/原因即弃预览与确认；
 * - previewAction：buildPreviewBody → previewPublication，previewSeq 守卫 +
 *   请求上下文守卫（previewRequestMatchesPage）防陈旧预览回填；
 * - confirmExecuteAction：执行前生成幂等键；unknownCommand（传输结果未知）
 *   保留 {body, key} 原样同键重放；成功两档文案（需确认含站内提醒 / 无需
 *   确认）+ 幂等重放兜底文案，随后刷新 ready-set；
 * - handlePublicationRefresh：零发布冻结重核对（重取数据 + 用户重新预览，
 *   绝不自动重试发布）。
 */
import {
  generatePublicationIdempotencyKey,
  type PublicationExecuteBody
} from '@/api/performance-v2-hr/publication'
import {
  PUBLICATION_MODES,
  parseReadySetEnvelope,
  type PublicationReadyItem
} from './publicationModel'
import {
  buildExecuteBody,
  buildPreviewBody,
  buildPreviewRequestContext,
  previewRequestMatchesPage,
  type PublicationPreviewRequestContext
} from './publicationCommands'
import { parseExecuteEnvelope, parsePreviewEnvelope } from './publicationReceipts'
import {
  isPublicationRefreshError,
  isUnknownPublicationResultError,
  publicationErrorText
} from './publicationRefresh'
import type { PublicationNotifier, PublicationPageStateReactive } from './publicationState'
import type { ComputedRef } from 'vue'

/** 命令面依赖（由 usePublicationPage 装配注入） */
export interface PublicationCommandDeps {
  state: PublicationPageStateReactive
  /** 共享周期选择的选中身份（{periodType, periodKey}） */
  selectedPeriod: { periodType: string | null; periodKey: string | null }
  notify: PublicationNotifier
  api: {
    preview: (body: unknown) => Promise<unknown>
    execute: (body: PublicationExecuteBody, key?: string) => Promise<unknown>
  }
  selectedItems: ComputedRef<PublicationReadyItem[]>
  canPreviewButton: () => boolean
  canExecuteButton: () => boolean
  canLoadReadySet: () => boolean
  /** 读取面注入（命令面触发核对刷新时复用） */
  loadReadySet: () => Promise<unknown>
  resetGroupContext: () => void
}

export interface PublicationCommands {
  discardPreview: () => void
  discardPreviewAndAck: () => void
  refreshReadySetForReview: () => Promise<unknown>
  openConfirmDialog: () => void
  /** 预检失败时同步返回 null（不发请求） */
  previewAction: () => Promise<unknown> | null
  confirmExecuteAction: () => Promise<unknown> | null
  handlePublicationRefresh: () => Promise<unknown>
  /** 无冻结命令时返回 null */
  retryUnknownCommand: () => Promise<unknown> | null
  acknowledgeReview: () => void
}

/** 创建命令面（预览 / 执行 / 冻结 / 重试） */
export function createPublicationCommands(deps: PublicationCommandDeps): PublicationCommands {
  const state = deps.state

  function discardPreview() {
    state.previewSeq += 1
    state.previewing = false
    state.preview = null
    state.previewRequest = null
    state.dialog.confirmed = false
  }

  function discardPreviewAndAck() {
    discardPreview()
    state.reviewRequired = false
  }

  /** 核对路径刷新（旧 :821-835）：绝不虚构组，选择丢失时从 ready-set 还原 */
  function refreshReadySetForReview() {
    if (!state.selectedGroupId && state.readySet) {
      state.selectedGroupId = state.readySet.publisherGroupId
    }
    if (!deps.canLoadReadySet()) {
      deps.resetGroupContext()
      return Promise.resolve(null)
    }
    return deps.loadReadySet().catch(() => null)
  }

  function isPreviewRequestCurrent(requestContext: PublicationPreviewRequestContext | null) {
    return previewRequestMatchesPage(
      requestContext,
      deps.selectedPeriod,
      state.readySet ? state.readySet.publisherGroupId : null,
      state.mode,
      deps.selectedItems.value,
      state.abnormalReason
    )
  }

  function openConfirmDialog() {
    if (!deps.canPreviewButton()) return
    state.dialog.confirmed = false
    discardPreview()
    state.dialog.visible = true
  }

  function previewAction() {
    if (!state.readySet || !deps.canPreviewButton()) return null
    if (state.unknownCommand) return null
    const publisherGroupId = state.readySet.publisherGroupId
    let body
    try {
      body = buildPreviewBody(
        state.readySet,
        deps.selectedPeriod,
        publisherGroupId,
        state.mode,
        deps.selectedItems.value,
        state.abnormalReason
      )
    } catch (error) {
      deps.notify.error(publicationErrorText(error, '操作未完成，请稍后重试'))
      return null
    }
    const requestContext = buildPreviewRequestContext(
      deps.selectedPeriod,
      publisherGroupId,
      state.mode,
      deps.selectedItems.value,
      state.abnormalReason
    )
    state.previewSeq += 1
    const seq = state.previewSeq
    state.preview = null
    state.previewRequest = requestContext
    state.previewing = true
    return deps.api
      .preview(body)
      .then(function (envelope) {
        if (seq !== state.previewSeq) return null
        if (!isPreviewRequestCurrent(requestContext)) {
          state.previewing = false
          discardPreview()
          return null
        }
        const parsed = parsePreviewEnvelope(envelope)
        state.preview = parsed
        state.previewRequest = requestContext
        state.previewing = false
        if (!parsed.executable) {
          deps.notify.warning('预览不可执行，未发生任何发布')
        }
        return parsed
      })
      .catch(function (error: unknown) {
        if (seq !== state.previewSeq) return null
        state.previewing = false
        discardPreview()
        if (isPublicationRefreshError(error)) {
          return handlePublicationRefresh()
        }
        deps.notify.error(publicationErrorText(error, '操作未完成，请稍后重试'))
        return null
      })
  }

  function confirmExecuteAction() {
    let body: PublicationExecuteBody
    let key: string
    if (state.unknownCommand && state.unknownCommand.action !== 'execute') return null
    if (state.unknownCommand && state.unknownCommand.action === 'execute') {
      // 同键重放：保留确切 body 与原 Idempotency-Key，绝不换新 key
      body = state.unknownCommand.body
      key = state.unknownCommand.key
    } else {
      if (!state.readySet || !deps.canExecuteButton()) return null
      const publisherGroupId = state.readySet.publisherGroupId
      try {
        body = buildExecuteBody(
          state.readySet,
          deps.selectedPeriod,
          publisherGroupId,
          state.mode,
          deps.selectedItems.value,
          state.abnormalReason,
          state.preview
        )
      } catch (error) {
        deps.notify.error(publicationErrorText(error, '操作未完成，请稍后重试'))
        return null
      }
      // 幂等键执行前生成（旧 :941）
      key = generatePublicationIdempotencyKey()
    }
    state.executing = true
    return deps.api
      .execute(body, key)
      .then(function (envelope) {
        state.executing = false
        state.unknownCommand = null
        state.dialog.visible = false
        discardPreview()
        let settled
        try {
          settled = parseExecuteEnvelope(envelope)
        } catch {
          deps.notify.warning('发布请求已完成，但响应无法核对；已刷新最新状态，请以列表为准')
          return refreshReadySetForReview()
        }
        // 终态成功：激活提交或历史幂等重放都如实呈现，绝不伪造新状态
        if (settled.isSimplePublication && settled.allPublished) {
          if (settled.allPendingConfirmation) {
            deps.notify.success(
              '发布成功：已发布 ' +
                settled.itemCount +
                ' 名员工的本期结果，他们现可查看本人结果并需在本期完成结果确认；已为每名员工生成站内待确认提醒'
            )
          } else {
            deps.notify.success(
              '发布成功：已发布 ' +
                settled.itemCount +
                ' 名员工的本期结果，他们现可查看本人结果；本期无需确认，也不发送通知'
            )
          }
        } else {
          deps.notify.success('发布请求已完成；已刷新最新状态，请以当前列表为准')
        }
        // 每次成功执行后刷新同周期同组 ready-set：已发布项离开就绪集
        return refreshReadySetForReview()
      })
      .catch(function (error: unknown) {
        state.executing = false
        if (isUnknownPublicationResultError(error)) {
          state.unknownCommand = {
            action: 'execute',
            method: 'POST',
            path: '/publications',
            body,
            key
          }
          return null
        }
        if (isPublicationRefreshError(error)) {
          return handlePublicationRefresh()
        }
        deps.notify.error(publicationErrorText(error, '操作未完成，请稍后重试'))
        return null
      })
  }

  /** 零发布冻结重核对（旧 :999-1008）：重取数据 + 用户重新预览，绝不自动重试 */
  function handlePublicationRefresh() {
    state.unknownCommand = null
    state.dialog.visible = false
    state.dialog.confirmed = false
    discardPreview()
    state.reviewRequired = true
    deps.notify.warning('发布集合或预览已更新，未执行任何发布；请刷新后重新预览并确认')
    return refreshReadySetForReview()
  }

  function retryUnknownCommand() {
    const cmd = state.unknownCommand
    if (!cmd || cmd.action !== 'execute') return null
    state.dialog.visible = true
    return confirmExecuteAction()
  }

  function acknowledgeReview() {
    state.reviewRequired = false
    discardPreview()
    deps.notify.info('核对完成，请重新预览后再发布')
  }

  return {
    discardPreview,
    discardPreviewAndAck,
    refreshReadySetForReview,
    openConfirmDialog,
    previewAction,
    confirmExecuteAction,
    handlePublicationRefresh,
    retryUnknownCommand,
    acknowledgeReview
  }
}

/** 供单测直接使用的就绪集解析再导出（保持 parseReadySetEnvelope 单一来源） */
export { parseReadySetEnvelope, PUBLICATION_MODES }
