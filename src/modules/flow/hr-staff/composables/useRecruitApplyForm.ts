/**
 * 招聘申请表单状态与流程动作编排（T-0048 分片 A）
 * 对照旧前端：src/views/flow/form/human_resource/RecruitApply.vue（1003 行）
 *   - 6 状态与动作栏：:577-601（isH/isFormEdit/isRecall/isOprate/isCancel）、:16-23（按钮显隐）
 *   - 新建态默认值：:628-634
 *   - 详情回填：:922-993（含 requireSex/requireEducation/requireAge/jobCategory 名称映射与项目联动）
 *   - 保存/提交：:844-903（validateForm 拦截 → checkManTask 选人 → save/submit）
 *   - 提交组装：:812-842（recruitExtend + wfBaseMsg + attaches）
 *   - 项目选择：:905-920
 * 依据：AGENTS.md §6（逻辑与视图分离、单文件 ≤ 400 行）、D15、D18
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
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import {
  applyProjectSelection,
  clearProjectSelection,
  formatDateText,
  type HrStaffProjectItem
} from '../types'
import { useHrStaffFlowBase, type HrStaffFormMeta } from './useHrStaffFlowBase'
import {
  RECRUIT_APPLY_REQUIRED_RULES,
  RECRUIT_JOB_CATEGORY_OPTIONS,
  RECRUIT_REQUIRE_AGE_OPTIONS,
  RECRUIT_REQUIRE_EDUCATION_OPTIONS,
  RECRUIT_REQUIRE_SEX_OPTIONS,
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

/** 招聘申请表单数据（字段严格对照旧 RecruitApply.vue:356-533 的 form 定义） */
export type RecruitApplyFormData = HrStaffFormMeta & {
  /** 岗位名称 */
  postName: string
  /** 需求人数 */
  numberNeeded: string
  /** 期望到岗时间（YYYY-MM-DD，提交时转毫秒时间戳） */
  expectDate: string
  /** 性别要求：0 不限 / 1 男 / 2 女 */
  requireSex: number | string
  requireSexName: string
  /** 年龄要求：0 无要求 / 1 有要求 */
  requireAge: number | string
  requireAgeName: string
  /** 年龄下限 */
  requireAgeMin: string
  /** 年龄上限 */
  requireAgeMax: string
  /** 学历要求：0 不限 / 1 大专及以上 / 2 本科及以上 / 3 硕士及以上 */
  requireEducation: number | string
  requireEducationName: string
  /** 经验要求 */
  requireExperience: string
  /** 其他要求 */
  requireOther: string
  /** 工作类别：0 合同工 / 1 实习生 */
  jobCategory: number | string
  jobCategoryName: string
  /** 工作地址 */
  jobAddress: string
  /** 岗位职责 */
  jobDuty: string
  /** 建议薪资 */
  salaryRecommendations: string
  projectId: string
  projectName: string
}

/** 紧急程度选项（旧 form.importance 默认 '1'，旧模板未渲染控件，新框架按请假申请先例渲染） */
const IMPORTANCE_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '普通', value: '0' },
  { label: '紧急', value: '1' },
  { label: '特急', value: '2' }
]

/** 用表说明（旧 RecruitApply.vue:244-256） */
export const RECRUIT_APPLY_INSTRUCTIONS: string[] = [
  '基层岗位（专员级）招聘周期：1个月；',
  '中层岗位（部门正副职）、中级专业性人才招聘周期：1-2个月；',
  '高层岗位（中心正副职、副总级）、高级专业性人才招聘周期：2-3个月；',
  '（实际情况可根据岗位的需求紧急程度进行小幅度调整）',
  '招聘执行人根据以上招聘要求进行招聘，并向岗位复试人提供符合以上要求的不少于3位候选人，若岗位复试人均不予聘用则进入下一个招聘周期。'
]

function createDefaultForm(): RecruitApplyFormData {
  return {
    wfTitle: '',
    importance: '1',
    isHide: '0',
    wfId: '',
    wfInstId: '',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    postName: '',
    numberNeeded: '',
    expectDate: '',
    requireSex: 0,
    requireSexName: '',
    requireAge: 0,
    requireAgeName: '',
    requireAgeMin: '',
    requireAgeMax: '',
    requireEducation: 0,
    requireEducationName: '',
    requireExperience: '',
    requireOther: '',
    jobCategory: 0,
    jobCategoryName: '',
    jobAddress: '',
    jobDuty: '',
    salaryRecommendations: '',
    projectId: '',
    projectName: ''
  }
}

export function useRecruitApplyForm() {
  const form = reactive<RecruitApplyFormData>(createDefaultForm())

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

  /** 默认流程标题（旧 RecruitApply.vue:602-604） */
  const defaultWfTitle = computed(() =>
    buildRecruitApplyDefaultWfTitle({
      orgName: form.orgName,
      applyManName: form.applyManName,
      postName: form.postName,
      numberNeeded: form.numberNeeded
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
    { key: 'importance', label: '紧急程度', type: 'select', span: 2, options: IMPORTANCE_OPTIONS }
  ])

  const applicantFields = computed<FlowFieldSchema[]>(() => [
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '申请部门', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true },
    { key: 'postName', label: '岗位名称', required: true, placeholder: '请输入岗位名称' },
    { key: 'numberNeeded', label: '需求人数', required: true, placeholder: '请输入需求人数' },
    { key: 'expectDate', label: '期望到岗时间', type: 'date', required: true }
  ])

  const requirementFields = computed<FlowFieldSchema[]>(() => {
    const fields: FlowFieldSchema[] = [
      {
        key: 'requireSex',
        label: '性别要求',
        type: 'select',
        required: true,
        options: RECRUIT_REQUIRE_SEX_OPTIONS,
        displayKey: 'requireSexName'
      },
      {
        key: 'requireAge',
        label: '年龄要求',
        type: 'select',
        required: true,
        options: RECRUIT_REQUIRE_AGE_OPTIONS,
        displayKey: 'requireAgeName'
      }
    ]
    // 年龄要求为“有要求”时才展示年龄上下限，且仅可编辑态渲染（旧 RecruitApply.vue:131-139 isRequiredAge）
    if (isFormEdit.value && Number(form.requireAge) === 1) {
      fields.push({
        key: 'requireAgeMin',
        label: '年龄要求区间',
        span: 2,
        slotName: 'field-requireAgeRange',
        placeholder: 'xx岁'
      })
    }
    fields.push(
      {
        key: 'requireEducation',
        label: '学历要求',
        type: 'select',
        required: true,
        options: RECRUIT_REQUIRE_EDUCATION_OPTIONS,
        displayKey: 'requireEducationName'
      },
      { key: 'requireExperience', label: '经验要求', placeholder: '请输入经验要求' },
      {
        key: 'requireOther',
        label: '其他要求',
        type: 'textarea',
        span: 2,
        rows: 2,
        placeholder: '请输入其他要求'
      },
      {
        key: 'jobCategory',
        label: '人员类别',
        type: 'select',
        required: true,
        options: RECRUIT_JOB_CATEGORY_OPTIONS,
        displayKey: 'jobCategoryName'
      },
      { key: 'jobAddress', label: '工作地点', required: true, placeholder: '请输入工作地点' },
      {
        key: 'jobDuty',
        label: '岗位职责',
        type: 'textarea',
        span: 2,
        rows: 3,
        required: true,
        placeholder: '请输入岗位职责'
      },
      {
        key: 'salaryRecommendations',
        label: '薪资建议',
        required: true,
        placeholder: '包括试用期工资（80%）及转正工资'
      }
    )
    return fields
  })

  /** 项目关联字段：可编辑态或已关联项目时展示（旧 RecruitApply.vue:76） */
  const projectFields = computed<FlowFieldSchema[]>(() => {
    if (!isFormEdit.value && isBlankLike(form.projectId)) return []
    return [
      { key: 'projectName', label: '关联项目', span: 2, placeholder: '如与项目相关请选择相应项目' }
    ]
  })

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与紧急程度' },
    {
      id: 'section-applicant',
      number: '02',
      title: '招聘申请基本信息',
      subtitle: '招聘岗位与期望到岗时间'
    },
    {
      id: 'section-requirement',
      number: '03',
      title: '招聘要求',
      subtitle: '性别、年龄、学历与岗位职责等要求'
    },
    {
      id: 'section-project',
      number: '04',
      title: '项目关联',
      subtitle: '与项目相关时选择相应项目'
    },
    { id: 'section-attach', number: '05', title: '附件区域', subtitle: '相关附件上传与查看' }
  ]

  function resetFormState() {
    Object.assign(form, createDefaultForm())
    attaches.value = []
    projectDialogVisible.value = false
    resetBaseState()
  }

  /** 详情回填（旧 RecruitApply.vue:922-993） */
  async function loadDetail() {
    const wfInstId = form.wfInstId
    if (!wfInstId || !(Number(wfInstId) > 0)) return
    const detail = await getRecruitInfoApi(wfInstId)
    const recruitExtend = detail?.recruitExtend ?? {}
    const wfBaseMsg = detail?.wfBaseMsg ?? {}
    attaches.value = Array.isArray(detail?.attaches) ? detail.attaches : []

    mergeFormValues(form, wfBaseMsg)
    mergeFormValues(form, recruitExtend)

    if (form.importance != null && form.importance !== '') form.importance = String(form.importance)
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

  /** 清空项目关联（旧 RecruitApply.vue:917-920 clearProject） */
  function handleClearProject() {
    clearProjectSelection(form)
  }

  /** 保存/提交前必填校验（旧 RecruitApply.vue:847-853、870-876 的 validateForm 拦截） */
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
        // 旧 selDealManOk（:745-754）先把选中的处理人写回 form.nextStaffId 再提交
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
