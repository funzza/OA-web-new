/**
 * 个人考核结果异议命令生命周期（T-0039）
 *
 * 移植自旧 `PersonalResult.vue` 异议段（只读参照 76d3468 基准 :1074-1252
 * 与 :595-598、:518-520）。一条逻辑异议提交时铸造一枚 Idempotency-Key，
 * 绑定捕获的周期/resultId/expectedVersion/reason/evaluatorIds（重放要求
 * JSON 序列化全等、顺序敏感）。未知传输结果与稳定 PERF_CONCURRENT_UPDATE
 * 保留原命令原键（后者允许且仅允许一次同键重放）；PERF_OBJECTION_DEADLINE
 * 兼表「已在异议中」，确定性拒绝一律清除保留命令。
 */
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  generateIdempotencyKey,
  submitMyObjection,
  type PerfV2Period
} from '@/api/performance-v2-eval'
import {
  isPersonalResultObjectionRefreshError,
  isUnknownResultError,
  pageErrorText,
  reasonOf
} from '@/modules/performance-shared'
import { personalResultObjectionCommand } from './personalResultModel'
import { CONCURRENT_UPDATE_REASON, PERSONAL_RESULT_ERROR_TEXTS } from './personalResultErrorTexts'
import type {
  PendingObjectionCommand,
  PersonalResultCommandContext
} from './personalResultCommandShared'
import { sameEvaluatorIds, toPeriodIdentity } from './personalResultCommandShared'

export function usePersonalResultObjection(context: PersonalResultCommandContext) {
  const objectionSubmitting = ref(false)
  const objectionDialogOpen = ref(false)
  const objectionRequestSeq = ref(0)
  const pendingObjectionCommand = ref<PendingObjectionCommand | null>(null)
  const objectionReason = ref('')
  const objectionEvaluatorIds = ref<number[]>([])
  const objectionFormOpen = ref(false)

  /** 表单输入禁用：提交在途或保留命令在途（旧 objectionInputDisabled，:518-520） */
  const objectionInputDisabled = () =>
    objectionSubmitting.value || Boolean(pendingObjectionCommand.value)

  /** 打开异议表单：保留命令在途时不可打开（旧 openObjectionForm，:595-598） */
  function openObjectionForm(): void {
    if (!context.canOfferObjection() || pendingObjectionCommand.value) return
    objectionFormOpen.value = true
  }

  /** 异议交互链（旧 handleObjectionClick，:1074-1124）：先校验再构造命令 */
  function handleObjectionClick(): Promise<boolean> {
    if (pendingObjectionCommand.value) return Promise.resolve(false)
    if (!context.canOfferObjection() || objectionSubmitting.value || objectionDialogOpen.value) {
      return Promise.resolve(false)
    }
    if (!context.hasValidPeriod()) return Promise.resolve(false)
    const reason = typeof objectionReason.value === 'string' ? objectionReason.value.trim() : ''
    if (!reason) {
      ElMessage.error('请填写异议原因后再提交')
      return Promise.resolve(false)
    }
    const evaluatorIds = (objectionEvaluatorIds.value || []).slice()
    if (!evaluatorIds.length) {
      ElMessage.error('请至少选择一名本期考核人')
      return Promise.resolve(false)
    }
    let command: { resultId: number; expectedVersion: number }
    try {
      command = personalResultObjectionCommand(context.published())
    } catch (error) {
      ElMessage.error((error as Error).message)
      return Promise.resolve(false)
    }
    const period = toPeriodIdentity(context.getPeriodParams())
    if (!period) return Promise.resolve(false)
    objectionDialogOpen.value = true
    return ElMessageBox.confirm(
      '提交后本期考核结果进入异议处理中，原确认倒计时暂停，是否继续？',
      '提出异议',
      { type: 'warning', confirmButtonText: '提交异议', cancelButtonText: '取消' }
    )
      .then(() => {
        const current = context.getPeriodParams()
        objectionDialogOpen.value = false
        if (current.periodType !== period.periodType || current.periodKey !== period.periodKey) {
          ElMessage.warning('考核周期已切换，请重新填写并提交异议')
          return Promise.resolve(false)
        }
        return submitPersonalResultObjection(
          command.resultId,
          period,
          reason,
          evaluatorIds,
          command.expectedVersion
        )
      })
      .catch(() => {
        objectionDialogOpen.value = false
        return Promise.resolve(false)
      })
  }

  /**
   * 异议提交（旧 submitPersonalResultObjection，:1137-1221）：与确认同款
   * 幂等/保留语义，另绑定 reason 与 evaluatorIds；每个确定性拒绝清除保留
   * 命令，绝不铸造第二枚键。
   */
  function submitPersonalResultObjection(
    resultId: number,
    period: PerfV2Period,
    reason: string,
    evaluatorIds: number[],
    expectedVersion: number,
    idempotencyKey?: string
  ): Promise<boolean> {
    if (!period || !period.periodType || !period.periodKey) return Promise.resolve(false)
    if (objectionSubmitting.value) return Promise.resolve(false)
    const retained = pendingObjectionCommand.value
    let key: string
    if (retained) {
      if (
        !idempotencyKey ||
        idempotencyKey !== retained.idempotencyKey ||
        resultId !== retained.resultId ||
        reason !== retained.reason ||
        !sameEvaluatorIds(evaluatorIds, retained.evaluatorIds) ||
        expectedVersion !== retained.expectedVersion ||
        period.periodType !== retained.period.periodType ||
        period.periodKey !== retained.period.periodKey
      ) {
        return Promise.resolve(false)
      }
      key = retained.idempotencyKey
    } else {
      key = generateIdempotencyKey()
    }
    pendingObjectionCommand.value = {
      resultId,
      period: { periodType: period.periodType, periodKey: period.periodKey },
      reason,
      evaluatorIds: evaluatorIds.slice(),
      expectedVersion,
      idempotencyKey: key,
      replayed: Boolean(retained && retained.replayed)
    }
    objectionSubmitting.value = true
    const seq = ++objectionRequestSeq.value
    return submitMyObjection(resultId, period, reason, evaluatorIds, expectedVersion, key)
      .then((): Promise<boolean> => {
        if (seq !== objectionRequestSeq.value) return Promise.resolve(false)
        pendingObjectionCommand.value = null
        ElMessage.success('异议已提交，等待考核人处理')
        return context.loadResult(period).then(
          () => {
            if (seq !== objectionRequestSeq.value) return false
            objectionSubmitting.value = false
            if (context.resultRefreshFailed()) {
              ElMessage.warning('异议已提交，但刷新失败，请手动刷新查看')
            }
            return false
          },
          () => {
            if (seq !== objectionRequestSeq.value) return false
            objectionSubmitting.value = false
            ElMessage.warning('异议已提交，但刷新失败，请手动刷新查看')
            return false
          }
        )
      })
      .catch((error: unknown) => {
        if (seq !== objectionRequestSeq.value) return Promise.resolve(false)
        objectionSubmitting.value = false
        if (isUnknownResultError(error)) {
          ElMessage.warning('请求结果未知，请使用相同请求重试')
          return Promise.resolve(false)
        }
        if (reasonOf(error) === CONCURRENT_UPDATE_REASON) {
          if (retained && retained.replayed) {
            pendingObjectionCommand.value = null
            ElMessage.warning('异议请求仍未完成，请刷新后重新提交')
            return context.loadResult(period).then(
              () => false,
              () => false
            )
          }
          ElMessage.warning('考核结果已被更新，请刷新后重试')
          return context.loadResult(period).then(
            () => false,
            () => false
          )
        }
        if (reasonOf(error) === 'PERF_OBJECTION_DEADLINE') {
          // 该码兼表「已在异议中」：刷新以让进度区呈现真实服务端状态。
          pendingObjectionCommand.value = null
          ElMessage.warning(
            pageErrorText(
              error,
              PERSONAL_RESULT_ERROR_TEXTS,
              '异议窗口已结束或已在处理中，请刷新查看本人异议进度'
            )
          )
          return context.loadResult(period).then(
            () => false,
            () => false
          )
        }
        pendingObjectionCommand.value = null
        if (reasonOf(error) === 'PERF_RESULT_WORKFLOW_DISABLED') {
          ElMessage.warning(PERSONAL_RESULT_ERROR_TEXTS.PERF_RESULT_WORKFLOW_DISABLED)
          return context.loadResult(period).then(
            () => false,
            () => false
          )
        }
        if (isPersonalResultObjectionRefreshError(error)) {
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

  /** 以原载荷原键重放一条未决异议（旧 handleObjectionRetry，:1223-1243） */
  function handleObjectionRetry(): Promise<boolean> {
    const command = pendingObjectionCommand.value
    if (!command || objectionSubmitting.value || objectionDialogOpen.value) {
      return Promise.resolve(false)
    }
    const selected = context.selectedPeriod()
    if (
      command.period.periodType !== selected.periodType ||
      command.period.periodKey !== selected.periodKey
    ) {
      pendingObjectionCommand.value = null
      ElMessage.warning('考核周期已切换，原异议请求已作废，请重新填写并提交')
      return Promise.resolve(false)
    }
    command.replayed = true
    return submitPersonalResultObjection(
      command.resultId,
      command.period,
      command.reason,
      command.evaluatorIds.slice(),
      command.expectedVersion,
      command.idempotencyKey
    )
  }

  /** 放弃保留的未决异议（旧 abandonObjectionCommand，:1245-1252） */
  function abandonObjectionCommand(): Promise<unknown> | undefined {
    if (!pendingObjectionCommand.value) return undefined
    objectionRequestSeq.value++
    objectionSubmitting.value = false
    pendingObjectionCommand.value = null
    ElMessage.warning('已放弃该异议请求。若异议已提交，刷新后即可看到最新状态')
    return context.loadResult()
  }

  /** 周期切换/重置时清空异议命令与表单面（旧 resetResultSurface 异议段，:736-746） */
  function resetObjectionSurface(): void {
    objectionRequestSeq.value++
    objectionSubmitting.value = false
    objectionDialogOpen.value = false
    pendingObjectionCommand.value = null
    objectionReason.value = ''
    objectionEvaluatorIds.value = []
    objectionFormOpen.value = false
  }

  return {
    objectionSubmitting,
    objectionDialogOpen,
    objectionRequestSeq,
    pendingObjectionCommand,
    objectionReason,
    objectionEvaluatorIds,
    objectionFormOpen,
    objectionInputDisabled,
    openObjectionForm,
    handleObjectionClick,
    submitPersonalResultObjection,
    handleObjectionRetry,
    abandonObjectionCommand,
    resetObjectionSurface
  }
}
