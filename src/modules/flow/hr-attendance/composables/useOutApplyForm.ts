/**
 * 外出申请流程表单状态与流程动作编排
 * 落实 LI-059（isInitializing 守卫替代轮询锁）。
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
  formatDateStr,
  formatDateToHHmm
} from './useAttendanceFlowShared'
import { buildOutApplyProgress, resolveAttendanceSaveHint } from './attendanceProgress'
import { createDefaultOutForm, type OutApplyFormData } from '../types'
import {
  buildOutWfTitle,
  calculateOutTotalHours,
  checkOutSupplementTimeLimit,
  formatOutDate,
  parseOutDate,
  validateOutEndDateChange,
  validateOutEndHourChange,
  validateOutForm
} from './outApplyPure'

export type { OutApplyFormData }
export {
  buildOutWfTitle,
  calculateOutTotalHours,
  checkOutSupplementTimeLimit,
  formatOutDate,
  parseOutDate,
  validateOutEndDateChange,
  validateOutEndHourChange,
  validateOutForm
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
      // 编辑态：回填 Date 并拆出 beginHour/endHour
      form.beginDate = formatOutDate(detail.beginDate)
      form.beginHour = detail.beginDate ? formatDateToHHmm(parseOutDate(detail.beginDate)!) : ''
      form.endDate = formatOutDate(detail.endDate)
      form.endHour = detail.endDate ? formatDateToHHmm(parseOutDate(detail.endDate)!) : ''
    } else {
      // 只读态：格式化为 yyyy-MM-dd hh:mm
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
