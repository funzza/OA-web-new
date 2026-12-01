/**
 * 流程中心列表批量勾选、批量审批、催办与导出动作子状态
 */

import type { ComputedRef, Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportProcApi, finishTaskBatchApi, urgeTaskApi } from '@/api'
import type {
  FlowCenterQueryParams,
  FlowCenterType,
  FlowTaskItem,
  FlowTaskPageResult,
  FlowUrgeTaskModel
} from '../types'
import {
  buildBatchFinishPayload,
  isFlowArchived,
  resolveExportFromFlag
} from '../utils/flowCenterPure'

export interface UseFlowCenterActionsContext {
  currentType: Ref<FlowCenterType>
  param: FlowCenterQueryParams
  flowPage: Ref<FlowTaskPageResult>
  taskIds: Ref<Array<number | string>>
  wfInstIds: Ref<Array<number | string>>
  insturgeTaskParam: FlowUrgeTaskModel
  showUrgeDialog: Ref<boolean>
  loginUserId: ComputedRef<string | number>
  hasPermission: (code: string | string[]) => boolean
  getList: () => Promise<void>
}

export function useFlowCenterActions(ctx: UseFlowCenterActionsContext) {
  function checkedTaskChange(row: FlowTaskItem): void {
    const id = row.taskId
    if (id === undefined || id === null) return
    const index = ctx.taskIds.value.indexOf(id)
    if (index > -1) {
      ctx.taskIds.value.splice(index, 1)
    } else {
      ctx.taskIds.value.push(id)
    }
  }

  function isTaskChecked(taskId?: number | string): boolean {
    if (taskId === undefined || taskId === null) return false
    return ctx.taskIds.value.includes(taskId)
  }

  function toggleSelectAllTasks(checked: boolean): void {
    if (!checked) {
      ctx.taskIds.value = []
    } else {
      ctx.taskIds.value = (ctx.flowPage.value.list || [])
        .map((r) => r.taskId)
        .filter((id): id is number | string => id !== undefined && id !== null)
    }
  }

  function checkedUrgeChange(row: FlowTaskItem): void {
    if (!canUrgeRow(row)) return
    const wfInstId = row.wfInstId
    if (wfInstId === undefined || wfInstId === null) return
    const index = ctx.wfInstIds.value.indexOf(wfInstId)
    if (index > -1) {
      ctx.wfInstIds.value.splice(index, 1)
      const msgIndex = ctx.insturgeTaskParam.urgeMsgs.findIndex((m) => m.wfInstId === wfInstId)
      if (msgIndex > -1) {
        ctx.insturgeTaskParam.urgeMsgs.splice(msgIndex, 1)
      }
    } else {
      ctx.wfInstIds.value.push(wfInstId)
      ctx.insturgeTaskParam.urgeMsgs.push({
        ...row,
        toUserId: row.userId
      })
    }
  }

  function isUrgeChecked(wfInstId?: number | string): boolean {
    if (wfInstId === undefined || wfInstId === null) return false
    return ctx.wfInstIds.value.includes(wfInstId)
  }

  function toggleSelectAllUrge(checked: boolean): void {
    if (!checked) {
      ctx.wfInstIds.value = []
      ctx.insturgeTaskParam.urgeMsgs = []
      return
    }
    const eligibleRows = (ctx.flowPage.value.list || []).filter(
      (row) => canUrgeRow(row) && row.wfInstId !== undefined && row.wfInstId !== null
    )
    ctx.wfInstIds.value = eligibleRows.map((row) => row.wfInstId as number | string)
    ctx.insturgeTaskParam.urgeMsgs = eligibleRows.map((row) => ({
      ...row,
      toUserId: row.userId
    }))
  }

  function canUrgeRow(row: FlowTaskItem): boolean {
    if (ctx.currentType.value !== 4 && ctx.currentType.value !== 5) return false
    if (isFlowArchived(row.isH)) return false
    if (!row.userId) return false
    return String(row.userId) !== String(ctx.loginUserId.value)
  }

  function onBatchTask(batchType: number): void {
    if (ctx.taskIds.value.length === 0) return

    if (batchType === 1) {
      ElMessageBox.confirm(`您将【${ctx.taskIds.value.length}】条知晓，确认继续吗？`, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
        .then(async () => {
          const payload = buildBatchFinishPayload(ctx.taskIds.value, '知晓')
          await finishTaskBatchApi(payload)
          ElMessage.success('审批成功！')
          ctx.taskIds.value = []
          ctx.param.pageNo = 1
          await ctx.getList()
        })
        .catch(() => {})
    } else {
      ElMessageBox.prompt(`您将【${ctx.taskIds.value.length}】条流程，确认继续吗？`, '提示', {
        inputType: 'textarea',
        inputPlaceholder: '请输入您的审批意见',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
        .then(async (result) => {
          const note = result && 'value' in result ? result.value : ''
          const payload = buildBatchFinishPayload(ctx.taskIds.value, note ?? '')
          await finishTaskBatchApi(payload)
          ElMessage.success('审批成功！')
          ctx.taskIds.value = []
          ctx.param.pageNo = 1
          await ctx.getList()
        })
        .catch(() => {})
    }
  }

  function openUrgeDialog(): void {
    if (ctx.wfInstIds.value.length === 0) return
    ctx.showUrgeDialog.value = true
  }

  async function onFinishInsturgeTask(data?: {
    isSendSms: number
    content: string
  }): Promise<void> {
    if (data) {
      ctx.insturgeTaskParam.isSendSms = data.isSendSms
      ctx.insturgeTaskParam.content = data.content
    }
    try {
      await urgeTaskApi(ctx.insturgeTaskParam)
      // 修复 LI-064：彻底重置状态
      ctx.insturgeTaskParam.urgeMsgs = []
      ctx.insturgeTaskParam.isSendSms = 0
      ctx.insturgeTaskParam.content = ''
      ctx.wfInstIds.value = []
      ctx.param.pageNo = 1
      ctx.showUrgeDialog.value = false
      await ctx.getList()
      ElMessage.success('催办成功！')
    } catch {
      // 异常提示已由 http 拦截器统一处理
    }
  }

  async function onOutput(): Promise<void> {
    if (!ctx.hasPermission('process:inst:exportProc')) {
      ElMessage.error('没有权限，请联系管理员授权')
      return
    }
    const fromFlag = resolveExportFromFlag(ctx.currentType.value)
    await exportProcApi({
      fromFlag,
      beginDate: ctx.param.beginDate,
      endDate: ctx.param.endDate,
      wfCateId: ctx.param.wfCateId,
      wfId: ctx.param.wfId,
      createTimeType: ctx.param.createTimeType,
      isH: ctx.param.isH,
      wfTitle: ctx.param.wfTitle
    })
  }

  return {
    checkedTaskChange,
    isTaskChecked,
    toggleSelectAllTasks,
    checkedUrgeChange,
    isUrgeChecked,
    toggleSelectAllUrge,
    canUrgeRow,
    onBatchTask,
    openUrgeDialog,
    onFinishInsturgeTask,
    onOutput
  }
}
