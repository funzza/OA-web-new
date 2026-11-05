/**
 * 报销发票选择与额度分配状态机
 * 对照旧前端 ReimburseApply.vue:1098-1328
 * 落实单行解绑不误删发票号与跨行发票额度计算
 */

import { ref, computed, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type {
  ReimburseInvoiceItem,
  ReimbursementItemModel,
  ReimburseInvoiceBinding
} from '../types'
import {
  addAmount,
  subtractAmount,
  isAmountNaN,
  isInvoiceUsable,
  isInvoiceDisabledInSelection,
  getInvoiceRemainingAmount
} from '../utils/reimbursePure'

export function useInvoiceAllocation(
  invoices: Ref<ReimburseInvoiceItem[]>,
  onUpdateManualVerification: () => void
) {
  const dialogVisible = ref(false)
  const currentRow = ref<ReimbursementItemModel | null>(null)
  const currentRowIndex = ref<number | null>(null)
  const currentInvoices = ref<ReimburseInvoiceItem[]>([])
  const selectedInvoices = ref<Array<number | string>>([])
  const tempAllocations = ref<Record<string | number, number>>({})
  const selectAllInvoice = ref(false)
  const isIndeterminate = ref(false)

  const currentRowResidue = computed(() => {
    if (!currentRow.value) return 0
    return Math.max(
      0,
      subtractAmount(currentRow.value.amount || 0, currentRow.value.allocatedAmount || 0)
    )
  })

  const selectedAmountTotal = computed(() => {
    if (!currentInvoices.value.length) return 0
    let total = 0
    currentInvoices.value.forEach((inv) => {
      if (selectedInvoices.value.includes(inv.fileId)) {
        total = addAmount(total, tempAllocations.value[inv.fileId] || 0)
      }
    })
    return total
  })

  const selectableInvoiceAmountTotal = computed(() => {
    if (!currentInvoices.value.length) return 0
    let total = 0
    currentInvoices.value.forEach((inv) => {
      if (!isInvoiceUsable(inv)) return
      if (
        isInvoiceDisabledInSelection(
          inv,
          selectedInvoices.value,
          tempAllocations.value[inv.fileId] || 0,
          currentRowResidue.value
        )
      )
        return
      const remaining = getInvoiceRemainingAmount(
        inv,
        tempAllocations.value[inv.fileId] || 0,
        selectedInvoices.value.includes(inv.fileId)
      )
      total = addAmount(total, remaining)
    })
    return total
  })

  function syncSelectAllState() {
    const selectable = currentInvoices.value.filter(
      (inv) =>
        isInvoiceUsable(inv) &&
        !isInvoiceDisabledInSelection(
          inv,
          selectedInvoices.value,
          tempAllocations.value[inv.fileId] || 0,
          currentRowResidue.value
        )
    )
    const selectedCount = selectedInvoices.value.length
    selectAllInvoice.value = selectedCount === selectable.length && selectable.length > 0
    isIndeterminate.value = selectedCount > 0 && selectedCount < selectable.length
  }

  function openInvoiceModal(row: ReimbursementItemModel, index: number) {
    if (!row.amount || Number(row.amount) <= 0 || isAmountNaN(row.amount)) {
      ElMessage.warning('请正确填写报销金额')
      return
    }
    if (!invoices.value.length) {
      ElMessage.warning('请先上传发票')
      return
    }

    currentRow.value = JSON.parse(JSON.stringify(row))
    currentRowIndex.value = index
    currentInvoices.value = JSON.parse(JSON.stringify(invoices.value))
    tempAllocations.value = {}

    const preselected: Array<number | string> = []
    if (currentRow.value?.invoiceBindings?.length) {
      currentRow.value.invoiceBindings.forEach((b) => {
        tempAllocations.value[b.fileId] = b.allocatedAmount || 0
        preselected.push(b.fileId)
      })
    }
    selectedInvoices.value = [...preselected]
    currentInvoices.value.forEach((inv) => {
      inv.checked = selectedInvoices.value.includes(inv.fileId)
    })

    syncSelectAllState()
    dialogVisible.value = true
  }

  function invoiceCheck(invoice: ReimburseInvoiceItem, checked: boolean) {
    if (!currentRow.value) return
    invoice.checked = checked
    const fileId = invoice.fileId

    if (checked) {
      if (selectedInvoices.value.includes(fileId)) return
      const rowRes = Math.max(
        0,
        subtractAmount(currentRow.value.amount || 0, currentRow.value.allocatedAmount || 0)
      )
      const invRes = Math.max(
        0,
        subtractAmount(invoice.amountTotal || 0, invoice.allocatedAmount || 0)
      )
      const allocated = Math.min(rowRes, invRes)
      if (allocated <= 0) {
        invoice.checked = false
        ElMessage.warning('当前行已无剩余额度或发票已占满，无法绑定')
        return
      }

      currentRow.value.allocatedAmount = addAmount(currentRow.value.allocatedAmount || 0, allocated)
      currentRow.value.invoiceBindings.push({
        fileId,
        consumptionType: String(invoice.consumptionType || ''),
        fileName: String(invoice.fileName || ''),
        amountTotal: invoice.amountTotal || 0,
        allocatedAmount: allocated,
        invoiceNumber: invoice.invoiceNumber,
        status: invoice.status,
        verificationStatus: invoice.verificationStatus,
        verificationResultMsg: invoice.verificationResultMsg,
        manualVerificationRequired: invoice.manualVerificationRequired
      })
      if (currentRow.value.allocatedAmount >= Number(currentRow.value.amount)) {
        currentRow.value.fullAllocated = true
      }
      invoice.allocatedAmount = addAmount(invoice.allocatedAmount || 0, allocated)
      tempAllocations.value[fileId] = allocated
      selectedInvoices.value = [...selectedInvoices.value, fileId]
    } else {
      const allocated = tempAllocations.value[fileId] || 0
      currentRow.value.allocatedAmount = subtractAmount(
        currentRow.value.allocatedAmount || 0,
        allocated
      )
      currentRow.value.fullAllocated = false
      const bIdx = currentRow.value.invoiceBindings.findIndex((b) => b.fileId === fileId)
      if (bIdx !== -1) currentRow.value.invoiceBindings.splice(bIdx, 1)
      invoice.allocatedAmount = subtractAmount(invoice.allocatedAmount || 0, allocated)
      delete tempAllocations.value[fileId]
      selectedInvoices.value = selectedInvoices.value.filter((id) => id !== fileId)
    }

    invoice.fullAllocated = Number(invoice.allocatedAmount || 0) >= Number(invoice.amountTotal || 0)
    syncSelectAllState()
  }

  function handleSelectAllInvoice(val: boolean) {
    currentInvoices.value.forEach((inv) => {
      const canSelect =
        isInvoiceUsable(inv) &&
        !isInvoiceDisabledInSelection(
          inv,
          selectedInvoices.value,
          tempAllocations.value[inv.fileId] || 0,
          currentRowResidue.value
        )
      if (canSelect) {
        if (val && !inv.checked) invoiceCheck(inv, true)
        else if (!val && inv.checked) invoiceCheck(inv, false)
      }
    })
    selectAllInvoice.value = val
    isIndeterminate.value = false
  }

  function confirmInvoices(onUpdateRow: (idx: number, row: ReimbursementItemModel) => void) {
    if (currentRow.value && currentRowIndex.value !== null) {
      invoices.value = JSON.parse(JSON.stringify(currentInvoices.value))
      invoices.value.forEach((inv) => {
        inv.checked = false
        inv.fullAllocated = Number(inv.allocatedAmount || 0) >= Number(inv.amountTotal || 0)
      })
      onUpdateRow(currentRowIndex.value, currentRow.value)
    }
    invoiceBindCancel()
  }

  function invoiceBindCancel() {
    dialogVisible.value = false
    currentInvoices.value = []
    currentRow.value = null
    currentRowIndex.value = null
    tempAllocations.value = {}
    selectedInvoices.value = []
    selectAllInvoice.value = false
    isIndeterminate.value = false
    invoices.value.forEach((inv) => (inv.checked = false))
  }

  function deleteInvoice(
    row: ReimbursementItemModel,
    binding: ReimburseInvoiceBinding,
    index: number
  ) {
    const deleteAmt = binding.allocatedAmount || 0
    row.allocatedAmount = subtractAmount(row.allocatedAmount || 0, deleteAmt)
    row.fullAllocated = false
    row.invoiceBindings.splice(index, 1)

    const target = invoices.value.find((inv) => inv.fileId === binding.fileId)
    if (target) {
      target.allocatedAmount = Math.max(0, subtractAmount(target.allocatedAmount || 0, deleteAmt))
      target.fullAllocated = false
    }
    onUpdateManualVerification()
  }

  function clearRowInvoices(row: ReimbursementItemModel) {
    ElMessageBox.confirm(
      '确认清空本行已选发票？此操作只解除本行发票关联，不删除已上传发票。',
      '提示',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
      .then(() => {
        row.invoiceBindings.forEach((b) => {
          const inv = invoices.value.find((i) => i.fileId === b.fileId)
          if (inv) {
            inv.allocatedAmount = Math.max(
              0,
              subtractAmount(inv.allocatedAmount || 0, b.allocatedAmount || 0)
            )
            inv.fullAllocated = (inv.allocatedAmount || 0) >= Number(inv.amountTotal || 0)
          }
        })
        row.invoiceBindings = []
        row.allocatedAmount = 0
        row.fullAllocated = false
        onUpdateManualVerification()
      })
      .catch(() => {})
  }

  return {
    dialogVisible,
    currentInvoices,
    selectedInvoices,
    tempAllocations,
    selectAllInvoice,
    isIndeterminate,
    currentRowResidue,
    selectedAmountTotal,
    selectableInvoiceAmountTotal,
    openInvoiceModal,
    invoiceCheck,
    handleSelectAllInvoice,
    confirmInvoices,
    invoiceBindCancel,
    deleteInvoice,
    clearRowInvoices
  }
}
