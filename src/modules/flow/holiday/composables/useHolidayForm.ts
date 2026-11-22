/**
 * 请假申请表单状态与流程动作编排
 * 对照旧前端：HolidayApply.vue:337-400,534-615,1067-1166,1279-1435
 * 落实决策：LI-059（isInitializing 守卫替代缺陷轮询锁）、单文件 ≤ 400 行
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getHolidayInfoApi,
  saveHolidayApi,
  submitHolidayApi,
  getThisYearFestivalsApi,
  getThisYearWeekendWorkDaysApi,
  getAnnualVacationResidueApi,
  getAwardVacationResidueApi,
  getWorkVacationResidueApi,
  getExpatriateVacationResidueApi,
  getMonthlyVacationResidueApi,
  getStaffInfoDetailApi,
  getOrgInfoApi,
  getDictValuesApi,
  type UploadedFileItem
} from '@/api'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import {
  applyHolidayDetailToForm,
  buildHolidaySaveSubmitPayload,
  createDefaultHolidayForm,
  formatHolidayDateStr,
  type HolidayFormData,
  type VacationResidues,
  type HolidayTypeOption
} from '../types'
import {
  HOLIDAY_FLOW_SECTIONS,
  formatDisplayHolidayWfTitle,
  resolveHolidayProgress
} from './holidayProgress'
import {
  buildClockTimeOptions,
  buildDefaultHolidayWfTitle,
  calculateHolidayTotalDays,
  filterHolidayTypes,
  formatHourDisplay,
  normalizeHourValue,
  validateBeginDateChange,
  validateBeginHourChange,
  validateEndDateChange,
  validateEndHourChange,
  validateHolidayForm
} from './useHolidayCalc'

export function useHolidayForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const isInitializing = ref(true)
  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const rawHolidayTypes = ref<HolidayTypeOption[]>([])
  const holidays = ref<string[]>([])
  const workDays = ref<string[]>([])
  const clockTimeOptions = buildClockTimeOptions()

  const residues = reactive<VacationResidues>({
    annual: 0,
    award: 0,
    work: 0,
    expatriate: 0,
    monthly: 0
  })
  const haveAnnualVacation = ref<number | string>(1)
  const orgType = ref<number | string | null>(null)

  const form = reactive<HolidayFormData>(
    createDefaultHolidayForm(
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

  const defaultWfTitle = computed(() =>
    buildDefaultHolidayWfTitle({
      applyManName: form.applyManName,
      tripReason: form.tripReason,
      holidayTypeName: form.holidayTypeName,
      totalDays: form.totalDays
    })
  )

  /** 展示层默认标题（仅用于 placeholder 与只读兜底，不改动提交载荷 defaultWfTitle 协议） */
  const displayWfTitle = computed(() =>
    formatDisplayHolidayWfTitle({
      applyManName: form.applyManName,
      tripReason: form.tripReason,
      holidayTypeName: form.holidayTypeName,
      totalDays: form.totalDays
    })
  )

  const progress = computed(() =>
    resolveHolidayProgress({
      form,
      attachCount: attachs.value.length,
      state: flowState.value
    })
  )
  const sectionStatus = computed(() => progress.value.sectionStatus)
  const holidayPendingCount = computed(() => progress.value.holidayPendingCount)
  const attachSectionStatusText = computed(() => progress.value.attachSectionStatusText)
  const saveHint = computed(() => progress.value.saveHint)

  const filteredHolidayTypes = computed(() =>
    filterHolidayTypes(rawHolidayTypes.value, {
      orgType: orgType.value,
      haveAnnualVacation: haveAnnualVacation.value,
      residues
    })
  )

  const sections = HOLIDAY_FLOW_SECTIONS

  function recalculateDays() {
    if (isInitializing.value) return
    const res = calculateHolidayTotalDays({
      holidayType: form.holidayType,
      beginDate: form.beginDate,
      beginHour: form.beginHour,
      endDate: form.endDate,
      endHour: form.endHour,
      isExpatriate: form.isExpatriate,
      holidays: holidays.value,
      workDays: workDays.value
    })
    if (res.exceedMaternityLimit) {
      ElMessage.warning(res.message || '产假最多为75个自然日，请重新选择请假时间！')
      form.beginDate = ''
      form.beginHour = ''
      form.endDate = ''
      form.endHour = ''
      form.totalDays = ''
      return
    }
    form.totalDays = res.totalDays ?? ''
  }

  function resetEndDateAndTime() {
    form.endDate = ''
    form.endHour = ''
    form.totalDays = ''
  }

  function handleBeginDateChange(val: string | null) {
    if (isInitializing.value || !isFormEdit.value) return
    form.beginHour = ''
    resetEndDateAndTime()
    if (!val) return
    const err = validateBeginDateChange(val)
    if (err) {
      ElMessage.warning(err)
      form.beginDate = ''
    }
  }

  function handleBeginHourChange(val: string | null) {
    if (isInitializing.value || !isFormEdit.value) return
    resetEndDateAndTime()
    if (!val) return
    const err = validateBeginHourChange(form.beginDate, val)
    if (err) {
      ElMessage.warning(err)
      form.beginHour = ''
      if (form.beginDate) {
        form.beginDate = ''
      }
      return
    }
  }

  function handleEndDateChange(val: string | null) {
    if (isInitializing.value || !isFormEdit.value) return
    form.endHour = ''
    form.totalDays = ''
    if (!val) return
    const err = validateEndDateChange(form.beginDate, form.beginHour, val)
    if (err) {
      ElMessage.warning(err)
      form.endDate = ''
    }
  }

  function handleEndHourChange(val: string | null) {
    if (isInitializing.value || !isFormEdit.value) return
    if (!val) return
    const err = validateEndHourChange(form.beginDate, form.beginHour, form.endDate, val)
    if (err) {
      ElMessage.warning(err)
      form.endHour = ''
      return
    }
    recalculateDays()
  }

  function handleHolidayTypeChange(val: string | number | null) {
    if (!val) {
      form.holidayTypeName = ''
      return
    }
    const match = rawHolidayTypes.value.find((item) => String(item.keyValue) === String(val))
    form.holidayTypeName = match ? match.valueName : ''
    recalculateDays()
  }

  watch(
    () => form.isExpatriate,
    () => recalculateDays()
  )

  async function loadResiduesAndOrg(
    currentOrgId?: string | number,
    currentStaffId?: string | number
  ) {
    const oId = currentOrgId || form.orgId
    const sId = currentStaffId || authStore.userInfo?.staffId
    if (oId) {
      getOrgInfoApi(oId)
        .then((r) => {
          orgType.value = (r as { type?: number | string })?.type ?? null
        })
        .catch(() => {})
    }
    if (sId) {
      getStaffInfoDetailApi({ staffId: sId })
        .then((r) => {
          haveAnnualVacation.value = r?.haveAnnualVacation ?? 1
        })
        .catch(() => {})
    }

    try {
      const q = { wfInstId: form.wfInstId }
      const [ann, awd, wrk, exp, mon] = await Promise.all([
        getAnnualVacationResidueApi(q).catch(() => 0),
        getAwardVacationResidueApi(q).catch(() => 0),
        getWorkVacationResidueApi(q).catch(() => 0),
        getExpatriateVacationResidueApi(q).catch(() => 0),
        getMonthlyVacationResidueApi(q).catch(() => 0)
      ])
      Object.assign(residues, {
        annual: Number(ann) || 0,
        award: Number(awd) || 0,
        work: Number(wrk) || 0,
        expatriate: Number(exp) || 0,
        monthly: Number(mon) || 0
      })
    } catch {
      // 余额拉取失败保持默认 0
    }
  }

  function resetFormState() {
    switchType.value = 1
    opinion.value = ''
    attachs.value = []
    haveAnnualVacation.value = 1
    orgType.value = null
    Object.assign(residues, { annual: 0, award: 0, work: 0, expatriate: 0, monthly: 0 })
    Object.assign(
      form,
      createDefaultHolidayForm(
        (route.query.wfInstId as string) || null,
        (route.query.wfId as string) || null
      )
    )
  }

  async function initForm() {
    isInitializing.value = true
    resetFormState()
    try {
      const [dictRes, festRes, workRes] = await Promise.all([
        getDictValuesApi('holidayType').catch(() => []),
        getThisYearFestivalsApi().catch(() => []),
        getThisYearWeekendWorkDaysApi().catch(() => [])
      ])
      rawHolidayTypes.value = Array.isArray(dictRes)
        ? dictRes.map((d) => ({ keyValue: String(d.keyValue), valueName: String(d.valueName) }))
        : []
      holidays.value = (festRes || []).map((f) => f.date)
      workDays.value = (workRes || []).map((w) => w.date)

      const instId = route.query.wfInstId
      if (instId && Number(instId) > 0) {
        form.wfInstId = instId as string
        const detail = await getHolidayInfoApi(instId as string)
        attachs.value = detail.attachs || []
        applyHolidayDetailToForm({
          form,
          detail,
          routeWfId: (route.query.wfId as string) || null,
          formatHourDisplay
        })

        if (isFormEdit.value) {
          await loadResiduesAndOrg(authStore.userInfo?.orgId, authStore.userInfo?.staffId)
        }
      } else {
        const u = authStore.userInfo
        form.applyMan = u?.userId ?? ''
        form.applyManName = u?.userName || ''
        form.orgId = u?.orgId ?? ''
        form.orgName = u?.orgName || ''
        form.applyDate = formatHolidayDateStr(new Date())
        form.importance = '1'
        form.wfTitle = ''
        form.wfId = (route.query.wfId as string) || null

        await loadResiduesAndOrg(u?.orgId, u?.staffId)
      }
    } finally {
      isInitializing.value = false
    }
  }

  const getSaveSubmitPayload = (nextStaffId?: number | string | null) =>
    buildHolidaySaveSubmitPayload({
      form,
      defaultWfTitle: defaultWfTitle.value,
      attachs: attachs.value,
      nextStaffId,
      normalizeHourValue
    })

  function checkFormBeforeSaveOrSubmit(): boolean {
    const validRes = validateHolidayForm(form, attachs.value, residues)
    if (!validRes.valid) {
      ElMessage.warning(validRes.message || '表单校验未通过')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      validate: checkFormBeforeSaveOrSubmit,
      onSave: async () => {
        const newInstId = await saveHolidayApi(getSaveSubmitPayload())
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkFormBeforeSaveOrSubmit,
      onSubmit: (staffId) => submitHolidayApi(getSaveSubmitPayload(staffId))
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
    () =>
      `${route.query.wfInstId ?? ''}|${route.query.wfId ?? ''}|${route.query.taskId ?? ''}|${route.query.isH ?? ''}`,
    () => initForm()
  )

  onMounted(initForm)

  return {
    form,
    attachs,
    opinion,
    switchType,
    clockTimeOptions,
    filteredHolidayTypes,
    defaultWfTitle,
    displayWfTitle,
    sections,
    sectionStatus,
    holidayPendingCount,
    attachSectionStatusText,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    initForm,
    handleBeginDateChange,
    handleBeginHourChange,
    handleEndDateChange,
    handleEndHourChange,
    handleHolidayTypeChange,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
