/**
 * 员工自评页写命令 composable（T-0039）
 *
 * 对照旧 `SelfForm.vue` methods 段（:987-1237）承接：保存/提交命令体与幂等键、
 * 未知结果冻结与同键重放、版本过期复核、服务端关闭只读、提交确认弹窗与
 * 「先保存再提交」提交流。expectedVersion 唯一来源：独立保存取 GET 的
 * form.version；提交流优先取 save 响应 data.version，缺失回退重读后的
 * form.version；templateVersion 绝不挪用。
 */
import { ElMessage } from 'element-plus'
import {
  actionableValidationDetails,
  isStaleVersionError,
  pageErrorText
} from '@/modules/performance-shared'
import { generateIdempotencyKey, saveSelfDraft, submitSelfForm } from '@/api/performance-v2-eval'
import type {
  PerfV2CommandData,
  SelfFormSaveBody,
  SelfFormSubmitBody
} from '@/api/performance-v2-eval'
import {
  buildSaveBody,
  buildSubmitBody,
  isSelfFormClosedByServer,
  isUnknownSelfFormResult,
  preservedResultOf
} from './selfFormModel'
import { SELF_FORM_ERROR_TEXTS } from './selfFormTexts'
import type { PerfV2Period } from '@/api/performance-v2-eval'
import type { SelfFormCommand, SelfFormState } from './selfFormState'
import type { SelfFormComputeds } from './useSelfFormComputed'
import type { SelfFormDocumentHooks } from './useSelfFormEntries'

/** 写命令 composable 注入项（文档动作 + 周期身份 + 行级问题） */
export interface SelfFormCommandOptions {
  doc: SelfFormDocumentHooks
  activeTaskPeriod(): PerfV2Period | null
  liveScoreIssues(): Array<{ message?: string }>
  historyMode(): boolean
}

/** 写命令 composable 动作集 */
export function useSelfFormCommands(
  state: SelfFormState,
  computeds: SelfFormComputeds,
  options: SelfFormCommandOptions
) {
  /** 冻结保存命令：body 由 model 构建新幂等键（旧 buildSaveCommand，:987-1001） */
  function buildSaveCommand(): SelfFormCommand | null {
    const period = options.activeTaskPeriod()
    if (!period || options.historyMode()) return null
    return {
      action: 'save',
      body: buildSaveBody(
        period,
        state.form.value,
        state.snapshotDocument.value,
        options.doc.collectWorkingFormData(),
        state.remark.value
      ) as SelfFormSaveBody,
      key: generateIdempotencyKey()
    }
  }

  /** 发送一条冻结命令（旧 sendCommand，:1136-1141） */
  function sendCommand(command: SelfFormCommand): Promise<unknown> {
    if (command.action === 'save') {
      return saveSelfDraft(command.body as SelfFormSaveBody, command.key)
    }
    return submitSelfForm(command.body as SelfFormSubmitBody, command.key)
  }

  /** 采纳 save 响应的权威总分（旧 applySaveResponse，:1143-1148） */
  function applySaveResponse(data: PerfV2CommandData | null): void {
    const payload = data || {}
    if (payload.totalScore != null && payload.totalScore !== '' && state.computedScore.value) {
      state.computedScore.value = Object.assign({}, state.computedScore.value, {
        totalScore: payload.totalScore
      })
    }
  }

  /** 独立保存（旧 handleSave，:1002-1013）：unknownCommand(save) 同键重放 */
  function handleSave(): Promise<boolean> {
    if (state.postSubmitRefreshPending.value) return Promise.resolve(false)
    if (state.unknownCommand.value && state.unknownCommand.value.action !== 'save') {
      return Promise.resolve(false)
    }
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'save') {
      return executeCommand(state.unknownCommand.value)
    }
    if (!computeds.canSaveNow.value) return Promise.resolve(false)
    const command = buildSaveCommand()
    if (!command) return Promise.resolve(false)
    return executeCommand(command)
  }

  /** 提交门槛提示：行级问题计数（旧 showScoreSubmitIssues，:826-829） */
  function showScoreSubmitIssues(): void {
    const count = options.liveScoreIssues().length
    ElMessage.warning('存在 ' + count + ' 个未填写或无效的分数项，请先处理后再提交')
  }

  /** 打开提交确认弹窗（旧 openSubmitModal，:1014-1029）：无效数据行级拦截、零请求 */
  function openSubmitModal(): void {
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'submit') {
      state.submitModal.visible = true
      state.submitModal.confirmed = true
      return
    }
    if (!computeds.canInvokeSubmit.value) return
    if (options.liveScoreIssues().length > 0) {
      showScoreSubmitIssues()
      return
    }
    state.submitModal.confirmed = false
    state.submitModal.visible = true
  }

  /** 弹窗确认提交（旧 confirmSubmit，:1030-1046）：双重完整性检查 */
  function confirmSubmit(): Promise<boolean> {
    if (state.postSubmitRefreshPending.value) return Promise.resolve(false)
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'submit') {
      return executeCommand(state.unknownCommand.value)
    }
    if (!state.submitModal.confirmed) {
      ElMessage.warning('请先勾选确认后再提交')
      return Promise.resolve(false)
    }
    if (!computeds.canSubmitNow.value || options.liveScoreIssues().length > 0) {
      showScoreSubmitIssues()
      return Promise.resolve(false)
    }
    state.submitModal.visible = false
    state.submitModal.confirmed = false
    return runSubmitFlow()
  }

  /** 一次确认动作内的提交流（旧 runSubmitFlow，:1056-1134）：dirty||REJECTED 先保存 */
  function runSubmitFlow(): Promise<boolean> {
    let saveCommand: SelfFormCommand | null = null
    let savedDraft = false
    let versionPromise: Promise<number | null>
    // 两条命令绑定确认时刻捕获的周期；中途切任务绝不混周期。
    const capturedPeriod = options.activeTaskPeriod()
    if (!capturedPeriod) {
      state.submitting.value = false
      return Promise.resolve(false)
    }
    state.submitting.value = true
    if (state.dirty.value || (state.form.value && state.form.value.state === 'REJECTED')) {
      saveCommand = buildSaveCommand()
      if (!saveCommand) {
        state.submitting.value = false
        return Promise.resolve(false)
      }
      versionPromise = sendCommand(saveCommand).then(
        (envelope) => {
          const version = (envelope as { version?: unknown })?.version
          savedDraft = true
          applySaveResponse(envelope as PerfV2CommandData | null)
          if (typeof version !== 'number') {
            // 保存已提交但响应缺少提交所需的版本：改读权威表单。
            return options.doc.loadForm().then(() => {
              const form = state.form.value
              return form && typeof form.version === 'number' ? form.version : null
            })
          }
          return version
        },
        (error: unknown) => {
          const rejection = new Error(
            (error as { message?: string })?.message || 'save step failed'
          )
          // 提交流各步骤失败包装（写法同 useEvaluatorScoreSubmission：断言扩展面）
          ;(rejection as { flowSource?: string }).flowSource = 'save'
          ;(rejection as { flowCommand?: SelfFormCommand | null }).flowCommand = saveCommand
          ;(rejection as { flowError?: unknown }).flowError = error
          return Promise.reject(rejection)
        }
      )
    } else {
      const version =
        state.form.value && typeof state.form.value.version === 'number'
          ? state.form.value.version
          : null
      versionPromise = Promise.resolve(version)
    }
    return versionPromise.then(
      (version) => {
        if (version == null) {
          state.submitting.value = false
          ElMessage.error(
            savedDraft
              ? '内容已保存为草稿，但提交未完成：未能确认最新版本，请刷新后重试提交'
              : '提交未完成：未能确认表单版本，请刷新后重试'
          )
          return Promise.resolve(false)
        }
        const submitCommand: SelfFormCommand = {
          action: 'submit',
          body: buildSubmitBody(capturedPeriod, { version }),
          key: generateIdempotencyKey()
        }
        return sendCommand(submitCommand).then(
          () => {
            options.doc.lockSubmittedSurface()
            state.submitting.value = false
            ElMessage.success('提交成功')
            return loadEntriesAfterSubmit()
          },
          (error: unknown) => {
            state.submitting.value = false
            return handleSubmitFlowError(error, { failedCommand: submitCommand, savedDraft })
          }
        )
      },
      (
        rejection: Error & {
          flowSource?: string
          flowCommand?: SelfFormCommand
          flowError?: unknown
        }
      ) => {
        state.submitting.value = false
        return handleSubmitFlowError(rejection.flowError, {
          failedCommand: rejection.flowCommand as SelfFormCommand,
          savedDraft: rejection.flowSource === 'save' ? false : savedDraft
        })
      }
    )
  }

  /** 提交成功后冻结面并重载任务投影（旧 :1119，loadEntries({reloadOpenedForm:true})） */
  function loadEntriesAfterSubmit(): Promise<boolean> {
    return options.doc.reloadOpenedFormEntries().then(
      () => true,
      () => false
    )
  }

  /** 提交流失败分类（旧 handleSubmitFlowError，:1149-1177） */
  function handleSubmitFlowError(
    error: unknown,
    context: { failedCommand: SelfFormCommand | null; savedDraft: boolean }
  ): Promise<boolean> {
    const preserved = preservedResultOf(error)
    state.serverValidationDetails.value = actionableValidationDetails(preserved)
    if (isUnknownSelfFormResult(error)) {
      state.unknownCommand.value = context.failedCommand
      ElMessage.warning(
        context.savedDraft
          ? '内容已保存为草稿，但提交结果未知；请重试这一次提交'
          : '操作结果未知，请重试这一次操作'
      )
      return Promise.resolve(false)
    }
    state.unknownCommand.value = null
    if (isStaleVersionError(preserved)) {
      state.reviewRequired.value = true
      ElMessage.warning(
        context.savedDraft
          ? '内容已保存为草稿，但表单已被更新，提交未完成；请核对最新内容后重新提交'
          : pageErrorText(preserved, SELF_FORM_ERROR_TEXTS, '提交未完成，请重试')
      )
      return options.doc.loadForm().then(
        () => false,
        () => false
      )
    }
    ElMessage.error(
      context.savedDraft
        ? '内容已保存为草稿，但提交未完成：' +
            pageErrorText(preserved, SELF_FORM_ERROR_TEXTS, '请稍后重试提交')
        : pageErrorText(preserved, SELF_FORM_ERROR_TEXTS, '提交未完成，请稍后重试')
    )
    if (isSelfFormClosedByServer(error)) {
      state.closedByServer.value = true
      return options.doc.loadForm().then(
        () => false,
        () => false
      )
    }
    return Promise.resolve(false)
  }

  /** 未知结果条重试（旧 retryUnknownCommand，:1178-1186）：submit 弹确认框，save 同键重放 */
  function retryUnknownCommand(): Promise<boolean | void> {
    if (!state.unknownCommand.value) return Promise.resolve(false)
    if (state.unknownCommand.value.action === 'submit') {
      state.submitModal.visible = true
      state.submitModal.confirmed = true
      return Promise.resolve(true)
    }
    return executeCommand(state.unknownCommand.value)
  }

  /** 命令执行与成功后处理（旧 executeCommand，:1187-1215） */
  function executeCommand(command: SelfFormCommand): Promise<boolean> {
    if (!command) return Promise.resolve(false)
    if (state.postSubmitRefreshPending.value) return Promise.resolve(false)
    if (command.action === 'save') state.saving.value = true
    if (command.action === 'submit') state.submitting.value = true
    return sendCommand(command).then(
      () => {
        if (command.action === 'submit') {
          options.doc.lockSubmittedSurface()
          state.saving.value = false
          state.submitting.value = false
          state.unknownCommand.value = null
          state.submitModal.visible = false
          state.submitModal.confirmed = false
          state.reviewRequired.value = false
          ElMessage.success('提交成功')
          return loadEntriesAfterSubmit().then(() => true)
        }
        state.saving.value = false
        state.submitting.value = false
        state.unknownCommand.value = null
        state.submitModal.visible = false
        state.submitModal.confirmed = false
        state.reviewRequired.value = false
        ElMessage.success('草稿已保存')
        return options.doc.loadForm().then(
          () => true,
          () => false
        )
      },
      (error: unknown) => {
        state.saving.value = false
        state.submitting.value = false
        return handleWriteError(error, command)
      }
    )
  }

  /** 写失败分类（旧 handleWriteError，:1216-1237） */
  function handleWriteError(error: unknown, command: SelfFormCommand): Promise<boolean> {
    const preserved = preservedResultOf(error)
    state.serverValidationDetails.value = actionableValidationDetails(preserved)
    if (isUnknownSelfFormResult(error)) {
      state.unknownCommand.value = command
      ElMessage.warning('操作结果未知，请重试这一次操作')
      return Promise.resolve(false)
    }
    state.unknownCommand.value = null
    if (isStaleVersionError(preserved)) {
      state.reviewRequired.value = true
      ElMessage.warning(
        pageErrorText(preserved, SELF_FORM_ERROR_TEXTS, '表单已被更新，请核对后重试')
      )
      return options.doc.loadForm().then(
        () => false,
        () => false
      )
    }
    ElMessage.error(pageErrorText(preserved, SELF_FORM_ERROR_TEXTS, '操作未完成，请稍后重试'))
    if (isSelfFormClosedByServer(error)) {
      state.closedByServer.value = true
      return options.doc.loadForm().then(
        () => false,
        () => false
      )
    }
    return Promise.resolve(false)
  }

  return {
    buildSaveCommand,
    handleSave,
    openSubmitModal,
    confirmSubmit,
    runSubmitFlow,
    retryUnknownCommand,
    executeCommand,
    applySaveResponse
  }
}
