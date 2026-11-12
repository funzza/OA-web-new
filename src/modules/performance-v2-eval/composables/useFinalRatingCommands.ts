/**
 * 部门最终评定 —— 保存/提交/未知结果重试命令层（T-0039）
 *
 * 对照旧 `FinalRating.vue:754-926` 等价改写：写命令一律带新生成的
 * Idempotency-Key；失败经 finalRatingErrors 解 raw 归一化（新 core 下发
 * BusinessError{code,message,raw}，code 恒为数值且无 .data，须解 raw 后再喂
 * shared 旧谓词）后按保留 Result 的 reasonCode 分流——
 * - 未知结果（解 raw 后非数字 code Result 的传输层失败）：冻结 unknownCommand
 *   {action, orgId, body, key}，重试用同 body + 同 key 原样重放（保存直接
 *   重发；提交重新打开确认弹窗后再发）；
 * - PERF_ALREADY_COMPLETED：清冻结 + 刷新转只读；
 * - 陈旧版本/并发冲突（isStaleVersionError || isConcurrentUpdateError）：
 *   清冻结 + reviewRequired=true + 刷新，复核警示中「我已重新核对」解除。
 * 链形与旧一致（.then(成功).catch(失败)）：成功阶段的列表/详情刷新失败同样
 * 进入本分流（如刷新期解析错误冻结，旧 :778-810 同款）。
 */
import { ElMessage } from 'element-plus'
import {
  generateIdempotencyKey,
  saveFinalDraft,
  submitFinalResult
} from '@/api/performance-v2-eval'
import type { FinalDraftSaveBody, FinalSubmitBody, PerfV2Period } from '@/api/performance-v2-eval'
import {
  isConcurrentUpdateError,
  isStaleVersionError,
  messageOf,
  reasonOf,
  type SelectedPeriodState
} from '@/modules/performance-shared'
import { isUnknownFinalResult, preservedResultOf } from './finalRatingErrors'
import { buildSaveDraftBody, buildSubmitFinalBody } from './finalRatingGates'
import { isPositiveInteger } from './finalRatingModel'
import type { FinalRatingPageState, FinalUnknownCommand } from './finalRatingPageState'

/** 命令层依赖（由 useFinalRating 装配） */
export interface FinalRatingCommandDeps {
  /** 当前选中周期（写入 body.period 的唯一周期入口） */
  selectedPeriod: SelectedPeriodState
  /** 保存按钮门（与模板按钮门同一计算属性） */
  canSaveDraftButton: () => boolean
  /** 提交按钮门（与模板按钮门同一计算属性） */
  canSubmitFinalButton: () => boolean
  /** 保存/提交成功与可恢复失败后的列表+详情刷新 */
  refreshTargetsAndOpenDraft: (orgId?: number | null) => Promise<unknown>
}

export function useFinalRatingCommands(state: FinalRatingPageState, deps: FinalRatingCommandDeps) {
  /**
   * 保存草稿（旧 :754-810）：前置校验 deptPeriod.version（expectedVersion
   * 唯一来源，缺失拦截报错），body 组装在页面侧（buildSaveDraftBody）。
   */
  function saveDraftAction(): Promise<unknown> | undefined {
    const draft = state.openDraft
    if (!draft || !deps.canSaveDraftButton()) return
    if (state.unknownCommand) {
      if (state.unknownCommand.action === 'save') {
        return retryUnknownCommand()
      }
      return
    }

    if (!draft.deptPeriod || !isPositiveInteger(draft.deptPeriod.version)) {
      ElMessage.error('缺少权威部门版本标识，无法保存草稿')
      return
    }

    // 选中周期在按钮门已确保存在；buildSaveDraftBody 内部再次校验身份与版本
    const body = buildSaveDraftBody(
      deps.selectedPeriod as PerfV2Period,
      draft.deptPeriod.version,
      state.formLevelCode,
      state.formComment
    )
    const key = generateIdempotencyKey()

    state.savingDraft = true

    // openDraft.orgId 来自目标行上下文（FinalTargetItem.orgId 恒为数字），
    // 旧页面不做空值守卫，此处仅类型面收窄，运行行为零改动
    const orgId = draft.orgId as number

    return saveFinalDraft(orgId, body, key)
      .then(function () {
        state.savingDraft = false
        state.isDrawerDirty = false
        ElMessage.success('评定草稿已保存')
        return deps.refreshTargetsAndOpenDraft(orgId)
      })
      .catch(function (error) {
        state.savingDraft = false
        return handleCommandRejection(error, 'save', orgId, body, key, {
          alreadyCompletedFallback: '该部门已有正式生效结果，已转为只读',
          staleFallback: '评定数据已被更新，请核对后重试'
        })
      })
  }

  /** 打开提交确认弹窗（旧 :812-817）：重置 confirmed 后可见 */
  function openSubmitModalAction(): void {
    const draft = state.openDraft
    if (!draft || !deps.canSubmitFinalButton()) return
    state.submitModal.confirmed = false
    state.submitModal.visible = true
  }

  /**
   * 确认提交正式结果（旧 :818-886）：draftVersion 唯一来源 currentDraft.
   * draftVersion、expectedVersion 唯一来源 deptPeriod.version；重试场景复用
   * 冻结命令的原 body + 原 key。
   */
  function confirmSubmitAction(): Promise<unknown> | undefined {
    if (state.unknownCommand && state.unknownCommand.action !== 'submit') return

    let body: FinalSubmitBody
    let key: string
    // 详情解析的兜底分支允许 orgId 为 null（旧类型面），提交门 :139 显式拦截
    let targetOrgId: number | null

    if (state.unknownCommand && state.unknownCommand.action === 'submit') {
      body = state.unknownCommand.body as FinalSubmitBody
      key = state.unknownCommand.key
      targetOrgId = state.unknownCommand.orgId
    } else {
      const draft = state.openDraft
      if (!draft) return
      if (!draft.currentDraft || !isPositiveInteger(draft.currentDraft.draftVersion)) {
        ElMessage.warning('请先保存草稿后再提交正式结果')
        return
      }
      if (!draft.deptPeriod || !isPositiveInteger(draft.deptPeriod.version)) {
        ElMessage.error('缺少权威部门版本标识，无法提交正式结果')
        return
      }
      body = buildSubmitFinalBody(
        deps.selectedPeriod as PerfV2Period,
        draft.currentDraft.draftVersion,
        draft.deptPeriod.version
      )
      key = generateIdempotencyKey()
      targetOrgId = draft.orgId
    }

    if (targetOrgId == null) return

    state.submitting = true

    return submitFinalResult(targetOrgId, body, key)
      .then(function () {
        state.submitting = false
        state.unknownCommand = null
        state.submitModal.visible = false
        state.isDrawerDirty = false
        ElMessage.success('部门最终评定正式结果已提交生效')
        return deps.refreshTargetsAndOpenDraft(targetOrgId)
      })
      .catch(function (error) {
        state.submitting = false
        return handleCommandRejection(error, 'submit', targetOrgId, body, key, {
          alreadyCompletedFallback: '该部门已有正式生效结果，已转为只读',
          staleFallback: '部门版本已变更，请重新核对后再提交',
          closeSubmitModal: true
        })
      })
  }

  /** 命令失败分流（保存/提交/重试共用；旧 :786-807, 860-883, 901-915） */
  function handleCommandRejection(
    error: unknown,
    action: 'save' | 'submit',
    orgId: number,
    body: FinalDraftSaveBody | FinalSubmitBody,
    key: string,
    texts: { alreadyCompletedFallback: string; staleFallback: string; closeSubmitModal?: boolean }
  ): Promise<unknown> | undefined {
    // 未知结果（解 raw 后非数值 code 对象，传输层失败）：冻结原命令，同
    // body + 同 key 待重放
    if (isUnknownFinalResult(error)) {
      const frozen: FinalUnknownCommand = { action: action, orgId: orgId, body: body, key: key }
      state.unknownCommand = frozen
      return
    }

    const preserved = preservedResultOf(error)

    if (reasonOf(preserved) === 'PERF_ALREADY_COMPLETED') {
      state.unknownCommand = null
      if (texts.closeSubmitModal) {
        state.submitModal.visible = false
      }
      ElMessage.error(messageOf(error, texts.alreadyCompletedFallback))
      return deps.refreshTargetsAndOpenDraft(orgId)
    }

    if (isStaleVersionError(preserved) || isConcurrentUpdateError(preserved)) {
      state.unknownCommand = null
      if (texts.closeSubmitModal) {
        state.submitModal.visible = false
      }
      state.reviewRequired = true
      ElMessage.warning(messageOf(error, texts.staleFallback))
      return deps.refreshTargetsAndOpenDraft(orgId)
    }

    ElMessage.error(messageOf(error))
    return
  }

  /** 重试冻结命令（旧 :888-922）：同 body + 同 key 原样重放 */
  function retryUnknownCommand(): Promise<unknown> | undefined {
    const cmd = state.unknownCommand
    if (!cmd) return

    if (cmd.action === 'save') {
      state.savingDraft = true
      return saveFinalDraft(cmd.orgId, cmd.body as FinalDraftSaveBody, cmd.key)
        .then(function () {
          state.savingDraft = false
          state.unknownCommand = null
          state.isDrawerDirty = false
          ElMessage.success('评定草稿已保存')
          return deps.refreshTargetsAndOpenDraft(cmd.orgId)
        })
        .catch(function (error) {
          state.savingDraft = false
          if (!isUnknownFinalResult(error)) {
            state.unknownCommand = null
            const preserved = preservedResultOf(error)
            if (reasonOf(preserved) === 'PERF_ALREADY_COMPLETED') {
              ElMessage.error(messageOf(error, '该部门已有正式生效结果，已转为只读'))
              return deps.refreshTargetsAndOpenDraft(cmd.orgId)
            }
            if (isStaleVersionError(preserved) || isConcurrentUpdateError(preserved)) {
              state.reviewRequired = true
              ElMessage.warning(messageOf(error, '评定数据已被更新，请核对后重试'))
              return deps.refreshTargetsAndOpenDraft(cmd.orgId)
            }
          }
          ElMessage.error(messageOf(error))
          return
        })
    }

    if (cmd.action === 'submit') {
      // 提交重试：重新打开确认弹窗（重试场景免勾选），用户点击后原样重放
      state.submitModal.visible = true
    }
    return
  }

  /** 「我已重新核对」解除复核警示（旧 :923-926） */
  function acknowledgeReview(): void {
    state.reviewRequired = false
    ElMessage.info('核对完成，可继续进行评定操作')
  }

  return {
    saveDraftAction: saveDraftAction,
    openSubmitModalAction: openSubmitModalAction,
    confirmSubmitAction: confirmSubmitAction,
    retryUnknownCommand: retryUnknownCommand,
    acknowledgeReview: acknowledgeReview
  }
}
