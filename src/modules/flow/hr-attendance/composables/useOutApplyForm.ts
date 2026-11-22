/**
 * 外出申请流程表单状态与流程动作编排
 * 对照旧前端：OutApply.vue（基准 76d34685，990 行，含 #137 冬令时下午作息）：
 * 字段与默认值 :196-295；联动 watch :353-456；defWfTitle :349-351；详情回填 getDetail :500-539；
 * 载荷 getUploadData :573-592；工时计算 calculateWorkHours :898-951（改调共享层
 * calculateWorkHoursInRange，冬令时口径）；补办时限 getSecondWorkDayOfMonth :613-629；提交前置
 * 校验 onSubmit :647-655。死代码不迁移：console.log、countdown 轮询锁（:953-963，LI-059，
 * 以 isInitializing 守卫替代）。落实：LI-059、≤400 行。
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getOutInfoApi,
  saveOutApi,
  submitOutApi,
  type OutSaveSubmitPayload
} from '@/api/flow/hr-attendance'
import { getThisYearFestivalsApi, getThisYearWeekendWorkDaysApi } from '@/api/flow/holiday'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { UploadedFileItem } from '@/api/file'
import {
  assignDefinedKeys,
  buildHourOptions0800To1800,
  calculateWorkHoursInRange,
  formatDateStr,
  formatDateToHHmm,
  getPreviousWorkday,
  getSecondWorkDayOfMonth
} from './useAttendanceFlowShared'
import { buildOutApplyProgress, resolveAttendanceSaveHint } from './attendanceProgress'
import { createDefaultOutForm, type OutApplyFormData } from '../types'
export type { OutApplyFormData }

/**
 * 旧 util.format 归一化解析：兼容毫秒时间戳 / Date / 'yyyy-MM-dd' / ISO 字符串
 * 对照旧前端 util.js:117-141（replace(/-/g,'/').replace(/T|Z/g,' ')）
 * 入参放宽为 unknown：详情响应字段经索引签名取用，类型不可知
 */
export function parseOutDate(value: unknown): Date | null {
  if (value == null || value === '') return null
  if (value instanceof Date) return new Date(value)
  if (typeof value === 'number') return new Date(value)
  const dt = new Date(String(value).replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
  return isNaN(dt.getTime()) ? null : dt
}

/**
 * 日期显示格式化（旧 util.format）：withTime=false → yyyy-MM-dd；true → yyyy-MM-dd hh:mm
 */
export function formatOutDate(value: unknown, withTime = false): string {
  const dt = parseOutDate(value)
  if (!dt) return ''
  const date = formatDateStr(dt)
  return withTime ? `${date} ${formatDateToHHmm(dt)}` : date
}

/** defWfTitle 生成（旧 :349-351）：applyManName + '_' + outReason + '_外出申请' */
export function buildOutWfTitle(applyManName?: string, outReason?: string): string {
  return `${applyManName || ''}_${outReason || ''}_外出申请`
}

/** 结束日期联动校验（旧 watch form.endDate.value :406-438） */
export function validateOutEndDateChange(
  range: { beginDate?: string | null; beginHour?: string | null },
  endDate: string | null | undefined,
  now: Date = new Date(),
  holidays: string[] = [],
  workDays: string[] = []
): string | null {
  if (!endDate) return null
  if (!range.beginDate || !range.beginHour) return '请先选择外出开始时间'
  const b = parseOutDate(range.beginDate)
  const e = parseOutDate(endDate)
  if (b && e && b.getTime() > e.getTime()) return '外出结束日期需晚于外出开始日期'
  // 不允许后补超过一个工作日（旧 :425-434，以上一个工作日为界）
  const previousWorkday = getPreviousWorkday(now, holidays, workDays)
  previousWorkday.setHours(0, 0, 0, 0)
  if (e && e.getTime() < previousWorkday.getTime()) {
    return '不允许后补外出流程，请确认外出结束时间！(已超过一个工作日)'
  }
  return null
}

/** 结束时刻联动校验（旧 watch form.endHour.value :376-404） */
export function validateOutEndHourChange(
  beginDate: string | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | null | undefined,
  endHour: string | null | undefined
): string | null {
  if (!endHour) return null
  if (!beginDate || !beginHour) return '请先选择外出开始时间'
  if (!endDate) return '请先选择外出结束日期'
  const b = parseOutDate(beginDate)
  const e = parseOutDate(endDate)
  if (b && e && b.getTime() === e.getTime() && String(endHour) < String(beginHour)) {
    return '结束时间不能小于开始时间'
  }
  return null
}

/**
 * 补办上月考勤时限校验（旧 onSubmit:647-655）
 * 当前月份 > beginDate 月份 && 当前时间 > 本月第 2 个工作日(23:59:59.999) → 拦截
 */
export function checkOutSupplementTimeLimit(
  beginDate: string | number | Date | null | undefined,
  now: Date = new Date(),
  holidays: string[] = [],
  workDays: string[] = []
): string | null {
  const begin = parseOutDate(beginDate)
  if (!begin || now.getMonth() <= begin.getMonth()) return null
  const secondWorkDay = getSecondWorkDayOfMonth(now, holidays, workDays)
  return now.getTime() > secondWorkDay.getTime() ? '只有本月2个工作日内才能补上月考勤流程！' : null
}

/** 表单校验结果（收敛旧 validateForm 的返回形态） */
type ValidateResult = { valid: boolean; message?: string }

/** 提交校验入参（旧 validateForm 规则字段子集） */
type OutValidateInput = Partial<
  Pick<OutApplyFormData, 'totalHours' | 'outReason' | 'beginDate' | 'endDate'>
>

/**
 * 提交表单校验（旧 validateForm + doSubmit:554-564）
 * 按旧 form 对象键顺序（Object.values）取首个失败字段：totalHours → outReason → beginDate → endDate
 * 注意：beginDate/endDate 旧提示语沿袭休假表单文案“请选择休假开始/结束时间”，原样复刻
 */
export function validateOutForm(form: OutValidateInput): ValidateResult {
  const empty = (v: unknown) => v !== 0 && (v === null || v === undefined || v === '')
  if (empty(form.totalHours)) return { valid: false, message: '请填写外出总小时数' }
  if (empty(form.outReason)) return { valid: false, message: '外出事由不能为空' }
  if (empty(form.beginDate)) return { valid: false, message: '请选择休假开始时间' }
  if (empty(form.endDate)) return { valid: false, message: '请选择休假结束时间' }
  return { valid: true }
}

/**
 * 外出有效工时计算（旧 calculateWorkHours:898-951）
 * 默认冬令时作息（#137：08:30-12:00 / 13:00-17:00），仅工作日、扣午休、半小时粒度
 */
export function calculateOutTotalHours(
  range: { beginDate?: string; beginHour?: string; endDate?: string; endHour?: string },
  holidays: string[] = [],
  workDays: string[] = []
): number {
  const begin = parseOutDate(range.beginDate)
  const end = parseOutDate(range.endDate)
  if (!begin || !end) return 0
  const [bh = 0, bm = 0] = String(range.beginHour).split(':').map(Number)
  const [eh = 0, em = 0] = String(range.endHour).split(':').map(Number)
  begin.setHours(bh, bm, 0, 0)
  end.setHours(eh, em, 0, 0)
  return calculateWorkHoursInRange({ beginDate: begin, endDate: end, holidays, workDays })
}

export function useOutApplyForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const isInitializing = ref(true)
  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const holidays = ref<string[]>([])
  const workDays = ref<string[]>([])

  const form = reactive<OutApplyFormData>(
    createDefaultOutForm(
      (route.query.wfId as string) || null,
      (route.query.wfInstId as string) || null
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

  // 时刻下拉 08:00-18:00 共 21 项（旧 getClockTime:541-551）
  const hourOptions = buildHourOptions0800To1800()

  const defaultWfTitle = computed(() => buildOutWfTitle(form.applyManName, form.outReason))

  const sections = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题自动生成' },
    {
      id: 'section-out',
      number: '02',
      title: '外出申请信息',
      subtitle: '起止时间、工时与外出事由'
    },
    { id: 'section-attach', number: '03', title: '附件区域', subtitle: '外出相关材料上传与查看' }
  ]

  const progress = computed(() =>
    buildOutApplyProgress(form, attachs.value.length, isFormEdit.value)
  )
  const sectionStatus = computed(() => progress.value.sectionStatus)
  const outPendingCount = computed(() => progress.value.pendingCount)
  const saveHint = computed(() =>
    resolveAttendanceSaveHint(flowState.value, progress.value.missingLabels)
  )

  /** 统一警告 + 联动字段清理（复刻旧 msg.toast 后置空字段） */
  function warn(msg: string, clear?: () => void) {
    ElMessage.warning(msg)
    clear?.()
  }

  /** 清空结束日期/时刻并归零工时（旧 :368-371、:413-417、:445-448） */
  function resetEndFields() {
    form.endDate = form.endHour = ''
    form.totalHours = 0
  }

  /** 外出有效工时折算（旧 calculateWorkHours:898-951，仅编辑态 endHour 变化时触发） */
  function recalculateTotalHours() {
    if (!form.beginDate || !form.endDate || !form.beginHour || !form.endHour) return
    form.totalHours = calculateOutTotalHours(form, holidays.value, workDays.value)
  }

  /* 以下四个 watch 严格复刻旧 :353-456；isInitializing 守卫替代 watchLock（LI-059） */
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
      // 旧 :361-365：无开始日期选了时刻 → 拦截并清空时刻
      if (!form.beginDate) return warn('请先选择外出开始日期！', () => (form.beginHour = ''))
      resetEndFields()
    }
  )

  watch(
    () => form.endDate,
    (val) => {
      if (isInitializing.value || !isFormEdit.value || !val) return
      form.endHour = ''
      form.totalHours = 0
      const err = validateOutEndDateChange(form, val, new Date(), holidays.value, workDays.value)
      if (err) warn(err, () => (form.endDate = ''))
    }
  )

  watch(
    () => form.endHour,
    (val) => {
      if (isInitializing.value || !isFormEdit.value) return
      if (val && (!form.beginDate || !form.beginHour)) {
        return warn('请先选择外出开始时间', () => (form.endHour = ''))
      }
      if (val && !form.endDate) {
        return warn('请先选择外出结束日期', () => (form.endHour = ''))
      }
      if (!val) return
      const err = validateOutEndHourChange(form.beginDate, form.beginHour, form.endDate, val)
      if (err) return warn(err, () => (form.endHour = ''))
      recalculateTotalHours()
    }
  )

  function resetFormState() {
    switchType.value = 1
    opinion.value = ''
    attachs.value = []
    Object.assign(
      form,
      createDefaultOutForm(
        (route.query.wfId as string) || null,
        (route.query.wfInstId as string) || null
      )
    )
  }

  /** 详情回填（旧 getDetail:500-539） */
  async function loadOutDetail(instId: string) {
    const detail = await getOutInfoApi(instId)
    attachs.value = detail.attachs || []
    const wf = detail.wfBaseMsg || {}
    form.wfTitle = wf.wfTitle != null ? String(wf.wfTitle) : ''
    form.importance = wf.importance != null && wf.importance !== '' ? String(wf.importance) : '1'
    form.wfId = wf.wfId != null ? (wf.wfId as string) : (route.query.wfId as string) || null
    form.nextStaffId = wf.nextStaffId != null ? (wf.nextStaffId as string) : null
    form.wfInstId = instId
    if (wf.wfInstId != null) form.wfInstId = wf.wfInstId as string
    // 旧 :507-517：wfBaseMsg 与业务实体扁平字段逐键覆盖到已定义的 form 键
    assignDefinedKeys(form, detail, ['wfBaseMsg', 'attachs'])
    form.applyDate = formatOutDate(detail.applyDate)
    if (isFormEdit.value) {
      // 编辑态：回填 Date 并拆出 beginHour/endHour（旧 :518-525）
      form.beginDate = formatOutDate(detail.beginDate)
      form.beginHour = detail.beginDate ? formatDateToHHmm(parseOutDate(detail.beginDate)!) : ''
      form.endDate = formatOutDate(detail.endDate)
      form.endHour = detail.endDate ? formatDateToHHmm(parseOutDate(detail.endDate)!) : ''
    } else {
      // 只读态：格式化为 yyyy-MM-dd hh:mm（旧 :522-533）
      form.beginDate = formatOutDate(detail.beginDate, true)
      form.endDate = formatOutDate(detail.endDate, true)
    }
  }

  async function initForm() {
    isInitializing.value = true
    resetFormState()
    try {
      // 单个数据源失败不影响表单初始化（旧 init:471-477 对节假日失败无容错，此处收敛）
      const [festRes, workRes] = await Promise.all([
        getThisYearFestivalsApi().catch(() => []),
        getThisYearWeekendWorkDaysApi().catch(() => [])
      ])
      holidays.value = (festRes || []).map((item) => item.date)
      workDays.value = (workRes || []).map((item) => item.date)

      const instId = route.query.wfInstId
      if (instId && Number(instId) > 0) {
        await loadOutDetail(String(instId))
      } else {
        const u = authStore.userInfo
        form.applyMan = (u?.userId as string) || ''
        form.applyManName = u?.userName || ''
        form.orgName = u?.orgName || ''
        form.applyDate = formatDateStr(new Date())
        form.wfTitle = `${form.applyManName}_外出申请`
        form.wfId = (route.query.wfId as string) || null
      }
    } finally {
      isInitializing.value = false
    }
  }

  /**
   * 保存/提交载荷（旧 getUploadData:573-592）
   * 注意：外出与出差不同，beginDate/endDate 仅提交日期部分毫秒，时刻由 beginHour/endHour 单独承载
   */
  function getSaveSubmitPayload(nextStaffId?: string | number | null): OutSaveSubmitPayload {
    const begin = parseOutDate(form.beginDate)
    const end = parseOutDate(form.endDate)
    return {
      importance: form.importance,
      nextStaffId: nextStaffId ?? form.nextStaffId ?? null,
      wfTitle: form.wfTitle,
      wfId: form.wfId,
      wfInstId: form.wfInstId,
      totalHours: form.totalHours,
      outReason: form.outReason,
      beginDate: begin ? begin.getTime() : null,
      endDate: end ? end.getTime() : null,
      beginHour: form.beginHour,
      endHour: form.endHour,
      applyMan: form.applyMan,
      applyManName: form.applyManName,
      orgName: form.orgName,
      applyDate: parseOutDate(form.applyDate)?.getTime() ?? null,
      wfBaseMsg: {
        wfInstId: form.wfInstId ?? undefined,
        wfId: form.wfId ?? undefined,
        wfTitle: defaultWfTitle.value,
        importance: form.importance,
        nextStaffId: nextStaffId ?? form.nextStaffId ?? null
      },
      attachs: attachs.value
    }
  }

  function checkFormBeforeSubmit(): boolean {
    // 补办时限前置校验（旧 onSubmit:647-655，先于字段校验）
    const limitMsg = checkOutSupplementTimeLimit(
      form.beginDate,
      new Date(),
      holidays.value,
      workDays.value
    )
    if (limitMsg) {
      ElMessage.warning(limitMsg)
      return false
    }
    const res = validateOutForm(form)
    if (!res.valid) ElMessage.warning(res.message || '信息有误，请检查。')
    return res.valid
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 onSave:633-645 无字段校验：保存不执行表单校验（复刻旧行为）
      onSave: async () => {
        const newInstId = await saveOutApi(getSaveSubmitPayload())
        if (newInstId) form.wfInstId = newInstId as string
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkFormBeforeSubmit,
      onSubmit: (staffId) => submitOutApi(getSaveSubmitPayload(staffId))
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
    defaultWfTitle,
    sections,
    sectionStatus,
    outPendingCount,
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
