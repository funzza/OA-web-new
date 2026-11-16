/**
 * 员工考评人替换命令流（T-0040 移植）
 * 对照旧 EmployeeReplace.vue:647-905：快照查询/冻结重读、stale 冻结、
 * 预览、执行、结果未知冻结与同键重试、核对确认（400 行门禁拆分：
 * 状态与输入联动在 useEmployeeReplace.ts）。
 *
 * 关键语义（对齐核对表六-6）：
 * - 幂等键执行前生成；unknownCommand 保留 {staffId,from,to,body,key}
 *   原样同键重试，绝不另开一次替换；
 * - stale（5 reason）→ 冻结 reviewRequired + 重读快照；
 * - 预览响应经 seq 与页面输入绑定双守卫，任一失配即弃预览授权。
 */

import { ElMessage } from 'element-plus'
import {
  executeEmployeeReplace,
  generateEmployeeReplaceIdempotencyKey,
  getEmployeeEvaluators,
  previewEmployeeReplace
} from '@/api/performance-v2-hr/employee-replace'
import type { ReplaceExecuteBody } from '@/api/performance-v2-hr/employee-replace'
import {
  isPermissionError,
  isUnknownResultError,
  messageOf,
  reasonOf
} from '@/modules/performance-shared/resultReasons'
import {
  buildExecuteBody,
  buildPreviewBody,
  buildPreviewRequestContext,
  isReplaceStaleError,
  parsePreviewEnvelope,
  parseSnapshotEnvelope,
  previewRequestMatchesPage
} from './employeeReplaceModel'
import type { UseEmployeeReplaceOptions, EmployeeReplaceState } from './useEmployeeReplace'

/**
 * 结果未知冻结的命令存档（旧 :873-885）：body+key 原样重试。
 * LI-142 #20（T-0044 按 D17 清理）：旧页随存档写入的 method/path 两个字段
 * 全仓（src + tests）零读取——重试只走 executeEmployeeReplace(staffId, body,
 * key) 重组请求，请求形状由 api 层单一来源承载，故死字段不承接（旧 :876-877
 * 同款字段未复刻；DeptUnknownCommand 等同型字段归各自页面口径，不在本项）。
 */
export interface UnknownReplaceCommand {
  action: 'execute'
  staffId: number | null
  fromEvaluatorId: number | null
  toEvaluatorId: number | null
  body: ReplaceExecuteBody
  key: string
}

/** 旧 :688-691/:743-748：失败态统一落快照错误（含权限文案映射） */
function applySnapshotError(state: EmployeeReplaceState, error: unknown): void {
  state.snapshotLoading.value = false
  state.snapshotErrorCode.value =
    reasonOf(error) || ((error as { code?: unknown } | null)?.code as string) || null
  state.snapshotError.value = messageOf(error)
  if (isPermissionError(error)) {
    state.snapshotError.value = '无权限查看当前周期的员工考评人'
  }
}

export function useEmployeeReplaceCommand(
  state: EmployeeReplaceState,
  options: UseEmployeeReplaceOptions
) {
  /** 查询快照（旧 :647-695）：竞态 seq 守卫 + 查询前置清空替换输入 */
  function lookupSnapshot(): Promise<unknown> {
    if (!options.hasValidPeriod()) return Promise.resolve()
    if (!state.canLookupNow.value) {
      state.snapshotError.value = '请选择员工后再查询'
      state.snapshotErrorCode.value = 'PERF_WITHDRAW_SELECTOR_INVALID'
      return Promise.resolve()
    }
    const staffId = state.selectedStaffId.value as number
    state.nextSnapshotSeq()
    const seq = state.currentSnapshotSeq()
    state.snapshotLoading.value = true
    state.snapshotError.value = null
    state.snapshotErrorCode.value = null
    state.abandonPreviewRequest()
    state.snapshot.value = null
    state.fromEvaluatorId.value = null
    state.toQuery.value = ''
    state.toEvaluatorId.value = null
    state.toEvaluatorName.value = ''
    state.formReason.value = ''

    return getEmployeeEvaluators(
      options.selectedPeriod() as { periodType: string; periodKey: string },
      staffId
    )
      .then(function (envelope) {
        if (seq !== state.currentSnapshotSeq()) {
          return { snapshot: state.snapshot.value }
        }
        const parsed = parseSnapshotEnvelope(envelope)
        if (state.selectedStaffId.value !== staffId) {
          return parsed
        }
        state.snapshot.value = parsed
        state.snapshotLoading.value = false
        return parsed
      })
      .catch(function (error: unknown) {
        if (seq !== state.currentSnapshotSeq()) {
          return Promise.reject(error)
        }
        applySnapshotError(state, error)
        return Promise.reject(error)
      })
  }

  /** 冻结后重读快照（旧 :718-751）：不清替换输入，stale 成功返回 null */
  function refreshSnapshotAndReopen(): Promise<unknown> {
    const staffId = state.selectedStaffId.value as number
    state.nextSnapshotSeq()
    const seq = state.currentSnapshotSeq()
    state.snapshotLoading.value = true
    state.snapshotError.value = null
    state.snapshotErrorCode.value = null
    return getEmployeeEvaluators(
      options.selectedPeriod() as { periodType: string; periodKey: string },
      staffId
    )
      .then(function (envelope) {
        if (seq !== state.currentSnapshotSeq()) {
          return null
        }
        const parsed = parseSnapshotEnvelope(envelope)
        if (state.selectedStaffId.value !== staffId) {
          return parsed
        }
        state.snapshot.value = parsed
        state.snapshotLoading.value = false
        return parsed
      })
      .catch(function (error: unknown) {
        if (seq !== state.currentSnapshotSeq()) {
          return Promise.reject(error)
        }
        applySnapshotError(state, error)
        return Promise.reject(error)
      })
  }

  /** stale 冻结（旧 :752-763）：弃未知命令与预览 → 重读快照 */
  function handleStaleReplace(error: unknown): Promise<unknown> {
    state.unknownCommand.value = null
    state.executeModal.visible = false
    state.executeModal.confirmed = false
    state.abandonPreviewRequest()
    state.reviewRequired.value = true
    ElMessage.warning(messageOf(error, '替换目标或预览已更新，请刷新后重新预览'))
    return refreshSnapshotAndReopen()
  }

  function isPreviewRequestCurrent(requestContext: unknown): boolean {
    return previewRequestMatchesPage(
      requestContext,
      options.selectedPeriod(),
      state.selectedStaffId.value,
      state.fromEvaluatorId.value,
      state.toEvaluatorId.value,
      state.formReason.value
    )
  }

  /** 预览替换（旧 :764-815）：seq + 页面输入绑定双守卫 */
  function previewAction(): Promise<unknown> {
    if (!state.snapshot.value || !state.canPreviewButton.value) return Promise.resolve()
    if (state.unknownCommand.value) return Promise.resolve()

    let body: { commandDraft: ReturnType<typeof buildPreviewBody>['commandDraft'] }
    try {
      body = buildPreviewBody(
        options.selectedPeriod(),
        state.fromEvaluatorId.value,
        state.toEvaluatorId.value,
        state.formReason.value
      )
    } catch (error) {
      ElMessage.error(messageOf(error))
      return Promise.resolve()
    }

    const requestContext = buildPreviewRequestContext(
      options.selectedPeriod(),
      state.selectedStaffId.value,
      state.fromEvaluatorId.value,
      state.toEvaluatorId.value,
      body.commandDraft
    )
    const seq = state.nextPreviewSeq()
    state.preview.value = null
    state.previewRequest.value = requestContext
    state.previewing.value = true
    return previewEmployeeReplace(state.selectedStaffId.value as number, body.commandDraft)
      .then(function (envelope) {
        if (!state.isActivePreviewSeq(seq)) {
          return null
        }
        if (!isPreviewRequestCurrent(requestContext)) {
          state.previewing.value = false
          state.discardPreviewAuthority()
          return null
        }
        const parsed = parsePreviewEnvelope(envelope)
        state.preview.value = parsed
        state.previewRequest.value = requestContext
        state.previewing.value = false
        if (!parsed.executable) {
          ElMessage.warning('预览不可执行，不能提交替换')
        }
        return parsed
      })
      .catch(function (error: unknown) {
        if (!state.isActivePreviewSeq(seq)) {
          return null
        }
        state.previewing.value = false
        state.discardPreviewAuthority()
        if (isReplaceStaleError(error)) {
          return handleStaleReplace(error)
        }
        ElMessage.error(messageOf(error))
        return null
      })
  }

  function openExecuteModalAction(): void {
    if (!state.canExecuteButton.value) return
    state.executeModal.confirmed = false
    state.executeModal.visible = true
  }

  /** 确认执行（旧 :821-893）：幂等键执行前生成；未知结果冻结原样重试 */
  function confirmExecuteAction(): Promise<unknown> {
    let body: ReplaceExecuteBody
    let key: string
    let staffId: number | null
    let fromId: number | null
    let toId: number | null

    if (state.unknownCommand.value && state.unknownCommand.value.action !== 'execute') {
      return Promise.resolve()
    }

    if (state.unknownCommand.value && state.unknownCommand.value.action === 'execute') {
      body = state.unknownCommand.value.body
      key = state.unknownCommand.value.key
      staffId = state.unknownCommand.value.staffId
      fromId = state.unknownCommand.value.fromEvaluatorId
      toId = state.unknownCommand.value.toEvaluatorId
    } else {
      if (!state.snapshot.value || !state.canExecuteButton.value) return Promise.resolve()
      try {
        body = buildExecuteBody(
          options.selectedPeriod(),
          state.fromEvaluatorId.value,
          state.toEvaluatorId.value,
          state.formReason.value,
          state.preview.value
        )
      } catch (error) {
        ElMessage.error(messageOf(error))
        return Promise.resolve()
      }
      key = generateEmployeeReplaceIdempotencyKey()
      staffId = state.selectedStaffId.value
      fromId = state.fromEvaluatorId.value
      toId = state.toEvaluatorId.value
    }

    if (staffId == null) return Promise.resolve()

    state.executing.value = true
    return executeEmployeeReplace(staffId, body, key)
      .then(function () {
        state.executing.value = false
        state.unknownCommand.value = null
        state.executeModal.visible = false
        state.discardPreviewAuthority()
        ElMessage.success('考评人已替换，新待办已生成')
        return refreshSnapshotAndReopen().catch(function () {
          return null
        })
      })
      .catch(function (error: unknown) {
        state.executing.value = false

        if (isUnknownResultError(error)) {
          state.unknownCommand.value = {
            action: 'execute',
            staffId: staffId,
            fromEvaluatorId: fromId,
            toEvaluatorId: toId,
            body: body,
            key: key
          }
          return undefined
        }

        if (isReplaceStaleError(error)) {
          return handleStaleReplace(error)
        }

        ElMessage.error(messageOf(error))
        return undefined
      })
  }

  /** 重试原命令（旧 :894-898）：同 body 同 key 重放 */
  function retryUnknownCommand(): Promise<unknown> {
    const cmd = state.unknownCommand.value
    if (!cmd || cmd.action !== 'execute') return Promise.resolve()
    state.executeModal.visible = true
    return confirmExecuteAction()
  }

  /** 核对完成解冻（旧 :900-904）：弃预览授权，要求重新预览 */
  function acknowledgeReview(): void {
    state.reviewRequired.value = false
    state.discardPreviewAuthority()
    ElMessage.info('核对完成，请重新预览后再执行替换')
  }

  return {
    lookupSnapshot,
    refreshSnapshotAndReopen,
    handleStaleReplace,
    previewAction,
    openExecuteModalAction,
    confirmExecuteAction,
    retryUnknownCommand,
    acknowledgeReview
  }
}
