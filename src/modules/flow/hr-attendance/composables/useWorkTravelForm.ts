/**
 * 出差申请流程表单状态与流程动作编排
 * 对照旧前端：WorkTravelApply.vue（基准 76d34685，1381 行）：
 * 字段与默认值 :379-511；联动 watch :512-616；defWfTitle :661-674；详情回填
 * getWorkApply :722-813；载荷 getUploadData :814-859；天数折算 calculateWorkDays :1196-1230
 * （改调共享层 calculateTravelTotalDays）。死代码不迁移：calculateWorkHours（:1234-1287）、
 * getPreviousWorkday/isWorkDay（:1155-1180，仅服务已注释校验 :592-595）、console.log（:832-835）、
 * countdown 轮询锁（:1289-1299，LI-059，以 isInitializing 守卫替代）。落实：LI-059、≤400 行。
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
export type { WorkTravelFormData }

/**
 * 旧 util.format 归一化解析：兼容毫秒时间戳 / Date / 'yyyy-MM-dd' / ISO 字符串
 * 对照旧前端 util.js:117-141（replace(/-/g,'/').replace(/T|Z/g,' ')）
 * 入参放宽为 unknown：详情响应字段经索引签名取用，类型不可知
 */
export function parseTravelDate(value: unknown): Date | null {
  if (value == null || value === '') return null
  if (value instanceof Date) return new Date(value)
  if (typeof value === 'number') return new Date(value)
  const dt = new Date(String(value).replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
  return isNaN(dt.getTime()) ? null : dt
}

/**
 * 日期显示格式化（旧 util.format）：withTime=false → yyyy-MM-dd；true → yyyy-MM-dd hh:mm
 */
export function formatTravelDate(value: unknown, withTime = false): string {
  const dt = parseTravelDate(value)
  if (!dt) return ''
  const date = formatDateStr(dt)
  return withTime ? `${date} ${formatDateToHHmm(dt)}` : date
}

/** 日期 + 时刻合成为毫秒时间戳（旧 getUploadData:842-852） */
export function combineTravelDateAndHour(
  dateValue: string | number | null | undefined,
  hourValue: string | null | undefined
): number | null {
  const dt = parseTravelDate(dateValue)
  if (!dt) return null
  if (hourValue) {
    const [hours = 0, minutes = 0] = String(hourValue).split(':').map(Number)
    dt.setHours(hours, minutes, 0, 0)
  }
  return dt.getTime()
}

/**
 * defWfTitle 生成（旧 :661-674）
 * 有同行人员：applyManName + '_' + tripReason + '_出差申请_同行人员:' + 各 staffName 以 ';' 连接 + '_天数：' + totalDays
 * 否则：applyManName + '_' + tripReason + '_出差申请_天数：' + totalDays
 */
export function buildTravelWfTitle(params: {
  applyManName?: string
  tripReason?: string
  togetherNames?: string[]
  totalDays?: string | number | null
}): string {
  const man = params.applyManName || ''
  const reason = params.tripReason || ''
  const days = params.totalDays == null ? '' : String(params.totalDays)
  const names = params.togetherNames || []
  // 旧代码逐项追加 staffName + ';'（含末尾分号），原样复刻
  if (names.length > 0) {
    const together = names.map((name) => `${name};`).join('')
    return `${man}_${reason}_出差申请_同行人员:${together}_天数：${days}`
  }
  return `${man}_${reason}_出差申请_天数：${days}`
}

/** 同行人员 staffId 串（旧 getUploadData:816-819，含末尾分号） */
export function buildTogetherIdString(togethers: Array<{ staffId?: number | string }>): string {
  return togethers.map((item) => `${item.staffId};`).join('')
}

/** 表单校验结果（收敛旧 validateForm 的返回形态） */
type ValidateResult = { valid: boolean; message?: string }

/** 提交校验入参（旧 validateForm 规则字段子集） */
type TravelValidateInput = Partial<
  Pick<WorkTravelFormData, 'dest' | 'vehicle' | 'beginDate' | 'endDate' | 'tripReason'>
>

/**
 * 提交表单校验（旧 validateForm + onSubmit:862-889）
 * 按旧 form 对象键顺序（Object.values）取首个失败字段：dest → vehicle → beginDate → endDate → tripReason
 */
export function validateTravelForm(form: TravelValidateInput): ValidateResult {
  const empty = (v: unknown) => v !== 0 && (v === null || v === undefined || v === '')
  if (empty(form.dest)) return { valid: false, message: '目的地不能为空' }
  if (empty(form.vehicle)) return { valid: false, message: '请选择交通工具' }
  if (empty(form.beginDate)) return { valid: false, message: '请选择出差开始日期' }
  if (empty(form.endDate)) return { valid: false, message: '请选择出差结束日期' }
  if (empty(form.tripReason)) return { valid: false, message: '出差理由不能为空' }
  return { valid: true }
}

/** 结束日期联动校验（旧 watch form.endDate.value :568-597） */
export function validateTravelEndDateChange(
  beginDate: string | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | null | undefined
): string | null {
  if (!endDate) return null
  if (!beginDate || !beginHour) return '请先选择出差开始时间'
  const b = parseTravelDate(beginDate)
  const e = parseTravelDate(endDate)
  if (b && e && b.getTime() > e.getTime()) return '出差结束日期需晚于出差开始日期'
  return null
}

/** 结束时刻联动校验（旧 watch form.endHour.value :535-566） */
export function validateTravelEndHourChange(
  beginDate: string | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | null | undefined,
  endHour: string | null | undefined
): string | null {
  if (!endHour) return null
  if (!beginDate || !beginHour) return '请先选择出差开始时间'
  if (!endDate) return '请先选择出差结束日期'
  const b = parseTravelDate(beginDate)
  const e = parseTravelDate(endDate)
  if (b && e && b.getTime() === e.getTime() && String(endHour) < String(beginHour)) {
    return '结束时间不能小于开始时间'
  }
  return null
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
      // 编辑态：从 beginDate/endDate 拆出时刻，日期格式化为 yyyy-MM-dd（旧 :744-752）
      form.beginHour = detail.beginDate ? formatDateToHHmm(parseTravelDate(detail.beginDate)!) : ''
      form.endHour = detail.endDate ? formatDateToHHmm(parseTravelDate(detail.endDate)!) : ''
      form.beginDate = formatTravelDate(detail.beginDate)
      form.endDate = formatTravelDate(detail.endDate)
    } else {
      // 只读态：格式化为 yyyy-MM-dd hh:mm（旧 :753-756）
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
      // 出差：日期与时刻合成为毫秒时间戳（旧 :842-852）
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
