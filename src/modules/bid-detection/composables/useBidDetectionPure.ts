/**
 * 投标管理与检测业务管理模块纯函数（任务卡 T-0030 · 投标域与通用部分）
 * 逻辑与视图分离（AGENTS.md §6）：字典解析、省市区无关的项目分类拆分、日期格式化、
 * 查询参数组装、起止联动、编辑校验引擎、提交体组装等全部下沉于此，便于单测。
 * 检测域纯函数见同目录 detectionPure.ts。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/bid/Manage.vue:111-121,195-208,240-263（查询参数与起止联动）
 * - src/views/bid/Detail.vue:488-496,513-522,579-586,589-594,712-719（提示/链接/其他类别/公章/提交）
 * - src/views/bid/Edit.vue:350-463,679-720（校验规则与提交体）
 * - src/common/js/utils/validator.js:48,54,357-412,478-507（规则引擎）
 * - src/common/js/utils/util.js:117-141,172-175（日期格式化与时间戳）
 */

import type { BidAttachItem, BidManagePageParams, BidUpdatePayload } from '@/api/bid-detection'
import type { BidFormModel, BidOutfeeModel, BidManageQuery, BidWfBaseMsgModel } from '../types'

/* ------------------------------------------------------------------ */
/* 一、数据字典解析（LI-109③）                                          */
/* ------------------------------------------------------------------ */

/**
 * 解析字典值编码：字典值形如 '1|房建'，下拉与回填统一取 '|' 之前段
 * 对照 LI-109③：旧 Manage.vue:22 / Detail.vue:67 / Edit.vue:67 均直接用 item.keyValue，
 * 新仓统一经本函数解析，保证列表、详情、修改三处项目分类编码完全一致
 */
export function parseDictCodeValue(codeValue: unknown): string {
  if (codeValue === null || codeValue === undefined) return ''
  const raw = String(codeValue)
  const separatorIndex = raw.indexOf('|')
  return separatorIndex === -1 ? raw : raw.slice(0, separatorIndex)
}

/** 字典下拉选项（value 取解析后编码，label 取 valueName） */
export interface DictOption {
  value: string
  label: string
}

/** 字典项原始结构（DefDictValue 的最小集） */
export interface DictValueLike {
  keyValue?: unknown
  valueName?: string
}

/** 将字典值列表转换为下拉选项（旧 Manage.vue:22 / Detail.vue:57,67 / Edit.vue:57,67） */
export function toDictOptions(
  items: ReadonlyArray<DictValueLike | null | undefined> | null | undefined
): DictOption[] {
  return (items || [])
    .filter((item): item is DictValueLike => Boolean(item))
    .map((item) => ({
      value: parseDictCodeValue(item.keyValue),
      label: item.valueName ?? ''
    }))
}

/** 项目分类拆分结果（旧 Detail.vue:579-586 的 '|' 拆分回填） */
export interface ProjectCateParts {
  /** 下拉可选编码（'|' 之前段） */
  code: string
  /** 「其他」类别附加名称（'|' 之后段，无则为空串） */
  otherName: string
  /** 是否为「其他」类别（含 '|' 即视为其他） */
  isOther: boolean
}

/**
 * 拆分项目分类字典值：'9|其他' → { code: '9', otherName: '其他', isOther: true }
 * 对照旧 Detail.vue:579-586（split('|') 取 arr[0] 与 arr[1]；Edit.vue 缺失该逻辑，本卡补齐）
 * 多 | 角落保真：旧行为仅取第二段、丢弃第三段及以后内容，本实现逐字一致；
 * 真实字典值形态为「编码|名称」（| 仅出现一次），此时与「首段之后全部」等价
 */
export function splitProjectCateValue(value: unknown): ProjectCateParts {
  if (value === null || value === undefined) {
    return { code: '', otherName: '', isOther: false }
  }
  const raw = String(value)
  const separatorIndex = raw.indexOf('|')
  if (separatorIndex === -1) {
    return { code: raw, otherName: '', isOther: false }
  }
  const segments = raw.split('|')
  return { code: segments[0] ?? '', otherName: segments[1] ?? '', isOther: true }
}

/**
 * 「其他」类别提交时回写的项目分类名称
 * 对照旧 Detail.vue:712-715 / Edit.vue:701-704（isOtherProject 时 dict.projectCateName = otherProjectCate）
 */
export function resolveOtherProjectCateName(otherProjectCate: unknown): string {
  return otherProjectCate === null || otherProjectCate === undefined ? '' : String(otherProjectCate)
}

/* ------------------------------------------------------------------ */
/* 二、日期与时间戳（复刻旧 util.js）                                    */
/* ------------------------------------------------------------------ */

/** 将旧后端时间值解析为 Date（兼容 'yyyy-MM-dd HH:mm:ss'、ISO、时间戳） */
function toDateValue(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }
  const raw = String(value).replace(/-/g, '/').replace(/T|Z/g, ' ').trim()
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * 日期格式化（复刻旧 util.js:117-141 的 format）
 * 空值返回空串；默认 'YYYY-MM-DD'（旧 createTime / bidOpenDate / dateContract 展示口径）
 */
export function formatDateText(value: unknown, pattern = 'YYYY-MM-DD'): string {
  const date = toDateValue(value)
  if (!date) return ''
  const pad = (input: number) => (input < 10 ? `0${input}` : String(input))
  const tokenMap: Record<string, string> = {
    YYYY: String(date.getFullYear()),
    MM: pad(date.getMonth() + 1),
    DD: pad(date.getDate()),
    HH: pad(date.getHours()),
    mm: pad(date.getMinutes()),
    ss: pad(date.getSeconds())
  }
  return pattern.replace(/YYYY|MM|DD|HH|mm|ss/g, (token) => tokenMap[token] ?? token)
}

/**
 * 时间转时间戳（复刻旧 util.js:172-175 的 formatTimeStamp）
 * 空值返回空串（旧 onSubmit 直接以该值提交，接口契约零改动）
 */
export function toTimestamp(value: unknown): number | string {
  const date = toDateValue(value)
  return date ? date.getTime() : ''
}

/* ------------------------------------------------------------------ */
/* 三、投标项目管理查询与起止联动                                       */
/* ------------------------------------------------------------------ */

/**
 * 组装投标项目分页查询参数
 * 对照旧 Manage.vue:111-121,240-263：finishState 恒为 1，空筛选项以空串一并提交
 */
export function buildBidManageQuery(query: BidManageQuery): BidManagePageParams {
  return {
    projectName: query.projectName,
    projectCode: query.projectCode,
    projectCate: query.projectCate,
    registrantName: query.registrantName,
    startTime: query.startTime,
    endTime: query.endTime,
    finishState: 1,
    pageNo: query.pageNo,
    pageSize: query.pageSize
  }
}

/** 起止日期校验结果 */
export interface DateRangeCheck {
  valid: boolean
  message: string
}

/**
 * 开始时间变更校验（复刻旧 Manage.vue:195-200）
 * 结束时间为空不校验；开始晚于结束则清空开始时间并提示
 */
export function checkBidBeginDate(begin: unknown, end: unknown): DateRangeCheck {
  if (!begin || !end) return { valid: true, message: '' }
  return String(begin) > String(end)
    ? { valid: false, message: '开始时间不能晚于结束时间' }
    : { valid: true, message: '' }
}

/**
 * 结束时间变更校验（复刻旧 Manage.vue:202-208）
 * 开始时间为空不校验；结束早于开始则清空结束时间并提示
 */
export function checkBidEndDate(begin: unknown, end: unknown): DateRangeCheck {
  if (!begin || !end) return { valid: true, message: '' }
  return String(end) < String(begin)
    ? { valid: false, message: '结束时间不能早于开始时间' }
    : { valid: true, message: '' }
}

/* ------------------------------------------------------------------ */
/* 四、投标编辑校验引擎（复刻旧 validator.js 与 Edit.vue 规则）            */
/* ------------------------------------------------------------------ */

/** 旧 validator.js:48 的 is_url 正则（非锚定，原样保留） */
const LEGACY_URL_REGEX = /http(s)?:\/\/([\w-]+\.)+[\w-]+(\/[\w- .?%&=]*)?/

/** 旧 validator.js:54 的 is_positive 正则 */
const LEGACY_POSITIVE_REGEX = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/** 参与校验的字段（旧 validateForm 仅遍历表单顶层，实际生效的 6 个字段） */
export type BidEditFieldKey =
  'tenderee' | 'projectName' | 'projectCost' | 'bidOpenDate' | 'projectOverview' | 'biddingUrl'

/** 字段规则（rules / ruleTexts 与旧 Edit.vue data 逐字一致） */
export const BID_EDIT_FIELD_RULES: Record<BidEditFieldKey, { rules: string; ruleTexts: string }> = {
  tenderee: { rules: 'required', ruleTexts: '招标人不能为空' },
  projectName: { rules: 'required', ruleTexts: '项目名称不能为空' },
  projectCost: {
    rules: 'required|is_positive|max_length(16)',
    ruleTexts: '工程造价必须为有效数字|工程造价必须为有效数字|工程造价超出范围'
  },
  bidOpenDate: { rules: 'required', ruleTexts: '开标时间不能为空' },
  projectOverview: { rules: 'required', ruleTexts: '项目概况不能为空' },
  biddingUrl: { rules: 'required|is_url', ruleTexts: '链接地址不能为空|请输入正确的链接地址' }
}

/** 旧 Edit.vue 表单字段的遍历顺序（决定首个校验失败字段） */
export const BID_EDIT_FIELD_ORDER: BidEditFieldKey[] = [
  'tenderee',
  'projectName',
  'projectCost',
  'bidOpenDate',
  'projectOverview',
  'biddingUrl'
]

/** 解析带参数规则，如 max_length(16) → ['max_length', '16']（旧 validator.js:2,242） */
function parseRuleToken(rule: string): [string, string | null] {
  const matched = /^(.+?)\((.+)\)$/.exec(rule)
  return matched ? [matched[1], matched[2]] : [rule, null]
}

/** is_positive：旧 validator.js:84-86（正则或宽松等于 0） */
function isPositiveValue(value: unknown): boolean {
  if (LEGACY_POSITIVE_REGEX.test(String(value))) return true
  return value !== null && value !== undefined && value !== '' && Number(value) === 0
}

/** 单规则求值（与旧 _testHook 对应分支一致） */
function applyValidationRule(method: string, param: string | null, value: unknown): boolean {
  switch (method) {
    case 'required':
      return value !== null && value !== undefined && value !== ''
    case 'is_positive':
      return isPositiveValue(value)
    case 'is_url':
      return LEGACY_URL_REGEX.test(String(value))
    case 'max_length':
      return String(value).length <= Number(param)
    default:
      // 旧代码对未知规则同样放行
      return true
  }
}

/**
 * 单字段校验：返回错误文案，通过返回空串
 * 对照旧 validator.js:357-412（validateField：逐规则求值，取 ruleTexts 对应分段）
 */
export function validateBidFieldValue(field: BidEditFieldKey, value: unknown): string {
  const rule = BID_EDIT_FIELD_RULES[field]
  const ruleTokens = rule.rules.split('|')
  const ruleTexts = rule.ruleTexts.split('|')
  for (let index = 0; index < ruleTokens.length; index += 1) {
    const [method, param] = parseRuleToken(ruleTokens[index])
    if (!applyValidationRule(method, param, value)) {
      return ruleTexts[index] || '信息有误，请检查。'
    }
  }
  return ''
}

/** 首个校验失败字段（旧 validateForm:486-504 的语义） */
export interface BidFormInvalid {
  field: BidEditFieldKey
  message: string
}

/**
 * 查找首个校验失败字段（决定保存按钮禁用与提交拦截）
 * 对照旧 validator.js:478-507（validateForm 只遍历顶层带 rules 的字段）
 */
export function findFirstInvalidBidField(
  model: Record<BidEditFieldKey, unknown>
): BidFormInvalid | null {
  for (const field of BID_EDIT_FIELD_ORDER) {
    const message = validateBidFieldValue(field, model[field])
    if (message) return { field, message }
  }
  return null
}

/* ------------------------------------------------------------------ */
/* 五、提交体组装与交互文案                                             */
/* ------------------------------------------------------------------ */

/** 提交体组装入参 */
export interface BuildBidUpdatePayloadParams {
  form: BidFormModel
  outfee: BidOutfeeModel
  wfBaseMsg: BidWfBaseMsgModel
  /** 招标公告截图附件（旧 form.attachs.value 随提交体透传） */
  attachs?: BidAttachItem[]
  isOtherProject: boolean
  otherProjectCate: string
}

/** 提交体组装结果 */
export type BuildBidUpdatePayloadResult =
  { ok: true; payload: BidUpdatePayload } | { ok: false; message: string }

/**
 * 组装投标项目修改提交体
 * 对照旧 Edit.vue:679-710（getUploadData）：展平表单 + outfee/wfBaseMsg 嵌套子对象 +
 * bidOpenDate 转时间戳 + 「其他」类别回写 projectCateName
 * 载荷保真：展平携带旧提交体同形键（qualiRequest 恒空串 / isProvince / applyMan，
 * 旧 :686-688 逐键展平所致），后端 BeanUtils.copyProperties 按同名属性拷贝、
 * 未知键由 Jackson 忽略，行为与旧系统一致
 */
export function buildBidUpdatePayload(
  params: BuildBidUpdatePayloadParams
): BuildBidUpdatePayloadResult {
  const { form, outfee, wfBaseMsg, attachs, isOtherProject, otherProjectCate } = params
  // payload 精确定义为 BidUpdatePayload（A-1 收紧契约），无需尾部落任何强转
  const payload: BidUpdatePayload = { ...form }
  payload.attachs = Array.isArray(attachs) ? attachs : []
  payload.outfee = { ...outfee }
  payload.wfBaseMsg = { ...wfBaseMsg }

  if (isOtherProject) {
    const otherName = resolveOtherProjectCateName(otherProjectCate)
    if (!otherName.length) {
      return { ok: false, message: '您选择的其他工程，请填写项目类别' }
    }
    payload.projectCateName = otherName
  }

  payload.bidOpenDate = toTimestamp(form.bidOpenDate)
  return { ok: true, payload }
}

/** 保存失败提示时长（旧 Edit.vue:716-718：超过 12 字展示 6 秒，否则 3 秒） */
export function buildSaveErrorMessage(message: string): number {
  return message.length > 12 ? 6000 : 3000
}

/** 工程造价万元提示（旧 Detail.vue:488-496 / Edit.vue:487-495） */
export function shouldWarnCostInWan(value: unknown, wfInstId: unknown): boolean {
  if (value === null || value === undefined) return false
  return String(value).length >= 5 && !wfInstId
}

/** 旧 Detail.vue:513-522 的 isUrl 正则（锚定，判断链接是否可点击前往） */
const BIDDING_URL_LINK_REGEX =
  /^((ht|f)tps?):\/\/[\w-]+(\.[\w-]+)+([\w-.,@?^=%&:/~+#]*[\w-@?^=%&/~+#])?$/

/** 招标公告链接是否渲染「前往」外链（旧 Detail.vue:138,513-522） */
export function isBiddingUrlLinkable(url: unknown): boolean {
  if (typeof url !== 'string' || url.length === 0) return false
  return BIDDING_URL_LINK_REGEX.test(url)
}

/* ------------------------------------------------------------------ */
/* 六、公章 / 证照明细展示                                               */
/* ------------------------------------------------------------------ */

/** 公章名称拼接（旧 Detail.vue:589-594：sealDescsName 以两个空格拼接） */
export function buildSealUseNames(
  sealUse: { sealDescsName?: ReadonlyArray<unknown> } | null | undefined
): string {
  if (!sealUse || !Array.isArray(sealUse.sealDescsName)) return ''
  return sealUse.sealDescsName
    .map((name) => (name === null || name === undefined ? '' : String(name)))
    .join('  ')
}

/** 证照名称拼接（旧 Detail.vue:266：ownerName_professionalName_cateName） */
export function formatLicenceName(
  row: { ownerName?: unknown; professionalName?: unknown; cateName?: unknown } | null | undefined
): string {
  if (!row) return ''
  const owner = row.ownerName === null || row.ownerName === undefined ? '' : String(row.ownerName)
  const professional =
    row.professionalName === null || row.professionalName === undefined
      ? ''
      : String(row.professionalName)
  const cate = row.cateName === null || row.cateName === undefined ? '' : String(row.cateName)
  return `${owner}_${professional}_${cate}`
}

/**
 * 是否需要原件（旧 Detail.vue:267：needOriginal == 1 ? '是' : '否'）
 * 宽松相等端口：兼容数字 1 与数字字符串 '1'，空串/空值一律「否」，
 * 不落 Number(val)（空串会被转 0，虽此处判定结果相同仍显式判等更稳）
 */
export function needOriginalText(value: unknown): string {
  return value === 1 || value === '1' ? '是' : '否'
}
