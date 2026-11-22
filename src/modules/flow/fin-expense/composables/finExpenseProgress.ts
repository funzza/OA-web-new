/**
 * 财务费用类流程（8 张视图）公共分节序号、填写进度、分态提示与展示标题纯函数（W3-04 分片 B）
 * 对照标杆：src/modules/flow/hr-staff/composables/hrStaffProgress.ts
 *
 * 职责边界：
 *  - P1-2：按 taskLogList 是否非空动态组装 sections 与连续序号，彻底消除新建态幽灵导航与跳号；
 *  - P1-3：为 8 张财务费用流程视图提供实时 sectionStatus 与分态 saveHint；
 *  - P2-2：仅用于只读展示层清理空段双下划线 `__`，严禁修改后端落库 form.wfTitle 拼接契约（D17）。
 */

import type {
  FlowSectionItem,
  FlowSectionStatus,
  FlowSectionStatusMap,
  FlowState
} from '@/flow/types'
import type {
  BoardExpenseFormModel,
  ConstructorExpenseFormModel,
  ConstructorLicenceExpenseFormModel,
  ConstructorLicenceRecordItem,
  ExpenseApprovalFormModel,
  HotelExpenseFormModel,
  InterTransferFormModel,
  PerformanceOfContractFormModel,
  PrivateCarUseFormModel
} from '../types'
import { isRequiredEmpty, isValidNumber, verifyBankAccount } from '../utils/finExpensePure'

/** 财务费用类视图进度输出 */
export interface FinExpenseProgressState {
  sectionStatus: FlowSectionStatusMap
  saveHint: string
}

/** 分节定义底座（由 buildFinExpenseSections 自动顺序编号） */
export interface FinExpenseSectionSeed {
  id: string
  title: string
}

type FlowProgressMode = Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>

/** 必填值非空判定（防御后端 Jackson null -> "" 陷阱：数字 0 / '0' 视为有值，纯空格/空数组视为空） */
export function hasNonEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (value instanceof Date) return !Number.isNaN(value.getTime())
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return value.trim() !== ''
  if (Array.isArray(value)) return value.length > 0
  return true
}

/**
 * 界面展示层清理新建空段导致的前导/尾部下划线与连续双下划线（__）
 * 注意：仅用于只读展示层，严禁改动提交给后端的 form.wfTitle / wfBaseMsg.wfTitle 拼接协议（D17）
 */
export function formatDisplayWfTitle(raw: string | null | undefined): string {
  if (!raw) return '—'
  const cleaned = raw
    .replace(/_{2,}/g, '_')
    .replace(/^[\s_]+|[\s_]+$/g, '')
    .replace(/_\s+_/g, '_')
  return cleaned || '—'
}

/**
 * 动态组装分节与连续两位序号：仅当存在审批记录时追加 section-logs，
 * 确保主区卡片序号、右侧 FlowNavRail 与 FlowShell 内置「您的意见」序号 100% 同步无跳号。
 */
export function buildFinExpenseSections(
  baseSections: FinExpenseSectionSeed[],
  hasTaskLogs: boolean
): FlowSectionItem[] {
  const list = hasTaskLogs
    ? [...baseSections, { id: 'section-logs', title: '审批记录' }]
    : [...baseSections]
  return list.map((item, idx) => ({
    ...item,
    number: String(idx + 1).padStart(2, '0')
  }))
}

/** 按分节 ID 读取动态序号，避免模板硬编码与侧栏错位 */
export function getSectionNumber(sections: FlowSectionItem[], id: string): string {
  return sections.find((item) => item.id === id)?.number ?? ''
}

/** 分态动态底部提示文案（编辑态缺失必填项 / 审批办理态 / 已归档或只读查阅态） */
export function resolveFinExpenseSaveHint(
  state: FlowProgressMode,
  missingLabels: string[],
  operateHint = '当前为审批办理态，可填写处理意见后办理或回退。'
): string {
  if (!state.isFormEdit) {
    if (state.isOprate) return operateHint
    if (state.isH) return '当前为已归档只读查阅态，仅支持流转查阅与打印。'
    return '当前为只读查阅态，仅支持流转查阅与打印。'
  }
  if (missingLabels.length === 0) return '必填信息已完整，可保存或提交申请。'
  const preview =
    missingLabels.length > 4
      ? `${missingLabels.slice(0, 3).join('、')} 等`
      : missingLabels.join('、')
  return `还差 ${missingLabels.length} 项必填：${preview}`
}

function requiredStatus(isFormEdit: boolean, missingCount: number): FlowSectionStatus {
  return !isFormEdit || missingCount === 0 ? 'done' : 'todo'
}

function optionalStatus(hasContent: boolean): FlowSectionStatus {
  return hasContent ? 'done' : 'optional'
}

function missingOf(items: Array<[string, unknown]>): string[] {
  return items.filter(([, val]) => !hasNonEmptyValue(val)).map(([label]) => label)
}

/* ---------------- 1. 内转资金申请（InterTransferApplyView） ---------------- */

export function computeInterTransferProgress(params: {
  form: Partial<InterTransferFormModel>
  attachCount: number
  state: FlowProgressMode
}): FinExpenseProgressState {
  const { form, attachCount, state } = params
  const outMissing = missingOf([
    ['汇出开户单位', form.openAccountName],
    ['转出银行名称', form.outBankName],
    ['汇出账号', form.outAccount]
  ])
  if (!isValidNumber(form.outMoney)) outMissing.push('汇出金额')

  const inMissing = missingOf([
    ['汇入开户单位', form.inOpenAccountName],
    ['转入银行名称', form.inBankName],
    ['汇入账号', form.inAccount]
  ])
  if (!isValidNumber(form.inMoney)) inMissing.push('汇入金额')

  const purposeMissing = missingOf([
    ['用途', form.purpose],
    ['备注', form.remark]
  ])

  return {
    sectionStatus: {
      'section-base': 'done',
      'section-out': requiredStatus(state.isFormEdit, outMissing.length),
      'section-in': requiredStatus(state.isFormEdit, inMissing.length),
      'section-purpose': requiredStatus(state.isFormEdit, purposeMissing.length),
      'section-attaches': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFinExpenseSaveHint(state, [...outMissing, ...inMissing, ...purposeMissing])
  }
}

/* ---------------- 2. 费用审批单（ExpenseApprovalView） ---------------- */

export function computeExpenseApprovalProgress(params: {
  form: Partial<ExpenseApprovalFormModel>
  attachCount: number
  state: FlowProgressMode
}): FinExpenseProgressState {
  const { form, attachCount, state } = params
  const baseMissing = missingOf([['是否与项目关联', form.isProject]])

  const paymentMissing: string[] = []
  if (
    Number(form.isProject) === 1 &&
    (isRequiredEmpty(form.bidId) || isRequiredEmpty(form.projectName))
  ) {
    paymentMissing.push('关联项目')
  }
  if (!hasNonEmptyValue(form.payTypes)) paymentMissing.push('付款类型')
  if (!hasNonEmptyValue(form.payCompanys)) paymentMissing.push('付款单位')
  if (!isValidNumber(form.payMoney)) paymentMissing.push('付款金额')
  if (!hasNonEmptyValue(form.payMonth)) paymentMissing.push('付款所属月份')

  const recipientMissing = missingOf([
    ['收款单位', form.outName],
    ['收款单位账号', form.outAccount],
    ['收款单位开户行', form.outBank]
  ])
  const remarkMissing = missingOf([['备注', form.remark]])

  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-payment': requiredStatus(state.isFormEdit, paymentMissing.length),
      'section-recipient': requiredStatus(state.isFormEdit, recipientMissing.length),
      'section-remark': requiredStatus(state.isFormEdit, remarkMissing.length),
      'section-attaches': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFinExpenseSaveHint(state, [
      ...baseMissing,
      ...paymentMissing,
      ...recipientMissing,
      ...remarkMissing
    ])
  }
}

/* ---------------- 3. 私车公用费用审批（PrivateCarUseView） ---------------- */

export function computePrivateCarUseProgress(params: {
  form: Partial<PrivateCarUseFormModel>
  attachCount: number
  state: FlowProgressMode
}): FinExpenseProgressState {
  const { form, attachCount, state } = params
  const carUseMissing = missingOf([
    ['用车时间', form.useDate],
    ['车辆类型', form.carType],
    ['起始地', form.beginLocation],
    ['目的地', form.endLocation],
    ['往返公里数', form.miles],
    ['随行人员及人数', form.colleague],
    ['是否有公共交通', form.havePublicTransport],
    ['费用归属', form.costOrg],
    ['预计费用', form.expense],
    ['用车事由', form.reason]
  ])

  return {
    sectionStatus: {
      'section-base': 'done',
      'section-car-use': requiredStatus(state.isFormEdit, carUseMissing.length),
      'section-attaches': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFinExpenseSaveHint(state, carUseMissing)
  }
}

/* ---------------- 4. 招待费-住宿费月结审批（HotelExpenseView） ---------------- */

export function computeHotelExpenseProgress(params: {
  form: Partial<HotelExpenseFormModel>
  attachCount: number
  state: FlowProgressMode
}): FinExpenseProgressState {
  const { form, attachCount, state } = params
  const baseMissing = missingOf([['住宿地点', form.location]])
  const infoMissing = missingOf([
    ['招待人员', form.guest],
    ['需用房间', form.roomsNum],
    ['入住时间', form.checkInDate],
    ['离开时间', form.leftDate]
  ])
  if (
    hasNonEmptyValue(form.checkInDate) &&
    hasNonEmptyValue(form.leftDate) &&
    String(form.checkInDate) >= String(form.leftDate)
  ) {
    infoMissing.push('离开时间须晚于入住时间')
  }
  infoMissing.push(
    ...missingOf([
      ['预计费用', form.expense],
      ['费用归属', form.costOrg],
      ['招待事由', form.reason]
    ])
  )

  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-info': requiredStatus(state.isFormEdit, infoMissing.length),
      'section-attaches': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFinExpenseSaveHint(state, [...baseMissing, ...infoMissing])
  }
}

/* ---------------- 5. 招待费-酒店签单审批（BoardExpenseView） ---------------- */

export function computeBoardExpenseProgress(params: {
  form: Partial<BoardExpenseFormModel>
  attachCount: number
  state: FlowProgressMode
}): FinExpenseProgressState {
  const { form, attachCount, state } = params
  const baseMissing = missingOf([['用餐地点', form.location]])
  const infoMissing = missingOf([
    ['招待人员', form.guest],
    ['招待人数', form.guestNum],
    ['用餐时间', form.mealDate],
    ['预计费用', form.expense],
    ['费用归属', form.costOrg],
    ['招待事由', form.reason]
  ])

  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-info': requiredStatus(state.isFormEdit, infoMissing.length),
      'section-attaches': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFinExpenseSaveHint(state, [...baseMissing, ...infoMissing])
  }
}

/* ---------------- 6. 建造师费用审批（ConstructorExpenseView） ---------------- */

export function computeConstructorExpenseProgress(params: {
  form: Partial<ConstructorExpenseFormModel>
  attachCount: number
  state: FlowProgressMode
}): FinExpenseProgressState {
  const { form, attachCount, state } = params
  const constructorMissing = missingOf([
    ['姓名', form.contractor],
    ['专业', form.subject],
    ['聘用时间', form.hiringDate],
    ['开户银行', form.bank],
    ['银行账号', form.account]
  ])
  if (hasNonEmptyValue(form.account) && !verifyBankAccount(String(form.account))) {
    constructorMissing.push('19位有效银行账号')
  }

  return {
    sectionStatus: {
      'section-base': 'done',
      'section-constructor': requiredStatus(state.isFormEdit, constructorMissing.length),
      'section-attaches': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFinExpenseSaveHint(state, constructorMissing)
  }
}

/* ---------------- 7. 建造师证照费用审批（ConstructorLicenceExpenseView） ---------------- */

export function computeConstructorLicenceProgress(params: {
  form: Partial<ConstructorLicenceExpenseFormModel>
  records: ConstructorLicenceRecordItem[]
  attachCount: number
  state: FlowProgressMode
}): FinExpenseProgressState {
  const { form, records, attachCount, state } = params
  const ownerMissing = missingOf([
    ['姓名', form.ownerName],
    ['身份证号', form.idCard]
  ])

  const recordMissing: string[] = []
  let recordStatus: FlowSectionStatus = 'optional'
  if (records.length > 0) {
    const hasEmptyStart = records.some((item) => isRequiredEmpty(item.dateStart))
    if (hasEmptyStart) recordMissing.push('证照计费起始时间')
    recordStatus = requiredStatus(state.isFormEdit, recordMissing.length)
  }

  const hasBank = hasNonEmptyValue(form.bank)
  const hasBankAccount = hasNonEmptyValue(form.bankAccount)
  const accountMissing: string[] = []
  let accountStatus: FlowSectionStatus = 'optional'
  if (hasBank && !hasBankAccount) {
    accountMissing.push('银行卡账号')
    accountStatus = requiredStatus(state.isFormEdit, 1)
  } else if (!hasBank && hasBankAccount) {
    accountMissing.push('开户银行')
    accountStatus = requiredStatus(state.isFormEdit, 1)
  } else if (hasBank && hasBankAccount) {
    accountStatus = 'done'
  }

  return {
    sectionStatus: {
      'section-base': 'done',
      'section-owner': requiredStatus(state.isFormEdit, ownerMissing.length),
      'section-records': recordStatus,
      'section-account': accountStatus,
      'section-attaches': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFinExpenseSaveHint(state, [
      ...ownerMissing,
      ...recordMissing,
      ...accountMissing
    ])
  }
}

/* ---------------- 8. 履约出场审批（PerformanceOfContractView） ---------------- */

export function computePerformanceOfContractProgress(params: {
  form: Partial<PerformanceOfContractFormModel>
  itemCount: number
  attachCount: number
  canDoUpdate: boolean
  state: FlowProgressMode
}): FinExpenseProgressState {
  const { form, itemCount, attachCount, canDoUpdate, state } = params
  const perfMissing = missingOf([
    ['履约事由', form.cause],
    ['履约时间', form.flowDate]
  ])

  const operateHint = canDoUpdate
    ? '当前为财务审批办理态，可维护出场费用明细后提交或回退。'
    : '当前为审批办理态，可填写处理意见后办理或回退。'

  return {
    sectionStatus: {
      'section-base': 'done',
      'section-performance': requiredStatus(state.isFormEdit, perfMissing.length),
      'section-details': optionalStatus(itemCount > 0),
      'section-attaches': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFinExpenseSaveHint(state, perfMissing, operateHint)
  }
}
