/**
 * 考勤异常申诉表单状态与流程动作编排
 * 落实决策：LI-059（确定性初始化，不引入轮询锁）、D15
 * 说明：本表单无字段联动 watch，初始化在 onMounted 内一次性顺序完成，无需 isInitializing 守卫。
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getAttenInfoApi,
  saveAttenApi,
  submitAttenApi,
  type AttenSaveSubmitPayload
} from '@/api/flow/hr-attendance'
import { getThisYearFestivalsApi, getThisYearWeekendWorkDaysApi } from '@/api/flow/holiday'
import { printWithFallback } from '@/core/lodop'
import type { UploadedFileItem } from '@/api/file'
import type { FlowSectionItem } from '@/flow/types'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { assignDefinedKeys, buildClockTypeOptions, formatDateStr } from './useAttendanceFlowShared'
import { buildUnusualProgress, resolveAttendanceSaveHint } from './attendanceProgress'
import {
  buildAttenSaveSubmitPayload,
  buildUnusualDefaultWfTitle,
  checkUnusualApplyDeadline,
  deriveClockTypeName,
  formatClockDateDisplay,
  toUnusualDateObject,
  validateUnusualFormFields,
  type AttendanceUnusualFormData,
  type UnusualValidateResult
} from './attendanceUnusualPure'

export type { AttendanceUnusualFormData, UnusualValidateResult }
export {
  buildAttenSaveSubmitPayload,
  buildUnusualDefaultWfTitle,
  checkUnusualApplyDeadline,
  deriveClockTypeName,
  formatClockDateDisplay,
  validateUnusualFormFields
}

/** 考勤异常申诉表单 composable */
export function useAttendanceUnusualForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const holidays = ref<string[]>([])
  const workDays = ref<string[]>([])
  const clockTypeOptions = buildClockTypeOptions()

  const form = reactive<AttendanceUnusualFormData>({
    wfTitle: '',
    importance: '1',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    clockDate: '',
    clockType: '',
    clockTypeName: '',
    clockReason: '',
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
    buildUnusualDefaultWfTitle(form.applyManName, form.clockReason)
  )

  // 未打卡类别展示名派生（旧 :207-209 由详情回填赋值；前端按同一规则派生以保持编辑态同步）
  watch(
    () => form.clockType,
    (val) => {
      form.clockTypeName = deriveClockTypeName(val)
    }
  )

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题由系统自动生成' },
    {
      id: 'section-unusual',
      number: '02',
      title: '考勤异常信息',
      subtitle: '未打卡日期、类别与原因'
    },
    {
      id: 'section-attach',
      number: '03',
      title: '附件区域',
      subtitle: '工作时间、地点监控图片上传'
    }
  ]

  const progress = computed(() => buildUnusualProgress(form, attachs.value.length))
  const sectionStatus = computed(() => progress.value.sectionStatus)
  const unusualPendingCount = computed(() => progress.value.pendingCount)
  const saveHint = computed(() =>
    resolveAttendanceSaveHint(flowState.value, progress.value.missingLabels)
  )

  function resetFormState() {
    switchType.value = 1
    opinion.value = ''
    attachs.value = []
    Object.assign(form, {
      wfTitle: '',
      importance: '1',
      applyMan: '',
      applyManName: '',
      applyDate: '',
      orgName: '',
      clockDate: '',
      clockType: '',
      clockTypeName: '',
      clockReason: '',
      wfInstId: (route.query.wfInstId as string) || null,
      wfId: (route.query.wfId as string) || null,
      nextStaffId: null
    })
  }

  /** 详情回填（旧 getUnusual :372-406） */
  async function loadDetail(instId: string | number) {
    const detail = await getAttenInfoApi(instId)
    const wfBaseMsg = detail.wfBaseMsg
    const attenAllege = detail.attenAllege
    attachs.value = detail.attachs || []
    assignDefinedKeys(form, wfBaseMsg)
    assignDefinedKeys(form, attenAllege)
    if (form.clockType !== '' && form.clockType !== null && form.clockType !== undefined) {
      form.clockType = String(form.clockType)
    }
    // 旧 :396：申请日期格式化为 yyyy-MM-dd
    form.applyDate = formatDateStr(form.applyDate)
    // 旧 :397-403：编辑态回填 Date 对象（日期选择器），只读态格式化为字符串
    if (form.clockDate) {
      form.clockDate = isFormEdit.value
        ? toUnusualDateObject(form.clockDate)
        : formatDateStr(form.clockDate)
    }
    // 未打卡类别展示名：详情回填后与后端派生规则保持一致
    form.clockTypeName = deriveClockTypeName(form.clockType)
  }

  async function initForm() {
    resetFormState()
    // 旧 :317-318：并行拉取本年法定节假日与周末补班日（供时限校验计数）
    const [festRes, workRes] = await Promise.all([
      getThisYearFestivalsApi().catch(() => []),
      getThisYearWeekendWorkDaysApi().catch(() => [])
    ])
    holidays.value = (festRes || []).map((item) => item.date)
    workDays.value = (workRes || []).map((item) => item.date)

    const instId = route.query.wfInstId
    if (instId && Number(instId) > 0) {
      form.wfInstId = instId as string
      await loadDetail(instId as string)
    } else {
      // 旧 :326-331：新建态取当前用户与当天
      const user = authStore.userInfo
      form.applyMan = user?.userId ?? ''
      form.applyManName = user?.userName ?? ''
      form.orgName = user?.orgName ?? ''
      form.applyDate = formatDateStr(new Date())
      form.wfId = (route.query.wfId as string) || null
      form.importance = '1'
      form.clockTypeName = deriveClockTypeName(form.clockType)
    }
  }

  function buildPayload(nextStaffId?: string | number | null): AttenSaveSubmitPayload {
    return buildAttenSaveSubmitPayload({
      form,
      attachs: attachs.value,
      defaultWfTitle: defaultWfTitle.value,
      nextStaffId
    })
  }

  /** 字段必填校验（旧 :519-527,546-554 的 validateForm） */
  function checkFormFields(): boolean {
    const res = validateUnusualFormFields(form)
    if (!res.valid) {
      ElMessage.warning(res.message || '信息有误，请检查。')
      return false
    }
    return true
  }

  /** 提交前置：时限校验 → 字段必填（旧 onSubmit :514-527，附件校验在 doSubmit 内） */
  function checkBeforeSubmit(): boolean {
    const deadline = checkUnusualApplyDeadline({
      applyDate: form.applyDate,
      clockDate: form.clockDate,
      holidays: holidays.value,
      workDays: workDays.value
    })
    if (!deadline.valid) {
      ElMessage.warning(deadline.message || '已过考勤异常申请时限！')
      return false
    }
    return checkFormFields()
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 :545-554：保存仅做字段校验，不执行 checkDate 与附件必填校验
      validate: checkFormFields,
      onSave: async () => {
        const newInstId = await saveAttenApi(buildPayload())
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkBeforeSubmit,
      onSubmit: async (staffId) => {
        // 旧 :496-502：附件必填校验位于 doSubmit（选人判定之后），原样保留执行次序；
        // 校验不通过时抛出以中断框架的“提交成功”提示与页面跳转
        if (attachs.value.length <= 0) {
          ElMessage.error('请上传相应工作时间、地点监控图片')
          throw new Error('atten-attach-required')
        }
        await submitAttenApi(buildPayload(staffId))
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
    attachs,
    opinion,
    switchType,
    clockTypeOptions,
    defaultWfTitle,
    sections,
    sectionStatus,
    unusualPendingCount,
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
