/**
 * 招聘申请表单状态与流程动作编排
 * 依据：D15（流程 6 状态量原样承接）、D18（逻辑与视图分离、单文件 ≤ 400 行）
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getProjectFormInfoForHrStaffApi,
  getRecruitInfoApi,
  saveRecruitApi,
  submitRecruitApi
} from '@/api/flow/hr-staff'
import type { UploadedFileItem } from '@/api/file'
import {
  applyProjectSelection,
  clearProjectSelection,
  formatDateText,
  type HrStaffProjectItem
} from '../types'
import { useHrStaffFlowBase } from './useHrStaffFlowBase'
import { computeRecruitApplyProgress, normalizeImportanceValue } from './hrStaffProgress'
import {
  RECRUIT_APPLICANT_FIELDS,
  buildRecruitBaseFields,
  buildRecruitProjectFields,
  buildRecruitRequirementFields,
  createDefaultRecruitForm,
  type RecruitApplyFormData
} from './recruitApplyFields'
import {
  RECRUIT_APPLY_INSTRUCTIONS,
  RECRUIT_APPLY_REQUIRED_RULES,
  RECRUIT_APPLY_SECTIONS,
  buildRecruitApplyDefaultWfTitle,
  buildRecruitSavePayload,
  extractSavedWfInstId,
  findRequiredFieldError,
  isBlankLike,
  mapJobCategoryName,
  mapRequireAgeName,
  mapRequireEducationName,
  mapRequireSexName,
  mergeFormValues
} from './jobRecruitPure'

export type { RecruitApplyFormData }
export { RECRUIT_APPLY_INSTRUCTIONS }

export function useRecruitApplyForm() {
  const form = reactive<RecruitApplyFormData>(createDefaultRecruitForm())

  const attaches = ref<UploadedFileItem[]>([])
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
    buildRecruitApplyDefaultWfTitle({
      orgName: form.orgName,
      applyManName: form.applyManName,
      postName: form.postName,
      numberNeeded: form.numberNeeded
    })
  )

  const baseFields = computed(() => buildRecruitBaseFields(defaultWfTitle.value))
  const applicantFields = computed(() => RECRUIT_APPLICANT_FIELDS)
  const requirementFields = computed(() =>
    buildRecruitRequirementFields(isFormEdit.value, form.requireAge)
  )
  const projectFields = computed(() => buildRecruitProjectFields(isFormEdit.value, form.projectId))
  const sections = RECRUIT_APPLY_SECTIONS

  const progressState = computed(() =>
    computeRecruitApplyProgress({
      form,
      attachCount: attaches.value.length,
      state: flowState.value
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const saveHint = computed(() => progressState.value.saveHint)

  function resetFormState() {
    Object.assign(form, createDefaultRecruitForm())
    attaches.value = []
    projectDialogVisible.value = false
    resetBaseState()
  }

  async function loadDetail() {
    const wfInstId = form.wfInstId
    if (!wfInstId || !(Number(wfInstId) > 0)) return
    const detail = await getRecruitInfoApi(wfInstId)
    const recruitExtend = detail?.recruitExtend ?? {}
    const wfBaseMsg = detail?.wfBaseMsg ?? {}
    attaches.value = Array.isArray(detail?.attaches) ? detail.attaches : []

    mergeFormValues(form, wfBaseMsg)
    mergeFormValues(form, recruitExtend)

    form.importance = normalizeImportanceValue(form.importance)
    if (form.requireSex != null && form.requireSex !== '') form.requireSex = Number(form.requireSex)
    if (form.requireAge != null && form.requireAge !== '') form.requireAge = Number(form.requireAge)
    if (form.requireEducation != null && form.requireEducation !== '') {
      form.requireEducation = Number(form.requireEducation)
    }
    if (form.jobCategory != null && form.jobCategory !== '') {
      form.jobCategory = Number(form.jobCategory)
    }
    form.applyDate = formatDateText(form.applyDate)
    form.expectDate = formatDateText(form.expectDate)
    form.requireSexName = mapRequireSexName(form.requireSex)
    form.requireEducationName = mapRequireEducationName(form.requireEducation)
    form.requireAgeName = mapRequireAgeName(form.requireAge)
    form.jobCategoryName = mapJobCategoryName(form.jobCategory)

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
    const message = findRequiredFieldError(form, RECRUIT_APPLY_REQUIRED_RULES)
    if (message) {
      ElMessage.warning(message)
      return false
    }
    return true
  }

  function buildPayload() {
    return buildRecruitSavePayload({
      form,
      wfTitle: defaultWfTitle.value,
      attaches: attaches.value
    })
  }

  const handleSave = () =>
    baseHandleSave({
      validate: validateBeforeSaveOrSubmit,
      onSave: async () => {
        const res = await saveRecruitApi(buildPayload())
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
        await submitRecruitApi(buildPayload())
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
    () => void initForm()
  )

  onMounted(() => void initForm())

  return {
    route,
    form,
    attaches,
    projectDialogVisible,
    defaultWfTitle,
    opinion,
    switchType,
    baseFields,
    applicantFields,
    requirementFields,
    projectFields,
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
