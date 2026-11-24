/**
 * 流程审批动作统一调度控制器
 * 对照旧前端：HolidayApply.vue:1280-1311, 1332-1431
 * 编排保存、发起提交选人、审批调度、回退、撤回、撤销与打印
 */

import { ref } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { checkManTaskApi, finishTaskApi, cancelProcessApi, recallProcessApi } from '@/api/flow/inst'
import type { StaffItem } from '@/api/staff'
import { printWithFallback } from '@/core/lodop'
import { navigateBack as platformNavigateBack } from '@/core/platform/navigation'

export interface FlowActionControllerOptions {
  opinionInputId?: string
  onNavigateBack?: () => void
}

export interface SaveActionOptions {
  validate?: () => Promise<boolean> | boolean
  onSave: () => Promise<unknown> | unknown
  successMessage?: string
}

export interface SubmitActionOptions {
  taskId?: number | string | null
  wfId?: number | string | null
  validate?: () => Promise<boolean> | boolean
  onSubmit: (nextStaffId?: number | string | null) => Promise<unknown> | unknown
}

export interface CancelProcessParams {
  wfInstId: number | string
  note?: string
  taskId?: number | string | null
}

export interface FinishProcActionOptions {
  taskId: number | string
  wfId?: number | string | null
  note: string
  onFinish?: (nextStaffId?: number | string | null) => Promise<unknown> | unknown
}

export function useFlowActionController(options?: FlowActionControllerOptions) {
  const opinionInputId = options?.opinionInputId ?? 'flow-opinion-input'
  // 平台安全回退（T-0082 收口）：无注入上下文（隔离单测直调）时 router 为 undefined，
  // 默认实现降级为静默不导航；有栈内历史则 back，否则回退至待办列表
  const router: Router | undefined = useRouter()
  const navigateBack =
    options?.onNavigateBack ??
    (async () => {
      if (router) {
        await platformNavigateBack(router, '/flow/waitdeal')
      }
    })

  // 弹窗可见性状态
  const backDirectVisible = ref(false)
  const selDealManVisible = ref(false)
  const relaProcVisible = ref(false)
  const submitting = ref(false)

  // 待触发的选人回调
  let pendingStaffCallback: ((staffId: number | string) => void) | null = null

  /**
   * 触发选人弹窗
   */
  function openSelDealMan(callback: (staffId: number | string) => void) {
    pendingStaffCallback = callback
    selDealManVisible.value = true
  }

  /**
   * 选人弹窗确认回调
   */
  function handleStaffConfirmed(staff: StaffItem) {
    selDealManVisible.value = false
    if (staff && staff.staffId !== undefined && staff.staffId !== null) {
      const cb = pendingStaffCallback
      pendingStaffCallback = null
      cb?.(staff.staffId)
    }
  }

  /**
   * 选人弹窗取消回调
   */
  function handleStaffCancelled() {
    selDealManVisible.value = false
    pendingStaffCallback = null
  }

  /**
   * 保存流程（管理 submitting 状态、执行保存并反馈，保存后留在当前页）
   * 对照旧前端：HolidayApply.vue:1155-1166
   */
  async function saveProcess(
    actionOptions: SaveActionOptions | (() => Promise<unknown> | unknown)
  ): Promise<boolean> {
    const opts: SaveActionOptions =
      typeof actionOptions === 'function' ? { onSave: actionOptions } : actionOptions

    if (opts.validate) {
      const valid = await opts.validate()
      if (!valid) {
        return false
      }
    }

    submitting.value = true
    try {
      await opts.onSave()
      ElMessage.success(opts.successMessage ?? '保存成功！')
      return true
    } catch {
      return false
    } finally {
      submitting.value = false
    }
  }

  /**
   * 发起提交流程（校验 -> 检查选人 -> 提交）
   */
  async function submitProcess(actionOptions: SubmitActionOptions): Promise<boolean> {
    if (actionOptions.validate) {
      const valid = await actionOptions.validate()
      if (!valid) {
        return false
      }
    }

    submitting.value = true
    try {
      const needMan = await checkManTaskApi({
        taskId: actionOptions.taskId,
        wfId: actionOptions.wfId
      })

      if (needMan) {
        submitting.value = false
        openSelDealMan(async (staffId) => {
          submitting.value = true
          try {
            await actionOptions.onSubmit(staffId)
            ElMessage.success('提交成功！')
            navigateBack()
          } catch {
            // 异常由全局 http 拦截器处理
          } finally {
            submitting.value = false
          }
        })
        return true
      }

      await actionOptions.onSubmit()
      ElMessage.success('提交成功！')
      navigateBack()
      return true
    } catch {
      return false
    } finally {
      submitting.value = false
    }
  }

  /**
   * 流程审批/调度流转（意见必填校验 -> 检查选人 -> finishTask）
   */
  async function finishProcess(actionOptions: FinishProcActionOptions): Promise<boolean> {
    const trimmedNote = (actionOptions.note || '').trim()
    if (!trimmedNote) {
      ElMessage.warning('请填写您的审批意见或建议')
      if (typeof document !== 'undefined') {
        const el = document.getElementById(opinionInputId)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
          el.focus()
        }
      }
      return false
    }

    submitting.value = true
    try {
      const needMan = await checkManTaskApi({
        taskId: actionOptions.taskId,
        wfId: actionOptions.wfId
      })

      if (needMan) {
        submitting.value = false
        openSelDealMan(async (staffId) => {
          submitting.value = true
          try {
            if (actionOptions.onFinish) {
              await actionOptions.onFinish(staffId)
            } else {
              await finishTaskApi({
                taskId: actionOptions.taskId,
                note: trimmedNote,
                nextStaffId: staffId
              })
            }
            ElMessage.success('提交成功！')
            navigateBack()
          } catch {
            // 异常由全局 http 拦截器处理
          } finally {
            submitting.value = false
          }
        })
        return true
      }

      if (actionOptions.onFinish) {
        await actionOptions.onFinish()
      } else {
        await finishTaskApi({
          taskId: actionOptions.taskId,
          note: trimmedNote
        })
      }
      ElMessage.success('提交成功！')
      navigateBack()
      return true
    } catch {
      return false
    } finally {
      submitting.value = false
    }
  }

  /**
   * 撤销流程
   * 对照旧前端：HolidayApply.vue:307-312, 1334-1337
   * 接口透传：POST /process/inst/cancelProcess（包含 wfInstId, note, taskId）
   */
  async function cancelProcess(
    wfInstIdOrParams: number | string | CancelProcessParams,
    note?: string,
    taskId?: number | string | null
  ): Promise<boolean> {
    const payload =
      typeof wfInstIdOrParams === 'object'
        ? {
            wfInstId: wfInstIdOrParams.wfInstId,
            note: wfInstIdOrParams.note,
            taskId: wfInstIdOrParams.taskId ?? undefined
          }
        : {
            wfInstId: wfInstIdOrParams,
            note,
            taskId: taskId ?? undefined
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

    submitting.value = true
    try {
      await cancelProcessApi(payload)
      ElMessage.success('取消成功！')
      navigateBack()
      return true
    } catch {
      return false
    } finally {
      submitting.value = false
    }
  }

  /**
   * 发起人撤回流程
   */
  async function recallProcess(taskId: number | string): Promise<boolean> {
    try {
      await ElMessageBox.confirm('您确定要撤回流程吗?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return false
    }

    submitting.value = true
    try {
      await recallProcessApi({ taskId })
      ElMessage.success('撤回成功！')
      navigateBack()
      return true
    } catch {
      return false
    } finally {
      submitting.value = false
    }
  }

  /**
   * 打开回退弹窗
   */
  function openBackDirect() {
    backDirectVisible.value = true
  }

  /**
   * 回退成功回调
   */
  function handleBackDirectSuccess() {
    backDirectVisible.value = false
    ElMessage.success('回退成功！')
    navigateBack()
  }

  /**
   * 打开关联流程弹窗
   */
  function openRelaProc() {
    relaProcVisible.value = true
  }

  /**
   * 触发打印操作
   */
  async function printProcess(options?: { beforePrint?: () => void; afterPrint?: () => void }) {
    return printWithFallback({
      beforePrint: options?.beforePrint,
      afterPrint: options?.afterPrint
    })
  }

  return {
    submitting,
    backDirectVisible,
    selDealManVisible,
    relaProcVisible,
    openSelDealMan,
    handleStaffConfirmed,
    handleStaffCancelled,
    saveProcess,
    save: saveProcess,
    submitProcess,
    submit: submitProcess,
    finishProcess,
    finishProc: finishProcess,
    cancelProcess,
    recallProcess,
    openBackDirect,
    handleBackDirectSuccess,
    openRelaProc,
    printProcess
  }
}
