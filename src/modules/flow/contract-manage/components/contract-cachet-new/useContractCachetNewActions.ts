/**
 * 合同用章申报审批备案新版流程动作与会话防串单控制器
 * 维护单调递增 formSessionKey 与 checkManTaskApi 序号，在切单/重置时同步清空选人回调、
 * 关闭挂起确认窗与全部局部弹窗，拦截延迟返回的 checkManTaskApi、过期选人确认以及
 * 跨单回退/撤销/撤回/回跳与弹窗滞留事件，杜绝跨单误操作。
 */
import { ref, type ComputedRef, type Ref } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { cancelProcessApi, checkManTaskApi, finishTaskApi, recallProcessApi } from '@/api/flow/inst'
import type { StaffItem } from '@/api/staff'
import { saveContractCachetNewApi, submitContractCachetNewApi } from '@/api/flow/contract-manage'
import { navigateBack as platformNavigateBack } from '@/core/platform/navigation'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { ContractSignAttachItem } from '../../types'
import { hasNonEmptyValue } from '../../utils/contractManagePure'
import {
  buildContractCachetNewPayload,
  validateContractCachetNewSubmit,
  type ContractCachetNewFormState
} from './contractCachetNewFormPure'

export interface ContractCachetNewActionDeps {
  form: ContractCachetNewFormState
  attachs: Ref<ContractSignAttachItem[]>
  settingEnableStatus: Ref<boolean>
  opinion: Ref<string>
  isFormEdit: ComputedRef<boolean>
  defaultWfTitle: ComputedRef<string>
  showProjectModal: Ref<boolean>
  showMaterialDialog: Ref<boolean>
  getTaskId: () => string
}

interface FlowStaffCheckedActionOptions {
  taskId?: number | string | null
  wfId?: number | string | null
  validate?: () => boolean
  execute: (staffId?: number | string) => Promise<boolean>
}

export function useContractCachetNewActions(deps: ContractCachetNewActionDeps) {
  const {
    form,
    attachs,
    settingEnableStatus,
    opinion,
    isFormEdit,
    defaultWfTitle,
    showProjectModal,
    showMaterialDialog,
    getTaskId
  } = deps

  const router: Router | undefined = useRouter()
  const formSessionKey = ref(0)
  let pendingActionSession: number | null = null
  let staffCheckSeq = 0
  let pendingStaffSession: number | null = null
  let pendingStaffHandler: ((staffId: number | string) => Promise<boolean>) | null = null

  async function safeNavigateBack(sessionAtAction: number): Promise<void> {
    if (sessionAtAction !== formSessionKey.value || !router) return
    await platformNavigateBack(router, '/flow/waitdeal')
  }

  const actionController = useFlowActionController({
    onNavigateBack: () => {
      if (pendingActionSession === formSessionKey.value && router) {
        void platformNavigateBack(router, '/flow/waitdeal')
      }
    }
  })

  function resetActionSession(): void {
    formSessionKey.value += 1
    staffCheckSeq += 1
    pendingActionSession = null
    pendingStaffSession = null
    pendingStaffHandler = null
    actionController.submitting.value = false
    actionController.handleStaffCancelled()
    actionController.backDirectVisible.value = false
    actionController.relaProcVisible.value = false
    showProjectModal.value = false
    showMaterialDialog.value = false
    if (typeof ElMessageBox.close === 'function') {
      ElMessageBox.close()
    }
  }

  function syncTitleAndBuildPayload(nextStaffId?: number | string | null) {
    if (nextStaffId !== undefined && nextStaffId !== null) form.nextStaffId = nextStaffId
    if (isFormEdit.value) form.wfTitle = defaultWfTitle.value
    return buildContractCachetNewPayload(form, attachs.value, settingEnableStatus.value)
  }

  function validateBeforeSubmit(): boolean {
    if (isFormEdit.value) form.wfTitle = defaultWfTitle.value
    const res = validateContractCachetNewSubmit(form, attachs.value, settingEnableStatus.value)
    if (!res.valid) {
      ElMessage.warning(res.message || '信息有误，请检查。')
      return false
    }
    return true
  }

  function validateOpinionBeforeFinish(note: string): boolean {
    const trimmedNote = (note || '').trim()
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
  }

  async function runFlowActionWithStaffCheck(
    options: FlowStaffCheckedActionOptions
  ): Promise<boolean> {
    if (options.validate && !options.validate()) {
      return false
    }

    const sessionAtAction = formSessionKey.value
    const checkSeq = ++staffCheckSeq
    pendingActionSession = sessionAtAction
    actionController.submitting.value = true

    let needMan = false
    try {
      needMan = Boolean(
        await checkManTaskApi({
          taskId: options.taskId,
          wfId: options.wfId
        })
      )
    } catch {
      if (sessionAtAction === formSessionKey.value && checkSeq === staffCheckSeq) {
        actionController.submitting.value = false
      }
      return false
    }

    if (sessionAtAction !== formSessionKey.value || checkSeq !== staffCheckSeq) {
      return false
    }

    const runCheckedExecute = async (staffId?: number | string): Promise<boolean> => {
      if (sessionAtAction !== formSessionKey.value) return false
      actionController.submitting.value = true
      try {
        const executed = await options.execute(staffId)
        if (!executed || sessionAtAction !== formSessionKey.value) return false
        ElMessage.success('提交成功！')
        await safeNavigateBack(sessionAtAction)
        return true
      } catch {
        // 异常由全局 http 拦截器处理
        return false
      } finally {
        if (sessionAtAction === formSessionKey.value) {
          actionController.submitting.value = false
        }
      }
    }

    if (needMan) {
      actionController.submitting.value = false
      pendingStaffSession = sessionAtAction
      pendingStaffHandler = (staffId: number | string) => runCheckedExecute(staffId)
      actionController.selDealManVisible.value = true
      return true
    }

    return runCheckedExecute()
  }

  async function handleSave(): Promise<boolean> {
    const sessionAtAction = formSessionKey.value
    pendingActionSession = sessionAtAction
    actionController.submitting.value = true
    try {
      const newInstId = await saveContractCachetNewApi(syncTitleAndBuildPayload())
      if (sessionAtAction !== formSessionKey.value) return false
      if (hasNonEmptyValue(newInstId)) form.wfInstId = String(newInstId)
      ElMessage.success('保存成功！')
      return true
    } catch {
      return false
    } finally {
      if (sessionAtAction === formSessionKey.value) {
        actionController.submitting.value = false
      }
    }
  }

  const handleSubmit = () =>
    runFlowActionWithStaffCheck({
      taskId: getTaskId(),
      wfId: form.wfId,
      validate: validateBeforeSubmit,
      execute: async (staffId) => {
        // 二次同步校验：拦截等待 checkManTaskApi 或选人确认期间清空/改坏必填项绕过校验
        if (!validateBeforeSubmit()) return false
        await submitContractCachetNewApi(syncTitleAndBuildPayload(staffId))
        return true
      }
    })

  const handleFinishProc = () => {
    const taskId = getTaskId()
    const trimmedNote = (opinion.value || '').trim()
    return runFlowActionWithStaffCheck({
      taskId,
      wfId: form.wfId,
      validate: () => validateOpinionBeforeFinish(opinion.value),
      execute: async (staffId) => {
        await finishTaskApi({
          taskId,
          note: trimmedNote,
          ...(staffId !== undefined && staffId !== null ? { nextStaffId: staffId } : {})
        })
        return true
      }
    })
  }

  const handleAcknowledge = () => {
    const taskId = getTaskId()
    opinion.value = '知晓'
    return runFlowActionWithStaffCheck({
      taskId,
      wfId: form.wfId,
      execute: async (staffId) => {
        await finishTaskApi({
          taskId,
          note: '知晓',
          ...(staffId !== undefined && staffId !== null ? { nextStaffId: staffId } : {})
        })
        return true
      }
    })
  }

  function handleConfirmDealMan(staff: StaffItem, boundSession: number): void {
    if (boundSession !== formSessionKey.value || pendingStaffSession !== formSessionKey.value) {
      return
    }
    actionController.selDealManVisible.value = false
    const handler = pendingStaffHandler
    pendingStaffSession = null
    pendingStaffHandler = null
    if (staff && staff.staffId !== undefined && staff.staffId !== null && handler) {
      void handler(staff.staffId)
    }
  }

  function handleCancelDealMan(boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
    actionController.selDealManVisible.value = false
    pendingStaffSession = null
    pendingStaffHandler = null
  }

  function handleSelDealManVisibleChange(val: boolean, boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
    actionController.selDealManVisible.value = val
    if (!val) {
      pendingStaffSession = null
      pendingStaffHandler = null
    }
  }

  function handleBackDialogVisibleChange(val: boolean, boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
    actionController.backDirectVisible.value = val
  }

  function handleRelaProcDialogVisibleChange(val: boolean, boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
    actionController.relaProcVisible.value = val
  }

  const handleBackDirect = () => {
    pendingActionSession = formSessionKey.value
    actionController.openBackDirect()
  }

  function handleBackDirectSuccess(boundSession: number): void {
    if (boundSession !== formSessionKey.value) return
    actionController.backDirectVisible.value = false
    ElMessage.success('回退成功！')
    void safeNavigateBack(boundSession)
  }

  async function handleRecall(): Promise<boolean> {
    const sessionAtAction = formSessionKey.value
    pendingActionSession = sessionAtAction
    const taskId = getTaskId()
    try {
      await ElMessageBox.confirm('您确定要撤回流程吗?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return false
    }

    if (sessionAtAction !== formSessionKey.value) return false

    actionController.submitting.value = true
    try {
      await recallProcessApi({ taskId })
      if (sessionAtAction !== formSessionKey.value) return false
      ElMessage.success('撤回成功！')
      await safeNavigateBack(sessionAtAction)
      return true
    } catch {
      return false
    } finally {
      if (sessionAtAction === formSessionKey.value) {
        actionController.submitting.value = false
      }
    }
  }

  async function handleCancel(): Promise<boolean> {
    const sessionAtAction = formSessionKey.value
    pendingActionSession = sessionAtAction
    const payload = {
      wfInstId: form.wfInstId,
      note: opinion.value,
      taskId: getTaskId()
    }
    try {
      await ElMessageBox.confirm('撤销后，流程将全部结束，确认提交?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return false
    }

    if (sessionAtAction !== formSessionKey.value) return false

    actionController.submitting.value = true
    try {
      await cancelProcessApi(payload)
      if (sessionAtAction !== formSessionKey.value) return false
      ElMessage.success('取消成功！')
      await safeNavigateBack(sessionAtAction)
      return true
    } catch {
      return false
    } finally {
      if (sessionAtAction === formSessionKey.value) {
        actionController.submitting.value = false
      }
    }
  }

  const handlePrint = () => actionController.printProcess()

  return {
    actionController,
    formSessionKey,
    resetActionSession,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleAcknowledge,
    handleConfirmDealMan,
    handleCancelDealMan,
    handleSelDealManVisibleChange,
    handleBackDialogVisibleChange,
    handleRelaProcDialogVisibleChange,
    handleBackDirect,
    handleBackDirectSuccess,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
