/**
 * 检测业务报告出具审批表单状态与流程动作编排
 * 对照旧前端：admin_office/ProjectCachetSubjectReport.vue（971 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * - init :507-529、项目列表 getProjectList :535-549、详情 getDetail :552-579
 * - 服务类别联动 bindSubjectList :581-657、提交 doSubmit :660-675、载荷 getUploadData :708-743
 * - 保存 onSave :744-762、提交 onSubmit :764-791、双模式 manualInput/selection :944-957
 * 落实：L2（保存成功 toast 保持旧文案「提交成功！」）、L7（附件非空校验前置）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getLabDetailListApi,
  getSubjectReportInfoApi,
  saveSubjectReportApi,
  submitSubjectReportApi
} from '@/api/flow/admin-seal-licence'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type {
  LabDetailProjectItem,
  SubjectReportFormData,
  SubjectReportProjectOption,
  SubjectReportSubjectOption,
  UploadedFileItem
} from '../types'
import { formatDateDisplay, getTodayDateStr } from '../utils/date'
import {
  assignDetailFields,
  buildSubjectReportProjectOptions,
  buildSubjectReportSubjectOptions,
  buildSubjectReportWfTitle,
  createInitialSubjectReportForm,
  filterSubjectReportProjects
} from './sealSpecial'
import {
  buildSubjectReportSavePayload,
  validateSubjectReportSubmitForm
} from './sealSpecialPayload'
import { hasNonEmptyValue, resolveSealLicenceSaveHint } from './formProgress'

export function useSubjectReportFlowForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  // 项目名称输入模式：false 下拉选择（默认）/ true 手动输入（旧 showEdit :402）
  const showEdit = ref(false)
  const searchQuery = ref('')
  const projectList = ref<LabDetailProjectItem[]>([])
  const subjectOptions = ref<SubjectReportSubjectOption[]>([])

  const form = reactive<SubjectReportFormData>(
    createInitialSubjectReportForm(
      (route.query.wfInstId as string) || '',
      (route.query.wfId as string) || ''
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

  // 旧页面打印按钮为注释态（:16），不传 canPrint 即不显示打印
  const flowActions = computed(() => resolveFlowActions(flowState.value))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  const defaultWfTitle = computed(() =>
    buildSubjectReportWfTitle(form.applyManName, form.projectName)
  )
  const projectOptions = computed<SubjectReportProjectOption[]>(() =>
    buildSubjectReportProjectOptions(projectList.value)
  )
  const filteredProjectOptions = computed<SubjectReportProjectOption[]>(() =>
    filterSubjectReportProjects(projectOptions.value, searchQuery.value)
  )
  const projectPlaceholder = computed(() =>
    !hasNonEmptyValue(form.projectId) && hasNonEmptyValue(form.projectName)
      ? String(form.projectName)
      : '请选择项目（支持输入关键词筛选）'
  )

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '申报基础信息',
      subtitle: '流程标题、申请人与委托单位'
    },
    {
      id: 'section-report',
      number: '02',
      title: '项目与报告信息',
      subtitle: '项目名称、服务类别、报告编号与出具日期'
    },
    { id: 'section-attach', number: '03', title: '附件区域', subtitle: '合同报告上传与查看' }
  ]

  const basePendingCount = computed(() => (hasNonEmptyValue(form.client) ? 0 : 1))

  const reportPendingCount = computed(() => {
    let missing = 0
    if (!hasNonEmptyValue(form.reportCode)) missing += 1
    if (!hasNonEmptyValue(form.outputTime)) missing += 1
    return missing
  })

  const attachPendingCount = computed(() => (attachs.value.length > 0 ? 0 : 1))

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': basePendingCount.value === 0 ? 'done' : 'todo',
    'section-report': reportPendingCount.value === 0 ? 'done' : 'todo',
    'section-attach': attachPendingCount.value === 0 ? 'done' : 'todo'
  }))

  const saveHint = computed(() => {
    const missingLabels: string[] = []
    if (!hasNonEmptyValue(form.client)) missingLabels.push('委托单位')
    if (!hasNonEmptyValue(form.reportCode)) missingLabels.push('报告编号')
    if (!hasNonEmptyValue(form.outputTime)) missingLabels.push('报告出具日期')
    if (attachs.value.length === 0) missingLabels.push('合同报告附件')
    return resolveSealLicenceSaveHint(flowState.value, missingLabels)
  })

  /** 依据所选项目重建服务类别下拉项（旧 bindSubjectList :581-657） */
  function rebuildSubjectOptions(projectId: unknown) {
    const matched = projectList.value.find((item) => String(item.projectId) === String(projectId))
    subjectOptions.value = buildSubjectReportSubjectOptions(matched?.subjectList || [])
  }

  /** 项目下拉变更（旧 watch :476-483） */
  function handleProjectIdChange(val: string | number | null | undefined) {
    form.projectId = (val ?? '') as string | number
    const matched = projectOptions.value.find((opt) => String(opt.value) === String(val))
    form.projectName = matched ? matched.text : ''
    rebuildSubjectOptions(form.projectId)
    // 清空已选科目，避免项目切换后科目名残留（旧代码未清，属联动缺陷，此处收敛）
    form.subjectId = ''
    form.subjectName = ''
  }

  /** 服务类别下拉变更（旧 watch :485-491） */
  function handleSubjectIdChange(val: string | number | null | undefined) {
    form.subjectId = (val ?? '') as string | number
    const matched = subjectOptions.value.find((opt) => String(opt.value) === String(val))
    form.subjectName = matched ? matched.text : ''
  }

  /** 切换手动输入模式（旧 manualInput :944-950） */
  function toggleManualInput() {
    form.projectId = ''
    form.subjectId = ''
    form.projectName = ''
    form.subjectName = ''
    searchQuery.value = ''
    showEdit.value = true
  }

  /** 切回下拉选择模式（旧 selection :951-957） */
  function toggleSelectMode() {
    form.projectId = ''
    form.subjectId = ''
    form.projectName = ''
    form.subjectName = ''
    searchQuery.value = ''
    showEdit.value = false
  }

  /** 拉取检测项目明细列表（旧 getProjectList :535-549） */
  async function loadProjectList() {
    const list = await getLabDetailListApi()
    projectList.value = Array.isArray(list) ? list : []
  }

  /** 详情回填（旧 getDetail :552-579） */
  async function loadDetail() {
    if (!form.wfInstId || Number(form.wfInstId) <= 0) return
    const detail = await getSubjectReportInfoApi(form.wfInstId)
    attachs.value = [...((detail.attachList as UploadedFileItem[]) || [])]
    assignDetailFields(form, detail.wfBaseMsg)
    assignDetailFields(form, detail.labCcSubjectReportExtend)
    form.outputTime = formatDateDisplay(form.outputTime)
    // 回填的 projectId/subjectId/subjectName 均为服务端返回值，仅重建下拉项不清空
    rebuildSubjectOptions(form.projectId)
  }

  async function initForm() {
    const instId = (route.query.wfInstId as string) || ''
    Object.assign(form, createInitialSubjectReportForm(instId, (route.query.wfId as string) || ''))
    attachs.value = []
    showEdit.value = false
    searchQuery.value = ''
    subjectOptions.value = []
    opinion.value = ''
    switchType.value = 1

    await loadProjectList()
    if (instId) {
      form.wfInstId = instId
      await loadDetail()
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = getTodayDateStr()
      const user = authStore.userInfo
      form.applyManName = user?.userName || ''
      form.applyMan = (user?.userId as string) || ''
      form.orgName = user?.orgName || ''
    }
  }

  function getSaveSubmitPayload(nextStaffId?: number | string | null) {
    return buildSubjectReportSavePayload({
      form,
      attachs: attachs.value,
      wfTitle: defaultWfTitle.value,
      nextStaffId
    })
  }

  /** 提交前校验（旧 :767 validateForm + :664-667 doSubmit，L7 前置） */
  function checkSubmitForm(): boolean {
    const result = validateSubjectReportSubmitForm(form, attachs.value)
    if (!result.valid) {
      ElMessage.warning(result.message || '表单校验未通过')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 :757 保存成功 toast 文案为「提交成功！」（核对表 L2，原样承接不擅改）
      successMessage: '提交成功！',
      onSave: async () => {
        await saveSubjectReportApi(getSaveSubmitPayload())
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkSubmitForm,
      onSubmit: (staffId) => submitSubjectReportApi(getSaveSubmitPayload(staffId))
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
    initForm,
    attachs,
    opinion,
    switchType,
    showEdit,
    searchQuery,
    projectOptions,
    filteredProjectOptions,
    subjectOptions,
    projectPlaceholder,
    sections,
    sectionStatus,
    basePendingCount,
    reportPendingCount,
    attachPendingCount,
    saveHint,
    defaultWfTitle,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    handleProjectIdChange,
    handleSubjectIdChange,
    toggleManualInput,
    toggleSelectMode,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel
  }
}
