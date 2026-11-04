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
import type { FlowSectionItem } from '@/flow/types'
import type { HolidayFormData, VacationResidues, HolidayTypeOption } from '../types'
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

function formatDateStr(d: unknown): string {
  if (!d) return ''
  const dt = new Date(typeof d === 'string' ? d.replace(/-/g, '/') : (d as number | Date))
  if (isNaN(dt.getTime())) return String(d)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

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

  const form = reactive<HolidayFormData>({
    wfTitle: '',
    importance: '0',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgId: '',
    orgName: '',
    holidayType: '',
    holidayTypeName: '',
    beginDate: '',
    beginHour: '',
    endDate: '',
    endHour: '',
    isExpatriate: '',
    totalDays: '',
    tripReason: '',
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
    buildDefaultHolidayWfTitle({
      applyManName: form.applyManName,
      tripReason: form.tripReason,
      holidayTypeName: form.holidayTypeName,
      totalDays: form.totalDays
    })
  )

  const filteredHolidayTypes = computed(() =>
    filterHolidayTypes(rawHolidayTypes.value, {
      orgType: orgType.value,
      haveAnnualVacation: haveAnnualVacation.value,
      residues
    })
  )

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '包含流程标题与紧急程度' },
    {
      id: 'section-holiday',
      number: '02',
      title: '休假基本信息',
      subtitle: '休假时间、类型与折算天数'
    },
    { id: 'section-attach', number: '03', title: '附件区域', subtitle: '相关证明材料上传与查看' }
  ]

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
    if (!val) return
    const err = validateBeginHourChange(form.beginDate, val)
    if (err) {
      ElMessage.warning(err)
      form.beginHour = ''
      return
    }
    resetEndDateAndTime()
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
        getAnnualVacationResidueApi(q),
        getAwardVacationResidueApi(q),
        getWorkVacationResidueApi(q),
        getExpatriateVacationResidueApi(q),
        getMonthlyVacationResidueApi(q)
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

  async function initForm() {
    isInitializing.value = true
    try {
      const [dictRes, festRes, workRes] = await Promise.all([
        getDictValuesApi('holidayType'),
        getThisYearFestivalsApi(),
        getThisYearWeekendWorkDaysApi()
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
        const h = detail.holiday || {}
        const wf = detail.wfBaseMsg || {}
        attachs.value = detail.attachs || []

        form.wfTitle = wf.wfTitle || ''
        form.importance = wf.importance !== undefined ? String(wf.importance) : '0'
        form.wfId = (wf.wfId as string) || (route.query.wfId as string) || null

        form.applyMan = h.applyMan as string
        form.applyManName = (h.applyManName as string) || ''
        form.orgName = (h.orgName as string) || ''
        form.holidayType = h.holidayType ? String(h.holidayType) : ''
        form.holidayTypeName = (h.holidayTypeName as string) || ''
        form.beginDate = formatDateStr(h.beginDate)
        form.beginHour = formatHourDisplay(h.beginHour as string)
        form.endDate = formatDateStr(h.endDate)
        form.endHour = formatHourDisplay(h.endHour as string)
        form.applyDate = formatDateStr(h.applyDate)
        form.totalDays =
          h.totalDays !== undefined && h.totalDays !== null ? String(h.totalDays) : ''
        form.tripReason = (h.tripReason as string) || ''

        if (isFormEdit.value) {
          await loadResiduesAndOrg(authStore.userInfo?.orgId, authStore.userInfo?.staffId)
        }
      } else {
        const u = authStore.userInfo
        form.applyMan = (u?.userId as string) || ''
        form.applyManName = u?.userName || ''
        form.orgId = (u?.orgId as string) || ''
        form.orgName = u?.orgName || ''
        form.applyDate = formatDateStr(new Date())
        form.importance = '0'
        form.wfTitle = ''
        form.wfId = (route.query.wfId as string) || null

        await loadResiduesAndOrg(u?.orgId, u?.staffId)
      }
    } finally {
      isInitializing.value = false
    }
  }

  function getSaveSubmitPayload(nextStaffId?: number | string | null) {
    const toMs = (d?: string) => (d ? new Date(d.replace(/-/g, '/')).getTime() : null)
    return {
      wfBaseMsg: {
        wfInstId: form.wfInstId ?? undefined,
        wfId: form.wfId ?? undefined,
        wfTitle: form.wfTitle?.trim() || defaultWfTitle.value,
        importance: form.importance ?? '0',
        nextStaffId: nextStaffId ?? form.nextStaffId ?? null
      },
      holiday: {
        wfInstId: form.wfInstId ?? undefined,
        holidayType: form.holidayType ?? null,
        beginDate: toMs(form.beginDate),
        endDate: toMs(form.endDate),
        beginHour: normalizeHourValue(form.beginHour),
        endHour: normalizeHourValue(form.endHour),
        applyDate: toMs(form.applyDate),
        totalDays: form.totalDays ? Number(form.totalDays) : null,
        tripReason: form.tripReason || ''
      },
      attachs: attachs.value
    }
  }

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

  onMounted(() => {
    initForm()
  })

  return {
    form,
    attachs,
    opinion,
    switchType,
    clockTimeOptions,
    filteredHolidayTypes,
    defaultWfTitle,
    sections,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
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
