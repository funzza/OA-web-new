/**
 * 合同变更流程审批动作与切单会话防串单守卫（任务卡 T-0099）
 * 统一维护单调递增 formSessionKey 与选人检查序号 staffCheckSeq，并在保存/提交/审批/回退/撤销/撤回/回跳全链路绑定会话快照：
 * - 直调 checkManTaskApi 绑定 (sessionAtAction, checkSeq)，阻断跨单晚到选人检查覆写新单回调或污染 submitting；
 * - 全部 6 类流程弹窗事件均接收 ContractFlowSessionGuard 固化的 boundSession，失配即静默丢弃；
 * - 保存走方案 5-A1-Guard 前置守卫，save/submit 成功后同会话同步登记 persistedAmountFlags；
 * - 同单首次保存分配 wfInstId 绝不递增 formSessionKey，保障在途附件上传连续不中断。
 */
import { ref, type ComputedRef, type Ref } from 'vue'
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { saveContractChangeApi, submitContractChangeApi } from '@/api/flow/contract-manage'
import { cancelProcessApi, checkManTaskApi, finishTaskApi, recallProcessApi } from '@/api/flow/inst'
import type { StaffItem } from '@/api/staff'
import { navigateBack as platformNavigateBack } from '@/core/platform/navigation'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { ContractChangeSavePayload, ContractSignAttachItem } from '../../types'
import { getChangeCategoryLabel, hasNonEmptyValue } from '../../utils/contractManagePure'
import {
  buildContractAlterationPayload,
  markPersistedAmountFlagsFromPayload,
  validateContractAlterationForSave,
  validateContractAlterationForSubmit,
  type AlterationOfContractFormData,
  type PersistedAmountFlags
} from './alterationFormHelpers'
import { resolveRelatedSignFlowPath } from './alterationFieldSchema'

export type FlowActionControllerInstance = ReturnType<typeof useFlowActionController>

export function readAlterationQueryString(raw: unknown): string {
  if (Array.isArray(raw)) {
    const first = raw[0]
    return typeof first === 'string' ? first : ''
  }
  return typeof raw === 'string' ? raw : ''
}

export interface UseAlterationFlowActionsOptions {
  route: RouteLocationNormalizedLoaded
  router: Router
  form: AlterationOfContractFormData
  persistedAmountFlags: PersistedAmountFlags
  attachs: Ref<ContractSignAttachItem[]>
  opinion: Ref<string>
  settingEnableStatus: Ref<boolean>
  defaultWfTitle: ComputedRef<string>
  showProjectModal: Ref<boolean>
  showContractModal: Ref<boolean>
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

export function useAlterationFlowActions(options: UseAlterationFlowActionsOptions) {
  const {
    route,
    router,
    form,
    persistedAmountFlags,
    attachs,
    opinion,
    settingEnableStatus,
    defaultWfTitle,
    showProjectModal,
    showContractModal
  } = options

  const formSessionKey = ref(0)
  let staffCheckSeq = 0
  let pendingActionSession: number | null = null
  let pendingStaffSession: number | null = null
  let pendingStaffHandler: ((staffId: number | string) => Promise<void>) | null = null

  function safeNavigateBack(sessionAtAction: number): void {
    if (sessionAtAction !== formSessionKey.value) return
    if (router.options?.history) {
      void platformNavigateBack(router, '/flow/waitdeal')
      return
    }
    router.back()
  }

  const rawActionController = useFlowActionController({
    onNavigateBack: () => {
      if (pendingActionSession === formSessionKey.value) {
        safeNavigateBack(formSessionKey.value)
      }
    }
  })

  function clearPendingStaff(): void {
    pendingStaffSession = null
    pendingStaffHandler = null
  }

  /** 切单/重置时递增会话代际与选人序号、清空挂起回调、关全部弹窗、复位 submitting 并安全关闭确认窗 */
  function resetActionSession(): void {
    formSessionKey.value += 1
    staffCheckSeq += 1
    pendingActionSession = null
    clearPendingStaff()
    rawActionController.selDealManVisible.value = false
    rawActionController.backDirectVisible.value = false
    rawActionController.relaProcVisible.value = false
    rawActionController.submitting.value = false
    showProjectModal.value = false
    showContractModal.value = false
    if (typeof ElMessageBox.close === 'function') {
      ElMessageBox.close()
    }
  }

  function buildPayload(
    mode: 'save' | 'submit',
    nextStaffId?: number | string | null
  ): ContractChangeSavePayload {
    if (hasNonEmptyValue(nextStaffId)) {
      form.nextStaffId = nextStaffId
    }
    form.wfTitle = defaultWfTitle.value
    form.changeCategoryName = getChangeCategoryLabel(form.changeCategory)
    return buildContractAlterationPayload({
      form,
      wfTitle: defaultWfTitle.value,
      attachs: attachs.value,
      settingEnableStatus: settingEnableStatus.value,
      mode
    })
  }

  /**
   * 统一发起提交/审批流转选人调度：
   * 绑定 (sessionAtAction, checkSeq) 快照，跨单或被新请求取代时立即静默退出，
   * 严禁覆盖新单 pendingStaffHandler、误弹选人窗或污染新单 submitting。
   */
  async function runFlowActionWithStaffCheck(
    actionOptions: StaffCheckedActionOptions
  ): Promise<boolean> {
    if (actionOptions.validate && !actionOptions.validate()) {
      return false
    }

    const sessionAtAction = formSessionKey.value
    const checkSeq = ++staffCheckSeq
    pendingActionSession = sessionAtAction
    clearPendingStaff()
    rawActionController.selDealManVisible.value = false
    rawActionController.submitting.value = true

    try {
      const needMan = await checkManTaskApi({
        taskId: actionOptions.taskId,
        wfId: actionOptions.wfId
      })
      if (sessionAtAction !== formSessionKey.value || checkSeq !== staffCheckSeq) {
        return false
      }

      if (needMan) {
        rawActionController.submitting.value = false
        pendingStaffSession = sessionAtAction
        pendingStaffHandler = async (staffId: number | string) => {
          if (sessionAtAction !== formSessionKey.value || checkSeq !== staffCheckSeq) return
          rawActionController.submitting.value = true
          try {
            const executed = await actionOptions.execute(staffId, sessionAtAction)
            if (executed === false || sessionAtAction !== formSessionKey.value) return
            ElMessage.success('提交成功！')
            safeNavigateBack(sessionAtAction)
          } catch {
            // 异常由全局 http 拦截器处理
          } finally {
            if (sessionAtAction === formSessionKey.value) {
              rawActionController.submitting.value = false
            }
          }
        }
        rawActionController.selDealManVisible.value = true
        return true
      }

      const executed = await actionOptions.execute(undefined, sessionAtAction)
      if (executed === false || sessionAtAction !== formSessionKey.value) return false
      ElMessage.success('提交成功！')
      safeNavigateBack(sessionAtAction)
      return true
    } catch {
      return false
    } finally {
      if (sessionAtAction === formSessionKey.value && checkSeq === staffCheckSeq) {
        rawActionController.submitting.value = false
      }
    }
  }

  /** 带确认弹窗与双点会话守卫的撤销/撤回动作执行器 */
  async function runConfirmedFlowAction(opts: {
    confirmText: string
    successText: string
    execute: () => Promise<unknown>
  }): Promise<boolean> {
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

    if (sessionAtAction !== formSessionKey.value) return false

    rawActionController.submitting.value = true
    try {
      await opts.execute()
      if (sessionAtAction !== formSessionKey.value) return false
      ElMessage.success(opts.successText)
      safeNavigateBack(sessionAtAction)
      return true
    } catch {
      return false
    } finally {
      if (sessionAtAction === formSessionKey.value) {
        rawActionController.submitting.value = false
      }
    }
  }

  function validateBeforeSave(): boolean {
    const res = validateContractAlterationForSave(form, persistedAmountFlags)
    if (!res.valid) {
      ElMessage.warning(res.message || '请先选择变更合同后再保存')
      return false
    }
    return true
  }

  function validateBeforeSubmit(): boolean {
    const res = validateContractAlterationForSubmit(form)
    if (!res.valid) {
      ElMessage.warning(res.message || '表单校验未通过')
      return false
    }
    return true
  }

  const handleSave = async (): Promise<boolean> => {
    if (!validateBeforeSave()) return false

    const sessionAtAction = formSessionKey.value
    pendingActionSession = sessionAtAction
    rawActionController.submitting.value = true
    try {
      // 在 buildPayload('save') 同一同步滴答前复核保存前置校验
      if (!validateBeforeSave()) return false
      const payload = buildPayload('save')
      const newInstId = await saveContractChangeApi(payload)
      if (sessionAtAction !== formSessionKey.value) return false
      if (hasNonEmptyValue(newInstId)) form.wfInstId = String(newInstId)
      markPersistedAmountFlagsFromPayload(persistedAmountFlags, payload)
      ElMessage.success('保存成功！')
      return true
    } catch {
      return false
    } finally {
      if (sessionAtAction === formSessionKey.value) {
        rawActionController.submitting.value = false
      }
    }
  }

  const handleSubmit = () =>
    runFlowActionWithStaffCheck({
      taskId: readAlterationQueryString(route.query.taskId),
      wfId: form.wfId,
      validate: validateBeforeSubmit,
      execute: async (staffId, sessionAtAction) => {
        // 无论免选人直提或选人确认回调，均在 buildPayload / submitContractChangeApi 前同步二次校验
        if (!validateBeforeSubmit()) return false
        const payload = buildPayload('submit', staffId)
        await submitContractChangeApi(payload)
        if (sessionAtAction === formSessionKey.value) {
          markPersistedAmountFlagsFromPayload(persistedAmountFlags, payload)
        }
        return true
      }
    })

  const handleFinishProc = () => {
    const taskId = readAlterationQueryString(route.query.taskId)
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

  const handleAcknowledge = () => {
    opinion.value = '知晓'
    return handleFinishProc()
  }

  const handleBackDirect = () => {
    pendingActionSession = formSessionKey.value
    rawActionController.openBackDirect()
  }

  function handleConfirmDealMan(staff: StaffItem, boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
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
    if (boundSession !== formSessionKey.value) return
    rawActionController.selDealManVisible.value = false
    clearPendingStaff()
  }

  function handleSelDealManVisibleChange(val: boolean, boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
    rawActionController.selDealManVisible.value = val
    if (!val) clearPendingStaff()
  }

  function handleBackDialogVisibleChange(val: boolean, boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
    rawActionController.backDirectVisible.value = val
  }

  function handleRelaProcDialogVisibleChange(val: boolean, boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
    rawActionController.relaProcVisible.value = val
  }

  function handleBackDirectSuccess(boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
    rawActionController.backDirectVisible.value = false
    if (pendingActionSession !== formSessionKey.value) return
    ElMessage.success('回退成功！')
    safeNavigateBack(boundSession)
  }

  const handleRecall = (): Promise<boolean> => {
    const taskId = readAlterationQueryString(route.query.taskId)
    return runConfirmedFlowAction({
      confirmText: '您确定要撤回流程吗?',
      successText: '撤回成功！',
      execute: () => recallProcessApi({ taskId })
    })
  }

  const handleCancel = (): Promise<boolean> => {
    const payload = {
      wfInstId: form.wfInstId,
      note: opinion.value,
      taskId: readAlterationQueryString(route.query.taskId)
    }
    return runConfirmedFlowAction({
      confirmText: '撤销后，流程将全部结束，确认提交?',
      successText: '取消成功！',
      execute: () => cancelProcessApi(payload)
    })
  }

  const handlePrint = () => rawActionController.printProcess()

  function handleOpenRelatedFlow(payload: { wfId: number | string; wfInstId: number | string }) {
    if (!hasNonEmptyValue(payload.wfInstId)) return
    const targetPath = resolveRelatedSignFlowPath(payload.wfId)
    void router.push({
      path: targetPath,
      query: {
        wfInstId: String(payload.wfInstId),
        ...(hasNonEmptyValue(payload.wfId) ? { wfId: String(payload.wfId) } : {}),
        isH: '1'
      }
    })
  }

  const actionController: FlowActionControllerInstance = {
    ...rawActionController,
    handleBackDirectSuccess: () => handleBackDirectSuccess(formSessionKey.value),
    handleStaffConfirmed: (staff: StaffItem) => handleConfirmDealMan(staff, formSessionKey.value),
    handleStaffCancelled: () => handleCancelDealMan(formSessionKey.value)
  }

  return {
    actionController,
    formSessionKey,
    resetActionSession,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleAcknowledge,
    handleBackDirect,
    handleBackDirectSuccess,
    handleConfirmDealMan,
    handleCancelDealMan,
    handleSelDealManVisibleChange,
    handleBackDialogVisibleChange,
    handleRelaProcDialogVisibleChange,
    handleRecall,
    handleCancel,
    handlePrint,
    handleOpenRelatedFlow
  }
}
