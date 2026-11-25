/**
 * 部门互评撤回两阶段预览/执行命令封装（接入共享 usePreviewExecuteCommand）
 */
import { computed, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  executeMutualWithdraw,
  generateIdempotencyKey,
  previewMutualWithdraw,
  type WithdrawExecuteBody
} from '@/api/performance-v2-eval'
import {
  messageOf,
  preservedResultOf,
  usePreviewExecuteCommand
} from '@/modules/performance-shared'
import {
  buildExecuteBody,
  buildPreviewBody,
  parsePreviewData,
  type WithdrawalCandidateRow,
  type WithdrawPreviewNormalized
} from './mutualWithdrawModel'
import {
  buildPreviewRequestContext,
  isWithdrawStaleError,
  previewRequestMatchesPage,
  type WithdrawPreviewRequestContext,
  type WithdrawUnknownCommand
} from './mutualWithdrawGuards'

interface MutualWithdrawExecRequest {
  evaluatingOrgId: number
  evaluatorId: number
  body: WithdrawExecuteBody
}

export interface MutualWithdrawCommandDeps {
  selectedPeriod: { periodType: string | null; periodKey: string | null }
  openCandidateItem: Ref<WithdrawalCandidateRow | null>
  formReason: Ref<string>
  canPreviewButton: () => boolean
  canExecuteButton: () => boolean
  executeModal: { visible: boolean; confirmed: boolean }
  onStaleError: (error: unknown, evaluatingOrgId: number, evaluatorId: number) => Promise<unknown>
  onExecuteSuccess: (evaluatingOrgId: number, evaluatorId: number) => Promise<unknown>
}

export function createMutualWithdrawCommand(deps: MutualWithdrawCommandDeps) {
  let activeWithdrawTarget: { evaluatingOrgId: number; evaluatorId: number } | null = null

  const command = usePreviewExecuteCommand<
    WithdrawPreviewRequestContext,
    WithdrawPreviewNormalized,
    MutualWithdrawExecRequest,
    { evaluatingOrgId: number; evaluatorId: number }
  >({
    runPreview: async (requestContext) => {
      activeWithdrawTarget = {
        evaluatingOrgId: requestContext.evaluatingOrgId,
        evaluatorId: requestContext.evaluatorId
      }
      const data = await previewMutualWithdraw({ commandDraft: requestContext.commandDraft })
      return parsePreviewData(data)
    },
    runExecute: async (execReq, idempotencyKey) => {
      activeWithdrawTarget = {
        evaluatingOrgId: execReq.evaluatingOrgId,
        evaluatorId: execReq.evaluatorId
      }
      await executeMutualWithdraw(execReq.body, idempotencyKey)
      return {
        evaluatingOrgId: execReq.evaluatingOrgId,
        evaluatorId: execReq.evaluatorId
      }
    },
    isStaleError: (_reasonCode, rawError) => isWithdrawStaleError(preservedResultOf(rawError)),
    onStaleError: (rawError) => {
      const targetOrgId =
        activeWithdrawTarget?.evaluatingOrgId ?? deps.openCandidateItem.value?.evaluatingOrgId ?? 0
      const targetEvaluatorId =
        activeWithdrawTarget?.evaluatorId ?? deps.openCandidateItem.value?.evaluatorId ?? 0
      return deps.onStaleError(preservedResultOf(rawError), targetOrgId, targetEvaluatorId).then(
        () => undefined,
        () => undefined
      )
    },
    createKey: generateIdempotencyKey
  })

  const unknownCommand = computed<WithdrawUnknownCommand | null>({
    get() {
      const frozen = command.unknownCommand.value
      if (!frozen) return null
      return {
        action: 'execute',
        method: 'POST',
        path: '/mutual/withdraw',
        evaluatingOrgId: frozen.request.evaluatingOrgId,
        evaluatorId: frozen.request.evaluatorId,
        body: frozen.request.body,
        key: frozen.idempotencyKey
      }
    },
    set(next) {
      command.unknownCommand.value = next
        ? {
            idempotencyKey: next.key,
            request: {
              evaluatingOrgId: next.evaluatingOrgId,
              evaluatorId: next.evaluatorId,
              body: next.body
            }
          }
        : null
    }
  })

  function discardPreviewAuthority(): void {
    command.preview.value = null
    command.previewRequest.value = null
  }

  function abandonPreviewRequest(): void {
    const keepUnknown = command.unknownCommand.value
    command.invalidatePreview()
    command.unknownCommand.value = keepUnknown
  }

  function isPreviewRequestCurrent(requestContext: WithdrawPreviewRequestContext): boolean {
    return previewRequestMatchesPage(
      requestContext,
      deps.selectedPeriod,
      deps.openCandidateItem.value,
      deps.formReason.value
    )
  }

  async function previewAction(): Promise<unknown> {
    const item = deps.openCandidateItem.value
    if (!item || !deps.canPreviewButton()) return undefined
    if (unknownCommand.value) return undefined

    let body: ReturnType<typeof buildPreviewBody>
    try {
      body = buildPreviewBody(
        deps.selectedPeriod,
        item.evaluatingOrgId,
        item.evaluatorId,
        deps.formReason.value
      )
    } catch (error) {
      ElMessage.error(messageOf(error))
      return undefined
    }

    const requestContext = buildPreviewRequestContext(deps.selectedPeriod, item, body.commandDraft)
    if (!requestContext) return undefined
    try {
      const parsed = await command.requestPreview(requestContext)
      if (!parsed) return null
      if (!isPreviewRequestCurrent(requestContext)) {
        discardPreviewAuthority()
        return null
      }
      if (!parsed.executable) {
        ElMessage.warning('预览不可执行，不能提交互评撤回')
      }
      return parsed
    } catch (error: unknown) {
      ElMessage.error(messageOf(preservedResultOf(error)))
      return undefined
    }
  }

  async function confirmExecuteAction(): Promise<unknown> {
    const cmd = unknownCommand.value
    if (cmd && cmd.action !== 'execute') return undefined
    try {
      let settled: { evaluatingOrgId: number; evaluatorId: number } | null
      if (cmd && cmd.action === 'execute') {
        settled = await command.retryUnknown()
      } else {
        const item = deps.openCandidateItem.value
        if (!item || !deps.canExecuteButton()) return undefined
        let body: WithdrawExecuteBody
        try {
          body = buildExecuteBody(
            deps.selectedPeriod,
            item.evaluatingOrgId,
            item.evaluatorId,
            deps.formReason.value,
            command.preview.value
          )
        } catch (error) {
          ElMessage.error(messageOf(error))
          return undefined
        }
        const evaluatingOrgId = item.evaluatingOrgId
        const evaluatorId = item.evaluatorId
        if (evaluatingOrgId == null || evaluatorId == null) return undefined
        settled = await command.executeWithAuthority(() => ({
          evaluatingOrgId,
          evaluatorId,
          body
        }))
      }
      if (!settled) return undefined
      deps.executeModal.visible = false
      ElMessage.success('互评批次已撤回，考评人可重新编辑报送')
      return deps.onExecuteSuccess(settled.evaluatingOrgId, settled.evaluatorId)
    } catch (error: unknown) {
      ElMessage.error(messageOf(preservedResultOf(error)))
      return undefined
    }
  }

  return {
    preview: command.preview,
    previewRequest: command.previewRequest,
    previewing: command.previewing,
    executing: command.executing,
    unknownCommand,
    discardPreviewAuthority,
    abandonPreviewRequest,
    previewAction,
    confirmExecuteAction
  }
}
