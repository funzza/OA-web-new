/**
 * 绩效 V2 部门考评人替换两阶段预览/执行命令封装（接入共享 usePreviewExecuteCommand）
 */
import { computed, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  executeDepartmentReplace,
  generateDepartmentReplaceIdempotencyKey,
  previewDepartmentReplace,
  type DepartmentReplaceCommandDraft,
  type DepartmentReplaceExecuteBody
} from '@/api/performance-v2-hr/department-replace'
import {
  messageOf,
  preservedResultOf,
  usePreviewExecuteCommand
} from '@/modules/performance-shared'
import {
  buildExecuteBody,
  buildPreviewBody,
  buildPreviewRequestContext,
  isReplaceStaleError,
  parsePreviewEnvelope,
  previewRequestMatchesPage,
  type DepartmentPreviewRequestContext,
  type DepartmentReplacePreview,
  type DepartmentReplaceTarget
} from './departmentReplaceModel'

/** 结果未知冻结的命令存档：body+key 原样重试 */
export interface DeptUnknownCommand {
  action: 'execute'
  method: 'POST'
  path: string
  orgId: number
  fromEvaluatorId: number
  toEvaluatorId: number
  body: DepartmentReplaceExecuteBody
  key: string
}

interface DeptReplaceExecRequest {
  orgId: number
  fromEvaluatorId: number
  toEvaluatorId: number
  body: DepartmentReplaceExecuteBody
}

export interface DepartmentReplaceCommandDeps {
  selectedPeriod: () => { periodType: string | null; periodKey: string | null } | null
  openCandidateItem: Ref<DepartmentReplaceTarget | null>
  toEvaluatorId: Ref<number | null>
  formReason: Ref<string>
  canPreviewButton: () => boolean
  canExecuteButton: () => boolean
  executeModal: { visible: boolean; confirmed: boolean }
  onStaleError: (
    error: unknown,
    evaluatingOrgId: number | null,
    evaluatorId: number | null
  ) => Promise<unknown>
  onExecuteSuccess: (evaluatingOrgId: number, fromEvaluatorId: number) => Promise<unknown>
}

export function createDepartmentReplaceCommand(deps: DepartmentReplaceCommandDeps) {
  let activeCommandTarget: { orgId: number; fromEvaluatorId: number } | null = null

  const command = usePreviewExecuteCommand<
    DepartmentPreviewRequestContext,
    DepartmentReplacePreview,
    DeptReplaceExecRequest,
    { orgId: number; fromEvaluatorId: number }
  >({
    runPreview: async (requestContext) => {
      activeCommandTarget = {
        orgId: requestContext.orgId,
        fromEvaluatorId: requestContext.fromEvaluatorId
      }
      const envelope = await previewDepartmentReplace(
        requestContext.orgId,
        requestContext.commandDraft
      )
      return parsePreviewEnvelope(envelope)
    },
    runExecute: async (execReq, idempotencyKey) => {
      activeCommandTarget = {
        orgId: execReq.orgId,
        fromEvaluatorId: execReq.fromEvaluatorId
      }
      await executeDepartmentReplace(execReq.orgId, execReq.body, idempotencyKey)
      return { orgId: execReq.orgId, fromEvaluatorId: execReq.fromEvaluatorId }
    },
    isStaleError: (_reasonCode, rawError) => isReplaceStaleError(preservedResultOf(rawError)),
    onStaleError: (rawError) => {
      const targetOrgId =
        activeCommandTarget?.orgId ?? deps.openCandidateItem.value?.evaluatingOrgId ?? null
      const targetFromId =
        activeCommandTarget?.fromEvaluatorId ?? deps.openCandidateItem.value?.evaluatorId ?? null
      return deps.onStaleError(preservedResultOf(rawError), targetOrgId, targetFromId).then(
        () => undefined,
        () => undefined
      )
    },
    createKey: generateDepartmentReplaceIdempotencyKey
  })

  const unknownCommand = computed<DeptUnknownCommand | null>({
    get() {
      const frozen = command.unknownCommand.value
      if (!frozen) return null
      return {
        action: 'execute',
        method: 'POST',
        path: '/departments/' + frozen.request.orgId + '/evaluators/replace',
        orgId: frozen.request.orgId,
        fromEvaluatorId: frozen.request.fromEvaluatorId,
        toEvaluatorId: frozen.request.toEvaluatorId,
        body: frozen.request.body,
        key: frozen.idempotencyKey
      }
    },
    set(next) {
      command.unknownCommand.value = next
        ? {
            idempotencyKey: next.key,
            request: {
              orgId: next.orgId,
              fromEvaluatorId: next.fromEvaluatorId,
              toEvaluatorId: next.toEvaluatorId,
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

  function isPreviewRequestCurrent(requestContext: DepartmentPreviewRequestContext): boolean {
    return previewRequestMatchesPage(
      requestContext,
      deps.selectedPeriod(),
      deps.openCandidateItem.value,
      deps.openCandidateItem.value ? deps.openCandidateItem.value.evaluatorId : null,
      deps.toEvaluatorId.value,
      deps.formReason.value
    )
  }

  async function previewAction(): Promise<unknown> {
    const item = deps.openCandidateItem.value
    if (!item || !deps.canPreviewButton()) return undefined
    if (unknownCommand.value) return undefined

    let body: { commandDraft: DepartmentReplaceCommandDraft }
    try {
      body = buildPreviewBody(
        deps.selectedPeriod(),
        item.evaluatorId,
        deps.toEvaluatorId.value,
        deps.formReason.value
      )
    } catch (error) {
      ElMessage.error(messageOf(error))
      return undefined
    }

    const requestContext = buildPreviewRequestContext(
      deps.selectedPeriod(),
      item,
      item.evaluatorId,
      deps.toEvaluatorId.value,
      body.commandDraft
    )
    if (!requestContext) return undefined
    try {
      const parsed = await command.requestPreview(requestContext)
      if (!parsed) return null
      if (!isPreviewRequestCurrent(requestContext)) {
        discardPreviewAuthority()
        return null
      }
      if (!parsed.executable) {
        ElMessage.warning('预览不可执行，不能提交替换')
      }
      return parsed
    } catch (error: unknown) {
      ElMessage.error(messageOf(preservedResultOf(error)))
      return null
    }
  }

  async function confirmExecuteAction(): Promise<unknown> {
    const frozen = unknownCommand.value
    try {
      let settled: { orgId: number; fromEvaluatorId: number } | null
      if (frozen) {
        settled = await command.retryUnknown()
      } else {
        const item = deps.openCandidateItem.value
        if (!item || !deps.canExecuteButton()) return undefined
        let body: DepartmentReplaceExecuteBody
        try {
          body = buildExecuteBody(
            deps.selectedPeriod(),
            item.evaluatorId,
            deps.toEvaluatorId.value,
            deps.formReason.value,
            command.preview.value
          )
        } catch (error) {
          ElMessage.error(messageOf(error))
          return undefined
        }
        const evaluatingOrgId = item.evaluatingOrgId
        const fromEvaluatorId = item.evaluatorId
        const toEvaluatorIdValue = deps.toEvaluatorId.value as number
        if (evaluatingOrgId == null || fromEvaluatorId == null) return undefined
        settled = await command.executeWithAuthority(() => ({
          orgId: evaluatingOrgId,
          fromEvaluatorId,
          toEvaluatorId: toEvaluatorIdValue,
          body
        }))
      }
      if (!settled) return null
      deps.executeModal.visible = false
      ElMessage.success('部门考评人已替换，新待办已生成')
      return deps.onExecuteSuccess(settled.orgId, settled.fromEvaluatorId)
    } catch (error: unknown) {
      ElMessage.error(messageOf(preservedResultOf(error)))
      return null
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
