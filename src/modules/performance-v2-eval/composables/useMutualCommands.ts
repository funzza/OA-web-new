/**
 * 绩效 V2 部门互评命令流程 composable（任务卡 T-0039）
 *
 * 自旧 MutualEvaluation.vue 的保存/报送/未知重试/核对解锁方法面（旧
 * :554-686）拆出（400 行门禁）：保存成功清脏 + preserveDirty 重载；报送
 * 成功全量重载；未知传输结果冻结 {action, body, key} 仅允许同 body+同
 * Idempotency-Key 重放；stale 家族置 reviewRequired + 重载。版本唯一来源
 * 由模型 build*Body 承接（cardVersion / batchVersion）。
 */

import { ElMessage } from 'element-plus'
import type { Ref } from 'vue'
import {
  generateIdempotencyKey,
  saveMutualCardDraft,
  submitMutualBatch
} from '@/api/performance-v2-eval'
import { isStaleVersionError, messageOf } from '@/modules/performance-shared'
import type { SelectedPeriodState } from '@/modules/performance-shared'
import {
  buildSaveCardBody,
  buildSubmitBatchBody,
  isUnknownMutualResult,
  preservedResultOf,
  type MutualEvaluationsParsedLike
} from './mutualEvaluationModel'
import type {
  MutualBatchView,
  MutualCardEdit,
  MutualCardEditMap,
  MutualCardView,
  MutualDirtyMap,
  MutualUnknownCommand
} from '../types/mutualEvaluation'
import type { MutualLoadOptions } from './useMutualEvaluation'

/** 命令流程依赖（由 useMutualEvaluation 装配传入） */
export interface MutualCommandContext {
  batches: Ref<MutualBatchView[]>
  cardEdits: Ref<MutualCardEditMap>
  dirtyMap: Ref<MutualDirtyMap>
  savingOrgId: Ref<number | null>
  savingCard: Ref<boolean>
  submitting: Ref<boolean>
  reviewRequired: Ref<boolean>
  unknownCommand: Ref<MutualUnknownCommand | null>
  activeBatch: Ref<MutualBatchView | null>
  submitModal: Ref<{ visible: boolean; confirmed: boolean }>
  selectedPeriod: SelectedPeriodState
  canSaveCardFor: (batch: MutualBatchView, card: MutualCardView) => boolean
  loadEvaluations: (options?: MutualLoadOptions) => Promise<MutualEvaluationsParsedLike | undefined>
}

export function createMutualCommands(context: MutualCommandContext) {
  const { cardEdits, dirtyMap, savingOrgId, savingCard, submitting } = context
  const { reviewRequired, unknownCommand, activeBatch, submitModal, selectedPeriod } = context

  function saveCard(
    batch: MutualBatchView,
    card: MutualCardView
  ): Promise<MutualEvaluationsParsedLike | undefined> {
    if (!context.canSaveCardFor(batch, card)) return Promise.resolve(undefined)

    // canSaveCardFor 已保证 edits 存在且输入完整（旧 :556-562 同序）
    const edits = cardEdits.value[card.evaluatedOrgId] as MutualCardEdit
    const body = buildSaveCardBody(selectedPeriod, card.cardVersion, edits.levelCode, edits.comment)
    const key = generateIdempotencyKey()

    savingOrgId.value = card.evaluatedOrgId
    savingCard.value = true

    return saveMutualCardDraft(card.evaluatedOrgId, body, key)
      .then(function () {
        savingOrgId.value = null
        savingCard.value = false
        dirtyMap.value[card.evaluatedOrgId] = false
        ElMessage.success('互评草稿已保存')
        // 保存成功 preserveDirty 重载：保留其他脏卡编辑（旧 :573）
        return context.loadEvaluations({ preserveDirty: true })
      })
      .catch(function (error): MutualEvaluationsParsedLike | undefined {
        savingOrgId.value = null
        savingCard.value = false

        if (isUnknownMutualResult(error)) {
          // 未知传输结果：冻结 {action, body, key}，仅允许同 key 重放（旧 :578-586）
          unknownCommand.value = {
            action: 'save',
            evaluatedOrgId: card.evaluatedOrgId,
            body: body,
            key: key
          }
          return undefined
        }

        // 解出保留失败 Result（BusinessError.code 恒为数值，旧谓词须消费 raw）
        const result = preservedResultOf(error)
        if (isStaleVersionError(result)) {
          reviewRequired.value = true
          ElMessage.warning(messageOf(result, '互评数据已被更新，请核对后重试'))
          // 错误状态已落 UI，仅抑制未处理 rejection（旧 :591 同位 fire-and-forget）
          void context.loadEvaluations({ preserveDirty: false }).catch(function () {
            return undefined
          })
          return undefined
        }

        ElMessage.error(messageOf(result))
        return undefined
      })
  }

  function openSubmitModal(batch: MutualBatchView): void {
    activeBatch.value = batch
    submitModal.value.confirmed = false
    submitModal.value.visible = true
  }

  function confirmSubmit(): Promise<MutualEvaluationsParsedLike | undefined> {
    const batch = activeBatch.value
    if (!batch) return Promise.resolve(undefined)

    const frozen = unknownCommand.value
    let body
    let key: string
    if (frozen && frozen.action === 'submit') {
      // 未知结果重试：复用冻结 body + 同一 Idempotency-Key（旧 :611-614）
      body = frozen.body
      key = frozen.key
    } else {
      body = buildSubmitBatchBody(selectedPeriod, batch.batchId, batch.batchVersion)
      key = generateIdempotencyKey()
    }

    submitting.value = true

    return submitMutualBatch(body, key)
      .then(function () {
        submitting.value = false
        unknownCommand.value = null
        submitModal.value.visible = false
        ElMessage.success('部门互评已成功报送')
        // 报送成功全量重载（preserveDirty:false，旧 :626）
        return context.loadEvaluations({ preserveDirty: false })
      })
      .catch(function (error): MutualEvaluationsParsedLike | undefined {
        submitting.value = false

        if (isUnknownMutualResult(error)) {
          unknownCommand.value = {
            action: 'submit',
            batchId: batch.batchId,
            body: body,
            key: key
          }
          return undefined
        }

        // 解出保留失败 Result（BusinessError.code 恒为数值，旧谓词须消费 raw）
        const result = preservedResultOf(error)
        if (isStaleVersionError(result)) {
          submitModal.value.visible = false
          reviewRequired.value = true
          ElMessage.warning(messageOf(result, '互评批次版本已变更，请重新核对后再报送'))
          // 错误状态已落 UI，仅抑制未处理 rejection（旧 :644 同位 fire-and-forget）
          void context.loadEvaluations({ preserveDirty: false }).catch(function () {
            return undefined
          })
          return undefined
        }

        ElMessage.error(messageOf(result))
        return undefined
      })
  }

  function retryUnknownCommand(): Promise<MutualEvaluationsParsedLike | undefined> | undefined {
    const cmd = unknownCommand.value
    if (!cmd) return undefined

    if (cmd.action === 'save') {
      savingOrgId.value = cmd.evaluatedOrgId
      savingCard.value = true
      return saveMutualCardDraft(cmd.evaluatedOrgId, cmd.body, cmd.key)
        .then(function () {
          savingOrgId.value = null
          savingCard.value = false
          unknownCommand.value = null
          ElMessage.success('互评草稿已保存')
          return context.loadEvaluations({ preserveDirty: true })
        })
        .catch(function (error): MutualEvaluationsParsedLike | undefined {
          savingOrgId.value = null
          savingCard.value = false
          if (!isUnknownMutualResult(error)) {
            unknownCommand.value = null
            // 解出保留失败 Result（BusinessError.code 恒为数值，旧谓词须消费 raw）
            const result = preservedResultOf(error)
            if (isStaleVersionError(result)) {
              // 旧行为保持（登记项）：此处不弹 warning，仅置 reviewRequired+重载
              reviewRequired.value = true
              // 错误状态已落 UI，仅抑制未处理 rejection（旧 :672 同位 fire-and-forget）
              void context.loadEvaluations({ preserveDirty: false }).catch(function () {
                return undefined
              })
            }
          }
          ElMessage.error(messageOf(preservedResultOf(error)))
          return undefined
        })
    }

    if (cmd.action === 'submit') {
      // submit 重试仅重开弹窗，由 confirmSubmit 复用冻结 body+key（旧 :679-681）
      submitModal.value.visible = true
    }
    return undefined
  }

  function acknowledgeReview(): void {
    reviewRequired.value = false
    ElMessage.info('核对完成，可继续进行互评操作')
  }

  return {
    saveCard,
    openSubmitModal,
    confirmSubmit,
    retryUnknownCommand,
    acknowledgeReview
  }
}

export type MutualCommands = ReturnType<typeof createMutualCommands>
