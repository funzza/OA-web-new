/**
 * 项目章使用申请表单状态与流程动作编排（任务卡 T-0049 · Subagent B 分片）
 * 对照旧前端：ProjectSealUse.vue（765 行）
 * - :231-336 表单模型、:346-359 ok 标题计算、:399-478 初始化与详情回填
 * - :479-493 项目选单（CachetProjectModal → /project/build/pageProjectAndBid）
 * - :552-577 载荷构造、:578-658 保存 / 提交、:659-758 撤销 / 撤回 / 调度 / 回退
 * 与公章使用的差异：wfCode 表单内置 'projectSealUse'、wfBaseMsg 不含 isHide、
 * 打印按钮旧模板为注释态（不传 canPrint）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getSealUseInfoApi, saveSealUseApi, submitSealUseApi } from '@/api/flow/admin-seal-licence'
import type { ProjectAndBidItem } from '@/api/flow/admin-seal-licence'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { SealUseFormData, UploadedFileItem } from '../types'
import { getTodayDateStr } from '../utils/date'
import {
  applySealUseDetail,
  buildProjectSealUseWfTitle,
  buildSealUsePayload,
  createInitialProjectSealUseForm,
  validateProjectSealUseForSubmit
} from './sealCommon'
import { hasNonEmptyValue, resolveSealLicenceSaveHint } from './formProgress'

export function useProjectSealUseForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const showProjectModal = ref(false)

  // 旧 ProjectSealUse.vue:236-322 表单模型（wfCode 表单内置；sealDescs 默认 [5]）
  const form = reactive<SealUseFormData>(
    createInitialProjectSealUseForm(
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

  // 旧 :16 打印按钮为注释态，不显式开启打印
  const flowActions = computed(() => resolveFlowActions(flowState.value))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  /* ---------------- 标题与项目关联联动（旧 :347-359） ---------------- */

  const defaultWfTitle = computed(() =>
    buildProjectSealUseWfTitle({
      userName: form.applyManName || authStore.userInfo?.userName || '',
      isProject: form.isProject,
      projectName: form.projectName,
      useDesc: form.useDesc
    })
  )

  // 旧 ok 计算：isProject != 1 时清空关联项目字段
  watch(
    () => form.isProject,
    (val) => {
      if (String(val) === '1') return
      form.bidId = ''
      form.projectName = ''
      form.projectCode = ''
    }
  )

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题' },
    { id: 'section-apply', number: '02', title: '申请信息', subtitle: '申请人、部门与项目关联' },
    { id: 'section-seal', number: '03', title: '用印信息', subtitle: '用途说明与执业印鉴' },
    { id: 'section-attach', number: '04', title: '附件区域', subtitle: '相关附件上传与查看' }
  ]

  const hasProjectSelected = computed(
    () => hasNonEmptyValue(form.projectName) && hasNonEmptyValue(form.bidId)
  )

  const applyPendingCount = computed(() => {
    let missing = 0
    if (!hasNonEmptyValue(form.isProject)) missing += 1
    if (String(form.isProject) === '1' && !hasProjectSelected.value) missing += 1
    return missing
  })

  const sealPendingCount = computed(() => (hasNonEmptyValue(form.useDesc) ? 0 : 1))

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': 'done',
    'section-apply': applyPendingCount.value === 0 ? 'done' : 'todo',
    'section-seal': sealPendingCount.value === 0 ? 'done' : 'todo',
    'section-attach': 'optional'
  }))

  const saveHint = computed(() => {
    const missingLabels: string[] = []
    if (!hasNonEmptyValue(form.isProject)) missingLabels.push('是否与项目关联')
    if (String(form.isProject) === '1' && !hasProjectSelected.value) missingLabels.push('关联项目')
    if (!hasNonEmptyValue(form.useDesc)) missingLabels.push('用途说明')
    return resolveSealLicenceSaveHint(flowState.value, missingLabels)
  })

  /* ---------------- 初始化与详情回填（旧 :415-478） ---------------- */

  async function initForm() {
    const instId = route.query.wfInstId
    Object.assign(
      form,
      createInitialProjectSealUseForm((instId as string) || '', (route.query.wfId as string) || '')
    )
    attachs.value = []
    opinion.value = ''
    switchType.value = 1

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

  /* ---------------- 项目选单（旧 :479-493） ---------------- */

  function openProjectModal() {
    if (!isFormEdit.value || String(form.isProject) !== '1') return
    showProjectModal.value = true
  }

  /** 旧 :488-493 onProjectOk：bidId 取 data.bidId（CachetProjectModal 行主键） */
  function handleProjectSelected(project: ProjectAndBidItem) {
    showProjectModal.value = false
    form.bidId = project.bidId
    form.projectName = project.projectName
    form.projectCode = (project.projectCode as string) || ''
  }

  /* ---------------- 保存 / 提交（旧 :552-658） ---------------- */

  /** 旧 ok 计算在渲染期即回写 wfTitle，此处提交 / 校验前统一重算 */
  function syncWfTitle() {
    form.wfTitle = defaultWfTitle.value
  }

  function buildPayload(nextStaffId?: number | string | null) {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    syncWfTitle()
    return buildSealUsePayload(form, attachs.value, {
      wfCode: 'projectSealUse',
      withIsHideInWfBaseMsg: false
    })
  }

  function validateForSubmit(): boolean {
    // 旧 ok 计算在渲染期即回写 wfTitle，校验前先同步避免标题必填规则误触发
    syncWfTitle()
    const res = validateProjectSealUseForSubmit(form)
    if (!res.valid) {
      ElMessage.warning(res.message || '表单校验未通过')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 :628-648 onSave 的整段校验被注释，保存不校验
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
    // 详情拉取失败时保持默认值，错误提示由 http 拦截器统一处理
    initForm().catch(() => {})
  })

  return {
    form,
    initForm,
    attachs,
    opinion,
    switchType,
    showProjectModal,
    sections,
    sectionStatus,
    applyPendingCount,
    sealPendingCount,
    saveHint,
    defaultWfTitle,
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
