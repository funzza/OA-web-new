/**
 * 实验室项目合同用章申报审批表单状态与流程动作编排
 * 对照旧前端：admin_office/ProjectCachetApply.vue（879 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * - init :494-513、详情回填 getLabCC :514-548、提交前置 doSubmit :549-587
 * - 载荷 getUploadData :620-674、保存 onSave :675-686、提交 onSubmit :688-714
 * 落实：L1（item_service 混合数组保旧）、L7（附件/明细非空校验前置到提交流程早期）
 */

import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getLabInfoApi, saveLabApi, submitLabApi } from '@/api/flow/admin-seal-licence'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import type { FlowSectionItem, FlowSectionStatusMap } from '@/flow/types'
import type { LabCcFormData, UploadedFileItem } from '../types'
import { formatDateDisplay, getTodayDateStr } from '../utils/date'
import {
  assignDetailFields,
  buildLabNewWfTitle,
  buildLabWfTitle,
  createInitialLabCcForm,
  formatContractTypeText,
  type LabServiceItem
} from './sealSpecial'
import { buildLabSavePayload, validateLabSubmitForm } from './sealSpecialPayload'
import { hasNonEmptyValue, resolveSealLicenceSaveHint } from './formProgress'

export function useLabProjectCachetForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  // 检测服务项目类别勾选数组：详情回填后为 [科目对象..., serviceType 原值...] 混合数组
  // （旧 :523 先赋 subjects、:536-538 再 forEach push 每项 serviceType，核对表 L1 原样承接）
  const itemService = ref<LabServiceItem[]>([])

  const form = reactive<LabCcFormData>(
    createInitialLabCcForm(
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

  const entName = computed(() => authStore.userInfo?.entName || '')
  const defaultWfTitle = computed(() => buildLabWfTitle(form.applyManName, form.projectName))
  const contractTypeText = computed(() => formatContractTypeText(form.contractType))

  const sections: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '申报基础信息',
      subtitle: '流程标题、申请人与项目负责人'
    },
    {
      id: 'section-contract',
      number: '02',
      title: '合同与项目信息',
      subtitle: '项目名称、费用、签订日期与合同类别'
    },
    {
      id: 'section-service',
      number: '03',
      title: '检测服务项目类别',
      subtitle: '勾选本次合同涉及的检测服务类别并填写备注'
    },
    { id: 'section-attach', number: '04', title: '附件区域', subtitle: '合同及相关材料上传与查看' }
  ]

  const basePendingCount = computed(() => (hasNonEmptyValue(form.projectLeader) ? 0 : 1))

  const contractPendingCount = computed(() => {
    let missing = 0
    if (!hasNonEmptyValue(form.projectName)) missing += 1
    if (!hasNonEmptyValue(form.totalServiceFee)) missing += 1
    if (!hasNonEmptyValue(form.payType)) missing += 1
    if (!hasNonEmptyValue(form.projectAddr)) missing += 1
    if (!hasNonEmptyValue(form.dateContract)) missing += 1
    if (!hasNonEmptyValue(form.contractType)) missing += 1
    return missing
  })

  const servicePendingCount = computed(() => {
    let missing = 0
    if (itemService.value.length === 0) missing += 1
    if (!hasNonEmptyValue(form.projectContents)) missing += 1
    return missing
  })

  const attachPendingCount = computed(() => (attachs.value.length > 0 ? 0 : 1))

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': basePendingCount.value === 0 ? 'done' : 'todo',
    'section-contract': contractPendingCount.value === 0 ? 'done' : 'todo',
    'section-service': servicePendingCount.value === 0 ? 'done' : 'todo',
    'section-attach': attachPendingCount.value === 0 ? 'done' : 'todo'
  }))

  const saveHint = computed(() => {
    const missingLabels: string[] = []
    if (!hasNonEmptyValue(form.projectLeader)) missingLabels.push('项目负责人')
    if (!hasNonEmptyValue(form.projectName)) missingLabels.push('项目名称')
    if (!hasNonEmptyValue(form.totalServiceFee)) missingLabels.push('检测服务费总额')
    if (!hasNonEmptyValue(form.payType)) missingLabels.push('支付方式')
    if (!hasNonEmptyValue(form.projectAddr)) missingLabels.push('项目地址')
    if (!hasNonEmptyValue(form.dateContract)) missingLabels.push('合同签订日期')
    if (!hasNonEmptyValue(form.contractType)) missingLabels.push('合同类别')
    if (itemService.value.length === 0) missingLabels.push('检测服务项目类别')
    if (!hasNonEmptyValue(form.projectContents)) missingLabels.push('备注')
    if (attachs.value.length === 0) missingLabels.push('合同附件')
    return resolveSealLicenceSaveHint(flowState.value, missingLabels)
  })

  /** 详情回填（旧 getLabCC :514-548） */
  async function loadDetail() {
    if (!form.wfInstId || Number(form.wfInstId) <= 0) return
    const detail = await getLabInfoApi(form.wfInstId)
    const labcc = detail.labcc || {}
    attachs.value = [...((labcc.attachs as UploadedFileItem[]) || [])]
    itemService.value = [...((labcc.subjects as LabServiceItem[]) || [])]
    assignDetailFields(form, detail.wfBaseMsg)
    assignDetailFields(form, labcc)
    if (
      form.contractType !== undefined &&
      form.contractType !== null &&
      form.contractType !== '' &&
      !Number.isNaN(Number(form.contractType))
    ) {
      form.contractType = Number(form.contractType)
    }
    // 旧 :536-538：回填后再把每项 serviceType push 进同一数组（L1 原样承接）
    ;(labcc.subjects || []).forEach((item) => {
      itemService.value.push(item.serviceType as number | string)
    })
    form.applyDate = formatDateDisplay(form.applyDate)
    form.dateContract = formatDateDisplay(form.dateContract)
  }

  async function initForm() {
    const instId = (route.query.wfInstId as string) || ''
    Object.assign(form, createInitialLabCcForm(instId, (route.query.wfId as string) || ''))
    attachs.value = []
    itemService.value = []
    opinion.value = ''
    switchType.value = 1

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
      form.wfTitle = buildLabNewWfTitle(form.applyManName)
    }
  }

  function getSaveSubmitPayload(nextStaffId?: number | string | null) {
    return buildLabSavePayload({
      form,
      attachs: attachs.value,
      itemService: itemService.value,
      wfTitle: defaultWfTitle.value,
      nextStaffId
    })
  }

  /** 提交前校验（旧 :691 validateForm + :551-559 doSubmit，L7 前置） */
  function checkSubmitForm(): boolean {
    const result = validateLabSubmitForm(form, itemService.value, attachs.value)
    if (!result.valid) {
      ElMessage.warning(result.message || '表单校验未通过')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveLabApi(getSaveSubmitPayload())
        // 旧 :682-683：保存后回写 wfInstId 并重新拉取详情
        if (newInstId) {
          form.wfInstId = newInstId as string
          await loadDetail()
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkSubmitForm,
      onSubmit: (staffId) => submitLabApi(getSaveSubmitPayload(staffId))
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
    itemService,
    opinion,
    switchType,
    entName,
    sections,
    sectionStatus,
    basePendingCount,
    contractPendingCount,
    servicePendingCount,
    attachPendingCount,
    saveHint,
    defaultWfTitle,
    contractTypeText,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel
  }
}
