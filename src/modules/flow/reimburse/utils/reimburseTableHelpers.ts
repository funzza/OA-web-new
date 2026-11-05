/**
 * 报销明细表格辅助纯函数
 */

import type { ExpenseCategoryItem, TripFlowItem } from '@/api/flow/reimburse'
import type { ReimbursementItemModel } from '../types'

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
  const extra = match as
    (TripFlowItem & { totalDays?: number | string; tripDays?: number | string }) | undefined
  row.relevanceTripDays = extra?.totalDays ?? extra?.tripDays ?? ''
}
