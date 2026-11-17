/**
 * 检测采购申请表单状态与流程动作编排（/flow/detectionPurchase）
 * 对照旧前端 detectionPurchase.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 落实：D15 六状态、D18 单文件 ≤400 行、接口契约零改动
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getDetectionPurchaseApi,
  saveDetectionPurchaseApi,
  submitDetectionPurchaseApi,
  type ProjectBidFlowPayload
} from '@/api/flow/project-bid'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import type { UploadedFileItem } from '@/api/file'
import {
  assignFormValues,
  formatDateText,
  mergeDeclaredValues,
  todayDateText
} from '../utils/projectBidPure'
import {
  DETECTION_FIELD_RULES,
  buildDetectionPurchasePayload,
  buildDetectionWfTitle,
  calcDetectionTotalMoney,
  validateLegacyForm
} from '../utils/bidDetectionPure'

/** 采购明细行（旧 osList 元素：purchaseName/price/num/account） */
export type DetectionOsItem = {
  purchaseName: string
  price: string
  num: string
  account: string
}

/** 检测采购表单模型（字段与旧 data.form 逐字对齐） */
export type DetectionPurchaseFormModel = {
  nextStaffId: string
  wfInstId: string
  wfId: string
  attachs: UploadedFileItem[]
  wfTitle: string
  projectName: string
  reason: string
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
}

function createDefaultForm(): DetectionPurchaseFormModel {
  return {
    nextStaffId: '',
    wfInstId: '',
    wfId: '',
    attachs: [],
    wfTitle: '',
    projectName: '',
    reason: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: ''
  }
}

export function useDetectionPurchaseForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const osList = ref<DetectionOsItem[]>([])

  const form = reactive<DetectionPurchaseFormModel>(createDefaultForm())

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

  const totalMoney = computed(() => calcDetectionTotalMoney(osList.value))

  /** 默认流程标题（优先使用单据申请人姓名，回退当前登录用户名，防止审批人覆盖申请人标题） */
  const defWfTitle = computed(() =>
    buildDetectionWfTitle(form.applyManName || authStore.userInfo?.userName, form.reason)
  )

  // 仅在编辑态、新建态或库内标题为空时同步默认标题，防止审批态覆盖已存 wfTitle
  watch(
    () => [form.reason, form.applyManName, authStore.userInfo?.userName] as const,
    () => {
      if (isFormEdit.value || !route.query.wfInstId || !form.wfTitle) {
        form.wfTitle = defWfTitle.value
      }
    },
    { immediate: true }
  )

  async function loadDetail() {
    const res = await getDetectionPurchaseApi({ wfInstId: form.wfInstId })
    osList.value = (res.osList || []).map((item) => ({
      purchaseName: String(Reflect.get(item, 'purchaseName') ?? ''),
      price: String(Reflect.get(item, 'price') ?? ''),
      num: String(Reflect.get(item, 'num') ?? ''),
      account: String(Reflect.get(item, 'account') ?? '')
    }))
    mergeDeclaredValues(form, res.wfBaseMsg)
    mergeDeclaredValues(form, res)
    form.attachs = (form.attachs as UploadedFileItem[]) || []
    if (form.applyDate) form.applyDate = formatDateText(form.applyDate)
    if (isFormEdit.value || !form.wfTitle) {
      form.wfTitle = defWfTitle.value
    }
  }

  async function initForm() {
    Object.assign(form, createDefaultForm())
    osList.value = []
    opinion.value = ''
    switchType.value = 1

    const wfInstId = route.query.wfInstId
    if (wfInstId && Number(wfInstId) > 0) {
      form.wfInstId = String(wfInstId)
      await loadDetail()
    } else {
      form.wfId = (route.query.wfId as string) ?? ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName ?? ''
      form.applyMan = authStore.userInfo?.userId ?? ''
      form.orgName = authStore.userInfo?.orgName ?? ''
      form.wfTitle = defWfTitle.value
    }
  }

  function handleItemConfirm(payload: { index: number | null; values: DetectionOsItem }) {
    if (payload.index === null) {
      osList.value.push({ ...payload.values })
      return
    }
    const row = osList.value[payload.index]
    if (row) osList.value[payload.index] = { ...row, ...payload.values }
  }

  function handleItemRemove(index: number) {
    osList.value.splice(index, 1)
  }

  function handleFormUpdate(next: object) {
    assignFormValues(form, next)
  }

  function buildPayload(): ProjectBidFlowPayload {
    return buildDetectionPurchasePayload(form, osList.value, totalMoney.value)
  }

  function checkSubmit(): boolean {
    if (!osList.value.length) {
      ElMessage.warning('请添加采购明细')
      return false
    }
    const formCheck = validateLegacyForm(DETECTION_FIELD_RULES, form)
    if (!formCheck.valid) {
      ElMessage.warning(formCheck.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveDetectionPurchaseApi(buildPayload())
        if (newInstId) form.wfInstId = String(newInstId)
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkSubmit,
      onSubmit: async (staffId) => {
        if (staffId !== undefined && staffId !== null) form.nextStaffId = String(staffId)
        await submitDetectionPurchaseApi(buildPayload())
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
    () => [route.query.wfInstId, route.query.wfId, route.query.isH, route.query.taskId],
    () => {
      initForm()
    }
  )

  onMounted(() => {
    initForm()
  })

  return {
    form,
    osList,
    totalMoney,
    defWfTitle,
    opinion,
    switchType,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    handleFormUpdate,
    handleItemConfirm,
    handleItemRemove,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
