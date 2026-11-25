/**
 * 【外出/出差】提前返岗表单状态与流程动作编排
 * 落实 LI-059（isInitializing 守卫替代轮询锁）、D15（useFlowState 6 状态多态）、D18（单文件 ≤ 400 行，校验/载荷抽纯函数）。
 * 冬令时作息口径见共享层 WINTER_WORK_TIME_POINTS（08:30-12:00 / 13:00-17:00）。
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getReturnToWorkEarlyInfoApi,
  saveReturnToWorkEarlyApi,
  submitReturnToWorkEarlyApi,
  getRelevanceFlowByOutApi,
  getRelevanceFlowByTripApi,
  type ReturnToWorkEarlyDetailResponse,
  type ReturnEarlyRelevanceFlowItem
} from '@/api/flow/hr-attendance'
import { getThisYearFestivalsApi, getThisYearWeekendWorkDaysApi } from '@/api/flow/holiday'
import type { UploadedFileItem } from '@/api/file'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import { assignDefinedKeys, formatDateStr, formatDateToHHmm, toMs } from './useAttendanceFlowShared'
import {
  createDefaultReturnEarlyForm,
  type ReturnEarlyCheckInput,
  type ReturnToWorkEarlyFormData
} from '../types'
import {
  RETURN_EARLY_FLOW_TYPE_OPTIONS,
  buildReturnEarlyPayload,
  buildReturnEarlyWfTitle,
  checkReturnEarlyDate,
  checkReturnEarlyHour,
  pickFlowInstId,
  toFlowDate,
  validateReturnEarlyForm
} from './returnToWorkEarlyPure'

export type { ReturnEarlyCheckInput, ReturnToWorkEarlyFormData }
export {
  RETURN_EARLY_FLOW_TYPE_OPTIONS,
  buildReturnEarlyPayload,
  buildReturnEarlyWfTitle,
  checkReturnEarlyDate,
  checkReturnEarlyHour,
  validateReturnEarlyForm
}

export function useReturnToWorkEarlyForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const isInitializing = ref(true)
  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const canOperateOutFlowList = ref<ReturnEarlyRelevanceFlowItem[]>([])
  const canOperateTripFlowList = ref<ReturnEarlyRelevanceFlowItem[]>([])
  const selectOperateFlowList = ref<ReturnEarlyRelevanceFlowItem[]>([])
  /** 选中关联流程的原流程起止时间（旧 relevanceFlowChange:806-815） */
  const selectedFlowBegin = ref<Date | null>(null)
  const selectedFlowEnd = ref<Date | null>(null)
  const holidays = ref<string[]>([])
  const workDays = ref<string[]>([])

  const form = reactive<ReturnToWorkEarlyFormData>(
    createDefaultReturnEarlyForm(
      (route.query.wfInstId as string) || null,
      (route.query.wfId as string) || null
    )
  )

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))
  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  /** 关联流程类别切换（旧 relevanceFlowTypeChange:786-804） */
  function handleRelevanceFlowTypeChange(val: number | null) {
    if (isInitializing.value || !isFormEdit.value || val === null) return
    const list = val === 0 ? canOperateOutFlowList.value : canOperateTripFlowList.value
    // 旧 :789/795 两条提示文案（出差条为“处理流程”，疑笔误，原样保留）
    const emptyTip = val === 0 ? '当前没有可处理的外出流程' : '当前没有可处理的处理流程'
    if (list.length === 0) ElMessage.warning(emptyTip)
    else selectOperateFlowList.value = list
    // 旧 :800-803 切换即清空关联流程/日期/时刻/实际时间
    form.relevanceFlow = null
    form.returnToWorkEarlyDate = null
    form.returnToWorkEarlyHour = ''
    form.actualTimeOnOutOrTrip = null
  }

  /** 选中关联流程（旧 relevanceFlowChange:806-815） */
  function handleRelevanceFlowChange(item: ReturnEarlyRelevanceFlowItem | null) {
    if (isInitializing.value || !isFormEdit.value || !item) return
    selectedFlowBegin.value = toFlowDate(item.beginDate)
    selectedFlowEnd.value = toFlowDate(item.endDate)
    form.relevanceFlow = item
    form.returnToWorkEarlyDate = null
    form.returnToWorkEarlyHour = ''
    form.actualTimeOnOutOrTrip = null
  }

  /** 日期/时刻校验共用上下文 */
  function checkContext() {
    return {
      flowBegin: selectedFlowBegin.value,
      flowEnd: selectedFlowEnd.value,
      holidays: holidays.value,
      workDays: workDays.value
    }
  }

  /** 返岗日期变更（旧 watch :361-394） */
  function handleReturnDateChange(val: string | null) {
    if (isInitializing.value || !isFormEdit.value || !val) return
    // 旧 :364-365 变更日期即清空时刻
    form.returnToWorkEarlyHour = ''
    const result = checkReturnEarlyDate({ date: val, ...checkContext() })
    result.messages.forEach((message) => ElMessage.warning(message))
    if (!result.valid) form.returnToWorkEarlyDate = null
  }

  /** 返岗时刻变更（旧 watch :396-417） */
  function handleReturnHourChange(val: string | null) {
    if (isInitializing.value || !isFormEdit.value || !val) return
    const context = checkContext()
    const result = checkReturnEarlyHour({ date: form.returnToWorkEarlyDate, hour: val, ...context })
    result.messages.forEach((message) => ElMessage.warning(message))
    if (!result.valid) {
      form.returnToWorkEarlyHour = ''
      return
    }
    form.actualTimeOnOutOrTrip = result.actualHours
  }

  function resetFormState() {
    switchType.value = 1
    opinion.value = ''
    attachs.value = []
    selectOperateFlowList.value = []
    selectedFlowBegin.value = null
    selectedFlowEnd.value = null
    Object.assign(
      form,
      createDefaultReturnEarlyForm(
        (route.query.wfInstId as string) || null,
        (route.query.wfId as string) || null
      )
    )
  }

  /** 详情回填（旧 getDetail:705-724） */
  function applyDetail(detail: ReturnToWorkEarlyDetailResponse) {
    const entity = detail.returnToWorkEarlyExtend || {}
    attachs.value = detail.attaches || []
    assignDefinedKeys(form, detail.wfBaseMsg)
    assignDefinedKeys(form, entity)
    // 后端无 return_to_work_early_hour 列（ReturnToWorkEarlyApply.java:59-61），
    // 返岗日期为日期+时刻合成值；编辑态拆分为 yyyy-MM-dd 与 HH:mm 适配新控件
    const rawDate = entity.returnToWorkEarlyDate
    if (rawDate !== undefined && rawDate !== null && rawDate !== '') {
      form.returnToWorkEarlyDate = formatDateStr(rawDate)
      if (!form.returnToWorkEarlyHour) {
        form.returnToWorkEarlyHour = formatDateToHHmm(new Date(toMs(rawDate) ?? 0))
      }
    }
    form.applyDate = formatDateStr(form.applyDate)
    form.relevanceFlowType =
      form.relevanceFlowType == null || form.relevanceFlowType === ''
        ? null
        : Number(form.relevanceFlowType)

    if (isFormEdit.value && (form.relevanceFlowType === 0 || form.relevanceFlowType === 1)) {
      const list =
        form.relevanceFlowType === 0 ? canOperateOutFlowList.value : canOperateTripFlowList.value
      selectOperateFlowList.value = list
      const targetId = pickFlowInstId(form.relevanceFlow)
      const matched = list.find((item) => String(item.wfInstId) === String(targetId))
      if (matched) {
        selectedFlowBegin.value = toFlowDate(matched.beginDate)
        selectedFlowEnd.value = toFlowDate(matched.endDate)
        form.relevanceFlow = matched
      }
    }
  }

  async function initForm() {
    isInitializing.value = true
    resetFormState()
    try {
      // 旧 init:434-460：节假日/补班日与两类关联流程并行拉取
      const [festivalRes, workRes, outRes, tripRes] = await Promise.all([
        getThisYearFestivalsApi().catch(() => []),
        getThisYearWeekendWorkDaysApi().catch(() => []),
        getRelevanceFlowByOutApi().catch(() => []),
        getRelevanceFlowByTripApi().catch(() => [])
      ])
      holidays.value = (festivalRes || []).map((item) => item.date)
      workDays.value = (workRes || []).map((item) => item.date)
      canOperateOutFlowList.value = outRes || []
      canOperateTripFlowList.value = tripRes || []

      const instId = route.query.wfInstId
      if (instId && Number(instId) > 0) {
        form.wfInstId = instId as string
        applyDetail(await getReturnToWorkEarlyInfoApi(instId as string))
      } else {
        const user = authStore.userInfo
        form.applyMan = user?.userId ?? ''
        form.applyManName = user?.userName || ''
        form.orgName = user?.orgName || ''
        form.applyOrg = user?.orgId ?? ''
        form.applyDate = formatDateStr(new Date())
      }
    } finally {
      isInitializing.value = false
    }
  }

  /** 保存不执行字段校验（复刻旧 onSave:694-703，LI-CAND-2），保存成功后写回 wfInstId */
  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveReturnToWorkEarlyApi(
          buildReturnEarlyPayload(form, attachs.value)
        )
        if (newInstId !== null && newInstId !== undefined && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  /** 提交前字段校验（旧 onSubmit:639-665） */
  function checkForm(): boolean {
    const result = validateReturnEarlyForm(form)
    if (!result.valid) {
      ElMessage.warning(result.message || '表单校验未通过')
      return false
    }
    return true
  }

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkForm,
      onSubmit: (staffId) =>
        submitReturnToWorkEarlyApi(buildReturnEarlyPayload(form, attachs.value, staffId))
    })

  const handleFinishProc = () =>
    actionController.finishProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      note: opinion.value
    })
  const handleBackDirect = () => actionController.openBackDirect()
  const handleRecall = () => actionController.recallProcess(route.query.taskId as string)
  const handleCancel = () =>
    actionController.cancelProcess({
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => printWithFallback()

  /** 非编辑态点击关联流程标题跳转（旧 showFlow:680-692） */
  function showOriginalFlow() {
    const wfInstId = pickFlowInstId(form.relevanceFlow)
    if (wfInstId === null || wfInstId === undefined || wfInstId === '') return
    const flowPath =
      form.relevanceFlowType === 0
        ? '/flow/outapply?wfInstId='
        : form.relevanceFlowType === 1
          ? '/flow/worktravel?wfInstId='
          : ''
    if (flowPath) router.push(`${flowPath}${wfInstId}`)
  }

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.taskId,
      route.query.procInstId,
      route.query.tacheCode,
      route.query.isH
    ],
    () => initForm()
  )

  onMounted(initForm)

  return {
    form,
    attachs,
    opinion,
    switchType,
    selectOperateFlowList,
    flowState,
    flowActions,
    actionController,
    initForm,
    handleRelevanceFlowTypeChange,
    handleRelevanceFlowChange,
    handleReturnDateChange,
    handleReturnHourChange,
    showOriginalFlow,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
