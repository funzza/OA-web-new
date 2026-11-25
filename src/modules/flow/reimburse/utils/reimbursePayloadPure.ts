/**
 * 费用报销初始表单模型工厂与提交载荷序列化纯函数
 */

import type { UploadedFileItem } from '@/api/file'
import type { ReimbursementExtendEntity } from '@/api/flow/reimburse'
import type { ReimburseFormModel, ReimbursementItemModel } from '../types'
import { formatItemsForSubmission } from './reimbursePure'

export function createInitialReimburseForm(): ReimburseFormModel {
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

export function createReimbursementItem(): ReimbursementItemModel {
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

export function buildReimburseSubmitPayload(params: {
  form: ReimburseFormModel
  finalWfTitle: string
  totalAmount: number
  items: ReimbursementItemModel[]
  attaches: UploadedFileItem[]
}) {
  const { form, finalWfTitle, totalAmount, items, attaches } = params
  const reimbursementData: ReimbursementExtendEntity = {
    ...form,
    wfCode: 'reimburseApply',
    wfTitle: finalWfTitle,
    totalAmount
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
    reimbursementItems: formatItemsForSubmission(items),
    attaches
  }
}
