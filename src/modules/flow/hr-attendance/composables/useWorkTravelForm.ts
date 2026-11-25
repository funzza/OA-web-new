/**
 * 出差申请流程表单状态与流程动作编排
 * 落实 LI-059（isInitializing 守卫替代轮询锁）。
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getTripInfoApi,
  saveTripApi,
  submitTripApi,
  type TripSaveSubmitPayload
} from '@/api/flow/hr-attendance'
import { getThisYearFestivalsApi, getThisYearWeekendWorkDaysApi } from '@/api/flow/holiday'
import { getDictValuesApi } from '@/api/sys/dict'
import type { StaffItem } from '@/api/staff'
import type { UploadedFileItem } from '@/api/file'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import {
  assignDefinedKeys,
  buildHourOptionsFullDay,
  calculateTravelTotalDays,
  formatDateStr,
  formatDateToHHmm
} from './useAttendanceFlowShared'
import { buildWorkTravelProgress, resolveAttendanceSaveHint } from './attendanceProgress'
import { createDefaultTravelForm, type WorkTravelFormData } from '../types'
import {
  buildTogetherIdString,
  buildTravelWfTitle,
  combineTravelDateAndHour,
  formatTravelDate,
  parseTravelDate,
  validateTravelEndDateChange,
  validateTravelEndHourChange,
  validateTravelForm
} from './workTravelPure'

export type { WorkTravelFormData }
export {
  buildTogetherIdString,
  buildTravelWfTitle,
  combineTravelDateAndHour,
  formatTravelDate,
  parseTravelDate,
  validateTravelEndDateChange,
  validateTravelEndHourChange,
  validateTravelForm
}

export function useWorkTravelForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const isInitializing = ref(true)
  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const vehicleOptions = ref<Array<{ label: string; value: string }>>([])
  const togethers = ref<StaffItem[]>([])
  const staffPickerVisible = ref(false)

  const form = reactive<WorkTravelFormData>(
    createDefaultTravelForm(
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

  const flowActions = computed(() =>
    resolveFlowActions(flowState.value, { hasProjectRela: false, canPrint: true })
  )

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  // 时刻下拉 00:00-23:30 全时段 48 项（旧 getClockTime:1141-1152）
  const hourOptions = buildHourOptionsFullDay()

  const defaultWfTitle = computed(() =>
    buildTravelWfTitle({
      applyManName: form.applyManName,
      tripReason: form.tripReason,
      togetherNames: togethers.value.map((item) => item.staffName || ''),
      totalDays: form.totalDays
    })
  )

  const sections = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题自动生成' },
    { id: 'section-travel', number: '02', title: '出差申请信息', subtitle: '目的地与起止时间' },
    { id: 'section-attach', number: '03', title: '附件区域', subtitle: '出差相关材料上传与查看' }
  ]

  const progress = computed(() =>
    buildWorkTravelProgress(form, attachs.value.length, isFormEdit.value)
  )
  const sectionStatus = computed(() => progress.value.sectionStatus)
  const travelPendingCount = computed(() => progress.value.pendingCount)
  const saveHint = computed(() =>
    resolveAttendanceSaveHint(flowState.value, progress.value.missingLabels)
  )

  /** 统一警告 + 联动字段清理（复刻旧 msg.toast 后置空字段） */
  function warn(msg: string, clear?: () => void) {
    ElMessage.warning(msg)
    clear?.()
  }

  /** 清空结束日期/时刻并归零遗留工时字段（旧 :527-530、:571-575、:605-608） */
  function resetEndFields() {
    form.endDate = form.endHour = ''
    form.totalHours = 0
  }

  /** 出差天数折算（旧 calculateWorkDays:1196-1230，仅编辑态 endHour 变化时触发） */
  function recalculateTotalDays() {
    if (!form.beginDate || !form.endDate || !form.beginHour || !form.endHour) return
    form.totalDays = calculateTravelTotalDays({
      beginDate: parseTravelDate(form.beginDate)!,
      endDate: parseTravelDate(form.endDate)!,
      beginHour: form.beginHour,
      endHour: form.endHour
    })
  }

  /* 以下四个 watch 严格复刻旧 :512-616；isInitializing 守卫替代 watchLock（LI-059） */
  watch(
    () => form.beginDate,
    (val) => {
      if (isInitializing.value || !isFormEdit.value || !val) return
      form.beginHour = ''
      resetEndFields()
    }
  )

  watch(
    () => form.beginHour,
    (val) => {
      if (isInitializing.value || !isFormEdit.value || !val) return
      // 旧 :519-524：无开始日期选了时刻 → 拦截并清空时刻
      if (!form.beginDate) return warn('请先选择出差开始日期！', () => (form.beginHour = ''))
      resetEndFields()
    }
  )

  watch(
    () => form.endDate,
    (val) => {
      if (isInitializing.value || !isFormEdit.value || !val) return
      form.endHour = ''
      form.totalHours = 0
      const err = validateTravelEndDateChange(form.beginDate, form.beginHour, val)
      if (err) warn(err, () => (form.endDate = ''))
    }
  )

  watch(
    () => form.endHour,
    (val) => {
      if (isInitializing.value || !isFormEdit.value) return
      const err = validateTravelEndHourChange(form.beginDate, form.beginHour, form.endDate, val)
      if (err) return warn(err, () => (form.endHour = ''))
      if (!val) return
      recalculateTotalDays()
    }
  )

  const openStaffPicker = () => (staffPickerVisible.value = true)
  const confirmTogether = (list: StaffItem | StaffItem[]) =>
    (togethers.value = Array.isArray(list) ? list : [list])
  const removeTogether = (index: number) => togethers.value.splice(index, 1)

  function resetFormState() {
    switchType.value = 1
    opinion.value = ''
    attachs.value = []
    togethers.value = []
    staffPickerVisible.value = false
    Object.assign(
      form,
      createDefaultTravelForm(
        (route.query.wfInstId as string) || null,
        (route.query.wfId as string) || null
      )
    )
  }

  /** 详情回填（旧 getWorkApply:722-813） */
  async function loadTripDetail(instId: string) {
    const detail = await getTripInfoApi(instId)
    attachs.value = detail.attachs || []
    togethers.value = (detail.togethers as StaffItem[]) || []
    const wf = detail.wfBaseMsg || {}
    form.wfTitle = wf.wfTitle != null ? String(wf.wfTitle) : ''
    form.importance = wf.importance != null && wf.importance !== '' ? String(wf.importance) : '1'
    form.wfId = wf.wfId != null ? (wf.wfId as string) : (route.query.wfId as string) || null
    form.nextStaffId = wf.nextStaffId != null ? (wf.nextStaffId as string) : null
    form.wfInstId = detail.wfInstId != null ? (detail.wfInstId as string) : instId
    // 旧 :738-742：业务实体扁平字段逐键覆盖到已定义的 form 键
    assignDefinedKeys(form, detail, ['wfBaseMsg', 'attachs', 'togethers'])
    if (isFormEdit.value) {
      // 编辑态：从 beginDate/endDate 拆出时刻，日期格式化为 yyyy-MM-dd
      form.beginHour = detail.beginDate ? formatDateToHHmm(parseTravelDate(detail.beginDate)!) : ''
      form.endHour = detail.endDate ? formatDateToHHmm(parseTravelDate(detail.endDate)!) : ''
      form.beginDate = formatTravelDate(detail.beginDate)
      form.endDate = formatTravelDate(detail.endDate)
    } else {
      // 只读态：格式化为 yyyy-MM-dd hh:mm
      form.beginDate = formatTravelDate(detail.beginDate, true)
      form.endDate = formatTravelDate(detail.endDate, true)
    }
  }

  async function initForm() {
    isInitializing.value = true
    resetFormState()
    try {
      // 单个数据源失败不影响表单初始化（旧 init:693-719 对节假日失败无容错，此处收敛）
      const [dictRes] = await Promise.all([
        getDictValuesApi('vehicle').catch(() => []),
        // 旧 init:901-917 固定拉取节假日/补班日：其消费方为已注释死代码（不迁移），
        // 请求本身按任务卡接口契约保留，返回数据本表单不再使用
        getThisYearFestivalsApi().catch(() => []),
        getThisYearWeekendWorkDaysApi().catch(() => [])
      ])
      vehicleOptions.value = (dictRes || []).map((item) => ({
        label: String(item.valueName ?? ''),
        value: String(item.keyValue ?? '')
      }))

      const instId = route.query.wfInstId
      if (instId && Number(instId) > 0) {
        await loadTripDetail(String(instId))
      } else {
        const u = authStore.userInfo
        form.applyMan = (u?.userId as string) || ''
        form.applyManName = u?.userName || ''
        form.orgName = u?.orgName || ''
        form.applyDate = formatDateStr(new Date())
        form.wfId = (route.query.wfId as string) || null
      }
    } finally {
      isInitializing.value = false
    }
  }

  /** 保存/提交载荷（旧 getUploadData:814-859，扁平字段 + wfBaseMsg + attachs） */
  function getSaveSubmitPayload(nextStaffId?: string | number | null): TripSaveSubmitPayload {
    return {
      dest: form.dest,
      vehicle: form.vehicle,
      vehicleName: form.vehicleName,
      // 出差：日期与时刻合成为毫秒时间戳
      beginDate: combineTravelDateAndHour(form.beginDate, form.beginHour),
      endDate: combineTravelDateAndHour(form.endDate, form.endHour),
      beginHour: form.beginHour,
      endHour: form.endHour,
      totalDays: form.totalDays,
      totalHours: form.totalHours,
      tripReason: form.tripReason,
      applyMan: form.applyMan,
      applyManName: form.applyManName,
      orgName: form.orgName,
      applyDate: parseTravelDate(form.applyDate)?.getTime() ?? null,
      together: buildTogetherIdString(togethers.value),
      wfInstId: form.wfInstId,
      wfBaseMsg: {
        importance: form.importance,
        wfTitle: defaultWfTitle.value,
        nextStaffId: nextStaffId ?? form.nextStaffId ?? null,
        wfId: form.wfId ?? undefined
      },
      attachs: attachs.value
    }
  }

  function checkFormBeforeSubmit(): boolean {
    const res = validateTravelForm(form)
    if (!res.valid) ElMessage.warning(res.message || '信息有误，请检查。')
    return res.valid
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 onSave:953-971 字段校验整段被注释：保存不执行表单校验（复刻旧行为）
      onSave: async () => {
        const newInstId = await saveTripApi(getSaveSubmitPayload())
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkFormBeforeSubmit,
      onSubmit: (staffId) => submitTripApi(getSaveSubmitPayload(staffId))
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
    () => initForm()
  )

  onMounted(initForm)

  return {
    form,
    attachs,
    opinion,
    switchType,
    hourOptions,
    vehicleOptions,
    togethers,
    staffPickerVisible,
    defaultWfTitle,
    sections,
    sectionStatus,
    travelPendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    initForm,
    openStaffPicker,
    confirmTogether,
    removeTogether,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
