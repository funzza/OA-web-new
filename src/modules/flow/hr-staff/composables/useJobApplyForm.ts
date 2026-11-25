/**
 * 求职申请表单状态与流程动作编排
 * 依据：D15（流程 6 状态量原样承接）、D18（逻辑与视图分离、单文件 ≤ 400 行）
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getJobApplyInfoApi,
  getProjectFormInfoForHrStaffApi,
  saveJobApplyApi,
  submitJobApplyApi
} from '@/api/flow/hr-staff'
import type { UploadedFileItem } from '@/api/file'
import {
  applyProjectSelection,
  clearProjectSelection,
  formatDateText,
  type HrStaffProjectItem
} from '../types'
import { useHrStaffFlowBase } from './useHrStaffFlowBase'
import { computeJobApplyProgress, normalizeImportanceValue } from './hrStaffProgress'
import {
  JOB_APPLY_CANDIDATE_FIELDS,
  JOB_APPLY_SECTIONS,
  JOB_APPLY_SUGGEST_FIELDS,
  buildJobApplyBaseFields,
  buildJobApplyProjectFields,
  createDefaultJobApplyForm,
  type JobApplyFormData
} from './jobApplyFields'
import {
  JOB_APPLY_REQUIRED_RULES,
  buildJobApplyDefaultWfTitle,
  buildJobApplySavePayload,
  extractSavedWfInstId,
  findRequiredFieldError,
  isBlankLike,
  mapIsProjectName,
  mapMaxEducationName,
  mapSexName,
  mergeFormValues
} from './jobRecruitPure'

export type { JobApplyFormData }

export function useJobApplyForm() {
  const form = reactive<JobApplyFormData>(createDefaultJobApplyForm())

  const attachs = ref<UploadedFileItem[]>([])
  const projectDialogVisible = ref(false)

  const {
    route,
    flowState,
    actionController,
    shellActions,
    opinion,
    switchType,
    routeWfInstId,
    routeTaskId,
    fillCreateDefaults,
    resetBaseState,
    applySavedWfInstId,
    handleSave: baseHandleSave,
    handleSubmit: baseHandleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  } = useHrStaffFlowBase(form)

  const isFormEdit = computed(() => flowState.value.isFormEdit)

  const defaultWfTitle = computed(() =>
    buildJobApplyDefaultWfTitle({
      applyManName: form.applyManName,
      name: form.name,
      post: form.post
    })
  )

  const baseFields = computed(() => buildJobApplyBaseFields(defaultWfTitle.value))
  const candidateFields = computed(() => JOB_APPLY_CANDIDATE_FIELDS)
  const projectFields = computed(() => buildJobApplyProjectFields(form.isProject))
  const suggestFields = computed(() => JOB_APPLY_SUGGEST_FIELDS)
  const sections = JOB_APPLY_SECTIONS

  const progressState = computed(() =>
    computeJobApplyProgress({
      form,
      attachCount: attachs.value.length,
      state: flowState.value
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const saveHint = computed(() => progressState.value.saveHint)

  function resetFormState() {
    Object.assign(form, createDefaultJobApplyForm())
    attachs.value = []
    projectDialogVisible.value = false
    resetBaseState()
  }

  async function loadDetail() {
    const wfInstId = form.wfInstId
    if (!wfInstId || !(Number(wfInstId) > 0)) return
    const detail = await getJobApplyInfoApi(wfInstId)
    const jobApply = detail?.jobApply ?? {}
    const wfBaseMsg = detail?.wfBaseMsg ?? {}
    attachs.value = Array.isArray(detail?.fileInfos) ? detail.fileInfos : []

    mergeFormValues(form, wfBaseMsg)
    mergeFormValues(form, jobApply)

    form.importance = normalizeImportanceValue(form.importance)
    if (form.sex !== '' && form.sex !== null && form.sex !== undefined) {
      form.sex = String(form.sex)
    }
    if (form.maxEducatiom !== '' && form.maxEducatiom !== null && form.maxEducatiom !== undefined) {
      form.maxEducatiom = String(form.maxEducatiom)
    }
    form.applyDate = formatDateText(form.applyDate)
    form.startDate1 = formatDateText(form.startDate1)
    form.startDate2 = formatDateText(form.startDate2)
    form.endDate1 = formatDateText(form.endDate1)
    form.endDate2 = formatDateText(form.endDate2)
    form.sexName = mapSexName(form.sex)
    form.maxEducatiomName = mapMaxEducationName(form.maxEducatiom)
    form.isProject = isBlankLike(form.projectId) ? '0' : '1'
    form.isProjectName = mapIsProjectName(form.isProject)

    if (!isBlankLike(form.projectId)) {
      try {
        const project = await getProjectFormInfoForHrStaffApi(form.projectId)
        form.projectName = project?.projectName ?? ''
      } catch {
        form.projectName = ''
      }
    }
  }

  async function initForm() {
    resetFormState()
    const instId = routeWfInstId.value
    if (instId) {
      form.wfInstId = instId
      await loadDetail()
    } else {
      fillCreateDefaults()
    }
  }

  function openProjectDialog() {
    // 未关联项目时不允许打开选择弹窗
    if (String(form.isProject) === '0') return
    projectDialogVisible.value = true
  }

  function handleProjectConfirm(project: HrStaffProjectItem) {
    applyProjectSelection(form, project)
    projectDialogVisible.value = false
  }

  function handleProjectCancel() {
    projectDialogVisible.value = false
  }

  function handleClearProject() {
    clearProjectSelection(form)
  }

  function validateBeforeSaveOrSubmit(): boolean {
    const message = findRequiredFieldError(form, JOB_APPLY_REQUIRED_RULES)
    if (message) {
      ElMessage.warning(message)
      return false
    }
    return true
  }

  function buildPayload() {
    return buildJobApplySavePayload({
      form,
      wfTitle: defaultWfTitle.value,
      fileInfos: attachs.value
    })
  }

  const handleSave = () =>
    baseHandleSave({
      validate: validateBeforeSaveOrSubmit,
      onSave: async () => {
        const res = await saveJobApplyApi(buildPayload())
        applySavedWfInstId(extractSavedWfInstId(res))
      }
    })

  const handleSubmit = () =>
    baseHandleSubmit({
      taskId: routeTaskId.value,
      validate: validateBeforeSaveOrSubmit,
      onSubmit: async (nextStaffId) => {
        // 旧 selDealManOk 先把选中的处理人写回 form.nextStaffId 再提交
        if (nextStaffId !== undefined && nextStaffId !== null && nextStaffId !== '') {
          form.nextStaffId = nextStaffId
        }
        await submitJobApplyApi(buildPayload())
      }
    })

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
      void initForm()
    }
  )

  onMounted(() => {
    void initForm()
  })

  return {
    route,
    form,
    attachs,
    projectDialogVisible,
    defaultWfTitle,
    opinion,
    switchType,
    baseFields,
    candidateFields,
    projectFields,
    suggestFields,
    sections,
    sectionStatus,
    saveHint,
    flowState,
    isFormEdit,
    shellActions,
    actionController,
    openProjectDialog,
    handleProjectConfirm,
    handleProjectCancel,
    handleClearProject,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
