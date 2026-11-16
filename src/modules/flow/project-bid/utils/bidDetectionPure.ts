/**
 * 投标与检测采购 3 表单纯函数、校验引擎与载荷构造（任务卡 T-0051 · Subagent A）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/common/js/utils/validator.js:48,54,75,84-100,357-412,478-507
 *   （required / is_positive / is_url / max_length 规则与 validateField / validateForm 语义）
 * - BidProject.vue:402-616（字段 rules/ruleTexts）、:746-748（defWfTitle）、:1033-1069（getUploadData）、
 *   :1091-1172（onSubmit 校验）、:896-904（其他项目类别拆分）、:1136-1148（资质完整性）
 * - BidResult.vue:494-651（字段 rules/ruleTexts）、:815-821（compCompanyLate）、
 *   :1048-1064（getUploadData）、:1078-1168（onSubmit 校验）
 * - detectionPurchase.vue:293-321（addForm 规则）、:354-361（totalMoney）、
 *   :603-620（initformInfo）、:622-652（onSubmit 校验）、:464-497（onEditOk）
 * 说明：旧 validateForm 的 `!field.state` 分支依赖输入态 formatField 副作用，新框架无输入态标记，
 * 统一在提交时按规则全量复算（等效且更严格），其余语义逐字复刻。
 */

import type { BidProjectFlowDetail } from '@/api/flow/project-bid'
import type { QualInfoItem } from '@/api/car-qual'
import { toLegacyTimestamp } from './projectBidPure'

/** 旧 validator.js:48 url 正则（BidProject.vue:684 同款，原样保留；字符类内斜杠无需转义） */
const LEGACY_URL_REG = /http(s)?:\/\/([\w-]+\.)+[\w-]+(\/[\w- ./?%&=]*)?/

/** 旧 validator.js:54 positive 正则（is_positive 历史写法，原样保留） */
const LEGACY_POSITIVE_REG = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/** 旧 validator.js:1-3 带参数规则解析 max_length(16) => ['max_length', '16'] */
const LEGACY_RULE_PARAM_REG = /^(.+?)\((.+)\)$/

/** 字段校验规格（旧 data.form 每个字段的 { rules, ruleTexts } 声明） */
export interface FieldRuleSpec {
  key: string
  /** '|' 分隔规则链，如 'required|is_positive' */
  rules: string
  /** 与 rules 逐一对齐的 '|' 分隔提示文案 */
  ruleTexts: string
}

/** 表单校验结果 */
export interface LegacyValidationResult {
  valid: boolean
  message: string
}

/** 旧 validator.js:84-86 is_positive 语义（正则命中或值松散等于 0，契约保真保留宽松比较） */
function legacyIsPositive(value: unknown): boolean {
  if (LEGACY_POSITIVE_REG.test(String(value))) return true
  // 旧 backVal(field) == 0 宽松相等：'0' / '0.0' / 0 均视为合法非负值
  return value == 0
}

/** 旧 validator.js:75 is_url 语义 */
function legacyIsUrl(value: unknown): boolean {
  return LEGACY_URL_REG.test(String(value))
}

/**
 * 旧 validator.js:357-412 validateField 复刻
 * 按规则链顺序逐条校验，返回首个失败规则对应的提示文案；全部通过返回 null
 */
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
      passed = value !== null && value !== ''
    } else if (name === 'is_positive') {
      passed = legacyIsPositive(value)
    } else if (name === 'is_url') {
      passed = legacyIsUrl(value)
    } else if (name === 'max_length') {
      passed =
        param !== null && /^[0-9]+$/.test(param) && String(value).length <= parseInt(param, 10)
    }
    if (!passed) return textList[i] ?? '信息有误，请检查。'
  }
  return null
}

/**
 * 旧 validator.js:478-507 validateForm 复刻
 * 按字段声明顺序找首个失败字段并返回其提示文案（旧代码取 validateFieldVal 首个错误）
 * @param skipKeys 旧 onSubmit 分支置空 rules 跳过的字段（如 branch==1 的合作方四项）
 */
export function validateLegacyForm(
  specs: FieldRuleSpec[],
  values: Record<string, unknown>,
  skipKeys: string[] = []
): LegacyValidationResult {
  const skip = new Set(skipKeys)
  for (const spec of specs) {
    if (!spec.rules || skip.has(spec.key)) continue
    const message = validateLegacyField(values[spec.key], spec.rules, spec.ruleTexts)
    if (message) return { valid: false, message }
  }
  return { valid: true, message: '' }
}

/* ------------------------------------------------------------------ */
/* 一、投标立项（旧 BidProject.vue）                                      */
/* ------------------------------------------------------------------ */

/** 资质行可编辑字段（前三级变更触发上级联动，第四级为叶子节点） */
export type BidAptitudeField =
  'aptitudeCate' | 'aptitudeProfession' | 'aptitudeLevel' | 'aptitudeLevel1'

/** 资质条件行（含下拉选项数组；提交时瘦身剔除 qualType/qualLevel） */
export interface BidAptitudeRow {
  aptitudeCate: string
  aptitudeProfession: string
  aptitudeLevel: string
  aptitudeLevel1?: string
  aptitudeCateName?: string
  aptitudeProfessionName?: string
  aptitudeLevelName?: string
  aptitudeLevel1Name?: string
  qualType: QualInfoItem[]
  qualLevel: QualInfoItem[]
  qualLevel1: QualInfoItem[]
  qualLevel2: string
  [key: string]: unknown
}

/** 新建资质条件行（旧 data.info[0] 含 aptitudeLevel1，addFilter 新增行不含） */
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

/**
 * 资质级联补丁（旧 getQualType/getQualLevel/getQualLevel1 :919-967 的字段重置语义）
 * 上级下拉变更后按新选项结果生成本行字段补丁：清空下级并保留/置空二级等级
 */
export function buildAptitudeCascadePatch(
  field: BidAptitudeField,
  options: QualInfoItem[]
): Record<string, unknown> {
  if (field === 'aptitudeCate') {
    return { qualType: options, qualLevel: [], qualLevel1: [], qualLevel2: '' }
  }
  if (field === 'aptitudeProfession') {
    return { qualLevel2: '', qualLevel: options, qualLevel1: [] }
  }
  // aptitudeLevel：无下级数据时置空 qualLevel2，否则带出二级等级
  if (options.length === 0) return { qualLevel2: '' }
  return { qualLevel1: options, qualLevel2: '1' }
}

/** 投标立项表单字段校验规格（旧 BidProject.vue:402-616 声明顺序） */
export const BID_PROJECT_FIELD_RULES: FieldRuleSpec[] = [
  { key: 'projectName', rules: 'required', ruleTexts: '项目名称不能为空' },
  { key: 'tenderMethod', rules: 'required', ruleTexts: '请选择招标方式' },
  { key: 'province', rules: 'required', ruleTexts: '项目所在省份不能为空' },
  { key: 'city', rules: 'required', ruleTexts: '项目所在城市不能为空' },
  { key: 'projectCate', rules: 'required', ruleTexts: '请选择项目类别' },
  {
    key: 'projectCost',
    rules: 'required|is_positive',
    ruleTexts: '项目造价必须为有效数字|项目造价必须为有效数字'
  },
  { key: 'tenderee', rules: 'required', ruleTexts: '招标人不能为空' },
  { key: 'bidOpenDate', rules: 'required', ruleTexts: '开标时间不能为空' },
  { key: 'projectOverview', rules: 'required', ruleTexts: '项目概况不能为空' },
  {
    key: 'biddingUrl',
    rules: 'required|is_url',
    ruleTexts: '链接地址不能为空|链接地址格式：http://www.simpleway.com.cn'
  },
  { key: 'regFee', rules: 'required|is_positive', ruleTexts: '报名费不能为空|报名费不可为负' },
  { key: 'notarialFee', rules: 'required|is_positive', ruleTexts: '签约费不能为空|签约费不可为负' },
  { key: 'travelFee', rules: 'required|is_positive', ruleTexts: '差旅费不能为空|差旅费不可为负' },
  {
    key: 'legalFee',
    rules: 'required|is_positive',
    ruleTexts: '法人出场费不能为空|法人出场费不可为负'
  },
  {
    key: 'builderFee',
    rules: 'required|is_positive',
    ruleTexts: '建筑师出场费不能为空|建筑师出场费不可为负'
  },
  { key: 'ohterFee', rules: 'required', ruleTexts: '其他费用不能为空' },
  {
    key: 'costIncome',
    rules: 'required|is_positive|max_length(16)',
    ruleTexts: '费用收入不能为空|费用收入必须为有效数字|费用收入超出范围'
  },
  { key: 'partnerUnit', rules: 'required', ruleTexts: '合作方单位不能为空' },
  { key: 'partnerRela', rules: 'required', ruleTexts: '合作方联系人不能为空' },
  { key: 'partnerType', rules: 'required', ruleTexts: '合作方类型必选' },
  { key: 'partnerDesc', rules: 'required', ruleTexts: '合作方说明不能为空' }
]

/** 分公司（branch==1）跳过校验的合作方字段（旧 BidProject.vue:1094-1100 置空 rules） */
export const BID_PROJECT_PARTNER_KEYS = ['partnerType', 'partnerRela', 'partnerUnit', 'partnerDesc']

/** outfee 十一字段（旧 BidProject.vue:1046-1058） */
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
]

/** 构造 outfee 子实体（旧 BidProject.vue:1046-1058） */
export function buildBidOutfee(form: Record<string, unknown>): Record<string, unknown> {
  const outfee: Record<string, unknown> = {}
  for (const key of BID_OUTFEE_KEYS) outfee[key] = form[key]
  return outfee
}

/**
 * bidAptitudes 提交瘦身：剔除下拉选项数组 qualType / qualLevel（旧 BidProject.vue:1064-1067）
 * 旧代码直接 delete 响应式数组元素（二次提交丢选项），此处改为拷贝后剔除，行为等效且无副作用
 */
export function stripAptitudeDropdowns(
  info: Array<Record<string, unknown>>
): Array<Record<string, unknown>> {
  return (info || []).map((item) => {
    const next = { ...item }
    delete next.qualType
    delete next.qualLevel
    return next
  })
}

/** 资质行完整性（旧 BidProject.vue:1136-1148：三项均不能为空串） */
export function isBidAptitudeComplete(info: Array<Record<string, unknown>> | undefined): boolean {
  return (info || []).every(
    (item) =>
      item.aptitudeCate !== '' && item.aptitudeProfession !== '' && item.aptitudeLevel !== ''
  )
}

/** 项目类别“其他”拆分（旧 BidProject.vue:896-904：含 '|' 时拆 code 与自定义名） */
export function splitOtherProjectCate(
  projectCate: unknown
): { code: string; otherName: string } | null {
  const text = projectCate === null || projectCate === undefined ? '' : String(projectCate)
  const idx = text.indexOf('|')
  if (idx === -1) return null
  return { code: text.slice(0, idx), otherName: text.slice(idx + 1) }
}

/** 项目类别是否“其他”类别（旧 BidProject.vue:801-813：valueName 含“其他”） */
export function isOtherProjectCateName(valueName: unknown): boolean {
  return String(valueName ?? '').indexOf('其他') !== -1
}

/** 附件分类存在性（旧代码 find(item.attachType == n)，宽松相等兼容数字/字符串） */
export function hasAttachType(
  attachs: Array<{ attachType?: unknown; [key: string]: unknown }> | undefined | null,
  attachType: number
): boolean {
  return (attachs || []).some((item) => item.attachType == attachType)
}

/**
 * 投标立项保存/提交载荷（旧 BidProject.vue:1033-1069 getUploadData + doSubmit/onSave 其他类别拼接）
 * 旧 getUploadData 首步把 {value} 包装的表单扁平化（`dict[n] = v.value`），故 `params.attachs`
 * 恒等于 `this.form.attachs.value`（详情回填 + 新上传项），此处于 spread 后显式写入，避免遗漏。
 */
export function buildBidProjectPayload(
  form: Record<string, unknown>,
  wfBaseMsg: Record<string, unknown>,
  info: Array<Record<string, unknown>>,
  options: {
    defWfTitle: string
    isOtherProject: boolean
    otherProjectCate: string
    withCateName: boolean
    /** 当前附件列表（旧 form.attachs.value，:1038-1039 扁平化透传） */
    attachs: Array<Record<string, unknown>>
  }
): Record<string, unknown> {
  const params: Record<string, unknown> = { ...form }
  // 附件数组逐项浅拷贝（旧 util.deepCopy 语义：载荷与界面状态隔离，序列化结果一致）
  params.attachs = (options.attachs || []).map((item) => ({ ...item }))
  params.outfee = buildBidOutfee(form)
  params.bidOpenDate = toLegacyTimestamp(form.bidOpenDate)
  params.wfBaseMsg = { ...wfBaseMsg, wfTitle: options.defWfTitle }
  params.bidAptitudes = stripAptitudeDropdowns(info)
  if (options.isOtherProject) {
    params.projectCate = `${String(form.projectCate ?? '')}|${options.otherProjectCate}`
    if (options.withCateName) params.projectCateName = options.otherProjectCate
  }
  return params
}

/** 投标立项详情回填结果 */
export interface BidProjectDetailBackfill {
  /** 资质行（下拉选项数组置空，由级联另行加载） */
  info: Array<Record<string, unknown>>
  /** 项目类别是否为“其他”拼接值 */
  isOtherProject: boolean
  /** 其他类别自定义名 */
  otherProjectCate: string
  /** 其他类别拆分后的类别编码 */
  projectCateCode: string
}

/**
 * 投标立项详情回填（旧 BidProject.vue:816-907 getProject 的同步合并段）
 * 顺序：登记人 → wfBaseMsg → outfee → 资质行 → 其余声明键（与旧代码一致）
 */
export function backfillBidProjectDetail(
  res: BidProjectFlowDetail,
  form: Record<string, unknown>,
  wfBaseMsg: Record<string, unknown>
): BidProjectDetailBackfill {
  form.applyManName = res.registrantName ?? ''
  form.applyMan = res.registrant ?? ''
  for (const [n, v] of Object.entries(res.wfBaseMsg || {})) {
    if (Object.prototype.hasOwnProperty.call(wfBaseMsg, n)) wfBaseMsg[n] = v
  }
  for (const [n, v] of Object.entries(res.outfee || {})) {
    if (Object.prototype.hasOwnProperty.call(form, n)) form[n] = v
  }
  const info: Array<Record<string, unknown>> = (res.bidAptitudes || []).map((it) => ({
    aptitudeCate: it.aptitudeCate,
    aptitudeProfession: it.aptitudeProfession,
    aptitudeLevel: it.aptitudeLevel,
    aptitudeLevel1: it.aptitudeLevel1,
    aptitudeCateName: it.aptitudeCateName,
    aptitudeProfessionName: it.aptitudeProfessionName,
    aptitudeLevelName: it.aptitudeLevelName,
    aptitudeLevel1Name: it.aptitudeLevel1Name,
    qualType: [],
    qualLevel: [],
    qualLevel1: [],
    qualLevel2: ''
  }))
  const rest: Record<string, unknown> = { ...res }
  delete rest.attachs
  delete rest.wfBaseMsg
  delete rest.outfee
  delete rest.bidAptitudes
  for (const [n, v] of Object.entries(rest)) {
    if (Object.prototype.hasOwnProperty.call(form, n)) form[n] = v
  }
  const split = splitOtherProjectCate(form.projectCate)
  return {
    info,
    isOtherProject: Boolean(split),
    otherProjectCate: split ? split.otherName : '',
    projectCateCode: split ? split.code : String(form.projectCate ?? '')
  }
}

/* ------------------------------------------------------------------ */
/* 二、中标结果反馈（旧 BidResult.vue）                                   */
/* ------------------------------------------------------------------ */

/** 中标结果反馈表单字段校验规格（旧 BidResult.vue:494-651 声明顺序） */
export const BID_RESULT_FIELD_RULES: FieldRuleSpec[] = [
  { key: 'isBided', rules: 'required', ruleTexts: '请选择是否为本公司中标' },
  { key: 'projectCode', rules: 'required', ruleTexts: '项目编号不能为空' },
  { key: 'depositType', rules: 'required', ruleTexts: '请选择保证金类型' },
  {
    key: 'backAmount',
    rules: 'required|is_positive',
    ruleTexts: '返还金额必须为有效数字|返还金额必须为有效数字'
  },
  { key: 'backDate', rules: 'required', ruleTexts: '请选择返还日期' },
  { key: 'finalOpenDate', rules: 'required', ruleTexts: '最终开标时间不能为空' },
  { key: 'bidedOrg', rules: 'required', ruleTexts: '中标单位不能为空' },
  {
    key: 'bidPrice',
    rules: 'required|is_positive',
    ruleTexts: '中标价格必须为有效数字|中标价格必须为有效数字'
  },
  {
    key: 'controlPrice',
    rules: 'required|is_positive',
    ruleTexts: '控制价必须为有效数字|控制价必须为有效数字'
  },
  {
    key: 'companyBidPrice',
    rules: 'required|is_positive',
    ruleTexts: '本公司投标报价必须为有效数字|控制价必须为有效数字'
  },
  {
    key: 'noticeUrl',
    rules: 'required|is_url',
    ruleTexts: '链接地址不能为空|链接地址格式：http://www.simpleway.com.cn'
  }
]

/** 中标结果反馈默认流程标题后缀（旧 BidResult.vue:805-813） */
export const BID_RESULT_WF_TITLE_SUFFIX = '中标结果反馈及保证金返还'

/** 本公司下浮率（旧 BidResult.vue:815-821 compCompanyLate，保留 4 位小数） */
export function calcCompanyLowerRate(companyBidPrice: unknown, controlPrice: unknown): string {
  const result = ((Number(companyBidPrice) * 100) / Number(controlPrice)) * 100
  return (result / 10000).toFixed(4)
}

/**
 * 中标结果反馈保存/提交载荷（旧 BidResult.vue:1048-1064 getUploadData）
 * 旧 getUploadData 扁平化后 `params.attachs` 恒等于 `this.form.attachs.value`（:1053-1055），
 * 附件（详情回填 + 新上传项）随载荷提交；此处于 spread 后显式写入，避免遗漏。
 */
export function buildBidResultPayload(
  form: Record<string, unknown>,
  wfBaseMsg: Record<string, unknown>,
  defWfTitle: string,
  companyLowerRate: string,
  attachs: Array<Record<string, unknown>>
): Record<string, unknown> {
  const params: Record<string, unknown> = { ...form }
  // 附件数组逐项浅拷贝（旧 util.deepCopy 语义：载荷与界面状态隔离，序列化结果一致）
  params.attachs = (attachs || []).map((item) => ({ ...item }))
  params.finalOpenDate = toLegacyTimestamp(form.finalOpenDate)
  params.backDate = toLegacyTimestamp(form.backDate)
  params.companyLowerRate = companyLowerRate
  params.wfBaseMsg = { ...wfBaseMsg, wfTitle: defWfTitle }
  return params
}

/** 中标结果反馈详情回填（旧 BidResult.vue:886-941 getBidResult） */
export function backfillBidResultDetail(
  res: Record<string, unknown>,
  form: Record<string, unknown>,
  wfBaseMsg: Record<string, unknown>,
  projectNameRef: { value: string }
): void {
  for (const [n, v] of Object.entries((res.wfBaseMsg as Record<string, unknown>) || {})) {
    if (Object.prototype.hasOwnProperty.call(wfBaseMsg, n)) wfBaseMsg[n] = v
  }
  const rest: Record<string, unknown> = { ...res }
  delete rest.attachs
  delete rest.wfBaseMsg
  for (const [n, v] of Object.entries(rest)) {
    if (Object.prototype.hasOwnProperty.call(form, n)) form[n] = v
  }
  form.isBidedName = form.isBided == 1 ? '是' : '否'
  form.applyMan = res.createManId
  form.applyManName = res.createManName
  projectNameRef.value = (res.bidName as string) ?? ''
}

/* ------------------------------------------------------------------ */
/* 三、检测采购申请（旧 detectionPurchase.vue）                           */
/* ------------------------------------------------------------------ */

/** 检测采购表单字段校验规格（旧 detectionPurchase.vue:255-261 仅标题必填） */
export const DETECTION_FIELD_RULES: FieldRuleSpec[] = [
  { key: 'wfTitle', rules: 'required', ruleTexts: '标题不能为空' }
]

/** 采购明细行字段校验规格（旧 detectionPurchase.vue:293-321 addForm 声明顺序） */
export const DETECTION_ITEM_FIELD_RULES: FieldRuleSpec[] = [
  {
    key: 'purchaseName',
    rules: 'required|max_length(30)',
    ruleTexts: '物品名称不能为空|名称超出范围'
  },
  { key: 'price', rules: 'max_length(30)', ruleTexts: '规格文字超出范围' },
  {
    key: 'num',
    rules: 'required|is_positive',
    ruleTexts: '数量必须为有效数字|数量必须为有效数字'
  },
  {
    key: 'account',
    rules: 'required|is_positive',
    ruleTexts: '金额必须为有效数字|金额必须为有效数字'
  }
]

/** 采购明细合计（旧 detectionPurchase.vue:354-361：逐行累加 account 后保留 2 位小数） */
export function calcDetectionTotalMoney(
  osList: Array<{ account?: unknown }> | undefined | null
): string {
  let total = 0
  for (const item of osList || []) total += Number(item.account)
  return total.toFixed(2)
}

/** 采购明细行校验（旧 detectionPurchase.vue:464-474 onEditOk） */
export function validateDetectionPurchaseItem(
  values: Record<string, unknown>
): LegacyValidationResult {
  return validateLegacyForm(DETECTION_ITEM_FIELD_RULES, values)
}

/** 检测采购默认流程标题（旧 detectionPurchase.vue:342 ok computed：当前用户名_检测采购申请_采购原因:_原因） */
export function buildDetectionWfTitle(userName: unknown, reason: unknown): string {
  return `${String(userName ?? '')}_检测采购申请_采购原因:_${String(reason ?? '')}`
}

/** 检测采购保存/提交载荷（旧 detectionPurchase.vue:603-620 initformInfo） */
export function buildDetectionPurchasePayload(
  form: Record<string, unknown>,
  osList: Array<Record<string, unknown>>,
  totalMoney: string
): Record<string, unknown> {
  const formInfo: Record<string, unknown> = { ...form }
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
