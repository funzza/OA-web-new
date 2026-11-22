/**
 * 投标 / 检测采购 / 保证金 / 保函 6 张流程视图：分节填写进度、动态分态提示与展示层标题收敛纯函数
 * 依据：W3-04 分片 C（P1-3 / P2-2）
 * 说明：
 * - hasNonEmptyValue：防后端 Jackson null -> "" 陷阱（数字 0 / '0' 与合法 Date 均视为有值）
 * - formatDisplayWfTitle：仅用于只读展示层收敛空段 __，严禁改动提交后端的 wfTitle 拼接协议（D17）
 * - resolveBidBailSaveHint：编辑态动态提示缺失必填项；办理态、已归档/只读态切换准确文案
 */

import type { UploadedFileItem } from '@/api/file'
import type { FlowSectionStatus, FlowSectionStatusMap, FlowState } from '@/flow/types'
import {
  hasAttachType,
  isBidAptitudeComplete,
  type BidAptitudeRow
} from '../utils/bidDetectionPure'
import type { BidProjectFormModel } from './useBidProjectFlowForm'
import type { BidResultFormModel } from './useBidResultFlowForm'
import type { DetectionOsItem, DetectionPurchaseFormModel } from './useDetectionPurchaseForm'
import type { BailPayFormModel } from './useBailPayForm'
import type { BailBackFormModel } from './useBailBackForm'
import type { LetterOfGuaranteeFormModel } from './useLetterOfGuaranteeForm'

/** 表单分节进度与底部提示汇总 */
export interface BidBailProgressState {
  sectionStatus: FlowSectionStatusMap
  saveHint: string
}

type FlowProgressMode = Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>

/** 必填字段非空判定（防御后端 Jackson null -> "" 陷阱：数字 0 / '0' 视为有值，纯空格视为空） */
export function hasNonEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (value instanceof Date) return !Number.isNaN(value.getTime())
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return value.trim() !== ''
  return true
}

/**
 * 界面展示层清理新建空段导致的前导/尾部下划线与连续双下划线（__）
 * 注意：仅用于只读展示层，严禁改动提交给后端的 wfTitle / defWfTitle 拼接协议（D17）
 */
export function formatDisplayWfTitle(raw: string | null | undefined): string {
  if (!raw) return '—'
  const cleaned = raw
    .replace(/_{2,}/g, '_')
    .replace(/^[\s_]+|[\s_]+$/g, '')
    .replace(/_\s+_/g, '_')
  return cleaned || '—'
}

/** 分态动态底部提示文案（编辑态缺失必填项 / 审批办理态 / 已归档或只读查阅态） */
export function resolveBidBailSaveHint(state: FlowProgressMode, missingLabels: string[]): string {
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

/* ---------------- 1. 公司投标项目立项（BidProjectFlowView） ---------------- */

export function computeBidProjectProgress(params: {
  form: Pick<
    BidProjectFormModel,
    | 'province'
    | 'city'
    | 'projectName'
    | 'projectCate'
    | 'projectCost'
    | 'tenderMethod'
    | 'tenderee'
    | 'bidOpenDate'
    | 'projectOverview'
    | 'biddingUrl'
    | 'ohterFee'
    | 'costIncome'
    | 'partnerType'
    | 'partnerUnit'
    | 'partnerRela'
    | 'partnerDesc'
  >
  isOtherProject: boolean
  otherProjectCate: string
  info: BidAptitudeRow[]
  attachs: UploadedFileItem[]
  branch: string | number
  state: FlowProgressMode
}): BidBailProgressState {
  const { form, isOtherProject, otherProjectCate, info, attachs, branch, state } = params
  const baseMissing = missingOf([
    ['项目所在省份', form.province],
    ['项目所在城市', form.city]
  ])
  const projectMissing = missingOf([
    ['项目名称', form.projectName],
    ['项目类别', form.projectCate],
    ['项目造价', form.projectCost],
    ['招标方式', form.tenderMethod],
    ['招标人', form.tenderee],
    ['开标时间', form.bidOpenDate],
    ['项目概况', form.projectOverview],
    ['招标公告链接', form.biddingUrl]
  ])
  if (isOtherProject && !hasNonEmptyValue(otherProjectCate)) {
    projectMissing.push('其他项目类别')
  }

  const aptitudeComplete = info.length > 0 && isBidAptitudeComplete(info)
  const aptitudeMissing = aptitudeComplete ? [] : ['资质信息']

  const attachMissing: string[] = []
  if (!hasAttachType(attachs, 1)) attachMissing.push('招标公告截图')
  if (!hasAttachType(attachs, 2)) attachMissing.push('招标文件')
  if (!hasAttachType(attachs, 3)) attachMissing.push('清单文件')

  const isHeadOffice = Number(branch) === 2
  const outfeeMissing = isHeadOffice
    ? missingOf([
        ['其他费用', form.ohterFee],
        ['费用收入', form.costIncome],
        ['合作方类型', form.partnerType],
        ['合作方名称', form.partnerUnit],
        ['合作方联系人', form.partnerRela],
        ['合作方说明', form.partnerDesc]
      ])
    : []

  const sectionStatus: FlowSectionStatusMap = {
    'section-base': requiredStatus(state.isFormEdit, baseMissing.length),
    'section-project': requiredStatus(state.isFormEdit, projectMissing.length),
    'section-aptitude': requiredStatus(state.isFormEdit, aptitudeMissing.length),
    'section-attach': requiredStatus(state.isFormEdit, attachMissing.length)
  }
  if (isHeadOffice) {
    sectionStatus['section-outfee'] = requiredStatus(state.isFormEdit, outfeeMissing.length)
  }

  const allMissing = [
    ...baseMissing,
    ...projectMissing,
    ...aptitudeMissing,
    ...attachMissing,
    ...outfeeMissing
  ]
  return {
    sectionStatus,
    saveHint: resolveBidBailSaveHint(state, allMissing)
  }
}

/* ---------------- 2. 公司中标结果反馈（BidResultFlowView） ---------------- */

export function computeBidResultProgress(params: {
  form: Pick<
    BidResultFormModel,
    | 'applyManName'
    | 'applyDate'
    | 'isBided'
    | 'bidedOrg'
    | 'bidPrice'
    | 'companyBidPrice'
    | 'bidOpenManName'
    | 'finalOpenDate'
    | 'depositType'
    | 'backAmount'
    | 'backDate'
    | 'noticeUrl'
  >
  projectName: string
  attachs: UploadedFileItem[]
  state: FlowProgressMode
}): BidBailProgressState {
  const { form, projectName, attachs, state } = params
  const baseDone = hasNonEmptyValue(form.applyManName) && hasNonEmptyValue(form.applyDate)
  const bidMissing = missingOf([
    ['项目名称', projectName],
    ['是否为本公司中标', form.isBided],
    ['中标单位', form.bidedOrg],
    ['中标价格', form.bidPrice],
    ['本公司投标报价', form.companyBidPrice]
  ])
  const depositMissing = missingOf([
    ['开标人员', form.bidOpenManName],
    ['最终开标时间', form.finalOpenDate],
    ['保证金类型', form.depositType],
    ['返还金额', form.backAmount],
    ['返还日期', form.backDate]
  ])

  const attachMissing = missingOf([['中标公告链接', form.noticeUrl]])
  if (!hasAttachType(attachs, 1)) attachMissing.push('中标公告')
  if (!hasAttachType(attachs, 6)) attachMissing.push('投标参与单位')
  if (Number(form.isBided) === 1) {
    if (!hasAttachType(attachs, 2)) attachMissing.push('招标文件')
    if (!hasAttachType(attachs, 3)) attachMissing.push('投标文件')
    if (!hasAttachType(attachs, 4)) attachMissing.push('清单文件')
    if (!hasAttachType(attachs, 5)) attachMissing.push('资格预审文件')
  }

  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseDone ? 0 : 1),
      'section-bid': requiredStatus(state.isFormEdit, bidMissing.length),
      'section-deposit': requiredStatus(state.isFormEdit, depositMissing.length),
      'section-attach': requiredStatus(state.isFormEdit, attachMissing.length)
    },
    saveHint: resolveBidBailSaveHint(state, [...bidMissing, ...depositMissing, ...attachMissing])
  }
}

/* ---------------- 3. 检测采购申请（DetectionPurchaseView） ---------------- */

export function computeDetectionPurchaseProgress(params: {
  form: Pick<DetectionPurchaseFormModel, 'applyManName' | 'applyDate' | 'reason' | 'attachs'>
  osList: DetectionOsItem[]
  state: FlowProgressMode
}): BidBailProgressState {
  const { form, osList, state } = params
  const baseDone = hasNonEmptyValue(form.applyManName) && hasNonEmptyValue(form.applyDate)
  const itemsMissing = osList.length > 0 ? [] : ['采购明细']

  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseDone ? 0 : 1),
      'section-reason': optionalStatus(hasNonEmptyValue(form.reason)),
      'section-items': requiredStatus(state.isFormEdit, itemsMissing.length),
      'section-attach': optionalStatus((form.attachs || []).length > 0)
    },
    saveHint: resolveBidBailSaveHint(state, itemsMissing)
  }
}

/* ---------------- 4. 保证金支付申请（BailPayApplyView） ---------------- */

export function computeBailPayProgress(params: {
  form: Pick<
    BailPayFormModel,
    | 'bidName'
    | 'depositType'
    | 'deposit'
    | 'transferAmount'
    | 'endDate'
    | 'outName'
    | 'outAccount'
    | 'outBank'
    | 'depositDesc'
    | 'inName'
    | 'inAccount'
    | 'inBank'
  >
  resolvedWfTitle: string
  attachCount: number
  showDepositDesc: boolean
  state: FlowProgressMode
}): BidBailProgressState {
  const { form, resolvedWfTitle, attachCount, showDepositDesc, state } = params
  const baseMissing = hasNonEmptyValue(resolvedWfTitle) ? 0 : 1
  const bidMissing = missingOf([
    ['项目名称', form.bidName],
    ['保证金类型', form.depositType],
    ['投标保证金', form.deposit],
    ['本项目转款合计', form.transferAmount],
    ['到账截止日期', form.endDate]
  ])
  const outMissing = missingOf([
    ['转出账号名称', form.outName],
    ['转出账号', form.outAccount],
    ['转出开户行', form.outBank]
  ])
  const descMissing = showDepositDesc ? missingOf([['保证金配比情况说明', form.depositDesc]]) : []
  const hasInAccount =
    hasNonEmptyValue(form.inName) ||
    hasNonEmptyValue(form.inAccount) ||
    hasNonEmptyValue(form.inBank)

  const sectionStatus: FlowSectionStatusMap = {
    'section-base': requiredStatus(state.isFormEdit, baseMissing),
    'section-bid': requiredStatus(state.isFormEdit, bidMissing.length),
    'section-out-account': requiredStatus(state.isFormEdit, outMissing.length),
    'section-in-account': optionalStatus(hasInAccount),
    'section-attach': optionalStatus(attachCount > 0)
  }
  if (showDepositDesc) {
    sectionStatus['section-deposit-desc'] = requiredStatus(state.isFormEdit, descMissing.length)
  }

  return {
    sectionStatus,
    saveHint: resolveBidBailSaveHint(state, [...bidMissing, ...outMissing, ...descMissing])
  }
}

/* ---------------- 5. 保证金返还申请（BailBackApplyView） ---------------- */

export function computeBailBackProgress(params: {
  form: Pick<BailBackFormModel, 'bidName' | 'depositType' | 'backAmount' | 'backDate'>
  resolvedWfTitle: string
  state: FlowProgressMode
}): BidBailProgressState {
  const { form, resolvedWfTitle, state } = params
  const baseMissing = hasNonEmptyValue(resolvedWfTitle) ? 0 : 1
  const backMissing = missingOf([
    ['项目名称', form.bidName],
    ['保证金类型', form.depositType],
    ['返还金额', form.backAmount],
    ['返还日期', form.backDate]
  ])

  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseMissing),
      'section-bail-back': requiredStatus(state.isFormEdit, backMissing.length)
    },
    saveHint: resolveBidBailSaveHint(state, backMissing)
  }
}

/* ---------------- 6. 项目保函开具申请（LetterOfGuaranteeApplyView） ---------------- */

export function computeLetterOfGuaranteeProgress(params: {
  form: Pick<
    LetterOfGuaranteeFormModel,
    | 'applyManName'
    | 'applyDate'
    | 'projectName'
    | 'guaranteeAmountYuan'
    | 'guaranteeType'
    | 'issuerEntity'
    | 'beneficiaryName'
    | 'beneficiaryAddress'
    | 'validityType'
    | 'guaranteeDurationDays'
    | 'validityEndDate'
    | 'depositAmountYuan'
    | 'handlingFeeRate'
    | 'handlingFeeYuan'
    | 'additionalFeesYuan'
    | 'desiredIssuanceDate'
    | 'desiredProcessingDays'
    | 'requiresTransferIssuance'
    | 'transferringBankName'
    | 'remark'
  >
  attachCount: number
  state: FlowProgressMode
}): BidBailProgressState {
  const { form, attachCount, state } = params
  const baseDone = hasNonEmptyValue(form.applyManName) && hasNonEmptyValue(form.applyDate)
  const projectMissing = missingOf([['项目名称', form.projectName]])

  const hasElements = [
    form.guaranteeAmountYuan,
    form.guaranteeType,
    form.issuerEntity,
    form.beneficiaryName,
    form.beneficiaryAddress,
    form.validityType,
    form.guaranteeDurationDays,
    form.validityEndDate
  ].some(hasNonEmptyValue)

  const hasFee = [
    form.depositAmountYuan,
    form.handlingFeeRate,
    form.handlingFeeYuan,
    form.additionalFeesYuan
  ].some(hasNonEmptyValue)

  const hasIssue =
    form.requiresTransferIssuance === true ||
    [
      form.desiredIssuanceDate,
      form.desiredProcessingDays,
      form.transferringBankName,
      form.remark
    ].some(hasNonEmptyValue)

  return {
    sectionStatus: {
      'section-base': requiredStatus(state.isFormEdit, baseDone ? 0 : 1),
      'section-project': requiredStatus(state.isFormEdit, projectMissing.length),
      'section-elements': optionalStatus(hasElements),
      'section-fee': optionalStatus(hasFee),
      'section-issue': optionalStatus(hasIssue),
      'section-attach': optionalStatus(attachCount > 0)
    },
    saveHint: resolveBidBailSaveHint(state, projectMissing)
  }
}
