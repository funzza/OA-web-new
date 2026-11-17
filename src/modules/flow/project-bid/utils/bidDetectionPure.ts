/**
 * 投标与检测采购 3 表单纯函数、校验引擎与载荷构造（任务卡 T-0051 · Subagent A）
 * 对照旧前端 BidProject.vue / BidResult.vue / detectionPurchase.vue
 */

import type {
  BidAptitudeDto,
  BidOutfeeDto,
  BidProjectFlowDetail,
  BidProjectSavePayload,
  BidResultFlowDetail,
  DetectionOsItemDto,
  ProjectBidFlowPayload,
  ProjectBidWfBaseMsg
} from '@/api/flow/project-bid'
import type { QualInfoItem } from '@/api/car-qual'
import { assignFormValues, toLegacyTimestamp } from './projectBidPure'

const LEGACY_URL_REG = /http(s)?:\/\/([\w-]+\.)+[\w-]+(\/[\w- ./?%&=]*)?/
const LEGACY_POSITIVE_REG = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/
const LEGACY_RULE_PARAM_REG = /^(.+?)\((.+)\)$/

export interface FieldRuleSpec {
  key: string
  rules: string
  ruleTexts: string
}

export interface LegacyValidationResult {
  valid: boolean
  message: string
}

function toIdStr(value: unknown): string {
  return value === null || value === undefined || value === '' ? '' : String(value)
}

function legacyIsPositive(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  return LEGACY_POSITIVE_REG.test(String(value)) || value == 0
}

/** 旧 validator.js:357-412 validateField 复刻 */
export function validateLegacyField(
  value: unknown,
  rules: string,
  ruleTexts: string
): string | null {
  if (!rules) return null
  const ruleList = rules.split('|')
  const textList = ruleTexts.split('|')
  for (let i = 0; i < ruleList.length; i += 1) {
    const matched = LEGACY_RULE_PARAM_REG.exec(ruleList[i])
    const name = matched ? matched[1] : ruleList[i]
    const param = matched ? matched[2] : null
    let passed = true
    if (name === 'required') {
      passed = value !== null && value !== undefined && value !== ''
    } else if (name === 'is_positive') {
      passed = legacyIsPositive(value)
    } else if (name === 'is_url') {
      passed = LEGACY_URL_REG.test(String(value ?? ''))
    } else if (name === 'max_length') {
      passed =
        param !== null &&
        /^[0-9]+$/.test(param) &&
        String(value ?? '').length <= parseInt(param, 10)
    }
    if (!passed) return textList[i] ?? '信息有误，请检查。'
  }
  return null
}

/** 旧 validator.js:478-507 validateForm 复刻 */
export function validateLegacyForm(
  specs: FieldRuleSpec[],
  values: object,
  skipKeys: string[] = []
): LegacyValidationResult {
  const skip = new Set(skipKeys)
  for (const spec of specs) {
    if (!spec.rules || skip.has(spec.key)) continue
    const message = validateLegacyField(Reflect.get(values, spec.key), spec.rules, spec.ruleTexts)
    if (message) return { valid: false, message }
  }
  return { valid: true, message: '' }
}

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
    attachs: unknown[]
  }
): BidProjectSavePayload {
  const params = { ...form } as BidProjectSavePayload
  params.attachs = (options.attachs || []).map((it) =>
    it && typeof it === 'object' ? { ...it } : it
  )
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
  attachs: unknown[]
): ProjectBidFlowPayload {
  const params = { ...form } as ProjectBidFlowPayload
  params.attachs = (attachs || []).map((it) => (it && typeof it === 'object' ? { ...it } : it))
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
