/**
 * 费用报销审批填写进度（:section-status）与动态分态提示（:save-hint）纯函数
 * 校验口径严格对齐 reimbursePure.ts validateReimburseForSubmit 与旧前端 ReimburseApply.vue:1439-1504
 */

import type {
  FlowFieldSchema,
  FlowSectionItem,
  FlowSectionStatus,
  FlowSectionStatusMap,
  FlowState
} from '@/flow/types'
import type { ReimburseFormModel, ReimbursementItemModel } from '../types'
import { validateAmountForSubmit } from './reimbursePure'

/** 区块 01：报销申请人基础信息只读字段 Schema（供 FlowFieldGrid 渲染系统生成灰底与空值回显 —） */
export const REIMBURSE_BASE_FIELDS: FlowFieldSchema[] = [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '所在部门', readonly: true }
]

/** 按当前编辑态与审批日志条数动态生成连续编号的导航分节列表（消除空日志幽灵项与跳号） */
export function buildReimburseSections(
  isFormEdit: boolean,
  taskLogCount: number
): FlowSectionItem[] {
  const raw: Array<{ id: string; title: string }> = [
    { id: 'section-base', title: '申请人信息' },
    { id: 'section-payment', title: '收款信息' }
  ]
  if (isFormEdit) {
    raw.push({ id: 'section-invoices', title: '发票管理' })
  }
  raw.push(
    { id: 'section-items', title: '费用明细' },
    { id: 'section-attaches', title: '单据附件' }
  )
  if (taskLogCount > 0) {
    raw.push({ id: 'section-logs', title: '审批记录' })
  }
  return raw.map((sec, idx) => ({
    ...sec,
    number: String(idx + 1).padStart(2, '0')
  }))
}

export interface ReimburseProgressParams {
  form: Pick<
    ReimburseFormModel,
    | 'taxpayer'
    | 'isCorporateAccount'
    | 'isProject'
    | 'accountOwner'
    | 'accountNumber'
    | 'depositBank'
  >
  items: ReimbursementItemModel[]
  invoiceCount: number
  attachCount: number
  taskLogCount: number
  state: Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>
  canUpdateAccount: boolean
  isCashier: boolean
}

export interface ReimburseProgressResult {
  sectionStatus: FlowSectionStatusMap
  paymentStatusText?: string
  itemsStatusText: string
  saveHint: string
}

/** 非空判定（防御后端 Jackson2Object null -> ""，保留数值 0 与字符串 '0'） */
export function hasNonEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return value.trim() !== ''
  return true
}

/** 单条报销明细是否满足提交完整性与发票金额覆盖规则 */
export function isReimburseItemComplete(item: ReimbursementItemModel): boolean {
  if (!hasNonEmptyValue(item.expenseType)) return false
  if (!validateAmountForSubmit(item.amount).valid) return false
  if (!hasNonEmptyValue(item.description)) return false
  if (Number(item.haveInvoice) === 1) {
    const allocated = Number(item.allocatedAmount) || 0
    const amount = Number(item.amount) || 0
    if (Number.isFinite(allocated) && Number.isFinite(amount) && allocated < amount) {
      return false
    }
  }
  return true
}

/** 收集收款与报销基础信息区块缺失的必填项标签 */
export function collectPaymentMissingLabels(form: ReimburseProgressParams['form']): string[] {
  const missing: string[] = []
  if (!hasNonEmptyValue(form.taxpayer)) missing.push('费用归属单位')
  if (!hasNonEmptyValue(form.isCorporateAccount)) missing.push('是否对公付款')
  if (!hasNonEmptyValue(form.isProject)) missing.push('是否与项目关联')
  if (
    hasNonEmptyValue(form.isCorporateAccount) &&
    Number(form.isCorporateAccount) === 1 &&
    !hasNonEmptyValue(form.accountOwner)
  ) {
    missing.push('账号所有人')
  }
  if (!hasNonEmptyValue(form.accountNumber)) missing.push('收款账号')
  if (!hasNonEmptyValue(form.depositBank)) missing.push('开户行')
  return missing
}

/** 解析动态分态底部操作提示文案 */
export function resolveReimburseSaveHint(params: {
  state: Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>
  canUpdateAccount: boolean
  isCashier: boolean
  missingLabels: string[]
}): string {
  const { state, canUpdateAccount, isCashier, missingLabels } = params
  if (state.isFormEdit) {
    if (missingLabels.length === 0) {
      return '必填信息已完整，可保存或提交申请。'
    }
    const preview =
      missingLabels.length > 4
        ? `${missingLabels.slice(0, 3).join('、')} 等`
        : missingLabels.join('、')
    return `还差 ${missingLabels.length} 项必填：${preview}`
  }
  if (canUpdateAccount) {
    return '收款账户信息有误，修订完成后请点击「更正账户信息」。'
  }
  if (!state.isH && state.isOprate) {
    return isCashier
      ? '当前为出纳付款节点，核对无误后可打印或回退。'
      : '当前为审批办理态，填写处理意见后可执行办理或回退。'
  }
  if (state.isH) {
    return '当前为已归档只读查阅态，仅支持流转查阅与打印。'
  }
  return '当前为只读查阅态，仅支持流转查阅与打印。'
}

/** 计算费用报销各分节填写状态与底部提示 */
export function computeReimburseProgress(params: ReimburseProgressParams): ReimburseProgressResult {
  const { form, items, invoiceCount, attachCount, taskLogCount, state, canUpdateAccount } = params
  const paymentMissing = collectPaymentMissingLabels(form)
  const hasItems = items.length > 0
  const allItemsComplete = hasItems && items.every((item) => isReimburseItemComplete(item))

  const missingLabels = [...paymentMissing]
  if (!hasItems) {
    missingLabels.push('报销明细')
  } else if (!allItemsComplete) {
    missingLabels.push('报销明细必填项或发票覆盖')
  }

  const paymentStatus: FlowSectionStatus =
    !state.isFormEdit || paymentMissing.length === 0 ? 'done' : 'todo'
  const itemsStatus: FlowSectionStatus = !state.isFormEdit || allItemsComplete ? 'done' : 'todo'

  const sectionStatus: FlowSectionStatusMap = {
    'section-base': 'done',
    'section-payment': paymentStatus,
    'section-items': itemsStatus,
    'section-attaches': attachCount > 0 ? 'done' : 'optional'
  }

  if (state.isFormEdit) {
    sectionStatus['section-invoices'] = invoiceCount > 0 ? 'done' : 'optional'
  }
  if (taskLogCount > 0) {
    sectionStatus['section-logs'] = 'done'
  }

  const paymentStatusText =
    state.isFormEdit && paymentMissing.length > 0 ? `待填 ${paymentMissing.length} 项` : undefined

  let itemsStatusText: string
  if (!state.isFormEdit) {
    itemsStatusText = hasItems ? `共 ${items.length} 项` : '已完成'
  } else if (!hasItems) {
    itemsStatusText = '待添加明细'
  } else if (!allItemsComplete) {
    itemsStatusText = '明细待完善'
  } else {
    itemsStatusText = `共 ${items.length} 项`
  }

  return {
    sectionStatus,
    paymentStatusText,
    itemsStatusText,
    saveHint: resolveReimburseSaveHint({
      state,
      canUpdateAccount,
      isCashier: params.isCashier,
      missingLabels
    })
  }
}
