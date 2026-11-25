/**
 * 离职申请表单状态、联动与流程动作编排
 * 状态机、wfBaseMsg 组装与审批动作编排统一走 useHrStaffFlowBase；
 * 6 个审批环节交接弹窗与交接汇总抽离至 useResignHandover。
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FlowSectionItem } from '@/flow/types'
import {
  getResignApplyInfoApi,
  saveResignApplyApi,
  submitResignApplyApi,
  getProjectFormInfoForHrStaffApi,
  type ResignApplyDetailResponse
} from '@/api/flow/hr-staff'
import type { UploadedFileItem } from '@/api/file'
import { computeResignApplyProgress, normalizeImportanceValue } from './hrStaffProgress'
import { useHrStaffFlowBase, extractSavedWfInstId } from './useHrStaffFlowBase'
import { useResignHandover } from './useResignHandover'
import {
  buildResignDefWfTitle,
  buildResignSavePayload,
  checkResignBeforeSave,
  checkResignBeforeSubmit,
  createResignForm,
  isHandoverTacheCode,
  mapHaveCertificateName,
  mergeSelectedLicences,
  type ResignFormModel
} from './resignPure'
import {
  applyProjectSelection,
  clearProjectSelection,
  formatDateText,
  getTodayDateText,
  type HrStaffLicenceRow,
  type HrStaffProjectItem
} from '../types'

/** 把详情响应的单附件规整为单对象（兼容后端偶发返回数组形态） */
type ResignFileInfo = ResignApplyDetailResponse['fileInfo']

function normalizeAttach(fileInfo: ResignFileInfo): UploadedFileItem | null {
  if (Array.isArray(fileInfo)) return fileInfo[0] ?? null
  if (fileInfo && typeof fileInfo === 'object') return fileInfo as UploadedFileItem
  return null
}

export function useResignApplyForm() {
  const form = reactive<ResignFormModel>(createResignForm())
  const licences = ref<HrStaffLicenceRow[]>([])
  const attach = ref<UploadedFileItem | null>(null)
  const licenceSelectVisible = ref(false)
  const projectSelectVisible = ref(false)

  const base = useHrStaffFlowBase(form)
  const handover = useResignHandover({
    form,
    opinion: base.opinion,
    tacheCode: base.tacheCode,
    handleFinishProc: base.handleFinishProc
  })

  const isFormEdit = computed(() => base.flowState.value.isFormEdit)
  const isHandOver = computed(() => isHandoverTacheCode(base.tacheCode.value))
  const showCertificateRow = computed(
    () => !base.flowState.value.isH && !base.flowState.value.isOprate
  )
  const defWfTitle = computed(() => buildResignDefWfTitle(form))

  /** 表单分节导航（证照区块与交接汇总区块按状态动态出现，动态顺序编号避免跳号与撞号） */
  const sections = computed<FlowSectionItem[]>(() => {
    const list: FlowSectionItem[] = []
    const pushSection = (id: string, title: string, subtitle: string) => {
      list.push({ id, number: String(list.length + 1).padStart(2, '0'), title, subtitle })
    }
    pushSection('section-base', '离职申请单', '发起人离职信息与离职原因')
    if (licences.value.length > 0) {
      pushSection('section-licences', '在公司注册的证照信息', '发起人在公司注册的证照清单')
    }
    pushSection('section-attach', '离职申请表', '请上传《离职申请表》附件')
    if (handover.handoverSummaryVisible.value) {
      pushSection('section-handover', '交接汇总', '各部门交接结果（只读）')
    }
    return list
  })

  const progressState = computed(() =>
    computeResignApplyProgress({
      form,
      showCertificateRow: showCertificateRow.value,
      licences: licences.value,
      attach: attach.value,
      handoverSummaryVisible: handover.handoverSummaryVisible.value,
      state: base.flowState.value
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const saveHint = computed(() => progressState.value.saveHint)

  // haveCertificate === '0' 时清空证照清单
  watch(
    () => form.haveCertificate,
    (val) => {
      if (val === '0') licences.value = []
    }
  )

  async function loadDetail(wfInstId: string) {
    const res = await getResignApplyInfoApi(wfInstId)
    for (const source of [res.wfBaseMsg, res.resignApply]) {
      if (!source) continue
      for (const [key, value] of Object.entries(source)) {
        if (Object.prototype.hasOwnProperty.call(form, key)) Reflect.set(form, key, value)
      }
    }
    form.importance = normalizeImportanceValue(form.importance)
    if (form.haveCertificate != null && form.haveCertificate !== '') {
      form.haveCertificate = String(form.haveCertificate)
    }
    attach.value = normalizeAttach(res.fileInfo)
    licences.value = (res.licenceInfos || []).map((item) => ({
      ...item,
      expiration: formatDateText(item.expiration)
    }))
    if (form.haveCertificate === '0') licences.value = []
    form.applyDate = formatDateText(form.applyDate)
    form.hireDate = formatDateText(form.hireDate)
    form.expectedDepartureTime = formatDateText(form.expectedDepartureTime)
    form.haveCertificateName = mapHaveCertificateName(form.haveCertificate)
    if (String(form.projectId ?? '') !== '') {
      try {
        const project = await getProjectFormInfoForHrStaffApi(form.projectId as number | string)
        form.projectName = project?.projectName ?? ''
      } catch {
        // 项目详情拉取失败时保留详情接口返回的原始值
      }
    }
  }

  function resetFormState() {
    Object.assign(form, createResignForm())
    handover.resetHandoverState()
    licences.value = []
    attach.value = null
    licenceSelectVisible.value = false
    projectSelectVisible.value = false
    base.resetBaseState()
  }

  async function init() {
    resetFormState()
    const wfInstId = base.routeWfInstId.value
    if (wfInstId) {
      form.wfInstId = wfInstId
      try {
        await loadDetail(wfInstId)
      } catch {
        // 详情加载失败时保持新建态默认值，错误由全局拦截器提示
      }
      return
    }
    base.fillCreateDefaults()
    // 共享基座 fillCreateDefaults 未回填所在岗位，本地补齐供 defWfTitle 使用
    form.stationName = base.currentStationName.value
  }

  watch(
    () => [
      base.route.query.wfInstId,
      base.route.query.wfId,
      base.route.query.taskId,
      base.route.query.procInstId,
      base.route.query.tacheCode,
      base.route.query.isH
    ],
    () => void init()
  )

  onMounted(init)

  const addLicence = () => (licenceSelectVisible.value = true)

  function onLicenceSelectConfirm(selected: HrStaffLicenceRow[]) {
    licenceSelectVisible.value = false
    const rows =
      licences.value.length === 0
        ? selected.map((item) => ({ ...item, expiration: getTodayDateText() }))
        : selected
    licences.value = mergeSelectedLicences(licences.value, rows)
  }

  async function onDeleteLicence(index: number) {
    try {
      await ElMessageBox.confirm('您确认删除该条数据吗？', '提示', { type: 'warning' })
    } catch {
      return
    }
    licences.value.splice(index, 1)
  }

  function onLicenceExpirationChange(index: number, value: string) {
    const row = licences.value[index]
    if (row) row.expiration = value
  }

  const onAttachChange = (file: UploadedFileItem | null) => (attach.value = file)
  const doSelectProject = () => (projectSelectVisible.value = true)

  function onProjectConfirm(project: HrStaffProjectItem) {
    projectSelectVisible.value = false
    applyProjectSelection(form, project)
  }

  const onProjectCancel = () => (projectSelectVisible.value = false)
  const clearProject = () => clearProjectSelection(form)

  const handleSave = () =>
    base.handleSave({
      validate: () => {
        const message = checkResignBeforeSave({ form, licences: licences.value })
        if (message) {
          ElMessage.warning(message)
          return false
        }
        return true
      },
      onSave: async () => {
        const result = await saveResignApplyApi(
          buildResignSavePayload({ form, licences: licences.value, attach: attach.value })
        )
        base.applySavedWfInstId(extractSavedWfInstId(result))
      }
    })

  const handleSubmit = () =>
    base.handleSubmit({
      taskId: base.routeTaskId.value,
      validate: () => {
        const message = checkResignBeforeSubmit({
          form,
          licences: licences.value,
          attach: attach.value
        })
        if (message) {
          ElMessage.warning(message)
          return false
        }
        return true
      },
      onSubmit: (nextStaffId) => {
        if (nextStaffId !== undefined && nextStaffId !== null) {
          form.nextStaffId = nextStaffId
        }
        return submitResignApplyApi(
          buildResignSavePayload({ form, licences: licences.value, attach: attach.value })
        )
      }
    })

  function handleFinishProcOrHandover() {
    if (isHandOver.value) {
      handover.onHandOver()
      return
    }
    void base.handleFinishProc()
  }

  return {
    form,
    defWfTitle,
    attach,
    licences,
    exchangeForms: handover.exchangeForms,
    sections,
    sectionStatus,
    saveHint,
    isFormEdit,
    isHandOver,
    showCertificateRow,
    handoverSummaryVisible: handover.handoverSummaryVisible,
    licenceSelectVisible,
    projectSelectVisible,
    certExchangeVisible: handover.certExchangeVisible,
    certFeeExchangeVisible: handover.certFeeExchangeVisible,
    deptExchangeVisible: handover.deptExchangeVisible,
    adminExchangeVisible: handover.adminExchangeVisible,
    financeExchangeVisible: handover.financeExchangeVisible,
    hrExchangeVisible: handover.hrExchangeVisible,
    route: base.route,
    opinion: base.opinion,
    switchType: base.switchType,
    flowState: base.flowState,
    actionController: base.actionController,
    shellActions: base.shellActions,
    init,
    handleSave,
    handleSubmit,
    handleFinishProc: base.handleFinishProc,
    handleFinishProcOrHandover,
    handleBackDirect: base.handleBackDirect,
    handleRecall: base.handleRecall,
    handleCancel: base.handleCancel,
    handlePrint: base.handlePrint,
    onHandOver: handover.onHandOver,
    confirmHandover: handover.confirmHandover,
    onExchangeFieldChange: handover.onExchangeFieldChange,
    showHandoverSummary: handover.showHandoverSummary,
    addLicence,
    onLicenceSelectConfirm,
    onDeleteLicence,
    onLicenceExpirationChange,
    onAttachChange,
    doSelectProject,
    onProjectConfirm,
    onProjectCancel,
    clearProject
  }
}
