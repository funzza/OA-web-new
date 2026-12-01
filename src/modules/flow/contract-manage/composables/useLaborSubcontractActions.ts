/**
 * 劳务分包合同流程审批动作、Word 安全导出与切单会话防串单控制器（任务卡 T-0100）
 * 复用 T-0099 会话守卫范式：
 * - 维护单调递增 formSessionKey、staffCheckSeq 与 wordExportSeq；
 * - 同单首次保存 '' -> newInstId 严禁递增 formSessionKey，保障在途附件上传连续不中断；
 * - 切单重置立即递增全部代际号、清空选人回调、复位 submitting/wordExporting、关闭所有局部弹窗与 ElMessageBox；
 * - checkManTaskApi / 保存 / 提交 / 审批 / 撤销 / 撤回 / 回退 / 回跳 / Word 导出全链路绑定会话快照，
 *   过期回包一律静默丢弃（Word 导出在代际核验通过后才经 @/core/platform/file 触发 saveBlob）。
 */
import { ref, type ComputedRef, type Ref } from 'vue'
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  exportLaborSubcontractWordApi,
  saveLaborSubcontractApi,
  submitLaborSubcontractApi
} from '@/api/flow/contract-manage'
import type { LaborSubcontractFormState } from '@/api/flow/contract-manage/labor-subcontract-types'
import { cancelProcessApi, checkManTaskApi, finishTaskApi, recallProcessApi } from '@/api/flow/inst'
import type { StaffItem } from '@/api/staff'
import { saveBlob } from '@/core/platform/file'
import { navigateBack as platformNavigateBack } from '@/core/platform/navigation'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { LaborSubcontractFieldErrors } from '../components/labor-subcontract'
import { hasNonEmptyValue } from '../utils/contractManagePure'
import {
  buildLaborSubcontractPayload,
  buildLaborSubcontractWordParams,
  resolveLaborSubcontractWordFilename,
  validateLaborSubcontractForm
} from '../utils/laborSubcontractPure'

export type LaborFlowActionController = ReturnType<typeof useFlowActionController>

export function readLaborQueryString(raw: unknown): string {
  if (Array.isArray(raw)) {
    const first = raw[0]
    return typeof first === 'string' ? first : ''
  }
  return typeof raw === 'string' ? raw : ''
}

export interface UseLaborSubcontractActionsOptions {
  route: RouteLocationNormalizedLoaded
  router: Router
  form: LaborSubcontractFormState
  opinion: Ref<string>
  fieldErrors: Ref<LaborSubcontractFieldErrors>
  showProjectModal: Ref<boolean>
  isDetailConfirmed: ComputedRef<boolean> | Ref<boolean>
}

interface StaffCheckedActionOptions {
  taskId?: number | string | null
  wfId?: number | string | null
  validate?: () => boolean
  execute: (
    staffId: number | string | undefined,
    sessionAtAction: number
  ) => Promise<boolean | void>
}

export function useLaborSubcontractActions(options: UseLaborSubcontractActionsOptions) {
  const { route, router, form, opinion, fieldErrors, showProjectModal, isDetailConfirmed } = options

  const formSessionKey = ref(0)
  const wordExporting = ref(false)
  let isDisposed = false
  let staffCheckSeq = 0
  let wordExportSeq = 0
  let pendingActionSession: number | null = null
  let pendingStaffSession: number | null = null
  let pendingStaffHandler: ((staffId: number | string) => Promise<void>) | null = null

  function isSessionCurrent(sessionAtStart: number): boolean {
    return !isDisposed && sessionAtStart === formSessionKey.value
  }

  function canRunAction(): boolean {
    return !isDisposed && isDetailConfirmed.value
  }

  function safeNavigateBack(sessionAtAction: number): void {
    if (!isSessionCurrent(sessionAtAction)) return
    if (router.options?.history) {
      void platformNavigateBack(router, '/flow/waitdeal')
      return
    }
    router.back()
  }

  const rawActionController = useFlowActionController({
    onNavigateBack: () => {
      if (pendingActionSession !== null && isSessionCurrent(pendingActionSession)) {
        safeNavigateBack(pendingActionSession)
      }
    }
  })

  function clearPendingStaff(): void {
    pendingStaffSession = null
    pendingStaffHandler = null
  }

  /** 切单/重置时递增全部会话与请求代际号、清空挂起回调、关弹窗与确认框并复位加载态 */
  function resetActionSession(): void {
    formSessionKey.value += 1
    staffCheckSeq += 1
    wordExportSeq += 1
    pendingActionSession = null
    clearPendingStaff()
    rawActionController.selDealManVisible.value = false
    rawActionController.backDirectVisible.value = false
    rawActionController.relaProcVisible.value = false
    rawActionController.submitting.value = false
    wordExporting.value = false
    showProjectModal.value = false
    if (typeof ElMessageBox.close === 'function') {
      ElMessageBox.close()
    }
  }

  /** 组件卸载时永久作废全部在途会话与异步回调 */
  function disposeActionSession(): void {
    isDisposed = true
    resetActionSession()
  }

  function validateBeforeSubmit(): boolean {
    const res = validateLaborSubcontractForm(form)
    if (!res.valid) {
      fieldErrors.value = res.field ? { [res.field]: res.message } : {}
      ElMessage.warning(res.message || '信息有误，请检查。')
      return false
    }
    fieldErrors.value = {}
    return true
  }

  /** 统一发起提交/审批流转选人调度：全链路绑定 (sessionAtAction, checkSeq) 快照 */
  async function runFlowActionWithStaffCheck(
    actionOptions: StaffCheckedActionOptions
  ): Promise<boolean> {
    if (!canRunAction()) return false
    if (actionOptions.validate && !actionOptions.validate()) return false

    const sessionAtAction = formSessionKey.value
    const checkSeq = ++staffCheckSeq
    pendingActionSession = sessionAtAction
    clearPendingStaff()
    rawActionController.selDealManVisible.value = false
    rawActionController.submitting.value = true

    const isCheckAlive = () =>
      isSessionCurrent(sessionAtAction) && checkSeq === staffCheckSeq && isDetailConfirmed.value

    try {
      const needMan = await checkManTaskApi({
        taskId: actionOptions.taskId,
        wfId: actionOptions.wfId
      })
      if (!isCheckAlive()) return false

      if (needMan) {
        rawActionController.submitting.value = false
        pendingStaffSession = sessionAtAction
        pendingStaffHandler = async (staffId: number | string) => {
          if (!isCheckAlive()) return
          rawActionController.submitting.value = true
          try {
            const executed = await actionOptions.execute(staffId, sessionAtAction)
            if (executed === false || !isSessionCurrent(sessionAtAction)) return
            ElMessage.success('提交成功！')
            safeNavigateBack(sessionAtAction)
          } catch {
            // 异常由全局 http 拦截器统一提示
          } finally {
            if (isSessionCurrent(sessionAtAction)) rawActionController.submitting.value = false
          }
        }
        rawActionController.selDealManVisible.value = true
        return true
      }

      const executed = await actionOptions.execute(undefined, sessionAtAction)
      if (executed === false || !isSessionCurrent(sessionAtAction)) return false
      ElMessage.success('提交成功！')
      safeNavigateBack(sessionAtAction)
      return true
    } catch {
      return false
    } finally {
      if (isSessionCurrent(sessionAtAction) && checkSeq === staffCheckSeq) {
        rawActionController.submitting.value = false
      }
    }
  }

  /** 带确认弹窗与双点会话守卫的撤销/撤回执行器 */
  async function runConfirmedFlowAction(opts: {
    confirmText: string
    successText: string
    execute: () => Promise<unknown>
  }): Promise<boolean> {
    if (isDisposed || !isDetailConfirmed.value) return false
    const sessionAtAction = formSessionKey.value
    pendingActionSession = sessionAtAction

    try {
      await ElMessageBox.confirm(opts.confirmText, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return false
    }

    if (!isSessionCurrent(sessionAtAction) || !isDetailConfirmed.value) return false

    rawActionController.submitting.value = true
    try {
      await opts.execute()
      if (!isSessionCurrent(sessionAtAction)) return false
      ElMessage.success(opts.successText)
      safeNavigateBack(sessionAtAction)
      return true
    } catch {
      return false
    } finally {
      if (isSessionCurrent(sessionAtAction)) {
        rawActionController.submitting.value = false
      }
    }
  }

  /** 保存草稿：同单首存分配精确 64 位 wfInstId 字符串且绝不递增 formSessionKey */
  async function handleSave(): Promise<boolean> {
    if (isDisposed || !isDetailConfirmed.value) return false
    const sessionAtAction = formSessionKey.value
    pendingActionSession = sessionAtAction
    rawActionController.submitting.value = true
    try {
      const payload = buildLaborSubcontractPayload(form)
      const newInstId = await saveLaborSubcontractApi(payload)
      if (!isSessionCurrent(sessionAtAction)) return false
      if (hasNonEmptyValue(newInstId)) {
        form.wfInstId = String(newInstId).trim()
      }
      ElMessage.success('保存成功！')
      return true
    } catch {
      return false
    } finally {
      if (isSessionCurrent(sessionAtAction)) {
        rawActionController.submitting.value = false
      }
    }
  }

  const handleSubmit = () =>
    runFlowActionWithStaffCheck({
      taskId: readLaborQueryString(route.query.taskId),
      wfId: form.wfId,
      validate: validateBeforeSubmit,
      execute: async (staffId) => {
        // 无论免选人直提或选人确认回调，均在发包前同步二次校验防竞态改坏字段
        if (!validateBeforeSubmit()) return false
        form.nextStaffId = hasNonEmptyValue(staffId) ? String(staffId) : ''
        const payload = buildLaborSubcontractPayload(form)
        await submitLaborSubcontractApi(payload)
        return true
      }
    })

  const handleFinishProc = () => {
    if (isDisposed || !isDetailConfirmed.value) return Promise.resolve(false)
    const taskId = readLaborQueryString(route.query.taskId)
    const trimmedNote = opinion.value.trim()
    return runFlowActionWithStaffCheck({
      taskId,
      wfId: form.wfId,
      validate: () => {
        if (!trimmedNote) {
          ElMessage.warning('请填写您的审批意见或建议')
          if (typeof document !== 'undefined') {
            const el = document.getElementById('flow-opinion-input')
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' })
              el.focus()
            }
          }
          return false
        }
        return true
      },
      execute: async (staffId) => {
        await finishTaskApi(
          hasNonEmptyValue(staffId)
            ? { taskId, note: trimmedNote, nextStaffId: staffId }
            : { taskId, note: trimmedNote }
        )
      }
    })
  }

  const handleBackDirect = () => {
    if (isDisposed || !isDetailConfirmed.value) return
    pendingActionSession = formSessionKey.value
    rawActionController.openBackDirect()
  }

  function handleConfirmDealMan(staff: StaffItem, boundSession: number): void {
    if (!isSessionCurrent(boundSession) || !isDetailConfirmed.value) return
    rawActionController.selDealManVisible.value = false
    if (pendingStaffSession !== formSessionKey.value) {
      clearPendingStaff()
      return
    }
    const handler = pendingStaffHandler
    clearPendingStaff()
    if (handler && staff && staff.staffId !== undefined && staff.staffId !== null) {
      void handler(staff.staffId)
    }
  }

  function handleCancelDealMan(boundSession: number): void {
    if (!isSessionCurrent(boundSession)) return
    rawActionController.selDealManVisible.value = false
    clearPendingStaff()
  }

  function handleSelDealManVisibleChange(val: boolean, boundSession: number): void {
    if (!isSessionCurrent(boundSession)) return
    rawActionController.selDealManVisible.value = val
    if (!val) clearPendingStaff()
  }

  function handleBackDialogVisibleChange(val: boolean, boundSession: number): void {
    if (!isSessionCurrent(boundSession)) return
    rawActionController.backDirectVisible.value = val
  }

  function handleRelaProcDialogVisibleChange(val: boolean, boundSession: number): void {
    if (!isSessionCurrent(boundSession)) return
    rawActionController.relaProcVisible.value = val
  }

  function handleBackDirectSuccess(boundSession: number): void {
    if (!isSessionCurrent(boundSession)) return
    rawActionController.backDirectVisible.value = false
    if (pendingActionSession !== boundSession) return
    ElMessage.success('回退成功！')
    safeNavigateBack(boundSession)
  }

  const handleRecall = (): Promise<boolean> => {
    if (isDisposed || !isDetailConfirmed.value) return Promise.resolve(false)
    const taskId = readLaborQueryString(route.query.taskId)
    return runConfirmedFlowAction({
      confirmText: '您确定要撤回流程吗?',
      successText: '撤回成功！',
      execute: () => recallProcessApi({ taskId })
    })
  }

  const handleCancel = (): Promise<boolean> => {
    if (isDisposed || !isDetailConfirmed.value) return Promise.resolve(false)
    const payload = {
      wfInstId: form.wfInstId,
      note: opinion.value,
      taskId: readLaborQueryString(route.query.taskId)
    }
    return runConfirmedFlowAction({
      confirmText: '撤销后，流程将全部结束，确认提交?',
      successText: '取消成功！',
      execute: () => cancelProcessApi(payload)
    })
  }

  /** 安全导出劳务分包合同 Word：带 loading 防连点、会话代际/卸载校验与 @/core/platform/file 异步保存 */
  async function handleExportWord(): Promise<boolean> {
    if (isDisposed || wordExporting.value || !isDetailConfirmed.value) return false
    const sessionAtAction = formSessionKey.value
    const exportSeq = ++wordExportSeq
    wordExporting.value = true

    try {
      const wordParams = buildLaborSubcontractWordParams(form)
      const customFilename = resolveLaborSubcontractWordFilename(form.xmqc)
      const exported = await exportLaborSubcontractWordApi(wordParams, customFilename, {
        autoSave: false
      })
      if (!isSessionCurrent(sessionAtAction) || exportSeq !== wordExportSeq) {
        return false
      }
      await saveBlob(exported.blob, exported.filename)
      if (!isSessionCurrent(sessionAtAction) || exportSeq !== wordExportSeq) {
        return false
      }
      ElMessage.success('劳务分包合同 Word 导出成功')
      return true
    } catch {
      if (isSessionCurrent(sessionAtAction) && exportSeq === wordExportSeq) {
        ElMessage.error('劳务分包合同 Word 导出失败，请稍后重试')
      }
      return false
    } finally {
      if (isSessionCurrent(sessionAtAction) && exportSeq === wordExportSeq) {
        wordExporting.value = false
      }
    }
  }

  const handlePrint = () => {
    if (isDisposed) return
    return rawActionController.printProcess()
  }

  const actionController: LaborFlowActionController = {
    ...rawActionController,
    handleBackDirectSuccess: () => handleBackDirectSuccess(formSessionKey.value),
    handleStaffConfirmed: (staff: StaffItem) => handleConfirmDealMan(staff, formSessionKey.value),
    handleStaffCancelled: () => handleCancelDealMan(formSessionKey.value)
  }

  return {
    actionController,
    formSessionKey,
    wordExporting,
    resetActionSession,
    disposeActionSession,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleBackDirectSuccess,
    handleConfirmDealMan,
    handleCancelDealMan,
    handleSelDealManVisibleChange,
    handleBackDialogVisibleChange,
    handleRelaProcDialogVisibleChange,
    handleRecall,
    handleCancel,
    handleExportWord,
    handlePrint
  }
}
