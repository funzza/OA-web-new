/**
 * 离职申请表单状态、联动与流程动作编排
 * 对照旧前端 ResignApply.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 新建 / 详情初始化：:1022-1051、:1089-1131
 * - 交接入口与证书费用预填：:1395-1442
 * - 6 个交接保存与完整性校验：:1567-1655
 * - 交接汇总回填：:1661-1693
 * - 保存 / 提交：:1191-1348
 * 状态机、wfBaseMsg 组装与审批动作编排统一走 useHrStaffFlowBase（共享地基，只读复用）。
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FlowSectionItem } from '@/flow/types'
import {
  getResignApplyInfoApi,
  saveResignApplyApi,
  submitResignApplyApi,
  getCertExchangeApi,
  saveCertExchangeApi,
  saveCertFeeExchangeApi,
  saveDeptExchangeApi,
  saveAdminExchangeApi,
  saveFinanceExchangeApi,
  saveHrExchangeApi,
  getHandoverResApi,
  getProjectFormInfoForHrStaffApi,
  type ResignApplyDetailResponse
} from '@/api/flow/hr-staff'
import type { UploadedFileItem } from '@/api/file'
import { computeResignApplyProgress, normalizeImportanceValue } from './hrStaffProgress'
import { useHrStaffFlowBase, extractSavedWfInstId } from './useHrStaffFlowBase'
import {
  applyHandoverSummary,
  buildResignDefWfTitle,
  buildResignSavePayload,
  checkResignBeforeSave,
  checkResignBeforeSubmit,
  createResignExchangeForms,
  createResignForm,
  getHandoverTacheMeta,
  isHandoverTacheCode,
  mapHaveCertificateName,
  mergeSelectedLicences,
  validateHandoverRes,
  type ResignExchangeFormKey,
  type ResignExchangeForms,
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

/** 把详情响应的单附件规整为单对象（旧代码直接赋 fileInfo，可能为数组，见汇报） */
type ResignFileInfo = ResignApplyDetailResponse['fileInfo']

function normalizeAttach(fileInfo: ResignFileInfo): UploadedFileItem | null {
  if (Array.isArray(fileInfo)) return fileInfo[0] ?? null
  if (fileInfo && typeof fileInfo === 'object') return fileInfo as UploadedFileItem
  return null
}

export function useResignApplyForm() {
  const form = reactive<ResignFormModel>(createResignForm())
  const exchangeForms = reactive<ResignExchangeForms>(createResignExchangeForms())
  const licences = ref<HrStaffLicenceRow[]>([])
  const attach = ref<UploadedFileItem | null>(null)

  const certExchangeVisible = ref(false)
  const certFeeExchangeVisible = ref(false)
  const deptExchangeVisible = ref(false)
  const adminExchangeVisible = ref(false)
  const financeExchangeVisible = ref(false)
  const hrExchangeVisible = ref(false)
  const licenceSelectVisible = ref(false)
  const projectSelectVisible = ref(false)
  const handoverSummaryVisible = ref(false)

  const base = useHrStaffFlowBase(form)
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
    if (handoverSummaryVisible.value) {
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
      handoverSummaryVisible: handoverSummaryVisible.value,
      state: base.flowState.value
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const saveHint = computed(() => progressState.value.saveHint)

  // 旧 ok 计算属性的副作用：haveCertificate === '0' 时清空证照（旧 :932-938）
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
    // 旧 ok 计算属性副作用：haveCertificate === '0' 时证照不入表（旧 :932-938）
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
    Object.assign(exchangeForms, createResignExchangeForms())
    licences.value = []
    attach.value = null
    closeHandoverDialogs()
    licenceSelectVisible.value = false
    projectSelectVisible.value = false
    handoverSummaryVisible.value = false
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
    // 共享基座 fillCreateDefaults 未回填所在岗位（旧 :1038），本地补齐供 defWfTitle 使用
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

  function closeHandoverDialogs() {
    certExchangeVisible.value = false
    certFeeExchangeVisible.value = false
    deptExchangeVisible.value = false
    adminExchangeVisible.value = false
    financeExchangeVisible.value = false
    hrExchangeVisible.value = false
  }

  function openHandoverDialog(formKey: ResignExchangeFormKey) {
    certExchangeVisible.value = formKey === 'certExchangeForm'
    certFeeExchangeVisible.value = formKey === 'certFeeExchangeForm'
    deptExchangeVisible.value = formKey === 'deptExchangeForm'
    adminExchangeVisible.value = formKey === 'adminExchangeForm'
    financeExchangeVisible.value = formKey === 'financeExchangeForm'
    hrExchangeVisible.value = formKey === 'hrExchangeForm'
  }

  // 交接入口（旧 onHandOver :1395-1431）
  function onHandOver() {
    if (!base.opinion.value.trim()) {
      ElMessage.warning('请填写您的审批意见或建议')
      return
    }
    const meta = getHandoverTacheMeta(base.tacheCode.value)
    if (!meta) return
    if (meta.formKey === 'certFeeExchangeForm') {
      void prefillCertExchange()
      return
    }
    openHandoverDialog(meta.formKey)
  }

  // 证书费用环节先拉取三类证书交接情况预填（旧 certFeeExchangeModalShow :1433-1442）
  async function prefillCertExchange() {
    certFeeExchangeVisible.value = true
    try {
      const res = await getCertExchangeApi(form.handoverId)
      exchangeForms.certExchangeForm.professionalCertificatesEntry =
        res.professionalCertificatesEntry ?? ''
      exchangeForms.certExchangeForm.jobTitleCertificatesEntry = res.jobTitleCertificatesEntry ?? ''
      exchangeForms.certExchangeForm.functionalDepartmentCertificatesEntry =
        res.functionalDepartmentCertificatesEntry ?? ''
    } catch {
      // 预填失败时保留原值，交由用户手动填写
    }
  }

  function callHandoverSaveApi(formKey: ResignExchangeFormKey): Promise<unknown> {
    const handoverId = form.handoverId
    switch (formKey) {
      case 'certExchangeForm':
        return saveCertExchangeApi({ ...exchangeForms.certExchangeForm, handoverId })
      case 'certFeeExchangeForm':
        return saveCertFeeExchangeApi({ ...exchangeForms.certFeeExchangeForm, handoverId })
      case 'deptExchangeForm':
        return saveDeptExchangeApi({ ...exchangeForms.deptExchangeForm, handoverId })
      case 'adminExchangeForm':
        return saveAdminExchangeApi({ ...exchangeForms.adminExchangeForm, handoverId })
      case 'financeExchangeForm':
        return saveFinanceExchangeApi({ ...exchangeForms.financeExchangeForm, handoverId })
      case 'hrExchangeForm':
        return saveHrExchangeApi({ ...exchangeForms.hrExchangeForm, handoverId })
    }
  }

  // 交接保存：组装表单 + handoverId → 完整性校验 → 保存 → 调度提交（旧 :1567-1646）
  async function confirmHandover(formKey: ResignExchangeFormKey) {
    const payload = {
      ...exchangeForms[formKey],
      handoverId: form.handoverId
    }
    if (!validateHandoverRes(payload)) {
      ElMessage.warning('请完整填写交接相关信息')
      return
    }
    closeHandoverDialogs()
    try {
      await callHandoverSaveApi(formKey)
    } catch {
      // 保存失败不进入调度提交
      return
    }
    await base.handleFinishProc()
  }

  function onExchangeFieldChange(formKey: ResignExchangeFormKey, key: string, value: string) {
    const target = exchangeForms[formKey]
    if (key in target) {
      Reflect.set(target, key, value)
    }
  }

  // 交接汇总（旧 onHandoverResShow :1661-1693；旧为第 4 页签，新框架改为表单区内区块）
  async function showHandoverSummary() {
    handoverSummaryVisible.value = true
    try {
      const res = await getHandoverResApi(form.handoverId)
      applyHandoverSummary(exchangeForms, res)
    } catch {
      // 汇总拉取失败时保持空值展示
    }
  }

  const addLicence = () => (licenceSelectVisible.value = true)

  // 证照选择确定（旧 onModRowClick + onEditOk :1510-1542）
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
        // 旧 ResignApply.vue:1344 直接取 res.data 作为 wfInstId（响应体即 ID 本身）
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

  // 旧模板 :22-23 的两个「提交」按钮（调度 / 交接）合并为框架统一提交按钮
  function handleFinishProcOrHandover() {
    if (isHandOver.value) {
      onHandOver()
      return
    }
    void base.handleFinishProc()
  }

  return {
    form,
    defWfTitle,
    attach,
    licences,
    exchangeForms,
    sections,
    sectionStatus,
    saveHint,
    isFormEdit,
    isHandOver,
    showCertificateRow,
    handoverSummaryVisible,
    licenceSelectVisible,
    projectSelectVisible,
    certExchangeVisible,
    certFeeExchangeVisible,
    deptExchangeVisible,
    adminExchangeVisible,
    financeExchangeVisible,
    hrExchangeVisible,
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
    onHandOver,
    confirmHandover,
    onExchangeFieldChange,
    showHandoverSummary,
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
