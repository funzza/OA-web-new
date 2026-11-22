/**
 * 销假流程表单状态与流程动作编排
 * 对照旧前端：ResumptionFromLeave.vue（878 行；旧前端基准 commit 76d34685）
 * 依据：T-0047 §2.2 Subagent C；落实 LI-059（isInitializing 守卫替代旧轮询锁）、
 *       D15（useFlowState 6 状态多态）、D18（单文件 ≤ 400 行，校验/载荷抽纯函数）
 * 差异说明：任务卡 §2.2 所述销假“实际天数重算”在旧基准源码中不存在——totalDays
 *       在编辑态由人工填写，旧代码无任何 watch 或计算挂接（登记核对表 LI-CAND-6），
 *       本实现以实际源码为准。
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getResumptionInfoApi,
  saveResumptionApi,
  submitResumptionApi,
  getHolidayRecordApi,
  type HolidayRecordItem,
  type ResumptionFromLeaveSaveSubmitPayload
} from '@/api/flow/hr-attendance'
import { getDictValuesApi, type DictValueItem } from '@/api/sys/dict'
import type { UploadedFileItem } from '@/api/file'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem } from '@/flow/types'
import {
  assignDefinedKeys,
  buildHourOptions0800To1730,
  formatDateStr,
  stripHourSuffix,
  toMs
} from './useAttendanceFlowShared'
import { buildResumptionProgress, resolveAttendanceSaveHint } from './attendanceProgress'

/** 销假表单数据模型（字段与默认值对照旧 data:246-347） */
export type ResumptionFormData = {
  wfTitle: string
  /** 紧急程度，旧默认 '1'（旧 data:262-264，模板无编辑控件） */
  importance: string | number
  /** 旧 data:265-267 声明默认 '0'，不参与载荷 */
  isHide: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
  /** 销假类别：下拉禁用，由关联休假流程 holidayType 回填（旧 :73、fillType:829-838） */
  type: string | null
  /** 销假类别展示名（旧代码声明未使用，新框架只读态展示） */
  typeName: string
  relevanceFlow: string | number | null
  beginDate: string
  beginHour: string
  endDate: string
  endHour: string
  /** 总销假时间：编辑态手工填写，无自动计算（LI-CAND-6） */
  totalDays: string | number
  reason: string
  wfInstId: string | number | null
  wfId: string | number | null
  nextStaffId: string | number | null
}

/** 关联休假流程下拉选项（旧 getRelevanceFlow:679-698） */
export interface ResumptionRelevanceFlowOption {
  label: string
  value: string | number
  /** 原休假流程假期类别，用于回填销假类别 */
  type: string | null
}

/** 默认流程标题（旧 defWfTitle:419-421） */
export function buildResumptionWfTitle(applyManName: string, reason: string): string {
  return `${applyManName}_${reason}_销假申请`
}

/**
 * 构建关联休假流程下拉选项
 * 旧 getRelevanceFlow:685-693：
 * text = wfTitle + '_' + beginDate(yyyy-MM-dd) + '-' + beginHour + '~' + endDate + '-' + endHour；
 * value = wfInstId；type = holidayType
 */
export function buildResumptionRelevanceFlowOptions(
  list: HolidayRecordItem[]
): ResumptionRelevanceFlowOption[] {
  return (list || []).map((item) => ({
    label:
      `${item.wfTitle ?? ''}_${formatDateStr(item.beginDate)}-${item.beginHour ?? ''}` +
      `~${formatDateStr(item.endDate)}-${item.endHour ?? ''}`,
    value: item.wfInstId ?? '',
    type:
      item.holidayType === null || item.holidayType === undefined || item.holidayType === ''
        ? null
        : String(item.holidayType)
  }))
}

/**
 * 表单字段校验（旧 onSubmit:758-766 / onSave:848-856 调 validateForm）
 * 旧 validateForm 取 form 键序中首个 rules 非空且（state=false 或 required 且空）的字段，
 * 提示文案取 ruleTexts；此处按旧 form 键序复刻必填校验顺序与文案（validator.js:486-507）。
 */
export function validateResumptionForm(form: ResumptionFormData): {
  valid: boolean
  message?: string
} {
  const empty = (value: unknown): boolean => value === null || value === undefined || value === ''
  if (empty(form.relevanceFlow)) return { valid: false, message: '关联休假流程不能为空' }
  if (empty(form.beginDate)) return { valid: false, message: '销假开始日期不能为空' }
  if (empty(form.beginHour)) return { valid: false, message: '销假开始小时不能为空' }
  if (empty(form.endDate)) return { valid: false, message: '销假结束日期不能为空' }
  if (empty(form.endHour)) return { valid: false, message: '销假结束小时不能为空' }
  if (empty(form.totalDays)) return { valid: false, message: '总销假时间不能为空' }
  if (empty(form.reason)) return { valid: false, message: '销假原因不能为空' }
  if (empty(form.type)) return { valid: false, message: '销假类别不能为空' }
  return { valid: true }
}

/**
 * 保存/提交载荷（旧 formInfoInit:718-753）
 * 附件键保留旧拼写 attaches（接口契约零改动，LI-CAND-8）。
 * 日期一律按本地时区零点转毫秒（与已验收休假试点一致；旧代码对 yyyy-MM-dd 字符串
 * 走 UTC 零点、对 Date 对象走本地零点，新实现统一为本地零点）。
 */
export function buildResumptionPayload(
  form: ResumptionFormData,
  attachs: UploadedFileItem[],
  nextStaffId?: string | number | null
): ResumptionFromLeaveSaveSubmitPayload {
  return {
    resumptionFromLeave: {
      wfInstId: form.wfInstId ?? null,
      wfCode: 'ResumptionFromLeave',
      relevanceFlow: form.relevanceFlow ?? null,
      beginDate: toMs(form.beginDate),
      endDate: toMs(form.endDate),
      // 旧 :731-732 提交前去“时”字；本版选项无“时”字，防御性保留
      beginHour: stripHourSuffix(form.beginHour),
      endHour: stripHourSuffix(form.endHour),
      totalDays: form.totalDays,
      reason: form.reason,
      type: form.type ?? null,
      applyDate: toMs(form.applyDate)
    },
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: buildResumptionWfTitle(form.applyManName, form.reason),
      importance: form.importance,
      nextStaffId: nextStaffId ?? form.nextStaffId ?? null
    },
    attaches: attachs
  }
}

export function useResumptionFromLeaveForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const isInitializing = ref(true)
  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const relevanceFlowOptions = ref<ResumptionRelevanceFlowOption[]>([])
  const holidayTypeOptions = ref<Array<{ label: string; value: string }>>([])
  /** 时刻下拉 08:00–17:30 共 20 项（旧 getClockTime:700-716） */
  const hourOptions = buildHourOptions0800To1730()

  const form = reactive<ResumptionFormData>({
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    type: null,
    typeName: '',
    relevanceFlow: null,
    beginDate: '',
    beginHour: '',
    endDate: '',
    endHour: '',
    totalDays: '',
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
  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })
  const defaultWfTitle = computed(() => buildResumptionWfTitle(form.applyManName, form.reason))

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题由系统生成' },
    {
      id: 'section-resumption',
      number: '02',
      title: '销假信息',
      subtitle: '关联原休假单并填写销假时间'
    },
    {
      id: 'section-attach',
      number: '03',
      title: '附件区域',
      subtitle: '销假相关证明材料上传与查看'
    }
  ]

  const progress = computed(() => buildResumptionProgress(form, attachs.value.length))
  const sectionStatus = computed(() => progress.value.sectionStatus)
  const resumptionPendingCount = computed(() => progress.value.pendingCount)
  const saveHint = computed(() =>
    resolveAttendanceSaveHint(flowState.value, progress.value.missingLabels)
  )

  /** 按字典编码取假期类别展示名（旧 holidayTypeList 仅用于禁用下拉选项） */
  function findHolidayTypeName(type: string | null): string {
    if (!type) return ''
    const matched = holidayTypeOptions.value.find((item) => item.value === type)
    return matched ? matched.label : ''
  }

  /** 依据关联流程回填销假类别（旧 fillType:829-838：命中才覆盖，未命中保持原值） */
  function fillType(wfInstId: string | number | null) {
    const matched = relevanceFlowOptions.value.find(
      (item) => String(item.value) === String(wfInstId)
    )
    if (!matched) return
    form.type = matched.type
    form.typeName = findHolidayTypeName(matched.type)
  }

  // 旧 watch 'form.relevanceFlow.value':431-442；isInitializing 守卫替代旧隐式时序依赖
  watch(
    () => form.relevanceFlow,
    (val) => {
      if (isInitializing.value) return
      fillType(val)
    }
  )

  function resetFormState() {
    switchType.value = 1
    opinion.value = ''
    attachs.value = []
    Object.assign(form, {
      wfTitle: '',
      importance: '1',
      isHide: '0',
      applyMan: '',
      applyManName: '',
      applyDate: '',
      orgName: '',
      type: null,
      typeName: '',
      relevanceFlow: null,
      beginDate: '',
      beginHour: '',
      endDate: '',
      endHour: '',
      totalDays: '',
      reason: '',
      wfInstId: (route.query.wfInstId as string) || null,
      wfId: (route.query.wfId as string) || null,
      nextStaffId: null
    })
  }

  /** 详情回填（旧 getDetail:797-826：wfBaseMsg 与实体逐字段覆盖，日期格式化 yyyy-MM-dd） */
  function applyDetail(wfBase: object | undefined, entity: object | undefined) {
    assignDefinedKeys(form, wfBase)
    assignDefinedKeys(form, entity)
    // 销假类别统一为字符串，匹配字典选项值（后端 Integer 字段接受数字字符串）
    form.type =
      form.type === null || form.type === undefined || form.type === '' ? null : String(form.type)
    form.typeName = findHolidayTypeName(form.type)
    form.applyDate = formatDateStr(form.applyDate)
    form.beginDate = formatDateStr(form.beginDate)
    form.endDate = formatDateStr(form.endDate)
  }

  async function initForm() {
    isInitializing.value = true
    resetFormState()
    try {
      // 旧 init:460-497：关联记录、时刻表、字典在详情/新建两个分支均拉取
      const [records, dict] = await Promise.all([
        getHolidayRecordApi().catch(() => []),
        getDictValuesApi('holidayType').catch(() => [])
      ])
      relevanceFlowOptions.value = buildResumptionRelevanceFlowOptions(records || [])
      holidayTypeOptions.value = (dict || []).map((item: DictValueItem) => ({
        label: String(item.valueName ?? ''),
        value: String(item.keyValue ?? '')
      }))

      const instId = route.query.wfInstId
      if (instId && Number(instId) > 0) {
        form.wfInstId = instId as string
        const detail = await getResumptionInfoApi(instId as string)
        attachs.value = detail.attaches || []
        applyDetail(detail.wfBaseMsg, detail.resumptionFromLeave)
        // 旧代码依赖 watch 命中（存在竞态）；此处显式执行，等价 fillType:829-838
        fillType(form.relevanceFlow)
      } else {
        const user = authStore.userInfo
        form.applyMan = user?.userId ?? ''
        form.applyManName = user?.userName || ''
        form.orgName = user?.orgName || ''
        // 旧 util.getNowDate()（util.js:544-556）返回 yyyy-MM-dd
        form.applyDate = formatDateStr(new Date())
      }
    } finally {
      isInitializing.value = false
    }
  }

  /** 保存/提交前的字段校验（保存与提交均执行，旧 onSave:847-856、onSubmit:758-766） */
  function checkFormBeforeSaveOrSubmit(): boolean {
    const result = validateResumptionForm(form)
    if (!result.valid) {
      ElMessage.warning(result.message || '表单校验未通过')
      return false
    }
    return true
  }

  function getSaveSubmitPayload(nextStaffId?: string | number | null) {
    return buildResumptionPayload(form, attachs.value, nextStaffId)
  }

  const handleSave = () =>
    actionController.saveProcess({
      validate: checkFormBeforeSaveOrSubmit,
      onSave: async () => {
        const newInstId = await saveResumptionApi(getSaveSubmitPayload())
        // 旧 onSave:864 保存后回填 wfInstId
        if (newInstId !== null && newInstId !== undefined && newInstId !== '') {
          form.wfInstId = newInstId as string
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkFormBeforeSaveOrSubmit,
      onSubmit: (staffId) => submitResumptionApi(getSaveSubmitPayload(staffId))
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

  /** 非编辑态“查看”按钮跳转原休假流程（旧 showFlow:840-845） */
  function showOriginalFlow() {
    if (form.relevanceFlow === null || form.relevanceFlow === '') return
    router.push(`/flow/holiday?wfInstId=${form.relevanceFlow}`)
  }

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
    hourOptions,
    relevanceFlowOptions,
    holidayTypeOptions,
    defaultWfTitle,
    sections,
    sectionStatus,
    resumptionPendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    initForm,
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
