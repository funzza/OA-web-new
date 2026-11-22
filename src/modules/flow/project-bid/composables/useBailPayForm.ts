/**
 * 保证金支付申请表单状态与流程动作编排
 * 对照旧前端 BailPayApply.vue（907 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 落实：D15 六状态承接、D18 单文件 ≤400 行、接口契约零改动
 */

import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getDictValuesApi } from '@/api/sys/dict'
import {
  getDepPayApi,
  saveDepPayApi,
  submitDepPayApi,
  type BidProjectSelectItem,
  type ProjectBidFlowPayload
} from '@/api/flow/project-bid'
import type { UploadedFileItem } from '@/api/file'
import type { FlowSectionItem } from '@/flow/types'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { ProjectBidDictItem } from '../types'
import {
  assignFormValues,
  buildDefaultWfTitle,
  formatDateText,
  mergeDeclaredValues,
  todayDateText
} from '../utils/projectBidPure'
import {
  buildBailPayPayload,
  isOldViewMode,
  toLegacyEditDate,
  validateBailPayForm
} from '../utils/bailGuaranteePure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

/** 保证金支付申请表单模型（旧 BailPayApply.vue:287-438 data.form 扁平化） */
export type BailPayFormModel = {
  wfInstId: string | number
  wfId: string | number
  wfTitle: string
  importance: string | number
  nextStaffId: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  bidName: string
  bidId: string | number
  openDate: string
  depositType: string | number
  depositTypeName: string
  deposit: string | number
  bidAmount: string | number
  transferAmount: string | number
  endDate: string | Date
  inName: string
  inAccount: string
  inBank: string
  outName: string
  outAccount: string
  outBank: string
  remark: string
  depositDesc: string
}

const WAN_AMOUNT_KEYS = ['deposit', 'bidAmount', 'transferAmount'] as const

function createForm(): BailPayFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    bidName: '',
    bidId: '',
    openDate: '',
    depositType: '',
    depositTypeName: '',
    deposit: '',
    bidAmount: '',
    transferAmount: '',
    endDate: '',
    inName: '',
    inAccount: '',
    inBank: '',
    outName: '',
    outAccount: '',
    outBank: '',
    remark: '',
    depositDesc: ''
  }
}

export function useBailPayForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const depositTypeList = ref<ProjectBidDictItem[]>([])
  const showProjectModal = ref(false)
  const oldViewMode = ref(false)
  const form = reactive<BailPayFormModel>(createForm())
  const wanPrompt = useWanAmountPrompt()
  let hydratingCount = 0

  const branch = computed(() => route.query.branch)

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })
  const isFormEdit = computed(() => flowState.value.isFormEdit)

  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))
  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  const defWfTitle = computed(() =>
    buildDefaultWfTitle(
      form.applyManName || authStore.userInfo?.userName,
      form.bidName,
      '保证金支付申请'
    )
  )
  const resolvedWfTitle = computed(() => (isFormEdit.value ? defWfTitle.value : form.wfTitle))

  const sections = computed<FlowSectionItem[]>(() => {
    const rawItems: Array<Omit<FlowSectionItem, 'number'>> = [
      { id: 'section-base', title: '流程基础信息', subtitle: '流程标题' },
      {
        id: 'section-bid',
        title: '项目与投标保证金信息',
        subtitle: '选择投标项目并填写保证金与到账截止日期'
      },
      {
        id: 'section-out-account',
        title: '转出账户信息',
        subtitle: '转出账户名称、账号与开户行'
      }
    ]
    if (String(branch.value) === '2') {
      rawItems.push({
        id: 'section-deposit-desc',
        title: '保证金配比情况说明',
        subtitle: '描述各方保证金的配比关系及利息情况'
      })
    }
    rawItems.push(
      {
        id: 'section-in-account',
        title: '转入账户信息',
        subtitle: '转入账户名称、账号与开户行'
      },
      {
        id: 'section-attach',
        title: '附件区域',
        subtitle: '汇款单等相关证明材料上传与查看'
      }
    )
    return rawItems.map((item, idx) => ({
      ...item,
      number: String(idx + 1).padStart(2, '0')
    }))
  })

  watch(
    WAN_AMOUNT_KEYS.map((key) => () => form[key]),
    (values) => {
      if (hydratingCount > 0) return
      values.forEach((val, idx) =>
        wanPrompt.checkAmount(WAN_AMOUNT_KEYS[idx], val, isFormEdit.value)
      )
    }
  )

  watch(resolvedWfTitle, (title) => {
    if (isFormEdit.value) {
      form.wfTitle = title
    }
  })

  async function initForm() {
    hydratingCount += 1
    try {
      Object.assign(form, createForm())
      attachs.value = []
      oldViewMode.value = false
      opinion.value = ''
      switchType.value = 1
      wanPrompt.reset()

      try {
        const dictRes = await getDictValuesApi('depositType')
        depositTypeList.value = dictRes || []
      } catch {
        depositTypeList.value = []
      }

      const instId = route.query.wfInstId
      if (instId) {
        form.wfInstId = String(instId)
        try {
          const detail = await getDepPayApi({ wfInstId: String(instId) })
          const data = detail || {}
          mergeDeclaredValues(form, data.wfBaseMsg)
          mergeDeclaredValues(form, data)
          form.depositType =
            form.depositType === null || form.depositType === undefined || form.depositType === ''
              ? ''
              : String(form.depositType)
          oldViewMode.value = isOldViewMode(data.transferAmountType)
          attachs.value = (data.attachs as UploadedFileItem[]) || []
          form.applyDate = formatDateText(form.applyDate)
          form.openDate = formatDateText(form.openDate)
          if (form.endDate) {
            form.endDate = isFormEdit.value
              ? toLegacyEditDate(form.endDate)
              : formatDateText(form.endDate)
          }
        } catch {
          ElMessage.error('获取保证金支付申请详情失败')
        }
      } else {
        form.wfId = (route.query.wfId as string) || ''
        form.applyDate = todayDateText()
        form.applyManName = authStore.userInfo?.userName || ''
        form.applyMan = (authStore.userInfo?.userId as string) || ''
      }
      await nextTick()
    } finally {
      hydratingCount = Math.max(0, hydratingCount - 1)
    }
  }

  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  function handleProjectConfirm(project: BidProjectSelectItem) {
    showProjectModal.value = false
    form.bidId = project.bidId ?? ''
    form.bidName = project.projectName ?? ''
    form.bidAmount = project.projectCost ?? ''
    form.openDate = formatDateText(project.bidOpenDate)
  }

  function buildPayload(): ProjectBidFlowPayload {
    return buildBailPayPayload(form, attachs.value, resolvedWfTitle.value)
  }

  function mergeFormUpdate(next: object) {
    assignFormValues(form, next)
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveDepPayApi(buildPayload())
        if (newInstId !== undefined && newInstId !== null && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const result = validateBailPayForm(form, branch.value)
        if (!result.valid) {
          ElMessage.warning(result.message)
          return false
        }
        return true
      },
      onSubmit: (staffId) => {
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        return submitDepPayApi(buildPayload())
      }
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
      wfInstId: form.wfInstId,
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
      route.query.branch
    ],
    () => {
      initForm()
    }
  )

  onMounted(() => {
    initForm()
  })

  return {
    form,
    attachs,
    opinion,
    switchType,
    depositTypeList,
    oldViewMode,
    sections,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    wanPrompt,
    defWfTitle,
    resolvedWfTitle,
    showProjectModal,
    openProjectModal,
    handleProjectConfirm,
    mergeFormUpdate,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
