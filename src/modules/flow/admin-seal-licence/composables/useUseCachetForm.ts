/**
 * 公章使用申请表单状态与流程动作编排（任务卡 T-0049 · Subagent B 分片）
 * 对照旧前端：UseCachetApply.vue（796 行）
 * - :220-328 表单模型、:338-411 分支与标题计算、:429-497 初始化与详情回填
 * - :572-611 载荷构造、:613-692 保存 / 提交、:694-792 撤销 / 撤回 / 调度 / 回退
 * 框架对齐：holiday 范本 useHolidayForm（useFlowState + resolveFlowActions + useFlowActionController）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getDictValuesApi } from '@/api'
import { getSealUseInfoApi, saveSealUseApi, submitSealUseApi } from '@/api/flow/admin-seal-licence'
import type { BuildProjectItem } from '@/api/project/build'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { DictValueOption, SealUseFormData, UploadedFileItem } from '../types'
import { getTodayDateStr } from '../utils/date'
import {
  applySealUseDetail,
  buildSealUsePayload,
  buildUseCachetWfTitle,
  createInitialUseCachetForm,
  isProjectSealBranch,
  resolveSealUseWfBranch,
  validateUseCachetForSubmit,
  type SealUseWfBranch
} from './sealCommon'

export function useUseCachetForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const sealDescList = ref<DictValueOption[]>([])
  const showProjectModal = ref(false)

  // 旧 UseCachetApply.vue:225-314 表单模型（.value 平铺为普通字段）
  const form = reactive<SealUseFormData>(
    createInitialUseCachetForm(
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

  // 旧 UseCachetApply.vue:16 打印按钮启用（canPrint=true）
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  /* ---------------- 分支判定与标题（旧 :400-411、:338-360） ---------------- */

  const wfBranch = computed<SealUseWfBranch>(() => resolveSealUseWfBranch(form.wfId))
  const isContractSealWf = computed(() => wfBranch.value === 'contractSeal')

  /** 表单大标题（旧 :409-411 formTitle） */
  const formTitle = computed(() => (isContractSealWf.value ? '合同用章申请单' : '公章使用申请单'))

  /** 关联项目区渲染条件（旧 :80、:92：项目类分支或已回填项目编号） */
  const showProjectArea = computed(
    () => isProjectSealBranch(wfBranch.value) || Boolean(form.projectCode)
  )

  const defaultWfTitle = computed(() =>
    buildUseCachetWfTitle({
      branch: wfBranch.value,
      userName: form.applyManName || authStore.userInfo?.userName || '',
      projectName: form.projectName,
      useDesc: form.useDesc
    })
  )

  // 旧 :346-357：合同用章 / 通用分支清空关联项目字段（bidId / projectName / projectCode）
  watch([wfBranch, () => form.bidId, () => form.projectName, () => form.projectCode], () => {
    if (isProjectSealBranch(wfBranch.value)) return
    form.bidId = ''
    form.projectName = ''
    form.projectCode = ''
  })

  /* ---------------- 分节定义 ---------------- */

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与隐私程度' },
    { id: 'section-apply', number: '02', title: '申请信息', subtitle: '申请人、部门与关联项目' },
    { id: 'section-seal', number: '03', title: '用印信息', subtitle: '公章名称与用途说明' },
    { id: 'section-attach', number: '04', title: '附件区域', subtitle: '相关附件上传与查看' }
  ]

  /* ---------------- 填写进度状态联动（规范 §5.4 / §5.5） ---------------- */

  const hasProjectSelected = computed(
    () =>
      Boolean(form.projectName && form.projectName.trim()) &&
      form.bidId !== '' &&
      form.bidId !== null &&
      form.bidId !== undefined
  )

  const hasSealSelected = computed(() => Array.isArray(form.sealDescs) && form.sealDescs.length > 0)

  const hasUseDesc = computed(() => Boolean(form.useDesc && form.useDesc.trim()))

  const applyPendingCount = computed(() =>
    isProjectSealBranch(wfBranch.value) && !hasProjectSelected.value ? 1 : 0
  )

  const sealPendingCount = computed(() => {
    let missing = 0
    if (!hasSealSelected.value) missing += 1
    if (!hasUseDesc.value) missing += 1
    return missing
  })

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base':
      form.isHide !== '' && form.isHide !== null && form.isHide !== undefined ? 'done' : 'todo',
    'section-apply': applyPendingCount.value === 0 ? 'done' : 'todo',
    'section-seal': sealPendingCount.value === 0 ? 'done' : 'todo',
    'section-attach': 'optional'
  }))

  const saveHint = computed(() => {
    if (!isFormEdit.value) {
      return '填写完成后，可保存或提交申请。'
    }
    const missingLabels: string[] = []
    if (isProjectSealBranch(wfBranch.value) && !hasProjectSelected.value) {
      missingLabels.push('关联项目')
    }
    if (!hasSealSelected.value) {
      missingLabels.push('公章名称')
    }
    if (!hasUseDesc.value) {
      missingLabels.push('用途说明')
    }
    if (missingLabels.length === 0) {
      return '必填信息已完整，可保存或提交申请。'
    }
    return `还差 ${missingLabels.length} 项必填：${missingLabels.join('、')}`
  })

  /* ---------------- 初始化与详情回填（旧 :429-497） ---------------- */

  async function initForm() {
    const instId = route.query.wfInstId
    Object.assign(
      form,
      createInitialUseCachetForm((instId as string) || '', (route.query.wfId as string) || '')
    )
    attachs.value = []
    opinion.value = ''
    switchType.value = 1

    const dictList = await getDictValuesApi('sealDesc').catch(() => [])
    sealDescList.value = Array.isArray(dictList) ? dictList : []

    if (instId && Number(instId) > 0) {
      form.wfInstId = instId as string
      const detail = await getSealUseInfoApi(instId as string)
      attachs.value = detail?.fileInfos || []
      applySealUseDetail(form, detail)
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = getTodayDateStr()
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = (authStore.userInfo?.userId as string) || ''
      form.orgName = authStore.userInfo?.orgName || ''
    }
  }

  /* ---------------- 项目选单（旧 :498-512 BuildModal flag=6） ---------------- */

  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  function handleProjectSelected(project: BuildProjectItem) {
    showProjectModal.value = false
    form.bidId = project.projectId
    form.projectName = project.projectName
    form.projectCode = (project.projectCode as string) || ''
  }

  /* ---------------- 保存 / 提交（旧 :572-692） ---------------- */

  /** 旧 ok 计算在渲染期即回写 wfTitle，此处提交 / 校验前统一按分支重算 */
  function syncWfTitle() {
    form.wfTitle = defaultWfTitle.value
  }

  function buildPayload(nextStaffId?: number | string | null) {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    syncWfTitle()
    return buildSealUsePayload(form, attachs.value, {
      wfCode: 'sealUse',
      branch: wfBranch.value,
      withIsHideInWfBaseMsg: true
    })
  }

  function validateForSubmit(): boolean {
    // 旧 ok 计算在渲染期即回写 wfTitle，校验前先同步避免标题必填规则误触发
    syncWfTitle()
    const res = validateUseCachetForSubmit(form, wfBranch.value)
    if (!res.valid) {
      ElMessage.warning(res.message || '表单校验未通过')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 :662-692 onSave 的整段校验被注释，保存不校验
      onSave: async () => {
        const newInstId = await saveSealUseApi(buildPayload())
        if (newInstId) form.wfInstId = String(newInstId)
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: validateForSubmit,
      onSubmit: (staffId) => submitSealUseApi(buildPayload(staffId))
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
      route.query.isH,
      route.query.taskId,
      route.query.tacheCode
    ],
    () => {
      initForm().catch(() => {})
    }
  )

  onMounted(() => {
    // 详情 / 字典拉取失败时保持默认值，错误提示由 http 拦截器统一处理
    initForm().catch(() => {})
  })

  return {
    form,
    initForm,
    attachs,
    opinion,
    switchType,
    sealDescList,
    showProjectModal,
    sections,
    sectionStatus,
    applyPendingCount,
    sealPendingCount,
    saveHint,
    formTitle,
    defaultWfTitle,
    isContractSealWf,
    showProjectArea,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    openProjectModal,
    handleProjectSelected,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
