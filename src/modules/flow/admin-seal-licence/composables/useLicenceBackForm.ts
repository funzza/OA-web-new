/**
 * 证照归还申请表单状态与流程动作编排（任务卡 T-0049 流程 2）
 * 对照旧前端 LicenceBackApply.vue（752 行）：
 * - 382-403（init 字典与新建/详情分支）、444-474（getDetail 回填）
 * - 407-424（未归还原因编辑弹窗）、475-481（changeReason）、509-527（选单回填与待归还清单）
 * - 550-577（initformInfo）、578-641（doSubmit/onSubmit/onSave）
 * 保存不做表单校验（旧校验代码被注释，保持原状）
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getDictValuesApi, type DictValueItem } from '@/api'
import {
  getLicenceBackInfoApi,
  listLendLicencesApi,
  saveLicenceBackApi,
  submitLicenceBackApi,
  type LicenceBackDetail,
  type LicenceLendRow
} from '@/api/flow/admin-seal-licence'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { DictValueOption, LicenceBackFormData, LicenceUseApplyRow } from '../types'
import { formatDateDisplay, getTodayDateStr } from '../utils/date'
import {
  buildLicenceBackPayload,
  buildLicenceBackWfTitle,
  createInitialLicenceBackForm,
  toFormDateValue,
  validateLicenceBackForSubmit,
  withLendRowDefaults
} from './licence-pure'
import { hasNonEmptyValue, resolveSealLicenceSaveHint } from './formProgress'

/** 证照归还申请表单组合式函数（对齐 useHolidayForm 固定模式） */
export function useLicenceBackForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const isInitializing = ref(true)
  const switchType = ref(1)
  const opinion = ref('')
  const selLicences = ref<LicenceLendRow[]>([])
  const reasonList = ref<DictValueOption[]>([])
  const showApplyModal = ref(false)
  const showReasonModal = ref(false)
  const editIndex = ref<number | null>(null)

  const form = reactive<LicenceBackFormData>(
    createInitialLicenceBackForm(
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

  // 旧页面打印按钮为注释态，不传 canPrint（打印不显示）
  const flowActions = computed(() => resolveFlowActions(flowState.value))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  const defWfTitle = computed(() =>
    buildLicenceBackWfTitle({
      wfInstId: form.wfInstId,
      useWfTitle: form.useWfTitle,
      applyManName: form.applyManName,
      detailWfTitle: form.wfTitle
    })
  )

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题自动生成' },
    { id: 'section-usewf', number: '02', title: '证照申请单', subtitle: '选择待归还的证照申请单' },
    { id: 'section-apply', number: '03', title: '申请信息', subtitle: '申请人、部门与返还日期' },
    {
      id: 'section-licences',
      number: '04',
      title: '证照清单',
      subtitle: '按申请单拉取的待归还证照'
    }
  ]

  const useWfPendingCount = computed(() => (hasNonEmptyValue(form.useWfTitle) ? 0 : 1))
  const applyPendingCount = computed(() => (hasNonEmptyValue(form.backDate) ? 0 : 1))

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': 'done',
    'section-usewf': useWfPendingCount.value === 0 ? 'done' : 'todo',
    'section-apply': applyPendingCount.value === 0 ? 'done' : 'todo',
    'section-licences': selLicences.value.length > 0 ? 'done' : 'optional'
  }))

  const saveHint = computed(() => {
    const missingLabels: string[] = []
    if (useWfPendingCount.value > 0) missingLabels.push('证照申请单')
    if (applyPendingCount.value > 0) missingLabels.push('返还日期')
    return resolveSealLicenceSaveHint(flowState.value, missingLabels)
  })

  /** 未归还原因中文名（旧 changeReason） */
  function findReasonName(value: unknown): string {
    const match = reasonList.value.find((item) => String(item.keyValue) === String(value))
    return match ? String(match.valueName ?? '') : ''
  }

  /** 详情回填：按字段名显式赋值（禁止旧式 hasOwnProperty 遍历） */
  function applyDetail(detail: LicenceBackDetail) {
    const wf = detail.wfBaseMsg || {}
    const back = detail.licenceBack || {}

    selLicences.value = detail.licences || []

    form.wfTitle = wf.wfTitle || ''
    form.importance =
      wf.importance !== undefined && wf.importance !== null ? String(wf.importance) : '1'
    form.wfId = (wf.wfId as string) || (route.query.wfId as string) || null
    form.entId = back.entId ?? ''
    form.useWfInstId = back.useWfInstId ?? ''
    form.useWfTitle = back.useWfTitle || ''
    form.projectName = back.projectName || ''
    form.projectCode = back.projectCode || ''
    form.remark = back.remark || ''
    form.applyMan = back.applyMan ?? wf.applyMan ?? ''
    form.applyManName = back.applyManName ?? wf.applyManName ?? ''
    form.orgName = back.orgName ?? wf.orgName ?? ''
    // 旧代码：申请日期取 licenceBack.createTime 格式化
    form.applyDate = formatDateDisplay(back.createTime)
    // 编辑态为 Date 对象、只读态为 'YYYY-MM-DD' 展示串
    form.backDate = toFormDateValue(back.backDate, isFormEdit.value)
  }

  async function loadDetail(wfInstId: string | number) {
    const detail = await getLicenceBackInfoApi(wfInstId)
    applyDetail(detail)
  }

  async function initForm() {
    isInitializing.value = true
    try {
      const instId = route.query.wfInstId
      Object.assign(
        form,
        createInitialLicenceBackForm(
          (instId as string) || null,
          (route.query.wfId as string) || null
        )
      )
      selLicences.value = []
      editIndex.value = null
      opinion.value = ''
      switchType.value = 1

      // 未归还原因字典（旧 getDictValByKeyCode('notBackReason')）
      try {
        const dictRes = await getDictValuesApi('notBackReason')
        reasonList.value = Array.isArray(dictRes) ? (dictRes as DictValueItem[]) : []
      } catch {
        reasonList.value = []
      }

      if (instId && Number(instId) > 0) {
        form.wfInstId = instId as string
        await loadDetail(instId as string)
      } else {
        const u = authStore.userInfo
        form.wfId = (route.query.wfId as string) || null
        form.applyDate = getTodayDateStr()
        form.applyManName = u?.userName || ''
        form.applyMan = (u?.userId as string) || ''
        form.orgName = u?.orgName || ''
      }
    } finally {
      isInitializing.value = false
    }
  }

  /* ---------------- 证照申请单选弹窗（旧 doSelectProject/onProjectOk） ---------------- */

  function onApplySelected(row: LicenceUseApplyRow) {
    form.useWfInstId = (row.wfInstId ?? '') as string | number
    form.useWfTitle = row.wfTitle || ''
    form.projectName = row.projectName || ''
    showApplyModal.value = false
    loadLendLicences()
  }

  /** 拉取待归还证照清单（旧 getLicenceList） */
  async function loadLendLicences() {
    try {
      const res = await listLendLicencesApi({ wfInstId: form.useWfInstId as string })
      selLicences.value = (res || []).map(withLendRowDefaults)
    } catch {
      selLicences.value = []
    }
  }

  /* ---------------- 未归还原因编辑弹窗（旧 onUpdateLicence/onEditOk） ---------------- */

  /** 当前编辑行（弹窗回显） */
  const currentReasonRow = computed(() =>
    editIndex.value === null ? null : (selLicences.value[editIndex.value] ?? null)
  )

  function openReasonEdit(index: number) {
    const row = selLicences.value[index]
    if (!row) return
    editIndex.value = index
    showReasonModal.value = true
  }

  function onReasonConfirm(payload: { notBackReason?: string | number; remark?: string }) {
    if (editIndex.value === null) return
    const row = selLicences.value[editIndex.value]
    if (!row) return
    row.remark = payload.remark ?? ''
    row.notBackReason = payload.notBackReason ?? ''
    row.notBackReasonName = findReasonName(payload.notBackReason)
    showReasonModal.value = false
  }

  /* ---------------- 保存/提交（旧 onSave/onSubmit） ---------------- */

  // 保存不做表单校验（旧校验被注释，保持）
  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const res = await saveLicenceBackApi(
          buildLicenceBackPayload(form, selLicences.value, defWfTitle.value)
        )
        if (res !== undefined && res !== null && res !== '') {
          form.wfInstId = res as string
          // 旧代码保存成功后按新 wfInstId 重新拉取详情
          await loadDetail(res as string)
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const res = validateLicenceBackForSubmit(form)
        if (!res.valid) {
          ElMessage.warning(res.message || '表单校验未通过')
          return false
        }
        return true
      },
      onSubmit: (staffId) =>
        submitLicenceBackApi(
          buildLicenceBackPayload(form, selLicences.value, defWfTitle.value, staffId)
        )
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
  const handlePrint = () => actionController.printProcess()

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.isH,
      route.query.taskId,
      route.query.tacheCode
    ],
    () => {
      void initForm()
    }
  )

  onMounted(() => {
    void initForm()
  })

  return {
    form,
    selLicences,
    reasonList,
    showApplyModal,
    showReasonModal,
    opinion,
    switchType,
    sections,
    sectionStatus,
    useWfPendingCount,
    applyPendingCount,
    saveHint,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    defWfTitle,
    currentReasonRow,
    initForm,
    onApplySelected,
    openReasonEdit,
    onReasonConfirm,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
