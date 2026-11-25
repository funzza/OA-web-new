/**
 * 投标立项表单纯函数与载荷构造
 * 底层校验引擎位于 bidLegacyValidatorPure.ts，中标结果与检测采购纯函数位于 bidResultDetectionPure.ts，
 * 均由本模块单向导入并统一重导出，确保外部导入 100% 兼容且零循环依赖。
 */

import type {
  BidAptitudeDto,
  BidOutfeeDto,
  BidProjectFlowDetail,
  BidProjectSavePayload,
  ProjectBidAttachItem,
  ProjectBidWfBaseMsg
} from '@/api/flow/project-bid'
import type { QualInfoItem } from '@/api/car-qual'
import { assignFormValues, toLegacyTimestamp } from './projectBidPure'
import { toIdStr, type FieldRuleSpec } from './bidLegacyValidatorPure'

export {
  validateLegacyField,
  validateLegacyForm,
  type FieldRuleSpec,
  type LegacyValidationResult
} from './bidLegacyValidatorPure'
export * from './bidResultDetectionPure'

export type BidAptitudeField =
  'aptitudeCate' | 'aptitudeProfession' | 'aptitudeLevel' | 'aptitudeLevel1'

export type BidAptitudeRow = {
  aptitudeCate: string
  aptitudeProfession: string
  aptitudeLevel: string
  aptitudeLevel1?: string
  aptitudeCateName?: string
  aptitudeProfessionName?: string
  aptitudeLevelName?: string
  aptitudeLevel1Name?: string
  qualType?: QualInfoItem[]
  qualLevel?: QualInfoItem[]
  qualLevel1?: QualInfoItem[]
  qualLevel2: string
}

export function createBidAptitudeRow(withLevel1: boolean): BidAptitudeRow {
  const row: BidAptitudeRow = {
    aptitudeCate: '',
    aptitudeProfession: '',
    aptitudeLevel: '',
    qualType: [],
    qualLevel: [],
    qualLevel1: [],
    qualLevel2: ''
  }
  if (withLevel1) row.aptitudeLevel1 = ''
  return row
}

/** 资质级联补丁：上级下拉变更后清空下级选中值并更新选项列表 */
export function buildAptitudeCascadePatch(
  field: BidAptitudeField,
  options: QualInfoItem[],
  preserveSelected = false
): Partial<BidAptitudeRow> {
  if (field === 'aptitudeCate') {
    const base = { qualType: options, qualLevel: [], qualLevel1: [], qualLevel2: '' }
    return preserveSelected
      ? base
      : {
          ...base,
          aptitudeProfession: '',
          aptitudeLevel: '',
          aptitudeLevel1: '',
          aptitudeLevel1Name: undefined
        }
  }
  if (field === 'aptitudeProfession') {
    const base = { qualLevel2: '', qualLevel: options, qualLevel1: [] }
    return preserveSelected
      ? base
      : { ...base, aptitudeLevel: '', aptitudeLevel1: '', aptitudeLevel1Name: undefined }
  }
  if (options.length === 0) {
    return preserveSelected
      ? { qualLevel2: '' }
      : { aptitudeLevel1: '', aptitudeLevel1Name: undefined, qualLevel1: [], qualLevel2: '' }
  }
  const base = { qualLevel1: options, qualLevel2: '1' }
  return preserveSelected ? base : { ...base, aptitudeLevel1: '', aptitudeLevel1Name: undefined }
}

const rule = (key: string, rules: string, ruleTexts: string): FieldRuleSpec => ({
  key,
  rules,
  ruleTexts
})

export const BID_PROJECT_FIELD_RULES: FieldRuleSpec[] = [
  rule('projectName', 'required', '项目名称不能为空'),
  rule('tenderMethod', 'required', '请选择招标方式'),
  rule('province', 'required', '项目所在省份不能为空'),
  rule('city', 'required', '项目所在城市不能为空'),
  rule('projectCate', 'required', '请选择项目类别'),
  rule('projectCost', 'required|is_positive', '项目造价必须为有效数字|项目造价必须为有效数字'),
  rule('tenderee', 'required', '招标人不能为空'),
  rule('bidOpenDate', 'required', '开标时间不能为空'),
  rule('projectOverview', 'required', '项目概况不能为空'),
  rule(
    'biddingUrl',
    'required|is_url',
    '链接地址不能为空|链接地址格式：http://www.simpleway.com.cn'
  ),
  rule('regFee', 'required|is_positive', '报名费不能为空|报名费不可为负'),
  rule('notarialFee', 'required|is_positive', '签约费不能为空|签约费不可为负'),
  rule('travelFee', 'required|is_positive', '差旅费不能为空|差旅费不可为负'),
  rule('legalFee', 'required|is_positive', '法人出场费不能为空|法人出场费不可为负'),
  rule('builderFee', 'required|is_positive', '建筑师出场费不能为空|建筑师出场费不可为负'),
  rule('ohterFee', 'required', '其他费用不能为空'),
  rule(
    'costIncome',
    'required|is_positive|max_length(16)',
    '费用收入不能为空|费用收入必须为有效数字|费用收入超出范围'
  ),
  rule('partnerUnit', 'required', '合作方单位不能为空'),
  rule('partnerRela', 'required', '合作方联系人不能为空'),
  rule('partnerType', 'required', '合作方类型必选'),
  rule('partnerDesc', 'required', '合作方说明不能为空')
]

export const BID_PROJECT_PARTNER_KEYS = ['partnerType', 'partnerRela', 'partnerUnit', 'partnerDesc']

const BID_OUTFEE_KEYS = [
  'regFee',
  'notarialFee',
  'travelFee',
  'legalFee',
  'builderFee',
  'ohterFee',
  'costIncome',
  'partnerUnit',
  'partnerRela',
  'partnerDesc',
  'partnerType'
] as const

export function buildBidOutfee(form: object): BidOutfeeDto {
  const outfee: BidOutfeeDto = {}
  for (const key of BID_OUTFEE_KEYS) Reflect.set(outfee, key, Reflect.get(form, key))
  return outfee
}

export function stripAptitudeDropdowns(info: BidAptitudeRow[]): BidAptitudeDto[] {
  return (info || []).map((item) => {
    const next = { ...item }
    delete next.qualType
    delete next.qualLevel
    return next
  })
}

export function isBidAptitudeComplete(
  info:
    | Array<{ aptitudeCate?: unknown; aptitudeProfession?: unknown; aptitudeLevel?: unknown }>
    | undefined
): boolean {
  return (info || []).every(
    (it) =>
      Boolean(toIdStr(it.aptitudeCate)) &&
      Boolean(toIdStr(it.aptitudeProfession)) &&
      Boolean(toIdStr(it.aptitudeLevel))
  )
}

export function splitOtherProjectCate(
  projectCate: unknown
): { code: string; otherName: string } | null {
  const text = toIdStr(projectCate)
  const idx = text.indexOf('|')
  return idx === -1 ? null : { code: text.slice(0, idx), otherName: text.slice(idx + 1) }
}

export function isOtherProjectCateName(valueName: unknown): boolean {
  return String(valueName ?? '').indexOf('其他') !== -1
}

export function hasAttachType(
  attachs: ReadonlyArray<object> | undefined | null,
  attachType: number
): boolean {
  return (attachs || []).some((item) => Reflect.get(item, 'attachType') == attachType)
}

export function buildBidProjectPayload(
  form: object,
  wfBaseMsg: ProjectBidWfBaseMsg,
  info: BidAptitudeRow[],
  options: {
    defWfTitle: string
    isOtherProject: boolean
    otherProjectCate: string
    withCateName: boolean
    attachs: ProjectBidAttachItem[]
  }
): BidProjectSavePayload {
  const params = { ...form } as BidProjectSavePayload
  params.attachs = (options.attachs || []).map((it) => ({ ...it }))
  params.outfee = buildBidOutfee(form)
  params.bidOpenDate = toLegacyTimestamp(Reflect.get(form, 'bidOpenDate'))
  params.wfBaseMsg = { ...wfBaseMsg, wfTitle: options.defWfTitle }
  params.bidAptitudes = stripAptitudeDropdowns(info)
  if (options.isOtherProject) {
    params.projectCate = `${toIdStr(Reflect.get(form, 'projectCate'))}|${options.otherProjectCate}`
    if (options.withCateName) params.projectCateName = options.otherProjectCate
  }
  return params
}

export interface BidProjectDetailBackfill {
  info: BidAptitudeRow[]
  isOtherProject: boolean
  otherProjectCate: string
  projectCateCode: string
}

export function backfillBidProjectDetail(
  res: BidProjectFlowDetail,
  form: object,
  wfBaseMsg: object
): BidProjectDetailBackfill {
  Reflect.set(form, 'applyManName', res.registrantName ?? '')
  Reflect.set(form, 'applyMan', res.registrant ?? '')
  if (res.wfBaseMsg) assignFormValues(wfBaseMsg, res.wfBaseMsg)
  if (res.outfee) assignFormValues(form, res.outfee)
  const info: BidAptitudeRow[] = (res.bidAptitudes || []).map((it) => ({
    aptitudeCate: toIdStr(it.aptitudeCate),
    aptitudeProfession: toIdStr(it.aptitudeProfession),
    aptitudeLevel: toIdStr(it.aptitudeLevel),
    aptitudeLevel1: toIdStr(it.aptitudeLevel1),
    aptitudeCateName: it.aptitudeCateName,
    aptitudeProfessionName: it.aptitudeProfessionName,
    aptitudeLevelName: it.aptitudeLevelName,
    aptitudeLevel1Name: it.aptitudeLevel1Name || undefined,
    qualType: [],
    qualLevel: [],
    qualLevel1: [],
    qualLevel2: ''
  }))
  const rest = { ...res }
  delete rest.attachs
  delete rest.wfBaseMsg
  delete rest.outfee
  delete rest.bidAptitudes
  assignFormValues(form, rest)
  for (const k of ['province', 'city', 'tenderMethod', 'projectCate', 'partnerType']) {
    Reflect.set(form, k, toIdStr(Reflect.get(form, k)))
  }
  const rawCate = Reflect.get(form, 'projectCate')
  const split = splitOtherProjectCate(rawCate)
  return {
    info,
    isOtherProject: Boolean(split),
    otherProjectCate: split ? split.otherName : '',
    projectCateCode: split ? split.code : toIdStr(rawCate)
  }
}
