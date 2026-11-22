/**
 * 合同用章申报审批备案表单状态与流程动作编排（任务卡 T-0049 · Subagent B 分片）
 * 对照旧前端：ContractCachetApply.vue（789 行）
 * - :247-360 表单模型、:361-377 万元提示与 isProject 联动 watch
 * - :387-394 标题与范本后缀、:415-432 6 状态量（创建人以 form.recMan 判定）
 * - :448-515 初始化与详情回填、:539-555 项目选单（BuildModal flag=1）
 * - :589-612 载荷构造、:613-682 保存 / 提交、:684-784 撤销 / 撤回 / 调度 / 回退
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getPccrecordInfoApi,
  savePccrecordApi,
  submitPccrecordApi,
  type PccRecordAttachItem
} from '@/api/flow/admin-seal-licence'
import { ensureArray } from '@/core/utils/safeArray'
import type { BuildProjectItem } from '@/api/project/build'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { PccRecordFormData } from '../types'
import { getTodayDateStr } from '../utils/date'
import {
  applyPccRecordDetail,
  buildContractCachetRemarkTitle,
  buildContractCachetWfTitle,
  buildPccRecordPayload,
  createInitialContractCachetForm,
  shouldShowProjectPriceTip,
  validateContractCachetForSubmit
} from './sealCommon'
import { hasNonEmptyValue, resolveSealLicenceSaveHint } from './formProgress'

/** 用表说明 5 条固定文案（旧 ContractCachetApply.vue:164-172） */
export const CONTRACT_CACHET_INSTRUCTIONS: readonly string[] = [
  '此表作为公司项目需要以公司或公司项目经理部名义对外签约用章的审批备案专用表格；',
  '由项目承包人本人签字确认并附上完整定稿合同，按实际流程的紧后步骤报给项目派驻人或分公司或公司工程部；',
  '经公司审批核准用章的合同或协议，审批备案表及一份合同原件由公司行政部存档，相关负责人或部门留存原件扫描件；',
  '凡未经此流程申报批准的项目对外经济合同或协议一律禁止盖章，否则视为私盖或伪造，公司依据合同条款及制度处罚；',
  '此表在公司的审批流程由公司工程部负责办理与信息反馈，于2016年2月19日起施行。'
]

export function useContractCachetForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<PccRecordAttachItem[]>([])
  const showProjectModal = ref(false)
  /** 万元一次性提示标志（旧 :251 hasShowProjectPrice） */
  const hasShowProjectPriceTip = ref(false)

  // 旧 ContractCachetApply.vue:255-347 表单模型（.value 平铺为普通字段）
  const form = reactive<PccRecordFormData>(
    createInitialContractCachetForm(
      (route.query.wfInstId as string) || '',
      (route.query.wfId as string) || ''
    )
  )

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    // 旧 :415-421 isFormEdit/isRecall 以 form.recMan 判定创建人
    creatorUserId: computed(() => form.recMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)

  // 旧 :16 打印按钮为注释态，不显式开启打印
  const flowActions = computed(() => resolveFlowActions(flowState.value))

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  /* ---------------- 标题与范本后缀（旧 :387-394） ---------------- */

  const remarkTitle = computed(() => buildContractCachetRemarkTitle(route.query.branch))

  /** 页头眉标：统一英文分类 + 单位名称（避免公司名挤进 h1 两行） */
  const formEyebrow = computed(() =>
    form.entName ? `ADMIN SEAL & LICENCE · ${form.entName}` : 'ADMIN SEAL & LICENCE'
  )

  /** 页面大标题：聚焦核心表名（含范本后缀，无生硬换行） */
  const formTitle = computed(() => `工程项目合同用章申报审批备案表${remarkTitle.value}`)

  const defaultWfTitle = computed(() =>
    buildContractCachetWfTitle({
      userName: authStore.userInfo?.userName || '',
      projectName: form.projectName,
      signatory: form.signatory,
      remarkTitle: remarkTitle.value
    })
  )

  /* ---------------- 联动（旧 :361-377 watch） ---------------- */

  // 万元单位金额的五位数提示（编辑态一次性）
  watch(
    () => form.projectPrice,
    (val) => {
      if (hasShowProjectPriceTip.value) return
      if (shouldShowProjectPriceTip(val, isFormEdit.value)) {
        hasShowProjectPriceTip.value = true
        ElMessageBox.alert('金额单位为万元，您确定输入金额正确吗？', '提示', {
          confirmButtonText: '我知道了',
          type: 'warning'
        })
      }
    }
  )

  // isProject != 1 时清空项目关联字段
  watch(
    () => form.isProject,
    (val) => {
      if (String(val) === '1') return
      form.projectId = ''
      form.projectName = ''
      form.projectPrice = ''
    }
  )

  const sections: FlowSectionItem[] = [
    { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题' },
    { id: 'section-apply', number: '02', title: '申报基础信息', subtitle: '项目关联与合同价' },
    {
      id: 'section-contract',
      number: '03',
      title: '项目与合同信息',
      subtitle: '项目名称、编号与签约信息'
    },
    { id: 'section-attach', number: '04', title: '附件区域', subtitle: '相关附件上传与查看' }
  ]

  const applyPendingCount = computed(() => {
    let missing = 0
    if (!hasNonEmptyValue(form.isProject)) missing += 1
    if (!hasNonEmptyValue(form.projectPrice)) missing += 1
    return missing
  })

  const contractPendingCount = computed(() => {
    let missing = 0
    if (String(form.isProject) === '1' && !hasNonEmptyValue(form.projectName)) missing += 1
    if (!hasNonEmptyValue(form.contractor)) missing += 1
    if (!hasNonEmptyValue(form.signatory)) missing += 1
    return missing
  })

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': 'done',
    'section-apply': applyPendingCount.value === 0 ? 'done' : 'todo',
    'section-contract': contractPendingCount.value === 0 ? 'done' : 'todo',
    'section-attach': 'optional'
  }))

  const saveHint = computed(() => {
    const missingLabels: string[] = []
    if (!hasNonEmptyValue(form.isProject)) missingLabels.push('是否与项目关联')
    if (!hasNonEmptyValue(form.projectPrice)) missingLabels.push('合同价(万元)')
    if (String(form.isProject) === '1' && !hasNonEmptyValue(form.projectName)) {
      missingLabels.push('项目名称')
    }
    if (!hasNonEmptyValue(form.contractor)) missingLabels.push('承包人')
    if (!hasNonEmptyValue(form.signatory)) missingLabels.push('合同签约方')
    return resolveSealLicenceSaveHint(flowState.value, missingLabels)
  })

  /* ---------------- 初始化与详情回填（旧 :448-515） ---------------- */

  async function initForm() {
    const instId = route.query.wfInstId
    Object.assign(
      form,
      createInitialContractCachetForm((instId as string) || '', (route.query.wfId as string) || '')
    )
    attachs.value = []
    hasShowProjectPriceTip.value = false
    opinion.value = ''
    switchType.value = 1

    if (instId && Number(instId) > 0) {
      form.wfInstId = instId as string
      const detail = await getPccrecordInfoApi(instId as string)
      attachs.value = ensureArray<PccRecordAttachItem>(detail?.fileInfos)
      applyPccRecordDetail(form, detail)
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.recDate = getTodayDateStr()
      form.recMan = (authStore.userInfo?.userId as string) || ''
      form.entName = authStore.userInfo?.entName || ''
    }
  }

  /* ---------------- 项目选单（旧 :539-555 BuildModal flag=1） ---------------- */

  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  /** 旧 :548-555 onProjectOk：回填 projectId / contractor / projectName / contractPrice */
  function handleProjectSelected(project: BuildProjectItem) {
    showProjectModal.value = false
    form.projectId = project.projectId
    form.contractor = (project.contractor as string) || ''
    form.projectName = project.projectName
    form.projectPrice = (project.contractPrice as string | number) ?? ''
  }

  /* ---------------- 保存 / 提交（旧 :589-682） ---------------- */

  /** 旧 ok 计算在渲染期即回写 wfTitle，此处提交 / 校验前统一重算 */
  function syncWfTitle() {
    form.wfTitle = defaultWfTitle.value
  }

  function buildPayload(nextStaffId?: number | string | null) {
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }
    syncWfTitle()
    return buildPccRecordPayload(form, attachs.value)
  }

  function validateForSubmit(): boolean {
    // 旧 ok 计算在渲染期即回写 wfTitle，校验前先同步避免标题必填规则误触发
    syncWfTitle()
    const res = validateContractCachetForSubmit(form)
    if (!res.valid) {
      ElMessage.warning(res.message || '表单校验未通过')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 :658-671 onSave 的整段校验被注释，保存不校验
      onSave: async () => {
        const newInstId = await savePccrecordApi(buildPayload())
        if (newInstId) form.wfInstId = String(newInstId)
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: validateForSubmit,
      onSubmit: (staffId) => submitPccrecordApi(buildPayload(staffId))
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
      route.query.tacheCode,
      route.query.branch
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
    contractPendingCount,
    saveHint,
    formEyebrow,
    formTitle,
    remarkTitle,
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
