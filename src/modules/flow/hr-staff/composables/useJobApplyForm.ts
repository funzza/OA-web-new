/**
 * 求职申请表单状态与流程动作编排（T-0048 分片 A）
 * 对照旧前端：src/views/flow/form/human_resource/JobApply.vue（929 行）
 *   - 6 状态与动作栏：:524-548（isH/isFormEdit/isRecall/isOprate/isCancel）、:17-24（按钮显隐）
 *   - 新建态默认值：:574-578
 *   - 详情回填：:640-698（含 maxEducatiomName 映射与项目信息联动）
 *   - 保存/提交：:584-639（validateForm 拦截 → checkManTask 选人 → save/submit）
 *   - 提交组装：:699-739（jobApply + wfBaseMsg + fileInfos）
 *   - 项目选择：:909-923
 * 依据：AGENTS.md §6（逻辑与视图分离、单文件 ≤ 400 行）、D15、D18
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
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import {
  applyProjectSelection,
  clearProjectSelection,
  formatDateText,
  type HrStaffProjectItem
} from '../types'
import { useHrStaffFlowBase, type HrStaffFormMeta } from './useHrStaffFlowBase'
import {
  HR_STAFF_IMPORTANCE_OPTIONS,
  computeJobApplyProgress,
  normalizeImportanceValue
} from './hrStaffProgress'
import {
  JOB_APPLY_IS_PROJECT_OPTIONS,
  JOB_APPLY_MAX_EDUCATION_OPTIONS,
  JOB_APPLY_REQUIRED_RULES,
  JOB_APPLY_SEX_OPTIONS,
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

/** 求职申请表单数据（字段严格对照旧 JobApply.vue:319-483 的 form 定义） */
export type JobApplyFormData = HrStaffFormMeta & {
  /** 求职者姓名 */
  name: string
  /** 性别：1 男 / 0 女（旧 JobApply.vue:346-352 默认 '1'，:79-82 选项 女:'0' / 男:'1'） */
  sex: string
  /** 性别名称（只读展示） */
  sexName: string
  /** 年龄 */
  age: string
  /** 应聘岗位 */
  post: string
  /** 最高学历：1 初中 / 2 高中中专 / 3 专科 / 4 本科 / 5 研究生 */
  maxEducatiom: string
  /** 最高学历名称（只读展示） */
  maxEducatiomName: string
  /** 期望薪资 */
  salary: string
  /** 户籍所在地 */
  address: string
  /** 经历一：公司 / 开始时间 / 结束时间 / 描述 / 备注 */
  company1: string
  startDate1: string
  endDate1: string
  description1: string
  remark1: string
  /** 经历二：公司 / 开始时间 / 结束时间 / 描述 / 备注 */
  company2: string
  startDate2: string
  endDate2: string
  description2: string
  remark2: string
  /** 申请人意见 */
  suggest: string
  /** 是否与项目相关：1 是 / 0 否 */
  isProject: string
  /** 是否与项目相关名称（只读展示） */
  isProjectName: string
  projectId: string
  projectName: string
}

function createDefaultForm(): JobApplyFormData {
  return {
    wfTitle: '',
    importance: '1',
    wfId: '',
    wfInstId: '',
    nextStaffId: '',
    name: '',
    // 旧 JobApply.vue:347 默认值为 '1'（男）；选项 女:'0' / 男:'1' 原样承接
    sex: '1',
    sexName: '',
    age: '',
    post: '',
    maxEducatiom: '3',
    maxEducatiomName: '',
    salary: '',
    address: '',
    company1: '',
    startDate1: '',
    endDate1: '',
    description1: '',
    remark1: '',
    company2: '',
    startDate2: '',
    endDate2: '',
    description2: '',
    remark2: '',
    suggest: '',
    applyMan: '',
    applyManName: '',
    orgName: '',
    applyDate: '',
    isProject: '1',
    isProjectName: '',
    projectId: '',
    projectName: ''
  }
}

export function useJobApplyForm() {
  const form = reactive<JobApplyFormData>(createDefaultForm())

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

  /** 默认流程标题（旧 JobApply.vue:549-551） */
  const defaultWfTitle = computed(() =>
    buildJobApplyDefaultWfTitle({
      applyManName: form.applyManName,
      name: form.name,
      post: form.post
    })
  )

  const baseFields = computed<FlowFieldSchema[]>(() => [
    {
      key: 'wfTitle',
      label: '流程标题',
      span: 2,
      readonly: true,
      placeholder: defaultWfTitle.value
    },
    {
      key: 'importance',
      label: '紧急程度',
      type: 'select',
      span: 2,
      options: HR_STAFF_IMPORTANCE_OPTIONS
    }
  ])

  const candidateFields = computed<FlowFieldSchema[]>(() => [
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '申请部门', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true },
    { key: 'name', label: '求职者', required: true, placeholder: '请输入求职者姓名' },
    {
      key: 'sex',
      label: '性别',
      type: 'select',
      required: true,
      options: JOB_APPLY_SEX_OPTIONS,
      displayKey: 'sexName'
    },
    { key: 'age', label: '年龄', type: 'number', required: true, placeholder: '请输入年龄' },
    { key: 'post', label: '应聘岗位', required: true, placeholder: '请输入应聘岗位' },
    {
      key: 'maxEducatiom',
      label: '最高学历',
      type: 'select',
      required: true,
      options: JOB_APPLY_MAX_EDUCATION_OPTIONS,
      displayKey: 'maxEducatiomName'
    },
    { key: 'salary', label: '期望薪资', type: 'number', placeholder: '请输入期望薪资' },
    { key: 'address', label: '户籍所在地', placeholder: '请输入户籍所在地' }
  ])

  /** 项目关联字段：isProject 为 1 时才展示关联项目名称（旧 JobApply.vue:147） */
  const projectFields = computed<FlowFieldSchema[]>(() => {
    const fields: FlowFieldSchema[] = [
      {
        key: 'isProject',
        label: '是否与项目关联',
        type: 'select',
        options: JOB_APPLY_IS_PROJECT_OPTIONS,
        displayKey: 'isProjectName'
      }
    ]
    if (String(form.isProject) === '1') {
      fields.push({
        key: 'projectName',
        label: '关联项目名称',
        span: 2,
        placeholder: '点击选择项目'
      })
    }
    return fields
  })

  const suggestFields = computed<FlowFieldSchema[]>(() => [
    {
      key: 'suggest',
      // 旧 JobApply.vue:258 的字段标签为“处理意见”，区块标题为“申请人意见”（:253），此处原样沿用字段标签
      label: '处理意见',
      type: 'textarea',
      span: 2,
      rows: 3,
      placeholder: '请输入处理意见..'
    }
  ])

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与紧急程度' },
    {
      id: 'section-candidate',
      number: '02',
      title: '求职者基本信息',
      subtitle: '求职者信息与应聘岗位'
    },
    {
      id: 'section-project',
      number: '03',
      title: '项目关联',
      subtitle: '是否与项目相关及关联项目'
    },
    { id: 'section-experience', number: '04', title: '工作经历', subtitle: '两段工作经历信息' },
    { id: 'section-suggest', number: '05', title: '申请人意见' },
    { id: 'section-attach', number: '06', title: '附件区域', subtitle: '相关附件上传与查看' }
  ]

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
    Object.assign(form, createDefaultForm())
    attachs.value = []
    projectDialogVisible.value = false
    resetBaseState()
  }

  /** 详情回填（旧 JobApply.vue:640-698） */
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
    // 旧 JobApply.vue:909-914：未关联项目时不允许打开选择弹窗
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

  /** 保存/提交前必填校验（旧 JobApply.vue:597-603、624-630 的 validateForm 拦截） */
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
        // 旧 selDealManOk（:843-852）先把选中的处理人写回 form.nextStaffId 再提交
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
