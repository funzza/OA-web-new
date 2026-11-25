/**
 * 加班申请表单状态与流程动作编排
 * 落实决策：LI-059（isInitializing 守卫替代无守卫 watch）、D15
 * 契约保留：保存不执行字段校验（LI-CAND-2）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getOvertimeInfoApi,
  saveOvertimeApi,
  submitOvertimeApi,
  type OvertimeSaveSubmitPayload
} from '@/api/flow/hr-attendance'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem } from '@/flow/types'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { assignDefinedKeys, formatDateStr } from './useAttendanceFlowShared'
import { buildWorkOvertimeProgress, resolveAttendanceSaveHint } from './attendanceProgress'
import {
  buildOvertimeDefaultWfTitle,
  buildOvertimeSaveSubmitPayload,
  calcOvertimeWorkHours,
  deriveIsHolidayName,
  formatOvertimeTimeDisplay,
  resolveOvertimeTimeChange,
  toOvertimeDateObject,
  validateOvertimeFormFields,
  type OvertimeTimeChangeResult,
  type OvertimeValidateResult,
  type WorkOvertimeFormData
} from './workOvertimePure'

export type { OvertimeTimeChangeResult, OvertimeValidateResult, WorkOvertimeFormData }
export {
  buildOvertimeDefaultWfTitle,
  buildOvertimeSaveSubmitPayload,
  calcOvertimeWorkHours,
  deriveIsHolidayName,
  formatOvertimeTimeDisplay,
  resolveOvertimeTimeChange,
  validateOvertimeFormFields
}

/** 加班申请表单 composable */
export function useWorkOvertimeForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const isInitializing = ref(true)
  const switchType = ref(1)
  const opinion = ref('')

  const form = reactive<WorkOvertimeFormData>({
    wfTitle: '',
    importance: '1',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    isHoliday: '0',
    isHolidayName: '',
    beginTime: '',
    endTime: '',
    workHours: '',
    workReason: '',
    wfInstId: (route.query.wfInstId as string) || null,
    wfId: (route.query.wfId as string) || null,
    nextStaffId: null
  })

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)

  const flowActions = computed(() =>
    resolveFlowActions(flowState.value, { hasProjectRela: false, canPrint: true })
  )

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  const defaultWfTitle = computed(() =>
    buildOvertimeDefaultWfTitle(form.applyManName, form.workReason)
  )

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题由系统自动生成' },
    {
      id: 'section-overtime',
      number: '02',
      title: '加班申请信息',
      subtitle: '加班起止时间、时长与事由'
    }
  ]

  const progress = computed(() => buildWorkOvertimeProgress(form))
  const sectionStatus = computed(() => progress.value.sectionStatus)
  const overtimePendingCount = computed(() => progress.value.pendingCount)
  const saveHint = computed(() =>
    resolveAttendanceSaveHint(flowState.value, progress.value.missingLabels)
  )

  // 是否法定假日加班展示名派生（旧 :384-386，编辑与只读态均保持同步）
  watch(
    () => form.isHoliday,
    (val) => {
      form.isHolidayName = deriveIsHolidayName(val)
    }
  )

  /** 应用起止时间联动结果（旧 watch :298-331） */
  function applyTimeChange(result: OvertimeTimeChangeResult) {
    if (result.message) ElMessage.warning(result.message)
    if (result.clearFields.includes('beginTime')) form.beginTime = ''
    if (result.clearFields.includes('endTime')) form.endTime = ''
    if (result.clearFields.includes('workHours')) form.workHours = ''
    if (result.workHours !== undefined) form.workHours = result.workHours
  }

  // 旧 watch :299-314：开始时间变化联动（LI-059：isInitializing 守卫替代旧无守卫 watch）
  watch(
    () => form.beginTime,
    (val) => {
      if (isInitializing.value) return
      applyTimeChange(
        resolveOvertimeTimeChange({
          changed: 'beginTime',
          beginTime: val,
          endTime: form.endTime,
          hasWfInstId: Boolean(form.wfInstId)
        })
      )
    }
  )

  // 旧 watch :315-330：结束时间变化联动
  watch(
    () => form.endTime,
    (val) => {
      if (isInitializing.value) return
      applyTimeChange(
        resolveOvertimeTimeChange({
          changed: 'endTime',
          beginTime: form.beginTime,
          endTime: val,
          hasWfInstId: Boolean(form.wfInstId)
        })
      )
    }
  )

  function resetFormState() {
    switchType.value = 1
    opinion.value = ''
    Object.assign(form, {
      wfTitle: '',
      importance: '1',
      applyMan: '',
      applyManName: '',
      applyDate: '',
      orgName: '',
      isHoliday: '0',
      isHolidayName: '',
      beginTime: '',
      endTime: '',
      workHours: '',
      workReason: '',
      wfInstId: (route.query.wfInstId as string) || null,
      wfId: (route.query.wfId as string) || null,
      nextStaffId: null
    })
  }

  /** 详情回填（旧 getDetail :367-404） */
  async function loadDetail(instId: string | number) {
    const detail = await getOvertimeInfoApi(instId)
    const wfBaseMsg = detail.wfBaseMsg
    const overtime = detail.overtime
    assignDefinedKeys(form, wfBaseMsg)
    assignDefinedKeys(form, overtime)
    if (form.isHoliday !== '' && form.isHoliday !== null && form.isHoliday !== undefined) {
      form.isHoliday = String(form.isHoliday)
    }
    // 旧 :384-386：展示名由 isHoliday 派生
    form.isHolidayName = deriveIsHolidayName(form.isHoliday)
    // 旧 :387-400：编辑态回填 Date 对象（日期时间选择器），只读态格式化为 yyyy-MM-dd hh:mm
    if (form.beginTime) {
      form.beginTime = isFormEdit.value
        ? toOvertimeDateObject(form.beginTime)
        : formatOvertimeTimeDisplay(form.beginTime)
    }
    if (form.endTime) {
      form.endTime = isFormEdit.value
        ? toOvertimeDateObject(form.endTime)
        : formatOvertimeTimeDisplay(form.endTime)
    }
    // 旧 :401：申请日期格式化为 yyyy-MM-dd
    form.applyDate = formatDateStr(form.applyDate)
  }

  async function initForm() {
    isInitializing.value = true
    resetFormState()
    try {
      const instId = route.query.wfInstId
      if (instId && Number(instId) > 0) {
        form.wfInstId = instId as string
        await loadDetail(instId as string)
      } else {
        // 旧 :352-360：新建态取当前用户与当天
        const user = authStore.userInfo
        form.applyMan = user?.userId ?? ''
        form.applyManName = user?.userName ?? ''
        form.orgName = user?.orgName ?? ''
        form.applyDate = formatDateStr(new Date())
        form.wfId = (route.query.wfId as string) || null
        form.importance = '1'
        // 旧 :359 曾赋值 form.wfTitle（展示与提交均用 defWfTitle，属死代码，不迁移）
        form.isHolidayName = deriveIsHolidayName(form.isHoliday)
      }
    } finally {
      isInitializing.value = false
    }
  }

  function buildPayload(nextStaffId?: string | number | null): OvertimeSaveSubmitPayload {
    return buildOvertimeSaveSubmitPayload({
      form,
      defaultWfTitle: defaultWfTitle.value,
      nextStaffId
    })
  }

  /** 提交前置字段校验（旧 onSubmit :476-484；保存不校验，旧 :455-464 校验被注释） */
  function checkFormFields(): boolean {
    const res = validateOvertimeFormFields(form)
    if (!res.valid) {
      ElMessage.warning(res.message || '信息有误，请检查。')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 :455-464：保存的字段校验整段被注释，原样保留（LI-CAND-2）
      onSave: async () => {
        const newInstId = await saveOvertimeApi(buildPayload())
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkFormFields,
      onSubmit: async (staffId) => {
        await submitOvertimeApi(buildPayload(staffId))
      }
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

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.taskId,
      route.query.procInstId,
      route.query.tacheCode,
      route.query.isH
    ],
    () => {
      initForm()
    }
  )

  onMounted(() => {
    initForm()
  })

  return {
    form,
    opinion,
    switchType,
    defaultWfTitle,
    sections,
    sectionStatus,
    overtimePendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    initForm,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
