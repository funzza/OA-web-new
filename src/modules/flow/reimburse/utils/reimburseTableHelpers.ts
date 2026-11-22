/**
 * 报销明细表格辅助纯函数
 */

import type { BankAccountItem, ExpenseCategoryItem, TripFlowItem } from '@/api/flow/reimburse'
import type { ReimbursementItemModel } from '../types'

export function formatBoolDisplay(val: unknown): string {
  if (val === '' || val === null || val === undefined) return '-'
  return Number(val) === 1 ? '是' : '否'
}

export function filterBankAccounts(
  bankAccounts: BankAccountItem[],
  isCorporateAccount: number | string | null,
  query: string,
  type: 'accountOwner' | 'accountNumber' | 'depositBank'
): BankAccountItem[] {
  const isCorp = Number(isCorporateAccount) === 1
  const list = bankAccounts.filter((acc) =>
    isCorp ? Number(acc.isCorporateAccount) === 1 : Number(acc.isCorporateAccount) !== 1
  )
  const q = (query || '').toLowerCase().trim()
  if (!q) return list
  return list.filter((item) =>
    String(item[type] || '')
      .toLowerCase()
      .includes(q)
  )
}

export function getCategoryName(
  id: string | number | null | undefined,
  categories: ExpenseCategoryItem[]
): string {
  if (id === null || id === undefined || id === '') return '未选择'
  const match = categories.find((cat) => String(cat.id) === String(id))
  return match ? match.name : '未选择'
}

export const isTripCategory = (
  id: string | number | null | undefined,
  categories: ExpenseCategoryItem[]
): boolean => (!id ? false : getCategoryName(id, categories).includes('差旅'))

export const formatAmount = (val: number | string | null | undefined): string =>
  val === null || val === undefined || val === '' ? '' : `${val}元`

export const truncateName = (str: string, maxLen = 8): string =>
  !str ? '发票' : str.length <= maxLen ? str : `${str.slice(0, 3)}...${str.slice(-3)}`

export function applyTripFlowSelection(
  row: ReimbursementItemModel,
  val: unknown,
  tripList: TripFlowItem[]
): void {
  const match = tripList.find((t) => String(t.wfInstId) === String(val))
  row.relevanceTripFlowTitle = match?.wfTitle || ''
  row.relevanceTripDays = match?.totalDays ?? match?.tripDays ?? ''
}

export function applyExpenseTypeChange(
  row: ReimbursementItemModel,
  val: string | number | null | undefined,
  categories: ExpenseCategoryItem[]
): void {
  if (isTripCategory(val, categories)) {
    row.expenseDate = null
  } else {
    row.relevanceTripFlow = null
    row.relevanceTripFlowTitle = null
    row.relevanceTripDays = null
  }
}

export const REIMBURSE_INSTRUCTIONS = [
  '请按顺序填写表单：选择费用归属单位，上传发票进行核验，添加报销明细，填写报销金额，选择关联发票等。',
  '若为对公付款，请填写收款单位全称；非对公付款请填写收款人姓名，须与银行账户一致。',
  '所上传发票需与费用归属单位的税号一致。支持 PDF、OFD、图片（JPG、JPEG、PNG、BMP）。',
  '报销费用明细中的“报销类型”需与发票消费类型一致。',
  '如为代报销情况（即银行账户为实际报销人账户），请在“备注说明”栏中予以说明。',
  '如存在发票冲抵事项，请在“报销事由/备注说明”栏写明冲抵原因，建议控制在25字以内。',
  '对于无发票的特殊报销事项，可在“存在发票”选项中选择“否”，并备注说明情况。',
  '涉及项目报销的，请上传相应的项目报销单据；同类型附件尽量整理到一个PDF文件中。',
  '在“递交纸质单据”节点，流程发起人应点击表单右上角“打印”按钮打印表单，与纸质报销单及附件一并交至财务部门。',
  '其他未作说明的事项，一律以公司现行财务制度为准。'
]
