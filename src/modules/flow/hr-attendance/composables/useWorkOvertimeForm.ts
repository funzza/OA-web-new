/**
 * 加班申请表单状态与流程动作编排
 * 对照旧前端：WorkOvertime.vue（652 行，基准 76d34685）
 * 落实决策：LI-059（isInitializing 守卫替代旧 watch 直接联动）、D15、单文件 ≤ 400 行
 * 旧缺陷保留：保存不执行字段校验（旧 :455-464 校验整段被注释，LI-CAND-2）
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
import { assignDefinedKeys, formatDateStr, toMs } from './useAttendanceFlowShared'
import { buildWorkOvertimeProgress, resolveAttendanceSaveHint } from './attendanceProgress'

/** 加班申请表单数据模型（旧 data :161-229） */
export type WorkOvertimeFormData = {
  wfTitle: string
  importance: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
  /** 是否法定假日加班：是 '1' / 否 '0'，默认 '0'（旧 :186-192） */
  isHoliday: string | number
  /** 是否法定假日加班只读展示名（旧 :384-386 由 isHoliday 派生） */
  isHolidayName: string
  /** 加班开始时间：编辑态为 Date 对象，只读态为 yyyy-MM-dd hh:mm 字符串 */
  beginTime: string | number | Date
  /** 加班结束时间：编辑态为 Date 对象，只读态为 yyyy-MM-dd hh:mm 字符串 */
  endTime: string | number | Date
  workHours: string | number
  workReason: string
  wfInstId: string | number | null
  wfId: string | number | null
  nextStaffId: string | number | null
}

/** 表单校验结果 */
export interface OvertimeValidateResult {
  valid: boolean
  message?: string
}

/** 起止时间联动结果（旧 watch :298-331 的纯函数化） */
export interface OvertimeTimeChangeResult {
  /** 警告消息（旧 :304 / :320） */
  message?: string
  /** 需要清空的字段（旧 :305-306 / :321-322） */
  clearFields: Array<'beginTime' | 'endTime' | 'workHours'>
  /** 重算后的加班时长（仅新建态无 wfInstId 时给出，旧 :308-311 / :324-327） */
  workHours?: string
}

/** 统一转为 Date 对象（兼容毫秒时间戳、日期字符串与 Date，旧代码直接 new Date(value)） */
function toDateObject(value: string | number | Date): Date {
  if (value instanceof Date) return new Date(value.getTime())
  if (typeof value === 'number') return new Date(value)
  return new Date(value.replace(/-/g, '/'))
}

/** 旧 validator.js:474-476 的 isEmpty 语义：0 视为非空 */
function isEmptyValue(value: unknown): boolean {
  return value !== 0 && (value === null || value === undefined || value === '')
}

/**
 * 默认流程标题（旧 computed defWfTitle :294-296）
 * applyManName + '_' + workReason + '_加班申请'
 */
export function buildOvertimeDefaultWfTitle(applyManName: string, workReason: string): string {
  return `${applyManName}_${workReason}_加班申请`
}

/** 是否法定假日加班展示名派生（旧 :384-386：isHoliday == 1 → '是'，否则 '否'） */
export function deriveIsHolidayName(isHoliday: string | number | null | undefined): string {
  if (isEmptyValue(isHoliday)) return ''
  return String(isHoliday) === '1' ? '是' : '否'
}

/**
 * 加班时长自动计算（旧 :309-311 / :325-327）
 * (endTime - beginTime) / 3600000 保留 2 位小数
 * D17.1 防错显：任一端为空或非法日期时直接返回 ''，杜绝界面出现 'NaN'
 */
export function calcOvertimeWorkHours(
  beginTime: string | number | Date | null | undefined,
  endTime: string | number | Date | null | undefined
): string {
  const from = toMs(beginTime)
  const to = toMs(endTime)
  if (from === null || to === null || !Number.isFinite(from) || !Number.isFinite(to)) {
    return ''
  }
  const hours = (to - from) / 3600000
  return Number.isFinite(hours) ? hours.toFixed(2) : ''
}

/**
 * 起止时间变化联动（旧 watch :298-331）
 * - 仅在对端时间已选时生效（旧 :300 / :316 的外层守卫）
 * - 开始大于结束 → "开始时间不能大于结束时间！"并清空开始时间与加班时长
 * - 结束小于开始 → "结束时间不能小于开始时间！"并清空结束时间与加班时长
 * - 加班时长仅新建态（无 wfInstId）自动重算（旧 :308 / :324），任一端为空/非法返回 '' 杜绝 'NaN'
 */
export function resolveOvertimeTimeChange(params: {
  changed: 'beginTime' | 'endTime'
  beginTime: string | number | Date | null | undefined
  endTime: string | number | Date | null | undefined
  hasWfInstId: boolean
}): OvertimeTimeChangeResult {
  const { changed, beginTime, endTime, hasWfInstId } = params
  // 旧 :300 / :316：对端时间未选时不作任何处理
  if (changed === 'beginTime' && isEmptyValue(endTime)) return { clearFields: [] }
  if (changed === 'endTime' && isEmptyValue(beginTime)) return { clearFields: [] }

  const from = toMs(beginTime)
  const to = toMs(endTime)
  if (from === null || to === null) {
    return !hasWfInstId ? { clearFields: [], workHours: '' } : { clearFields: [] }
  }
  if (from > to) {
    return changed === 'beginTime'
      ? { message: '开始时间不能大于结束时间！', clearFields: ['beginTime', 'workHours'] }
      : { message: '结束时间不能小于开始时间！', clearFields: ['endTime', 'workHours'] }
  }
  // 旧 :308 / :324：仅新建态自动计算加班时长
  if (!hasWfInstId) {
    return { clearFields: [], workHours: calcOvertimeWorkHours(beginTime, endTime) }
  }
  return { clearFields: [] }
}

/**
 * 字段必填校验（旧 doSubmit :405-414 / onSubmit :476-484 的 validateForm）
 * 按旧 data 定义顺序：workHours(:179) → isHoliday(:186) → workReason(:196) → beginTime(:203) → endTime(:210)
 */
export function validateOvertimeFormFields(form: WorkOvertimeFormData): OvertimeValidateResult {
  if (isEmptyValue(form.workHours)) return { valid: false, message: '请填写加班总小时数' }
  if (isEmptyValue(form.isHoliday)) return { valid: false, message: '请选择是否法定假日加班' }
  if (isEmptyValue(form.workReason)) return { valid: false, message: '加班事由不能为空' }
  if (isEmptyValue(form.beginTime)) return { valid: false, message: '请选择休假开始时间' }
  if (isEmptyValue(form.endTime)) return { valid: false, message: '请选择休假结束时间' }
  return { valid: true }
}

/**
 * 保存/提交载荷（旧 getUploadData :423-454，无附件）
 * wfTitle 一律取自动生成的 defWfTitle（旧 :435）
 */
export function buildOvertimeSaveSubmitPayload(params: {
  form: WorkOvertimeFormData
  defaultWfTitle: string
  nextStaffId?: string | number | null
}): OvertimeSaveSubmitPayload {
  const { form, defaultWfTitle } = params
  return {
    overtime: {
      wfInstId: form.wfInstId ?? undefined,
      beginTime: toMs(form.beginTime),
      endTime: toMs(form.endTime),
      workHours: form.workHours,
      isHoliday: form.isHoliday,
      workReason: form.workReason || '',
      applyDate: toMs(form.applyDate),
      applyMan: form.applyMan
    },
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: defaultWfTitle,
      importance: form.importance ?? '1',
      nextStaffId: params.nextStaffId ?? form.nextStaffId ?? null
    }
  }
}

/**
 * 加班起止时间只读展示（旧 :391 / :398 的 util.format(value, 'yyyy-MM-dd hh:mm')）
 * 兼容 Date / 毫秒时间戳 / 日期字符串；无法解析时回退原值（旧代码遇毫秒数会抛错）
 */
export function formatOvertimeTimeDisplay(
  value: string | number | Date | null | undefined
): string {
  const ms = toMs(value)
  if (ms === null || isNaN(ms)) return isEmptyValue(value) ? '—' : String(value)
  const date = new Date(ms)
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${formatDateStr(date)} ${hh}:${mm}`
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
        ? toDateObject(form.beginTime)
        : formatOvertimeTimeDisplay(form.beginTime)
    }
    if (form.endTime) {
      form.endTime = isFormEdit.value
        ? toDateObject(form.endTime)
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
