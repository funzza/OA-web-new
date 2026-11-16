/**
 * 检测采购申请表单状态与流程动作编排（/flow/detectionPurchase）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/detection/detectionPurchase.vue:239-291（表单字段声明）
 * - :404-420（init：新建默认值）、:441-462（getDetail 详情回填）
 * - :338-344（ok computed：标题 = 当前用户名_检测采购申请_采购原因:_原因）
 * - :354-361（totalMoney computed：逐行累加 account 保留 2 位小数）
 * - :463-524（明细新增/修改/删除）、:603-620（initformInfo 提交体）
 * - :622-652（onSubmit 校验）、:665-676（onSave 免校验直存）、:422-440（打印）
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
import { formatDateText, mergeDeclaredValues, todayDateText } from '../utils/projectBidPure'
import {
  DETECTION_FIELD_RULES,
  buildDetectionPurchasePayload,
  buildDetectionWfTitle,
  calcDetectionTotalMoney,
  validateLegacyForm
} from '../utils/bidDetectionPure'

/** 采购明细行（旧 osList 元素：purchaseName/price/num/account） */
export interface DetectionOsItem {
  purchaseName: string
  price: string
  num: string
  account: string
  [key: string]: unknown
}

/** 检测采购表单模型（字段与旧 data.form 逐字对齐） */
export interface DetectionPurchaseFormModel {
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
  [key: string]: unknown
}

export function useDetectionPurchaseForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const osList = ref<DetectionOsItem[]>([])

  const form = reactive<DetectionPurchaseFormModel>({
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
  })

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

  /** 明细合计（旧 totalMoney computed，逐行累加保留 2 位小数） */
  const totalMoney = computed(() => calcDetectionTotalMoney(osList.value))

  /** 默认流程标题（旧 ok computed：当前登录用户名_检测采购申请_采购原因:_原因） */
  const defWfTitle = computed(() =>
    buildDetectionWfTitle(authStore.userInfo?.userName, form.reason)
  )

  // 旧 ok computed 在每次渲染时覆写 form.wfTitle（非归档态），此处以侦听等价实现
  watch(
    () => [form.reason, authStore.userInfo?.userName] as const,
    () => {
      if (!flowState.value.isH) form.wfTitle = defWfTitle.value
    },
    { immediate: true }
  )

  /* ---------------- 详情回填 ---------------- */

  async function loadDetail() {
    const res = await getDetectionPurchaseApi({ wfInstId: form.wfInstId as string })
    osList.value = (res.osList || []) as DetectionOsItem[]
    // wfBaseMsg 键合并进表单（旧 :447-451，检测采购无独立 wfBaseMsg 子对象）
    mergeDeclaredValues(
      form as unknown as Record<string, unknown>,
      res.wfBaseMsg as Record<string, unknown>
    )
    // 顶层声明键合并（旧 :452-456，wfBaseMsg/osList 等非声明键自然跳过）
    mergeDeclaredValues(form as unknown as Record<string, unknown>, res as Record<string, unknown>)
    form.attachs = (form.attachs as UploadedFileItem[]) || []
    if (form.applyDate) form.applyDate = formatDateText(form.applyDate)
    if (!flowState.value.isH) form.wfTitle = defWfTitle.value
  }

  async function initForm() {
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
    }
  }

  /* ---------------- 明细操作 ---------------- */

  /** 明细新增/修改确认（旧 onEditOk :487-496：修改行原位更新，新增 push） */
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

  /** FlowFieldGrid 内置控件回写 */
  function handleFormUpdate(next: Record<string, unknown>) {
    Object.assign(form, next)
  }

  /* ---------------- 保存 / 提交 ---------------- */

  function buildPayload(): ProjectBidFlowPayload {
    return buildDetectionPurchasePayload(
      form as unknown as Record<string, unknown>,
      osList.value as unknown as Array<Record<string, unknown>>,
      totalMoney.value
    ) as ProjectBidFlowPayload
  }

  /** 提交前完整校验（旧 onSubmit :622-635） */
  function checkSubmit(): boolean {
    if (!osList.value.length) {
      ElMessage.warning('请添加采购明细')
      return false
    }
    const formCheck = validateLegacyForm(
      DETECTION_FIELD_RULES,
      form as unknown as Record<string, unknown>
    )
    if (!formCheck.valid) {
      ElMessage.warning(formCheck.message)
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      // 旧 onSave 无校验直接保存（:665-676）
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
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => printWithFallback()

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
