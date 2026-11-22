/**
 * 考勤异常申诉表单状态与流程动作编排
 * 对照旧前端：AttendanceUnusual.vue（773 行，基准 76d34685）
 * 落实决策：LI-059（确定性初始化，不引入轮询锁）、D15、单文件 ≤ 400 行
 * 说明：旧代码本表单无 countdown()/watchLock 轮询锁，也无字段联动 watch，
 * 初始化在 onMounted 内一次性顺序完成，故无需 isInitializing 守卫。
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
import {
  assignDefinedKeys,
  buildClockTypeOptions,
  formatDateStr,
  getSecondWorkDayOfApplyMonth,
  toMidnight,
  toMs
} from './useAttendanceFlowShared'
import { buildUnusualProgress, resolveAttendanceSaveHint } from './attendanceProgress'

/** 考勤异常申诉表单数据模型（旧 data :168-229） */
export type AttendanceUnusualFormData = {
  /** 流程标题输入绑定值；展示与提交一律使用自动生成的 defWfTitle */
  wfTitle: string
  importance: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
  /** 未打卡日期：新建态为 ''，编辑态回填 Date 对象（日期选择器），只读态为 yyyy-MM-dd 串 */
  clockDate: string | number | Date
  clockType: string | number
  /**
   * 未打卡类别只读展示名
   * 旧代码由详情回填赋值（后端 StmAttenAllegeServiceImpl:133 按 clockType 派生为“上班卡/下班卡”）；
   * 新实现按同一规则在前端派生，保证编辑态切换后只读展示同步（载荷仍只发送 clockType 原值）
   */
  clockTypeName: string
  clockReason: string
  wfInstId: string | number | null
  wfId: string | number | null
  nextStaffId: string | number | null
}

/** 表单校验结果 */
export interface UnusualValidateResult {
  valid: boolean
  message?: string
}

/** 统一转为 Date 对象（兼容毫秒时间戳、日期字符串与 Date，旧代码直接 new Date(value)） */
function toDateObject(value: string | number | Date): Date {
  if (value instanceof Date) return new Date(value.getTime())
  if (typeof value === 'number') return new Date(value)
  return new Date(value.replace(/-/g, '/'))
}

/** 归一为当地零点（旧 checkDate 中 applyDate/clockDate 均为当日 00:00 的 Date） */
function toLocalMidnight(value: string | number | Date | null | undefined): Date {
  return toMidnight(toDateObject((value ?? '') as string | number | Date))
}

/** 旧 validator.js:474-476 的 isEmpty 语义：0 视为非空 */
function isEmptyValue(value: unknown): boolean {
  return value !== 0 && (value === null || value === undefined || value === '')
}

/**
 * 默认流程标题（旧 computed defWfTitle :299-301）
 * applyManName + '_' + clockReason + '_考勤异常情况说明表'
 */
export function buildUnusualDefaultWfTitle(applyManName: string, clockReason: string): string {
  return `${applyManName}_${clockReason}_考勤异常情况说明表`
}

/**
 * 考勤异常申请时限校验（旧 checkDate :430-494，原样复刻含旧缺陷）
 * - 截止日 = 申请日期所在月第 2 个工作日 23:59:59（getSecondWorkDayOfApplyMonth 复刻旧计数逻辑）
 * - applyDate > 截止日 且 clockDate < 当月 1 日 → 已过考勤异常申请时限！
 * - applyDate < 截止日 且 clockDate < 上月 1 日 → 已过考勤异常申请时限！
 * - clockDate 为空 → 请选择未打卡时间！（旧提示语为“时间”而字段为“日期”，LI-CAND 原样保留）
 */
export function checkUnusualApplyDeadline(params: {
  applyDate: string | number | Date | null | undefined
  clockDate: string | number | Date | null | undefined
  holidays?: string[]
  workDays?: string[]
}): UnusualValidateResult {
  const { applyDate, clockDate } = params
  // 旧 :440-443：未打卡时间为空先行拦截
  if (isEmptyValue(clockDate)) {
    return { valid: false, message: '请选择未打卡时间！' }
  }
  const apply = toLocalMidnight(applyDate)
  const clock = toLocalMidnight(clockDate)
  // 旧 :454-478：截止日为申请日期所在月第 2 个工作日当天 23:59:59
  const closingDate = getSecondWorkDayOfApplyMonth(
    apply,
    params.holidays ?? [],
    params.workDays ?? []
  )
  // 旧代码极端日历（当月凑不满 2 个工作日）下 closingDate 为 undefined 会抛错；
  // 此处按“不拦截”兜底，正常日历不可能触发
  if (!closingDate) return { valid: true }
  const firstDayOfMonth = new Date(closingDate.getFullYear(), closingDate.getMonth(), 1)
  const firstDayOfPrevMonth = new Date(closingDate.getFullYear(), closingDate.getMonth() - 1, 1)
  // 旧 :483-486：申请时间已超过上月考勤异常申请截止时限且未打卡日期非本月
  if (apply.getTime() > closingDate.getTime() && clock.getTime() < firstDayOfMonth.getTime()) {
    return { valid: false, message: '已过考勤异常申请时限！' }
  }
  // 旧 :488-491：可申请上月考勤异常但申请范围超过上月
  if (apply.getTime() < closingDate.getTime() && clock.getTime() < firstDayOfPrevMonth.getTime()) {
    return { valid: false, message: '已过考勤异常申请时限！' }
  }
  return { valid: true }
}

/**
 * 字段必填校验（旧 onSubmit/onSave 的 validateForm :521,548）
 * 按旧 data 定义顺序：clockDate(:186) → clockType(:200)；clockReason 的 required 被注释(:214-215)
 */
export function validateUnusualFormFields(form: AttendanceUnusualFormData): UnusualValidateResult {
  if (isEmptyValue(form.clockDate)) return { valid: false, message: '未打卡日期不能为空' }
  if (isEmptyValue(form.clockType)) return { valid: false, message: '未打卡类别不能为空' }
  return { valid: true }
}

/**
 * 保存/提交载荷（旧 getDataAndReg :564-595）
 * wfTitle 一律取自动生成的 defWfTitle（旧 :574）
 */
export function buildAttenSaveSubmitPayload(params: {
  form: AttendanceUnusualFormData
  attachs: UploadedFileItem[]
  defaultWfTitle: string
  nextStaffId?: string | number | null
}): AttenSaveSubmitPayload {
  const { form, attachs, defaultWfTitle } = params
  return {
    attenAllege: {
      wfInstId: form.wfInstId ?? undefined,
      clockDate: toMs(form.clockDate),
      clockType: form.clockType,
      clockReason: form.clockReason || '',
      applyDate: toMs(form.applyDate)
    },
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      nextStaffId: params.nextStaffId ?? form.nextStaffId ?? null,
      wfTitle: defaultWfTitle,
      importance: form.importance ?? '1'
    },
    attachs
  }
}

/** 未打卡日期只读展示（Date/毫秒 → yyyy-MM-dd，字符串原样，旧 :71,401） */
export function formatClockDateDisplay(value: string | number | Date | null | undefined): string {
  if (isEmptyValue(value)) return '—'
  return value instanceof Date ? formatDateStr(value) : String(value)
}

/**
 * 未打卡类别展示名派生（上班卡 '1' / 下班卡 '2'，旧 clockTypeList :162-165）
 * 与后端详情派生规则一致（StmAttenAllegeServiceImpl:133：clockType == 1 ? "上班卡" : "下班卡"）；
 * 仅用于只读展示，不参与载荷（载荷仍发送 clockType 原值，旧 :579）。
 */
export function deriveClockTypeName(
  clockType: string | number | null | undefined,
  options: Array<{ label: string; value: string }> = buildClockTypeOptions()
): string {
  if (isEmptyValue(clockType)) return ''
  const match = options.find((item) => item.value === String(clockType))
  return match ? match.label : ''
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
        ? toDateObject(form.clockDate)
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
