/**
 * 中标结果反馈与检测采购表单纯函数、规则表、初始模型与载荷构造
 */

import type { UploadedFileItem } from '@/api/file'
import type {
  BidResultFlowDetail,
  DetectionOsItemDto,
  ProjectBidAttachItem,
  ProjectBidFlowPayload,
  ProjectBidWfBaseMsg
} from '@/api/flow/project-bid'
import { assignFormValues, toLegacyTimestamp } from './projectBidPure'
import {
  toIdStr,
  validateLegacyForm,
  type FieldRuleSpec,
  type LegacyValidationResult
} from './bidLegacyValidatorPure'

/** 中标结果反馈表单模型 */
export type BidResultFormModel = {
  isBided: string
  isBidedName: string
  finishState: number | null
  projectCode: string
  bidOpenManName: string
  LowerRate: string
  companyLowerRate: string
  bidOpenMan: string
  depositType: string
  depositTypeName: string
  backAmount: string
  backDate: string | Date
  remark: string
  finalOpenDate: string | Date
  bidId: string
  wfInstId: string
  applyMan: string | number
  applyManName: string
  applyDate: string
  bidedOrg: string
  bidPrice: string
  controlPrice: string | number
  companyBidPrice: string
  noticeUrl: string
  joinOrg: string
  attachs: UploadedFileItem[]
}

export function createBidResultForm(): BidResultFormModel {
  return {
    isBided: '',
    isBidedName: '',
    finishState: null,
    projectCode: '',
    bidOpenManName: '',
    LowerRate: '',
    companyLowerRate: '',
    bidOpenMan: '',
    depositType: '',
    depositTypeName: '',
    backAmount: '',
    backDate: '',
    remark: '',
    finalOpenDate: '',
    bidId: '',
    wfInstId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    bidedOrg: '',
    bidPrice: '',
    controlPrice: '',
    companyBidPrice: '',
    noticeUrl: '',
    joinOrg: '',
    attachs: []
  }
}

const rule = (key: string, rules: string, ruleTexts: string): FieldRuleSpec => ({
  key,
  rules,
  ruleTexts
})

export const BID_RESULT_FIELD_RULES: FieldRuleSpec[] = [
  rule('isBided', 'required', '请选择是否为本公司中标'),
  rule('projectCode', 'required', '项目编号不能为空'),
  rule('depositType', 'required', '请选择保证金类型'),
  rule('backAmount', 'required|is_positive', '返还金额必须为有效数字|返还金额必须为有效数字'),
  rule('backDate', 'required', '请选择返还日期'),
  rule('finalOpenDate', 'required', '最终开标时间不能为空'),
  rule('bidedOrg', 'required', '中标单位不能为空'),
  rule('bidPrice', 'required|is_positive', '中标价格必须为有效数字|中标价格必须为有效数字'),
  rule('controlPrice', 'required|is_positive', '控制价必须为有效数字|控制价必须为有效数字'),
  rule(
    'companyBidPrice',
    'required|is_positive',
    '本公司投标报价必须为有效数字|控制价必须为有效数字'
  ),
  rule('noticeUrl', 'required|is_url', '链接地址不能为空|链接地址格式：http://www.simpleway.com.cn')
]

export const BID_RESULT_WF_TITLE_SUFFIX = '中标结果反馈及保证金返还'

export function calcCompanyLowerRate(companyBidPrice: unknown, controlPrice: unknown): string {
  const result = ((Number(companyBidPrice) * 100) / Number(controlPrice)) * 100
  return (result / 10000).toFixed(4)
}

export function buildBidResultPayload(
  form: object,
  wfBaseMsg: ProjectBidWfBaseMsg,
  defWfTitle: string,
  companyLowerRate: string,
  attachs: ProjectBidAttachItem[]
): ProjectBidFlowPayload {
  const params = { ...form } as ProjectBidFlowPayload
  params.attachs = (attachs || []).map((it) => ({ ...it }))
  Reflect.set(params, 'finalOpenDate', toLegacyTimestamp(Reflect.get(form, 'finalOpenDate')))
  params.backDate = toLegacyTimestamp(Reflect.get(form, 'backDate'))
  params.companyLowerRate = companyLowerRate
  params.wfBaseMsg = { ...wfBaseMsg, wfTitle: defWfTitle }
  return params
}

export function backfillBidResultDetail(
  res: BidResultFlowDetail,
  form: object,
  wfBaseMsg: object,
  projectNameRef: { value: string }
): void {
  if (res.wfBaseMsg) assignFormValues(wfBaseMsg, res.wfBaseMsg)
  const rest = { ...res }
  delete rest.attachs
  delete rest.wfBaseMsg
  assignFormValues(form, rest)
  if (res.lowerRate !== undefined && res.lowerRate !== null && res.lowerRate !== '') {
    if (!Reflect.get(form, 'LowerRate')) Reflect.set(form, 'LowerRate', String(res.lowerRate))
  }
  const isBidedStr = toIdStr(Reflect.get(form, 'isBided'))
  Reflect.set(form, 'isBided', isBidedStr)
  Reflect.set(form, 'isBidedName', Number(isBidedStr) === 1 ? '是' : '否')
  Reflect.set(form, 'depositType', toIdStr(Reflect.get(form, 'depositType')))
  Reflect.set(form, 'applyMan', res.createManId ?? res.applyMan ?? '')
  Reflect.set(form, 'applyManName', res.createManName ?? res.applyManName ?? '')
  projectNameRef.value = String(res.bidName ?? '')
}

export const DETECTION_FIELD_RULES: FieldRuleSpec[] = [rule('wfTitle', 'required', '标题不能为空')]

export const DETECTION_ITEM_FIELD_RULES: FieldRuleSpec[] = [
  rule('purchaseName', 'required|max_length(30)', '物品名称不能为空|名称超出范围'),
  rule('price', 'max_length(30)', '规格文字超出范围'),
  rule('num', 'required|is_positive', '数量必须为有效数字|数量必须为有效数字'),
  rule('account', 'required|is_positive', '金额必须为有效数字|金额必须为有效数字')
]

export function calcDetectionTotalMoney(
  osList: Array<{ account?: unknown }> | undefined | null
): string {
  let total = 0
  for (const item of osList || []) {
    const val = Number(item.account)
    if (Number.isFinite(val)) total += val
  }
  return total.toFixed(2)
}

export function validateDetectionPurchaseItem(values: object): LegacyValidationResult {
  return validateLegacyForm(DETECTION_ITEM_FIELD_RULES, values)
}

export function buildDetectionWfTitle(userName: unknown, reason: unknown): string {
  return `${String(userName ?? '')}_检测采购申请_采购原因:_${String(reason ?? '')}`
}

export function buildDetectionPurchasePayload(
  form: object,
  osList: DetectionOsItemDto[],
  totalMoney: string
): ProjectBidFlowPayload {
  const formInfo = { ...form } as ProjectBidFlowPayload
  delete formInfo.applyDate
  formInfo.wfBaseMsg = {
    wfId: formInfo.wfId,
    wfTitle: formInfo.wfTitle,
    nextStaffId: formInfo.nextStaffId
  }
  formInfo.osList = osList
  formInfo.totalMoney = totalMoney
  return formInfo
}
