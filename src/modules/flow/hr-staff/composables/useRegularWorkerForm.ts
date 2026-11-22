/**
 * 员工转正申请表单状态与流程动作编排
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 C
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * RegularWorkerApply.vue:471-523（init）、750-809（保存/提交）、811-898（详情/关联流程）
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  bindRegularWorkerFlowApi,
  getProjectFormInfoForHrStaffApi,
  getRegularWorkerInfoApi,
  listJobApplyApi,
  saveRegularWorkerApi,
  submitRegularWorkerApi,
  type JobApplyFlowItem
} from '@/api/flow/hr-staff'
import type { UploadedFileItem } from '@/api/file'
import type { HrStaffProjectItem } from '../types'
import { applyProjectSelection, clearProjectSelection } from '../types'
import { useHrStaffFlowBase } from './useHrStaffFlowBase'
import {
  appendLinkedJobApplyFlow,
  buildJobApplyFlowPath,
  buildRegularWorkerDefWfTitle,
  buildRegularWorkerPayload,
  createRegularWorkerForm,
  mergeRegularWorkerDetail,
  validateRegularWorkerForm,
  type RegularWorkerFormModel
} from './regularWorkerPure'
import { computeRegularWorkerProgress } from './hrStaffProgress'
import { extractSavedWfInstId, isEmptyFieldValue } from './regularSocialPure'

/** 旧 RegularWorkerApply.vue:405 硬编码的人事部机构 ID（HRProcess 环节改关联入职记录用） */
const HR_ORG_ID = 423836532678656

export function useRegularWorkerForm() {
  const route = useRoute()
  const router = useRouter()

  const form = reactive<RegularWorkerFormModel>(createRegularWorkerForm())
  const attachs = ref<UploadedFileItem[]>([])
  const relevanceFlowList = ref<JobApplyFlowItem[]>([])
  const projectDialogVisible = ref(false)

  const base = useHrStaffFlowBase(form)
  const { flowState, shellActions, actionController, authStore } = base

  const isFormEdit = computed(() => flowState.value.isFormEdit)
  const defWfTitle = computed(() =>
    buildRegularWorkerDefWfTitle({ orgName: form.orgName, applyManName: form.applyManName })
  )

  const progressState = computed(() =>
    computeRegularWorkerProgress({
      form,
      attachCount: attachs.value.length,
      state: flowState.value
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const saveHint = computed(() => progressState.value.saveHint)

  /**
   * 人事部机构用户在 HRProcess 环节可改关联入职记录
   * 旧 RegularWorkerApply.vue:463-465 的 isHRProcessTache
   */
  const isHRProcessTache = computed(() => {
    const procInstId = route.query.procInstId
    return (
      !flowState.value.isH &&
      String(procInstId ?? '') !== '' &&
      Number(procInstId) >= 0 &&
      route.query.tacheCode === 'HRProcess' &&
      String(authStore.userInfo?.orgId ?? '') === String(HR_ORG_ID)
    )
  })

  /* -------------------- 项目选择 -------------------- */

  function openProjectDialog() {
    projectDialogVisible.value = true
  }

  function closeProjectDialog() {
    projectDialogVisible.value = false
  }

  /** 项目弹窗确定：回填 projectId/projectName（旧 703-708 onProjectOk） */
  function handleProjectConfirm(project: HrStaffProjectItem) {
    applyProjectSelection(form, project)
    projectDialogVisible.value = false
  }

  /** 清空项目关联（旧 709-712 clearProject） */
  function handleProjectClear() {
    clearProjectSelection(form)
  }

  /* -------------------- 关联求职申请流程 -------------------- */

  async function loadRelevanceFlowList() {
    try {
      const list = await listJobApplyApi({ defaultName: String(form.applyManName ?? '') })
      relevanceFlowList.value = Array.isArray(list) ? list : []
    } catch {
      relevanceFlowList.value = []
    }
  }

  /** 详情回填后确保已关联流程仍在候选列表（旧 490-501、832-837） */
  function appendLinkedFlowToList() {
    relevanceFlowList.value = appendLinkedJobApplyFlow(relevanceFlowList.value, {
      wfInstId: form.relationJobApplyWfInstId,
      wfTitle: form.jobApplyWfInstIdName
    })
  }

  /** 选中关联流程：同时记录流程实例 ID 与标题（旧 el-select 仅绑 ID，此处按任务卡补齐标题） */
  function handleRelationFlowChange(value: number | string) {
    form.relationJobApplyWfInstId = value ?? ''
    const matched = relevanceFlowList.value.find((item) => String(item.wfInstId) === String(value))
    if (matched) {
      form.jobApplyWfInstIdName = matched.wfTitle ?? ''
    }
  }

  /** 保存关联流程（旧 869-892 saveRelevanceFlow） */
  async function saveRelevanceFlow() {
    if (isEmptyFieldValue(form.relationJobApplyWfInstId)) {
      ElMessage.warning('请选择关联流程')
      return
    }
    try {
      await ElMessageBox.confirm('请确认该员工入职关联流程是否相符', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    try {
      await bindRegularWorkerFlowApi({
        wfInstId: form.wfInstId as number | string,
        relevanceFlowId: form.relationJobApplyWfInstId as number | string
      })
      ElMessage.success('保存成功')
      await reloadDetail()
    } catch {
      // 失败提示由全局 http 拦截器统一处理
    }
  }

  /** 查看关联的求职申请流程（旧 894-898 showFlow） */
  function showLinkedFlow() {
    if (isEmptyFieldValue(form.relationJobApplyWfInstId)) return
    router.push(buildJobApplyFlowPath(form.relationJobApplyWfInstId))
  }

  /* -------------------- 详情加载 -------------------- */

  /** 详情回填后按 projectId 回查项目名称（旧 843-848） */
  async function refreshProjectNameIfNeeded() {
    if (form.projectId === '' || form.projectId === null || form.projectId === undefined) return
    try {
      const projectInfo = await getProjectFormInfoForHrStaffApi(form.projectId)
      if (projectInfo?.projectName) {
        form.projectName = projectInfo.projectName
      }
    } catch {
      // 回查失败时保留详情返回的 projectName
    }
  }

  async function loadDetail(wfInstId: number | string) {
    const detail = await getRegularWorkerInfoApi(wfInstId)
    attachs.value = detail.attaches || []
    mergeRegularWorkerDetail(form, detail)
    await refreshProjectNameIfNeeded()
  }

  async function reloadDetail() {
    const instId = base.routeWfInstId.value || String(form.wfInstId ?? '')
    if (!instId) return
    await loadDetail(instId)
  }

  /* -------------------- 初始化 -------------------- */

  function resetFormState() {
    Object.assign(form, createRegularWorkerForm())
    attachs.value = []
    relevanceFlowList.value = []
    projectDialogVisible.value = false
    base.resetBaseState()
  }

  async function init() {
    resetFormState()
    const wfInstId = route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      await loadDetail(String(wfInstId))
      await loadRelevanceFlowList()
      appendLinkedFlowToList()
    } else {
      base.fillCreateDefaults()
      // 旧 RegularWorkerApply.vue:515：新建态职位默认取当前登录用户的岗位
      form.postName = base.currentStationName.value
      await loadRelevanceFlowList()
    }
  }

  /* -------------------- 保存 / 提交 -------------------- */

  function checkForm(): boolean {
    const result = validateRegularWorkerForm(form)
    if (!result.valid) {
      ElMessage.warning(result.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    base.handleSave({
      validate: checkForm,
      onSave: async () => {
        const payload = buildRegularWorkerPayload(form, {
          defWfTitle: defWfTitle.value,
          attaches: attachs.value
        })
        const result = await saveRegularWorkerApi(payload)
        base.applySavedWfInstId(extractSavedWfInstId(result))
      }
    })

  const handleSubmit = () =>
    base.handleSubmit({
      taskId: base.routeTaskId.value,
      validate: checkForm,
      onSubmit: async (nextStaffId) => {
        // 旧 630-639 selDealManOk：选人后写回 nextStaffId 再提交
        if (nextStaffId !== undefined && nextStaffId !== null) {
          form.nextStaffId = nextStaffId
        }
        const payload = buildRegularWorkerPayload(form, {
          defWfTitle: defWfTitle.value,
          attaches: attachs.value
        })
        const result = await submitRegularWorkerApi(payload)
        base.applySavedWfInstId(extractSavedWfInstId(result))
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
      void init()
    }
  )

  onMounted(init)

  return {
    form,
    attachs,
    relevanceFlowList,
    projectDialogVisible,
    opinion: base.opinion,
    switchType: base.switchType,
    flowState,
    shellActions,
    actionController,
    isFormEdit,
    sectionStatus,
    saveHint,
    isHRProcessTache,
    defWfTitle,
    openProjectDialog,
    closeProjectDialog,
    handleProjectConfirm,
    handleProjectClear,
    handleRelationFlowChange,
    saveRelevanceFlow,
    showLinkedFlow,
    init,
    handleSave,
    handleSubmit,
    handleFinishProc: base.handleFinishProc,
    handleBackDirect: base.handleBackDirect,
    handleRecall: base.handleRecall,
    handleCancel: base.handleCancel,
    handlePrint: base.handlePrint
  }
}
