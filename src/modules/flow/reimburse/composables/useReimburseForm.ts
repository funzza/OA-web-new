/**
 * 费用报销表单主编排组合式函数
 * 对照旧前端 ReimburseApply.vue:343-503,637-862,1394-1712
 * 落实节点权限、FlowShell actions 派生、审批历史、项目关联与保存/提交/更正账户流转
 */

import { ref, reactive, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useFlowState } from '@/flow'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { pageProcTaskLogApi, type FlowTaskLogItem } from '@/api/flow/inst'
import { printWithFallback } from '@/core/lodop'
import type { UploadedFileItem } from '@/api/file'
import {
  getReimburseInfoApi,
  saveReimburseApi,
  submitReimburseApi,
  updateReimburseAccountApi,
  getTaxpayerSelectListApi,
  getBankAccountsApi,
  getExpenseCategoryLeafListApi,
  getTripForLastYearByUserApi,
  type TaxpayerSelectItem,
  type BankAccountItem,
  type ExpenseCategoryItem,
  type TripFlowItem,
  type ReimbursementExtendEntity
} from '@/api/flow/reimburse'
import type { BuildProjectItem } from '@/api/project/build'
import type { ReimburseFormModel, ReimbursementItemModel } from '../types'
import {
  addAmount,
  buildReimburseWfTitle,
  validateReimburseForSave,
  validateReimburseForSubmit,
  validateAccountForUpdate,
  normalizeReimburseDetailItems,
  normalizeDateDisplay,
  formatItemsForSubmission
} from '../utils/reimbursePure'
import { useReimburseInvoices } from './useReimburseInvoices'

export function useReimburseForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const currentUserId = computed(() => String(authStore.userInfo?.userId || ''))
  const currentUserName = computed(() => authStore.userInfo?.userName || '')
  const currentOrgId = computed(() => authStore.userInfo?.orgId || '')
  const currentOrgName = computed(() => authStore.userInfo?.orgName || '')
  const currentEntId = computed(() => authStore.userInfo?.entId || '')

  function createInitialForm(): ReimburseFormModel {
    return {
      wfInstId: '',
      wfId: '',
      wfTitle: '',
      importance: '1',
      isHide: '0',
      nextStaffId: '',
      applyMan: '',
      applyManName: '',
      applyDate: '',
      orgName: '',
      entId: '',
      orgId: '',
      taxpayer: '',
      isProject: '',
      isCorporateAccount: '',
      accountOwner: '',
      depositBank: '',
      accountNumber: '',
      invalid: '0',
      totalAmount: '',
      remark: '',
      projectName: '',
      projectId: ''
    }
  }

  const form = reactive<ReimburseFormModel>(createInitialForm())

  const reimbursementItems = ref<ReimbursementItemModel[]>([])
  const attaches = ref<UploadedFileItem[]>([])
  const taskLogList = ref<FlowTaskLogItem[]>([])

  const taxNumbers = ref<TaxpayerSelectItem[]>([])
  const bankAccounts = ref<BankAccountItem[]>([])
  const expenseCategories = ref<ExpenseCategoryItem[]>([])
  const canOperateTripFlowList = ref<TripFlowItem[]>([])

  const showProjectModal = ref(false)
  const switchType = ref(1)
  const opinion = ref('')

  const actionController = useFlowActionController({
    onNavigateBack: () => router.back()
  })

  const taxpayerRef = computed(() => form.taxpayer)
  const invoicesHook = useReimburseInvoices(taxpayerRef)

  // 流程公共 6 状态
  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  // 报销专属节点判定
  const isCashier = computed(
    () =>
      route.query.tacheCode === 'PaymentByCashier' &&
      currentUserId.value === String(route.query.userId || '')
  )
  const isSubmitPaperDocuments = computed(
    () =>
      route.query.tacheCode === 'submitPaperDocuments' &&
      currentUserId.value === String(route.query.userId || '')
  )
  const accountInvalidFlag = computed(
    () =>
      !flowState.value.isH &&
      route.query.tacheCode === 'PaymentByCashier' &&
      Number(form.invalid) === 1
  )
  const canUpdateAccount = computed(
    () =>
      !flowState.value.isH &&
      accountInvalidFlag.value &&
      String(form.applyMan) === currentUserId.value
  )

  // 派生 FlowShell 操作栏按钮显隐
  const shellActions = computed(() => ({
    showPrint: isCashier.value || isSubmitPaperDocuments.value,
    showCancel: !flowState.value.isH && flowState.value.isCancel && !accountInvalidFlag.value,
    showRecall: !flowState.value.isH && flowState.value.isRecall,
    showBackDirect: !flowState.value.isH && flowState.value.isOprate && !accountInvalidFlag.value,
    showFinishProc:
      !flowState.value.isH &&
      flowState.value.isOprate &&
      !accountInvalidFlag.value &&
      !isCashier.value,
    showSave: !flowState.value.isH && flowState.value.isFormEdit,
    showSubmit: !flowState.value.isH && flowState.value.isFormEdit
  }))

  const calculateTotalAmount = computed(() => {
    let sum = 0
    reimbursementItems.value.forEach((item) => {
      const num = Number(item.amount)
      if (Number.isFinite(num)) sum = addAmount(sum, num)
    })
    return sum
  })

  const defWfTitle = computed(() =>
    buildReimburseWfTitle(
      form.applyManName,
      reimbursementItems.value,
      expenseCategories.value,
      calculateTotalAmount.value
    )
  )

  function createItem(): ReimbursementItemModel {
    return {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      expenseType: null,
      haveInvoice: 1,
      amount: null,
      expenseDate: null,
      description: null,
      voucherFiles: [],
      allocatedAmount: 0,
      fullAllocated: false,
      invoiceBindings: []
    }
  }

  function addItem() {
    reimbursementItems.value.push(createItem())
  }

  function deleteRow(index: number) {
    const row = reimbursementItems.value[index]
    if (row.invoiceBindings?.length > 0) {
      ElMessage.warning('请先删除该行已关联的发票信息')
      return
    }
    reimbursementItems.value.splice(index, 1)
    ElMessage.success('行删除成功')
  }

  function handleUpdateRow(index: number, updated: ReimbursementItemModel) {
    reimbursementItems.value[index] = updated
  }

  function handleSelectProject(proj: BuildProjectItem) {
    form.projectId = proj.projectId
    form.projectName = proj.projectName
    showProjectModal.value = false
  }

  function handleSelectBankAccount(item: BankAccountItem) {
    form.accountOwner = item.accountOwner || ''
    form.accountNumber = item.accountNumber || ''
    form.depositBank = item.depositBank || ''
  }

  async function loadBaseData() {
    const [taxes, accounts, cats, trips] = await Promise.all([
      getTaxpayerSelectListApi().catch(() => [] as TaxpayerSelectItem[]),
      getBankAccountsApi().catch(() => [] as BankAccountItem[]),
      getExpenseCategoryLeafListApi().catch(() => [] as ExpenseCategoryItem[]),
      getTripForLastYearByUserApi().catch(() => [] as TripFlowItem[])
    ])
    taxNumbers.value = taxes || []
    bankAccounts.value = accounts || []
    expenseCategories.value = cats || []
    canOperateTripFlowList.value = trips || []
  }

  function assignDeclaredFields(source: object | null | undefined) {
    if (!source) return
    for (const [key, value] of Object.entries(source)) {
      if (key in form) Reflect.set(form, key, value)
    }
  }

  async function init() {
    Object.assign(form, createInitialForm())
    reimbursementItems.value = []
    attaches.value = []
    taskLogList.value = []
    opinion.value = ''
    switchType.value = 1
    invoicesHook.invoices.value = []
    invoicesHook.existedInvoiceNumbers.value = []
    invoicesHook.manualVerificationRequired.value = false
    invoicesHook.manualVerificationInvoiceCount.value = 0

    await loadBaseData()
    const wfInstId = route.query.wfInstId
    if (wfInstId) {
      form.wfInstId = String(wfInstId)
      try {
        const res = await getReimburseInfoApi(String(wfInstId))
        assignDeclaredFields(res.wfBaseMsg)
        if (res.reimbursement) {
          assignDeclaredFields(res.reimbursement)
          form.applyDate = normalizeDateDisplay(form.applyDate)
          invoicesHook.manualVerificationRequired.value =
            res.reimbursement.manualVerificationRequired || false
          invoicesHook.manualVerificationInvoiceCount.value =
            res.reimbursement.manualVerificationInvoiceCount || 0
        }
        attaches.value = Array.isArray(res.attaches) ? res.attaches : []
        if (Array.isArray(res.reimbursementItems)) {
          const converted = normalizeReimburseDetailItems(res.reimbursementItems)
          reimbursementItems.value = converted.items
          invoicesHook.invoices.value = converted.invoices
          invoicesHook.existedInvoiceNumbers.value = converted.invoices
            .filter((inv) => inv.invoiceNumber)
            .map((inv) => inv.invoiceNumber as string)
        }
      } catch {
        ElMessage.error('获取报销详情失败')
      }

      if (route.query.procInstId) {
        try {
          const logRes = await pageProcTaskLogApi({
            procInstId: String(route.query.procInstId),
            pageNo: 1,
            pageSize: 100
          })
          taskLogList.value = logRes.list || []
        } catch {
          taskLogList.value = []
        }
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
      const now = new Date()
      form.applyDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      form.applyMan = currentUserId.value
      form.applyManName = currentUserName.value
      form.orgName = currentOrgName.value
      form.orgId = currentOrgId.value
      form.entId = currentEntId.value
    }
  }

  function prepareSubmitPayload(nextStaffId?: number | string | null) {
    const finalWfTitle = defWfTitle.value || form.wfTitle || '费用报销流程'
    form.wfTitle = finalWfTitle
    form.totalAmount = calculateTotalAmount.value
    if (nextStaffId !== undefined && nextStaffId !== null) {
      form.nextStaffId = nextStaffId
    }

    const reimbursementData: ReimbursementExtendEntity = {
      ...form,
      wfCode: 'reimburseApply',
      wfTitle: finalWfTitle,
      totalAmount: calculateTotalAmount.value
    }
    delete reimbursementData.applyManName
    delete reimbursementData.applyDate

    return {
      wfBaseMsg: {
        wfInstId: form.wfInstId,
        wfId: form.wfId,
        wfTitle: finalWfTitle,
        importance: form.importance,
        isHide: form.isHide,
        nextStaffId: form.nextStaffId
      },
      reimbursement: reimbursementData,
      reimbursementItems: formatItemsForSubmission(reimbursementItems.value),
      attaches: attaches.value
    }
  }

  const handleSave = () =>
    actionController.saveProcess({
      validate: () => {
        const check = validateReimburseForSave(reimbursementItems.value)
        if (!check.valid) {
          ElMessage.warning(check.message)
          return false
        }
        return true
      },
      onSave: async () => {
        const payload = prepareSubmitPayload()
        const res = await saveReimburseApi(payload)
        if (res?.wfInstId) form.wfInstId = String(res.wfInstId)
        if (res?.wfTitle) form.wfTitle = res.wfTitle
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const check = validateReimburseForSubmit(form, reimbursementItems.value)
        if (!check.valid) {
          ElMessage.warning(check.message)
          return false
        }
        return true
      },
      onSubmit: async (staffId) => {
        const payload = prepareSubmitPayload(staffId)
        await submitReimburseApi(payload)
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

  async function handleUpdateAccount() {
    const check = validateAccountForUpdate(form)
    if (!check.valid) {
      ElMessage.warning(check.message)
      return
    }
    try {
      await updateReimburseAccountApi({
        wfInstId: form.wfInstId,
        accountOwner: form.accountOwner,
        accountNumber: form.accountNumber,
        depositBank: form.depositBank
      })
      ElMessage.success('更正成功')
      setTimeout(() => router.back(), 1500)
    } catch {
      ElMessage.error('更正账户信息失败')
    }
  }

  return {
    form,
    reimbursementItems,
    attaches,
    taskLogList,
    taxNumbers,
    bankAccounts,
    expenseCategories,
    canOperateTripFlowList,
    showProjectModal,
    opinion,
    switchType,
    actionController,
    isCashier,
    isSubmitPaperDocuments,
    accountInvalidFlag,
    canUpdateAccount,
    shellActions,
    flowState,
    calculateTotalAmount,
    defWfTitle,
    invoicesHook,
    init,
    addItem,
    deleteRow,
    handleUpdateRow,
    handleSelectProject,
    handleSelectBankAccount,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint,
    handleUpdateAccount
  }
}
