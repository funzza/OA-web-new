/**
 * 【外出/出差】提前返岗表单状态与流程动作编排
 * 对照旧前端：ReturnToWorkEarlyApply.vue（942 行；旧前端基准 commit 76d34685）
 * 依据：T-0047 §2.2 Subagent C；落实 LI-059（isInitializing 守卫替代旧轮询锁）、
 *       D15（useFlowState 6 状态多态）、D18（单文件 ≤ 400 行，校验/载荷抽纯函数）
 * 冬令时作息（#137）口径见共享层 WINTER_WORK_TIME_POINTS（08:30-12:00 / 13:00-17:00）。
 */

import { reactive, ref, computed, onMounted } from 'vue'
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
  type ReturnEarlyRelevanceFlowItem,
  type ReturnToWorkEarlySaveSubmitPayload
} from '@/api/flow/hr-attendance'
import { getThisYearFestivalsApi, getThisYearWeekendWorkDaysApi } from '@/api/flow/holiday'
import type { UploadedFileItem } from '@/api/file'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import {
  calculateWorkHoursInRange,
  formatDateStr,
  formatDateToHHmm,
  getPreviousWorkday,
  parseHourMinute,
  toMidnight,
  toMs
} from './useAttendanceFlowShared'

/** 关联流程类别选项（旧 data:197-200 flowTypeList：0 外出流程 / 1 出差流程） */
export const RETURN_EARLY_FLOW_TYPE_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '外出流程', value: 0 },
  { label: '出差流程', value: 1 }
]

/** 提前返岗表单数据模型（字段与默认值对照旧 data:202-285） */
export interface ReturnToWorkEarlyFormData {
  wfTitle: string
  /** 紧急程度，旧默认 '1'（旧 data:218-220，模板无编辑控件） */
  importance: string | number
  /** 旧 data:221-223 声明默认 '0'，随扁平字典进入载荷 */
  isHide: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
  /** 申请部门 ID（旧 data:241，模板无展示控件，随扁平字典进入载荷） */
  applyOrg: string | number
  /** 关联流程类别：0 外出流程 / 1 出差流程 */
  relevanceFlowType: number | null
  /** 编辑态为选中的流程对象；详情态为 wfInstId（旧 getUploadData:727 取出 wfInstId） */
  relevanceFlow: ReturnEarlyRelevanceFlowItem | string | number | null
  relevanceFlowTitle: string
  returnToWorkEarlyDate: string | null
  returnToWorkEarlyHour: string
  /** 实际出差/外出时间（小时），自动计算（旧 calculateWorkHours:884-935） */
  actualTimeOnOutOrTrip: string | number | null
  reason: string
  wfInstId: string | number | null
  wfId: string | number | null
  nextStaffId: string | number | null
}

/** 默认流程标题（旧 defWfTitle:355-357） */
export function buildReturnEarlyWfTitle(reason: string): string {
  return `【外出/出差】提前返岗_${reason}`
}

/** 取关联流程 wfInstId（编辑态为流程对象，详情态已是 ID） */
function pickFlowInstId(
  relevanceFlow: ReturnToWorkEarlyFormData['relevanceFlow']
): string | number | null | undefined {
  return relevanceFlow !== null && typeof relevanceFlow === 'object'
    ? relevanceFlow.wfInstId
    : relevanceFlow
}

/** 取日期当天零点毫秒（空值或不可解析返回 NaN） */
function dayStart(value: string | number | Date | null | undefined): number {
  const ms = toMs(value)
  return ms === null ? Number.NaN : toMidnight(new Date(ms)).getTime()
}

/** 日期字符串/时间戳转 Date（空值返回 null） */
function toFlowDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null
  const ms = toMs(value as string | number | Date)
  return ms === null ? null : new Date(ms)
}

/** 日期 + 时刻合成为 Date（时刻取 HH:mm；任一缺失返回 null） */
function composeDateTime(date: string | null, hour: string | null): Date | null {
  if (!date || !hour) return null
  const ms = toMs(date)
  if (ms === null) return null
  const composed = new Date(ms)
  const { hours, minutes } = parseHourMinute(hour)
  composed.setHours(hours, minutes, 0, 0)
  return composed
}

/** 返岗日期/时刻校验共用入参（hour 仅时刻校验使用） */
export interface ReturnEarlyCheckInput {
  /** 返岗日期 yyyy-MM-dd */
  date: string | null
  /** 返岗时刻 HH:mm */
  hour?: string | null
  /** 原流程开始时间（选中关联流程时记录，旧 relevanceFlowChange:806-815） */
  flowBegin: Date | null
  /** 原流程结束时间 */
  flowEnd: Date | null
  now?: Date
  holidays?: string[]
  workDays?: string[]
}

/**
 * 返岗日期校验（旧 watch 'form.returnToWorkEarlyDate.value':361-394）
 * 旧代码三条校验顺序执行且不清空局部变量，可能连续弹多条提示；此处复刻同一顺序
 * 并收集全部命中文案（可观察行为一致：提示后清空日期）。
 */
export function checkReturnEarlyDate(input: ReturnEarlyCheckInput): {
  valid: boolean
  messages: string[]
} {
  const messages: string[] = []
  const dateMs = dayStart(input.date)
  // 空日期直接跳过（旧 watch !val 分支）
  if (Number.isNaN(dateMs)) return { valid: true, messages }
  const now = input.now ?? new Date()

  // 1. 须在原流程起止范围内（按日比较）
  if (
    input.flowBegin &&
    input.flowEnd &&
    (dateMs < dayStart(input.flowBegin) || dateMs > dayStart(input.flowEnd))
  ) {
    messages.push('提前返岗时间应在原流程起止范围时间内，请检查！')
  }
  // 2. 不早于上一个工作日（旧 getPreviousWorkday:830-838）
  if (dateMs < dayStart(getPreviousWorkday(now, input.holidays ?? [], input.workDays ?? []))) {
    messages.push('提前返岗需在1个工作日内发起申请，当前已超过时间！')
  }
  // 3. 不大于今天
  if (dateMs > dayStart(now)) {
    messages.push('所选日期大于今日日期，请检查！')
  }
  return { valid: messages.length === 0, messages }
}

/**
 * 返岗时刻校验与实际工时计算（旧 watch 'form.returnToWorkEarlyHour.value':396-417）
 * 日期+时刻须严格大于原流程 beginDate 且严格小于 endDate；不大于此刻；
 * 通过后按冬令时口径计算实际工时（旧 calculateWorkHours:884-935，共享层等价实现）。
 */
export function checkReturnEarlyHour(input: ReturnEarlyCheckInput): {
  valid: boolean
  messages: string[]
  actualHours: number
} {
  const messages: string[] = []
  // 未选日期/时刻时旧代码同样落入计算分支并得到 0
  const composed = composeDateTime(input.date, input.hour ?? null)
  if (!composed) return { valid: true, messages, actualHours: 0 }
  const now = input.now ?? new Date()

  if (
    input.flowBegin &&
    input.flowEnd &&
    (composed.getTime() <= input.flowBegin.getTime() ||
      composed.getTime() >= input.flowEnd.getTime())
  ) {
    messages.push('提前返岗时间应在原流程起止范围时间内，请检查！')
  } else if (composed.getTime() > now.getTime()) {
    messages.push('所选时间大于此刻时间，请检查！')
  } else if (input.flowBegin) {
    return {
      valid: true,
      messages,
      actualHours: calculateWorkHoursInRange({
        beginDate: input.flowBegin,
        endDate: composed,
        holidays: input.holidays ?? [],
        workDays: input.workDays ?? []
      })
    }
  }
  return { valid: messages.length === 0, messages, actualHours: 0 }
}

/**
 * 保存/提交载荷（旧 getUploadData:726-755）
 * 旧代码将整个 form 字典摊平挂到 returnToWorkEarlyExtend（含 isHide/importance 等），
 * 并就地改写 relevanceFlow 为选中项 wfInstId；此处不改写表单状态，仅在载荷中取值。
 * 附件键保留旧拼写 attaches（接口契约零改动，LI-CAND-8）。
 */
export function buildReturnEarlyPayload(
  form: ReturnToWorkEarlyFormData,
  attachs: UploadedFileItem[],
  nextStaffId?: string | number | null
): ReturnToWorkEarlySaveSubmitPayload {
  const composed = composeDateTime(form.returnToWorkEarlyDate, form.returnToWorkEarlyHour)
  return {
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: buildReturnEarlyWfTitle(form.reason),
      importance: form.importance,
      nextStaffId: nextStaffId ?? form.nextStaffId ?? null
    },
    returnToWorkEarlyExtend: {
      ...form,
      relevanceFlow: pickFlowInstId(form.relevanceFlow) ?? null,
      returnToWorkEarlyDate: composed ? composed.getTime() : null,
      applyDate: toMs(form.applyDate),
      wfCode: 'returnToWorkEarlyApply'
    },
    attaches: attachs
  }
}

/**
 * 表单字段校验（旧 onSubmit:640-647 调 validateForm，顺序对照旧 form 键序）
 * 旧 validateForm 取 form 键序中首个 rules 非空且（state=false 或 required 且空）的字段，
 * 提示文案取 ruleTexts（validator.js:486-507）。
 */
export function validateReturnEarlyForm(form: ReturnToWorkEarlyFormData): {
  valid: boolean
  message?: string
} {
  const empty = (value: unknown): boolean => value === null || value === undefined || value === ''
  if (empty(form.relevanceFlow)) return { valid: false, message: '关联流程不能为空' }
  if (empty(form.returnToWorkEarlyDate)) return { valid: false, message: '返岗日期不得为空' }
  if (empty(form.returnToWorkEarlyHour)) return { valid: false, message: '返岗时间不得为空' }
  if (empty(form.reason)) return { valid: false, message: '备注说明不能为空' }
  if (empty(form.relevanceFlowType)) return { valid: false, message: '关联流程类别不能为空' }
  return { valid: true }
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

  const form = reactive<ReturnToWorkEarlyFormData>({
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    applyOrg: '',
    relevanceFlowType: null,
    relevanceFlow: null,
    relevanceFlowTitle: '',
    returnToWorkEarlyDate: null,
    returnToWorkEarlyHour: '',
    actualTimeOnOutOrTrip: '',
    reason: '',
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

  /** 详情回填（旧 getDetail:705-724） */
  function applyDetail(detail: ReturnToWorkEarlyDetailResponse) {
    const entity = (detail.returnToWorkEarlyExtend || {}) as Record<string, unknown>
    attachs.value = detail.attaches || []
    for (const [key, value] of Object.entries({ ...(detail.wfBaseMsg || {}), ...entity })) {
      if (!(key in form)) continue
      ;(form as Record<string, unknown>)[key] = value
    }
    // 后端无 return_to_work_early_hour 列（ReturnToWorkEarlyApply.java:59-61），
    // 返岗日期为日期+时刻合成值；编辑态拆分为 yyyy-MM-dd 与 HH:mm 适配新控件
    const rawDate = entity.returnToWorkEarlyDate
    if (rawDate !== undefined && rawDate !== null && rawDate !== '') {
      form.returnToWorkEarlyDate = formatDateStr(rawDate as string)
      if (!form.returnToWorkEarlyHour) {
        form.returnToWorkEarlyHour = formatDateToHHmm(new Date(toMs(rawDate as string) ?? 0))
      }
    }
    form.applyDate = formatDateStr(form.applyDate)
    form.relevanceFlowType =
      form.relevanceFlowType === null || form.relevanceFlowType === undefined
        ? null
        : Number(form.relevanceFlowType)
  }

  async function initForm() {
    isInitializing.value = true
    try {
      // 旧 init:434-460：节假日/补班日与两类关联流程并行拉取
      const [festivalRes, workRes, outRes, tripRes] = await Promise.all([
        getThisYearFestivalsApi(),
        getThisYearWeekendWorkDaysApi(),
        getRelevanceFlowByOutApi(),
        getRelevanceFlowByTripApi()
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
        form.applyMan = (user?.userId as string) || ''
        form.applyManName = user?.userName || ''
        form.orgName = user?.orgName || ''
        form.applyOrg = (user?.orgId as string) || ''
        form.applyDate = formatDateStr(new Date())
      }
    } finally {
      isInitializing.value = false
    }
  }

  /** 保存不执行字段校验（复刻旧 onSave:694-703，LI-CAND-2） */
  const handleSave = () =>
    actionController.saveProcess({
      onSave: () => saveReturnToWorkEarlyApi(buildReturnEarlyPayload(form, attachs.value))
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

  const taskId = route.query.taskId as string

  function handleFinishProc() {
    actionController.finishProcess({ taskId, wfId: form.wfId, note: opinion.value })
  }

  const handleBackDirect = () => actionController.openBackDirect()
  const handleRecall = () => actionController.recallProcess(taskId)
  function handleCancel() {
    actionController.cancelProcess({
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId
    })
  }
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
    if (!flowPath) return
    router.push(`${flowPath}${wfInstId}`)
  }

  onMounted(() => {
    initForm()
  })

  return {
    form,
    attachs,
    opinion,
    switchType,
    selectOperateFlowList,
    flowState,
    flowActions,
    actionController,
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
