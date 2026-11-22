/**
 * 工程款/资金计划/担保/外经证/开销户/进度 8 张流程视图：
 * 实时分节填写进度、动态分态底部提示与展示层标题空段收敛纯函数
 * 严守 D17：展示层函数仅用于模板只读回显，绝不修改提交给后端的 wfTitle / defaultWfTitle 拼接协议
 */

import type { FlowSectionStatus, FlowSectionStatusMap, FlowState } from '@/flow/types'
import type { ProjectPayFormModel } from './useProjectPayForm'
import type { ProjectFundsFormModel } from './useProjectFundsForm'
import type { FinMonthPlanFormModel } from './useFinMonthPlanForm'
import type { ProjectContractFormModel } from './useProjectContractApplyForm'
import type { ForeignOperFormModel } from './useForeignBusiCertForm'
import type { AccountBusiFormModel } from './useAccountBusiForm'
import type { ProjectProgressFormModel } from './useProjectProgressForm'

/** 表单分节进度与动态提示输出 */
export interface FundsCertProgressState {
  sectionStatus: FlowSectionStatusMap
  saveHint: string
}

export type FlowProgressMode = Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>

/** 必填字段非空判定（防御后端 Jackson null -> "" 陷阱：0 / '0' 视为有值，纯空格与空数组视为空） */
export function hasNonEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (Array.isArray(value)) return value.length > 0
  if (value instanceof Date) return !Number.isNaN(value.getTime())
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return value.trim() !== ''
  return true
}

/**
 * 界面展示层清理新建空段导致的前导/尾部下划线与连续双下划线（__）
 * 注意：仅用于只读展示层，严禁改动提交给后端的 form.wfTitle 拼接协议（D17）
 */
export function formatDisplayWfTitle(raw: string | null | undefined): string {
  if (!raw) return '—'
  const cleaned = raw.replace(/_{2,}/g, '_').replace(/^[\s_]+|[\s_]+$/g, '')
  return cleaned || '—'
}

/** 分态动态底部提示文案（编辑态缺失必填项 / 审批办理态 / 已归档或只读查阅态） */
export function resolveFundsCertSaveHint(state: FlowProgressMode, missingLabels: string[]): string {
  if (!state.isFormEdit) {
    if (state.isOprate) return '当前为审批办理态，可填写处理意见后办理或回退。'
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

/* ---------------- 1. 工程款支付申请（ProjectPayApplyView） ---------------- */

export function computeProjectPayProgress(params: {
  form: Partial<ProjectPayFormModel>
  attachCount: number
  state: FlowProgressMode
}): FundsCertProgressState {
  const { form, attachCount, state } = params
  const projectMissing = missingOf([
    ['项目名称', form.projectName],
    ['原合同价格', form.oldPrice],
    ['现变更后总价', form.newPrice],
    ['本期来款性质', form.nature],
    ['本期到款金额', form.currRec],
    ['本期支付金额', form.currPay]
  ])
  const summaryMissing = missingOf([['本期来款用途明细', form.useDesc]])
  const accountMissing = missingOf([
    ['项目账户名称', form.accountName],
    ['开户银行地址', form.bankAddr],
    ['银行账号', form.bankAccount]
  ])
  return {
    sectionStatus: {
      'section-base': 'done',
      'section-project': requiredStatus(state.isFormEdit, projectMissing.length),
      'section-summary': requiredStatus(state.isFormEdit, summaryMissing.length),
      'section-account': requiredStatus(state.isFormEdit, accountMissing.length),
      'section-attach': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFundsCertSaveHint(state, [
      ...projectMissing,
      ...summaryMissing,
      ...accountMissing
    ])
  }
}

/* ---------------- 2. 工程项目请款申请（ProjectFundsApplyView） ---------------- */

export function computeProjectFundsProgress(params: {
  form: Partial<ProjectFundsFormModel>
  attachCount: number
  state: FlowProgressMode
}): FundsCertProgressState {
  const { form, attachCount, state } = params
  const projectItems: Array<[string, unknown]> = [
    ['项目名称', form.projectName],
    ['合同工期', form.contractPeriod],
    ['请款人', form.fundManName]
  ]
  if (hasNonEmptyValue(form.projectName)) {
    projectItems.push(['中标日期', form.bidDate])
  }
  const projectMissing = missingOf(projectItems)
  const paymentMissing = missingOf([
    ['原合同价格', form.oldPrice],
    ['现变更后总价', form.newPrice],
    ['本次业主支付款项名称', form.fundName],
    ['本次业主支付金额', form.currPay]
  ])
  const manFeeMissing = missingOf([
    ['本次末累计支付额', form.totalCurrPay],
    ['上次末累计支付额', form.lastTotalPay],
    ['公司费率', form.rate],
    ['暂定管理费总额', form.manFee],
    ['累计已收管理费', form.totalManFee]
  ])
  const accountMissing = missingOf([
    ['项目账户名称', form.accountName],
    ['联系电话', form.relaPhone],
    ['开户银行地址', form.bankAddr],
    ['银行账号', form.bankAccount],
    ['管理费缴纳方式规定', form.feePayMethod],
    ['本次款项用途说明', form.useDesc]
  ])
  return {
    sectionStatus: {
      'section-base': 'done',
      'section-project': requiredStatus(state.isFormEdit, projectMissing.length),
      'section-payment': requiredStatus(state.isFormEdit, paymentMissing.length),
      'section-manfee': requiredStatus(state.isFormEdit, manFeeMissing.length),
      'section-account': requiredStatus(state.isFormEdit, accountMissing.length),
      'section-attach': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFundsCertSaveHint(state, [
      ...projectMissing,
      ...paymentMissing,
      ...manFeeMissing,
      ...accountMissing
    ])
  }
}

/* ---------------- 3. 自营项目月底资金使用计划申请表（FinMonthPlanView） ---------------- */

export function computeFinMonthPlanProgress(params: {
  form: Partial<FinMonthPlanFormModel>
  attachCount: number
  state: FlowProgressMode
}): FundsCertProgressState {
  const { form, attachCount, state } = params
  const baseMissing = missingOf([['申请月度', form.applyMonth]])
  const projectMissing = missingOf([
    ['项目名称', form.projectName],
    ['项目合同价', form.proContractPrice],
    ['项目实际完成产值', form.proRealPrice],
    ['已计量产值', form.meaOutput]
  ])
  const fundsMissing = missingOf([
    ['已收业主拔款', form.receivedMoney],
    ['本月预计产值', form.monthPreValue],
    ['本月计划支出金额', form.monthPlanPay]
  ])
  const reasonMissing = missingOf([
    ['扣款金额说明', form.deductMoney],
    ['超合同比例付款说明', form.overContractPay],
    ['低合同比例付款说明', form.lowContractPay],
    ['其他需说明事项', form.otherReason]
  ])
  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
      'section-project': requiredStatus(state.isFormEdit, projectMissing.length),
      'section-funds': requiredStatus(state.isFormEdit, fundsMissing.length),
      'section-reason': requiredStatus(state.isFormEdit, reasonMissing.length),
      'section-attach': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFundsCertSaveHint(state, [
      ...baseMissing,
      ...projectMissing,
      ...fundsMissing,
      ...reasonMissing
    ])
  }
}

/* ---------------- 4. 项目合同担保申请（ProjectContractApplyView） ---------------- */

export function computeProjectContractProgress(params: {
  form: Partial<ProjectContractFormModel>
  attachCount: number
  state: FlowProgressMode
}): FundsCertProgressState {
  const { form, attachCount, state } = params
  const projectItems: Array<[string, unknown]> = [
    ['项目名称', form.projectName],
    ['开标时间', form.openDate],
    ['中标人', form.successfulBiddert],
    ['招标文件担保要求', form.biddingFile]
  ]
  if (hasNonEmptyValue(form.projectName)) {
    projectItems.push(
      ['项目地点', form.projectAddress],
      ['中标日期', form.successfulDate],
      ['中标价', form.successfulPrice],
      ['合同工期', form.bidWinningPeriod]
    )
  }
  const projectMissing = missingOf(projectItems)
  const guaranteeMissing = missingOf([
    ['投保担保方式', form.insuranceGuarantee],
    ['已缴投标担保金', form.tenderBondPaid],
    ['投标保证金交款方', form.tenderSecurityPayer],
    ['担保方式', form.guaranteeWay],
    ['担保类型', form.guaranteeType],
    ['担保金额', form.guaranteeMoney],
    ['担保期限', form.guaranteePeriod],
    ['担保费用明细', form.guaranteeFee],
    ['担保交款方', form.guaranteePayer],
    ['实交金额', form.pidAmount]
  ])
  const outMissing = missingOf([
    ['转出账号名称', form.outName],
    ['转出账号', form.outAccount],
    ['转出开户行', form.outBank],
    ['转款金额', form.outMoney]
  ])
  const inMissing = missingOf([
    ['转入账户名称', form.inName],
    ['转入账号', form.inAccount],
    ['转入开户行', form.inBank]
  ])
  return {
    sectionStatus: {
      'section-base': 'done',
      'section-project': requiredStatus(state.isFormEdit, projectMissing.length),
      'section-guarantee': requiredStatus(state.isFormEdit, guaranteeMissing.length),
      'section-out-account': requiredStatus(state.isFormEdit, outMissing.length),
      'section-in-account': requiredStatus(state.isFormEdit, inMissing.length),
      'section-attach': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFundsCertSaveHint(state, [
      ...projectMissing,
      ...guaranteeMissing,
      ...outMissing,
      ...inMissing
    ])
  }
}

/* ---------------- 5 & 6. 外地经营证明开具/注销（ForeignBusiCert / ForeignBusiCancel） ---------------- */

export function computeForeignOperProgress(params: {
  form: Partial<ForeignOperFormModel>
  state: FlowProgressMode
}): FundsCertProgressState {
  const { form, state } = params
  const projectItems: Array<[string, unknown]> = [
    ['项目名称', form.projectName],
    ['本次申报总额', form.applyPrice]
  ]
  if (hasNonEmptyValue(form.projectName)) {
    projectItems.push(
      ['项目地点', form.address],
      ['项目承包人', form.contractor],
      ['中标日期', form.bidDate],
      ['中标价格', form.bidPrice],
      ['联系电话', form.contractorPhone]
    )
  }
  const projectMissing = missingOf(projectItems)
  return {
    sectionStatus: {
      'section-base': 'done',
      'section-project': requiredStatus(state.isFormEdit, projectMissing.length)
    },
    saveHint: resolveFundsCertSaveHint(state, projectMissing)
  }
}

/* ---------------- 7. 项目开销续户申请（AccountBusiView） ---------------- */

export function computeAccountBusiProgress(params: {
  form: Partial<AccountBusiFormModel>
  attachCount: number
  state: FlowProgressMode
}): FundsCertProgressState {
  const { form, attachCount, state } = params
  const isCancelBranch = Array.isArray(form.accoutTypeList)
    ? form.accoutTypeList.map((item) => String(item).trim()).includes('10')
    : false
  const busiItems: Array<[string, unknown]> = [
    ['流程类型', form.accoutTypeList],
    ['项目名称', form.projectName],
    ['中标时间', form.bidDate],
    ['中标价格', form.bidPrice],
    ['项目所在地', form.projectAddress],
    ['承包责任人', form.contractor],
    ['电话', form.contractorPhone]
  ]
  if (!isCancelBranch) {
    busiItems.push(
      ['开户银行所在地', form.openbankAddress],
      ['开户类型', form.openTypeList],
      ['所需资料', form.accountDatumList]
    )
  }
  const busiMissing = missingOf(busiItems)
  return {
    sectionStatus: {
      'section-base': 'done',
      'section-busi': requiredStatus(state.isFormEdit, busiMissing.length),
      'section-attach': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFundsCertSaveHint(state, busiMissing)
  }
}

/* ---------------- 8. 项目进度登记（ProjectProgressRegistrationView） ---------------- */

export function computeProjectProgressStatus(params: {
  form: Partial<ProjectProgressFormModel>
  attachCount: number
  state: FlowProgressMode
}): FundsCertProgressState {
  const { form, attachCount, state } = params
  const progressMissing = missingOf([
    ['项目名称', form.projectName],
    ['上报计量产值', form.completeProducation],
    ['备注说明', form.remark]
  ])
  return {
    sectionStatus: {
      'section-base': 'done',
      'section-progress': requiredStatus(state.isFormEdit, progressMissing.length),
      'section-attach': optionalStatus(attachCount > 0)
    },
    saveHint: resolveFundsCertSaveHint(state, progressMissing)
  }
}
