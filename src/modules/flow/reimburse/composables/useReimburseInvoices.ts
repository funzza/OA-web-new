/**
 * 费用报销发票管理组合式函数
 * 对照旧前端 ReimburseApply.vue:508-625,907-1097,1332-1361
 */

import { ref, computed, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import { uploadAttachmentApi } from '@/api/file'
import { validateInvoiceApi } from '@/api/flow/reimburse'
import type { InvoiceUploadStats, ReimburseInvoiceItem, UploadFilterRecord } from '../types'
import {
  VALID_INVOICE_TYPES,
  IMAGE_INVOICE_TYPES,
  MAX_INVOICE_FILE_SIZE,
  MAX_INVOICE_UPLOAD_FILE_SIZE
} from '../types'
import {
  isInvoiceUsable,
  aggregateManualVerification,
  computeInvoiceUploadStats,
  mapInvoiceVerificationStatus,
  compressInvoiceImage
} from '../utils/reimbursePure'
import { useInvoiceAllocation } from './useInvoiceAllocation'

export function useReimburseInvoices(taxpayerRef: Ref<string>) {
  const invoices = ref<ReimburseInvoiceItem[]>([])
  const existedInvoiceNumbers = ref<string[]>([])
  const unSupportFileList = ref<UploadFilterRecord[]>([])
  const uploadingFileNames = new Set<string>()

  const detailVisible = ref(false)
  const currentDetail = ref<ReimburseInvoiceItem | null>(null)

  const manualVerificationRequired = ref(false)
  const manualVerificationInvoiceCount = ref(0)

  const invoiceUploadStats = computed<InvoiceUploadStats>(() =>
    computeInvoiceUploadStats(invoices.value)
  )

  function updateManualVerificationFlag() {
    const res = aggregateManualVerification(invoices.value)
    manualVerificationRequired.value = res.manualVerificationRequired
    manualVerificationInvoiceCount.value = res.manualVerificationInvoiceCount
  }

  // 引入弹窗与分配状态机
  const allocation = useInvoiceAllocation(invoices, updateManualVerificationFlag)

  function validateFile(file: File): boolean {
    const fileName = file.name
    const ext = fileName.split('.').pop()?.toLowerCase() || ''
    const lowerName = fileName.toLowerCase()

    if (
      uploadingFileNames.has(lowerName) ||
      invoices.value.some((f) => (f.fileName || '').toLowerCase() === lowerName)
    ) {
      unSupportFileList.value.push({ name: fileName, reason: 'duplicate' })
      return false
    }
    if (!VALID_INVOICE_TYPES.includes(ext)) {
      unSupportFileList.value.push({ name: fileName, reason: 'invalidType' })
      return false
    }
    if (
      (file.size > MAX_INVOICE_UPLOAD_FILE_SIZE && !IMAGE_INVOICE_TYPES.includes(ext)) ||
      file.size > MAX_INVOICE_FILE_SIZE
    ) {
      unSupportFileList.value.push({ name: fileName, reason: 'sizeExceed' })
      return false
    }
    return true
  }

  async function handleAddInvoiceFile(rawFile: File) {
    if (!taxpayerRef.value) {
      ElMessage.warning('请先选择费用归属单位')
      return
    }
    if (!validateFile(rawFile)) return

    const lowerRawName = rawFile.name.toLowerCase()
    uploadingFileNames.add(lowerRawName)
    try {
      let fileToUpload = rawFile
      const ext = rawFile.name.split('.').pop()?.toLowerCase() || ''
      if (rawFile.size > MAX_INVOICE_UPLOAD_FILE_SIZE && IMAGE_INVOICE_TYPES.includes(ext)) {
        ElMessage.warning('发票图片大小超限，正在尝试压缩')
        fileToUpload = await compressInvoiceImage(rawFile)
      }

      const res = await uploadAttachmentApi(fileToUpload)
      const uploadedItem = res[0]
      if (!uploadedItem) {
        ElMessage.error('上传未返回有效文件信息')
        return
      }
      const fileId = uploadedItem.fileId
      const fileName = uploadedItem.fileName || rawFile.name

      const verifyRes = await validateInvoiceApi({ fileId, taxpayer: taxpayerRef.value })
      const invNum = verifyRes.invoiceNumber

      if (invNum && existedInvoiceNumbers.value.includes(invNum)) {
        ElMessage.warning(`发票号码 ${invNum} 已出现过，不允许重复添加`)
        return
      }
      if (invNum) {
        existedInvoiceNumbers.value.push(invNum)
      }

      const status = mapInvoiceVerificationStatus(verifyRes)
      const verifiedInvoice: ReimburseInvoiceItem = {
        ...verifyRes,
        fileId,
        fileName,
        status,
        verificationStatus: verifyRes.verificationStatus === true,
        verificationResultMsg: verifyRes.verificationResultMsg || verifyRes.verificationResult,
        manualVerificationRequired: verifyRes.manualVerificationRequired || false,
        checked: false,
        allocatedAmount: 0,
        fullAllocated: false
      }
      invoices.value.push(verifiedInvoice)
      updateManualVerificationFlag()
    } catch {
      ElMessage.error('文件上传处理异常')
    } finally {
      uploadingFileNames.delete(lowerRawName)
    }
  }

  function flushFilterErrors() {
    if (!unSupportFileList.value.length) return
    const errorMap = {
      invalidType: '格式不支持',
      sizeExceed: '超过10MB限制',
      duplicate: '存在同名文件'
    }
    const lines: string[] = ['过滤文件清单：']
    unSupportFileList.value.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.name} (${errorMap[item.reason]})`)
    })
    ElMessage.warning({ message: lines.join('\n'), duration: 6000 })
    unSupportFileList.value = []
  }

  function removeValidationFailureFil() {
    invoices.value = invoices.value.filter((inv) => isInvoiceUsable(inv))
    existedInvoiceNumbers.value = invoices.value
      .filter((inv) => inv.invoiceNumber)
      .map((inv) => inv.invoiceNumber as string)
    updateManualVerificationFlag()
  }

  function clearAllInvoices() {
    if (invoices.value.some((inv) => (inv.allocatedAmount || 0) > 0)) {
      ElMessage.warning('存在已绑定报销的发票，无法直接删除')
      return
    }
    invoices.value = []
    existedInvoiceNumbers.value = []
    updateManualVerificationFlag()
  }

  function showDetail(invoice: unknown) {
    currentDetail.value = invoice as ReimburseInvoiceItem
    detailVisible.value = true
  }

  return {
    invoices,
    existedInvoiceNumbers,
    detailVisible,
    currentDetail,
    invoiceUploadStats,
    manualVerificationRequired,
    manualVerificationInvoiceCount,
    // 弹窗与分配状态机透传
    dialogVisible: allocation.dialogVisible,
    currentInvoices: allocation.currentInvoices,
    selectedInvoices: allocation.selectedInvoices,
    tempAllocations: allocation.tempAllocations,
    selectAllInvoice: allocation.selectAllInvoice,
    isIndeterminate: allocation.isIndeterminate,
    currentRowResidue: allocation.currentRowResidue,
    selectedAmountTotal: allocation.selectedAmountTotal,
    selectableInvoiceAmountTotal: allocation.selectableInvoiceAmountTotal,
    openInvoiceModal: allocation.openInvoiceModal,
    invoiceCheck: allocation.invoiceCheck,
    handleSelectAllInvoice: allocation.handleSelectAllInvoice,
    confirmInvoices: allocation.confirmInvoices,
    invoiceBindCancel: allocation.invoiceBindCancel,
    deleteInvoice: allocation.deleteInvoice,
    clearRowInvoices: allocation.clearRowInvoices,
    // 发票库基础方法
    handleAddInvoiceFile,
    flushFilterErrors,
    removeValidationFailureFil,
    clearAllInvoices,
    showDetail,
    updateManualVerificationFlag
  }
}
