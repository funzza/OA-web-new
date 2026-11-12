/**
 * 个人考核结果确认命令生命周期（T-0039）
 *
 * 移植自旧 `PersonalResult.vue` 确认段（只读参照 76d3468 基准 :873-1063）。
 * 一条逻辑确认提交时铸造一枚 Idempotency-Key，绑定捕获的周期/resultId/
 * expectedVersion 与同一投影的确认轮次身份。结算与成功后刷新分开结算：
 * 未知传输结果与稳定 PERF_CONCURRENT_UPDATE 保留原命令原键（后者允许且仅
 * 允许一次同键重放）；每个确定性拒绝都清除保留命令；保留命令在途时主提交
 * 路径关闭，绝不铸造第二枚键。写成功后的刷新显式携带命令捕获的原周期。
 */
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  confirmMyResult,
  generateIdempotencyKey,
  type PerfV2Period
} from '@/api/performance-v2-eval'
import {
  isPersonalResultConfirmRefreshError,
  isUnknownResultError,
  pageErrorText,
  reasonOf
} from '@/modules/performance-shared'
import { personalResultConfirmCommand } from './personalResultModel'
import { CONCURRENT_UPDATE_REASON, PERSONAL_RESULT_ERROR_TEXTS } from './personalResultErrorTexts'
import type {
  PendingConfirmCommand,
  PersonalResultCommandContext
} from './personalResultCommandShared'
import { toPeriodIdentity } from './personalResultCommandShared'

export function usePersonalResultConfirm(context: PersonalResultCommandContext) {
  const confirmSubmitting = ref(false)
  const confirmDialogOpen = ref(false)
  const confirmRequestSeq = ref(0)
  const pendingConfirmCommand = ref<PendingConfirmCommand | null>(null)

  /**
   * 确认交互链（旧 handleConfirmClick，:873-919）：点击即从同一条展示行
   * 捕获命令坐标与轮次身份；弹窗期间周期被切换则点击作废，绝不发送错配
   * 逻辑命令；保留命令在途时本路径关闭。
   */
  function handleConfirmClick(): Promise<boolean> {
    if (pendingConfirmCommand.value) return Promise.resolve(false)
    if (!context.canOfferConfirm() || confirmSubmitting.value || confirmDialogOpen.value) {
      return Promise.resolve(false)
    }
    if (!context.hasValidPeriod()) return Promise.resolve(false)
    let command: { resultId: number; expectedVersion: number }
    try {
      command = personalResultConfirmCommand(context.published())
    } catch (error) {
      ElMessage.error((error as Error).message)
      return Promise.resolve(false)
    }
    // 与 resultId/expectedVersion 同一投影；弹窗可能跨刷新存续，轮次身份
    // 不可到提交时再读。
    const submittedRound = {
      confirmationId: context.confirmation()
        ? (context.confirmation()?.confirmationId ?? null)
        : null,
      roundNo: context.confirmation() ? (context.confirmation()?.roundNo ?? null) : null
    }
    const period = toPeriodIdentity(context.getPeriodParams())
    if (!period) return Promise.resolve(false)
    confirmDialogOpen.value = true
    return ElMessageBox.confirm(
      '请确认您已查看本期个人考核结果。确认后本轮确认不可撤回，是否继续？',
      '确认考核结果',
      { type: 'warning', confirmButtonText: '确认已查看', cancelButtonText: '取消' }
    )
      .then(() => {
        const current = context.getPeriodParams()
        confirmDialogOpen.value = false
        if (current.periodType !== period.periodType || current.periodKey !== period.periodKey) {
          ElMessage.warning('考核周期已切换，请重新确认')
          return Promise.resolve(false)
        }
        return submitPersonalResultConfirm(
          command.resultId,
          period,
          command.expectedVersion,
          undefined,
          submittedRound
        )
      })
      .catch(() => {
        confirmDialogOpen.value = false
        return Promise.resolve(false)
      })
  }

  /**
   * 确认提交（旧 submitPersonalResultConfirm，:936-1034）：一条逻辑确认一枚
   * 提交时铸造的 Idempotency-Key；仅未知传输结果与稳定 PERF_CONCURRENT_UPDATE
   * 保留命令用于同键重放；其余确定性拒绝一律清除。刷新失败绝不误判为写失败。
   */
  function submitPersonalResultConfirm(
    resultId: number,
    period: PerfV2Period,
    expectedVersion: number,
    idempotencyKey?: string,
    roundIdentity?: { confirmationId: unknown; roundNo: unknown } | null
  ): Promise<boolean> {
    if (!period || !period.periodType || !period.periodKey) return Promise.resolve(false)
    if (confirmSubmitting.value) return Promise.resolve(false)
    const retained = pendingConfirmCommand.value
    let key: string
    let frozenRound: { confirmationId: unknown; roundNo: unknown }
    if (retained) {
      if (
        !idempotencyKey ||
        idempotencyKey !== retained.idempotencyKey ||
        resultId !== retained.resultId ||
        expectedVersion !== retained.expectedVersion ||
        period.periodType !== retained.period.periodType ||
        period.periodKey !== retained.period.periodKey
      ) {
        return Promise.resolve(false)
      }
      key = retained.idempotencyKey
      frozenRound = { confirmationId: retained.confirmationId, roundNo: retained.roundNo }
    } else {
      key = generateIdempotencyKey()
      // 点击路径已冻结发起投影则直接使用；直提交路径在本调用可见投影上
      // 冻结（均在 confirmMyResult 之前），绝不用响应到达时屏幕上的投影。
      if (roundIdentity && typeof roundIdentity === 'object') {
        frozenRound = {
          confirmationId: roundIdentity.confirmationId,
          roundNo: roundIdentity.roundNo
        }
      } else {
        frozenRound = {
          confirmationId: context.confirmation()
            ? (context.confirmation()?.confirmationId ?? null)
            : null,
          roundNo: context.confirmation() ? (context.confirmation()?.roundNo ?? null) : null
        }
      }
    }
    pendingConfirmCommand.value = {
      resultId,
      period: { periodType: period.periodType, periodKey: period.periodKey },
      expectedVersion,
      idempotencyKey: key,
      confirmationId: frozenRound.confirmationId,
      roundNo: frozenRound.roundNo,
      replayed: Boolean(retained && retained.replayed)
    }
    confirmSubmitting.value = true
    const seq = ++confirmRequestSeq.value
    return confirmMyResult(resultId, period, expectedVersion, key)
      .then((): Promise<boolean> => {
        if (seq !== confirmRequestSeq.value) return Promise.resolve(false)
        pendingConfirmCommand.value = null
        ElMessage.success('考核结果已确认')
        return context.loadResult(period).then(
          () => {
            if (seq !== confirmRequestSeq.value) return false
            confirmSubmitting.value = false
            if (context.resultRefreshFailed()) {
              ElMessage.warning('考核结果已确认，但刷新失败，请手动刷新查看')
            }
            return false
          },
          () => {
            if (seq !== confirmRequestSeq.value) return false
            confirmSubmitting.value = false
            ElMessage.warning('考核结果已确认，但刷新失败，请手动刷新查看')
            return false
          }
        )
      })
      .catch((error: unknown) => {
        if (seq !== confirmRequestSeq.value) return Promise.resolve(false)
        confirmSubmitting.value = false
        if (isUnknownResultError(error)) {
          ElMessage.warning('请求结果未知，请使用相同请求重试')
          return Promise.resolve(false)
        }
        if (reasonOf(error) === CONCURRENT_UPDATE_REASON) {
          if (retained && retained.replayed) {
            // 本歧义的唯一一次同键重放已用尽：清除保留命令，要求重新读取。
            pendingConfirmCommand.value = null
            ElMessage.warning('确认请求仍未完成，请刷新后重新确认')
            return context.loadResult(period).then(
              () => false,
              () => false
            )
          }
          // 保留以供唯一一次同键重放。
          ElMessage.warning('考核结果已被更新，请刷新后重试')
          return context.loadResult(period).then(
            () => false,
            () => false
          )
        }
        pendingConfirmCommand.value = null
        if (reasonOf(error) === 'PERF_RESULT_WORKFLOW_DISABLED') {
          // 后端激活 TASK 未合入期间写必然未发生：呈现暂停，绝不宣称已结算。
          ElMessage.warning(PERSONAL_RESULT_ERROR_TEXTS.PERF_RESULT_WORKFLOW_DISABLED)
          return context.loadResult(period).then(
            () => false,
            () => false
          )
        }
        if (isPersonalResultConfirmRefreshError(error)) {
          ElMessage.warning(
            pageErrorText(error, PERSONAL_RESULT_ERROR_TEXTS, '操作未完成，请刷新后重试')
          )
          return context.loadResult(period).then(
            () => false,
            () => false
          )
        }
        ElMessage.error(pageErrorText(error, PERSONAL_RESULT_ERROR_TEXTS, '操作未完成，请稍后重试'))
        return Promise.resolve(false)
      })
  }

  /** 以原载荷原键重放一条未决确认（旧 handleConfirmRetry，:1036-1054） */
  function handleConfirmRetry(): Promise<boolean> {
    const command = pendingConfirmCommand.value
    if (!command || confirmSubmitting.value || confirmDialogOpen.value) {
      return Promise.resolve(false)
    }
    const selected = context.selectedPeriod()
    if (
      command.period.periodType !== selected.periodType ||
      command.period.periodKey !== selected.periodKey
    ) {
      pendingConfirmCommand.value = null
      ElMessage.warning('考核周期已切换，原确认请求已作废，请重新确认')
      return Promise.resolve(false)
    }
    command.replayed = true
    return submitPersonalResultConfirm(
      command.resultId,
      command.period,
      command.expectedVersion,
      command.idempotencyKey
    )
  }

  /** 放弃保留的未决确认（旧 abandonConfirmCommand，:1056-1063） */
  function abandonConfirmCommand(): Promise<unknown> | undefined {
    if (!pendingConfirmCommand.value) return undefined
    confirmRequestSeq.value++
    confirmSubmitting.value = false
    pendingConfirmCommand.value = null
    ElMessage.warning('已放弃该确认请求。若结果已被确认，刷新后即可看到最新状态')
    return context.loadResult()
  }

  /** 周期切换/重置时清空确认命令面（旧 resetResultSurface 确认段，:732-735） */
  function resetConfirmSurface(): void {
    confirmRequestSeq.value++
    confirmSubmitting.value = false
    confirmDialogOpen.value = false
    pendingConfirmCommand.value = null
  }

  return {
    confirmSubmitting,
    confirmDialogOpen,
    confirmRequestSeq,
    pendingConfirmCommand,
    handleConfirmClick,
    submitPersonalResultConfirm,
    handleConfirmRetry,
    abandonConfirmCommand,
    resetConfirmSurface
  }
}
