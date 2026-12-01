/**
 * 劳务分包合同流程（/flow/LaborSubcontract）领域纯函数（任务卡 T-0100）
 * 覆盖：全字段初始态与 5 张明细行工厂、安全日期/人民币大写/保证金/合计/工期计算（防 Jackson null -> ""）、
 * 详情回填（兼容 gcmcGcmcjhtd/gcmcjhtd 与 year/month/day 补齐 htqdrq）、双套无副作用序列化与提交前全量校验。
 */

import type * as T from '@/api/flow/contract-manage/labor-subcontract-types'
import { hasNonEmptyValue, parseSafeNumber } from './contractManagePure'

type Form = T.LaborSubcontractFormState
type Core = T.LaborSubcontractCoreFields
type VR = T.LaborSubcontractValidationResult
type StrKey = { [K in keyof Form]: Form[K] extends string ? K : never }[keyof Form]
type CoreKey = Exclude<keyof Core & StrKey, 'htjk' | 'jgyszlpd' | 'jgyspdzl' | 'zffs'>

const sk = <K extends string>(s: string): K[] => s.trim().split(/\s+/) as K[]
const parseOpts = <V extends string>(s: string): ReadonlyArray<T.LaborSubcontractOption<V>> =>
  s.split('|').map((i) => ({ value: i.split(':')[0] as V, label: i.split(':')[1] }))
const emptyRec = <K extends string>(keys: ReadonlyArray<K>): Record<K, string> =>
  Object.fromEntries(keys.map((k): [K, string] => [k, ''])) as Record<K, string>

export const LABOR_HTJK_OPTIONS = parseOpts<T.LaborSubcontractPriceMode>(
  '0:固定总价合同|1:固定综合单价合同|2:其他'
)
export const LABOR_QUALITY_OPTIONS = parseOpts<T.LaborSubcontractQualityLevel>('0:合格|1:优良')
export const LABOR_ZFFS_OPTIONS = parseOpts<T.LaborSubcontractPayMethod>(
  '0:银行转账|1:银行承兑汇票|2:建行E信通|3:国内信用证|4:其他'
)

const PLAIN_KEYS = sk<CoreKey>(
  'xmqc htjf htyf gcmc gcdd lwfbzymc lwfbzhfw lwfbsgbw lwfbnr zdhtzj htzzrq qxzrq yqjgwyj aqscsgcfxq ' +
    'lsjrgdj myzqjsrq htydfwwshclj cldsshpcj yfgjsbbzwyj xmmc xmdd lwdw wtr wtrsfzh wtrlxdh jffddbr ' +
    'jfnsrsbh jfyhlb jfkhyh jfkhhhh jfkhhzh jffrzsd jftxdz jfyzbm jflxdh yffddbr yfnsrsbh yfyhlb ' +
    'yfkhyh yfkhhhh yfkhhzh yffrzsd yftxdz yfyzbm yflxdh'
)
const SLASH_KEYS = sk<CoreKey>(
  'zzssl lybzjjnqx lybzjzhtzjbl zlbzjzwgjszjbl zlbzjzzqjljskbl aqsctrbzjzzqjljskbl aqsgbzjwfybzxq ' +
    'nmggzbzjzzqjljskbl nmggzbzjbzxq zgzfbl yfycqcwyj qrwglwsljjjxq bhtqddd jfsfdzyjdz jfxmbzsd ' +
    'yfsfdzyjdz yfnsrzg'
)
const SLASH_ZERO_KEYS = sk<CoreKey>('zzaqyrs jzaqyrs zypbaqyrs')
const META_KEYS = sk<StrKey>(
  'wfInstId wfId wfTitle nextStaffId applyMan applyManName orgName applyDate finishState ' +
    'htqdrq htjkName htqsrq jgyszlpdName jgyspdzlName zffsName gcmcjhtd'
)
type BaseKey = 'wfInstId' | 'wfId' | 'wfTitle' | 'nextStaffId'
const BASE_KEYS = sk<BaseKey>('wfInstId wfId wfTitle nextStaffId')
const FORM_DEFAULTS = Object.fromEntries(
  (
    'importance=1|isHide=0|htjf=江西省宏发路桥建筑工程有限公司|htzzrq=项目完工止|jffddbr=黎霖|' +
    'jfnsrsbh=91360100705547436Y|jfyhlb=中国银行|jfkhyh=中国银行南昌市分行|jfkhhhh=1044 2107 4690|' +
    'jfkhhzh=1992 1224 5448|jffrzsd=江西省南昌市青山湖区民营科技园科技大道99号|' +
    'jftxdz=江西省南昌市青山湖区民营科技园科技大道99号|jfyzbm=330006|jflxdh=0791-88102788'
  )
    .split('|')
    .map((p) => p.split('='))
) as Partial<Form>

const rk = <R>(p: string, s: string) =>
  s.split(' ').map((k) => `${p}_${k}` as Exclude<keyof R, `${string}_index`>)
const ROW_KEYS = {
  jjqd: rk<T.LaborPricingItem>('jjqd', 'gcmc gznr cbdjbhdfy dw sl dj je bz'),
  jftgclqd: rk<T.PartyASuppliedMaterialItem>('jftgclqd', 'pz ggxh dw tzsl dj shxs bz'),
  jfdbclqd: rk<T.PartyATransferredMaterialItem>('jfdbclqd', 'pz ggxh dw tzsl dj bz'),
  jftgjxsbqd: rk<T.PartyAEquipmentItem>('jftgjxsbqd', 'sbmc ggxh dw sl dcsj bz'),
  yftrzyryb: rk<T.PartyBPersonnelItem>('yftrzyryb', 'gwhgz xm sfzh cnwyj dcsj bz')
}

/* ------------------------------------------------------------------ */
/* 一、初始态与动态明细表行工厂                                           */
/* ------------------------------------------------------------------ */

export function createInitialLaborSubcontractForm(): Form {
  return {
    ...emptyRec<StrKey>([...PLAIN_KEYS, ...SLASH_KEYS, ...SLASH_ZERO_KEYS, ...META_KEYS]),
    ...FORM_DEFAULTS,
    htjk: '',
    jgyszlpd: '',
    jgyspdzl: '',
    zffs: '',
    itemsLwjjqd: [],
    itemsJftgclqd: [],
    itemsJfdbclqd: [],
    itemsJftgjxsbqd: [],
    itemsYftrzyryb: [],
    attaches: []
  }
}

export function createEmptyLaborPricingRow(i = 1): T.LaborPricingItem {
  return { jjqd_index: i, ...emptyRec(ROW_KEYS.jjqd) }
}
export function createEmptySuppliedMaterialRow(i = 1): T.PartyASuppliedMaterialItem {
  return { jftgclqd_index: i, ...emptyRec(ROW_KEYS.jftgclqd) }
}
export function createEmptyTransferredMaterialRow(i = 1): T.PartyATransferredMaterialItem {
  return { jfdbclqd_index: i, ...emptyRec(ROW_KEYS.jfdbclqd) }
}
export function createEmptyEquipmentRow(i = 1): T.PartyAEquipmentItem {
  return { jftgjxsbqd_index: i, ...emptyRec(ROW_KEYS.jftgjxsbqd) }
}
export function createEmptyPersonnelRow(i = 1): T.PartyBPersonnelItem {
  return { yftrzyryb_index: i, ...emptyRec(ROW_KEYS.yftrzyryb) }
}

/* ------------------------------------------------------------------ */
/* 二、安全日期解析、标题与高精度金额/工期计算                             */
/* ------------------------------------------------------------------ */

const toStr = (v: number | string | boolean | null | undefined, fb = ''): string =>
  hasNonEmptyValue(v) ? String(v) : fb
const trimStr = (v: number | string | boolean | null | undefined): string => toStr(v).trim()
const pad2 = (n: number): string => String(n).padStart(2, '0')

/** 正整数 ID 字符串判定（匹配 /^[1-9]\d*$/，严禁对 64 位雪花 ID 调 Number()） */
export const isPositiveIdString = (val: number | string | null | undefined): boolean =>
  val !== null && val !== undefined && /^[1-9]\d*$/.test(String(val).trim())

export type RouteWfInstIdRaw = string | number | null | undefined | ReadonlyArray<string | null>
export type RouteWfInstIdState = { kind: 'absent' | 'valid' | 'invalid'; normalizedId: string }

/** 区分路由 wfInstId 三态：仅 undefined 为 absent；单值合法正整数为 valid；显式空/null/空白/重复数组/前导零等一律 invalid */
export function classifyRouteWfInstId(raw: RouteWfInstIdRaw): RouteWfInstIdState {
  if (raw === undefined) return { kind: 'absent', normalizedId: '' }
  if (Array.isArray(raw))
    return raw.length === 1 && typeof raw[0] === 'string'
      ? classifyRouteWfInstId(raw[0])
      : { kind: 'invalid', normalizedId: '' }
  if (typeof raw === 'number')
    return Number.isSafeInteger(raw) && raw > 0
      ? { kind: 'valid', normalizedId: String(raw) }
      : { kind: 'invalid', normalizedId: '' }
  return typeof raw === 'string' && /^[1-9]\d*$/.test(raw)
    ? { kind: 'valid', normalizedId: raw }
    : { kind: 'invalid', normalizedId: '' }
}

type Dec = { digits: bigint; scale: number }

function parseDecimal(val: number | string | null | undefined): Dec | null {
  const raw =
    typeof val === 'number' ? (Number.isFinite(val) ? String(val) : '') : (val ?? '').trim()
  const m = raw ? /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(raw) : null
  const exp = m?.[5] ? Number(m[5]) : 0
  if (!m || !Number.isSafeInteger(exp) || Math.abs(exp) > 100) return null
  const scale = (m[3] ?? m[4] ?? '').length - exp
  const num = `${m[1] === '-' ? '-' : ''}${m[2] ?? ''}${m[3] ?? m[4] ?? ''}${scale < 0 ? '0'.repeat(-scale) : ''}`
  return { digits: BigInt(num || '0'), scale: Math.max(0, scale) }
}

const asObj = <O extends object>(v: O | '' | null | undefined): O | null =>
  v && typeof v === 'object' ? v : null

/** 校验已有单据详情是否为真实匹配实体（拦截 "" / 空对象 / 实体或 wfBaseMsg 的 wfInstId 与请求不一致） */
export function isValidLaborSubcontractDetail(
  detail: T.LaborSubcontractDetail | '' | null | undefined,
  requestedInstId: string
): detail is T.LaborSubcontractDetail {
  const [reqId, obj] = [trimStr(requestedInstId), asObj(detail)]
  const ext = asObj(obj?.laborSubcontractExtend)
  const baseId = trimStr(asObj(obj?.wfBaseMsg)?.wfInstId)
  return Boolean(reqId && ext && trimStr(ext.wfInstId) === reqId && (!baseId || baseId === reqId))
}

function formatBigDecimal(value: bigint, scale: number): string {
  if (value === 0n) return '0'
  const [sign, str] = [value < 0n ? '-' : '', (value < 0n ? -value : value).toString()]
  if (scale <= 0) return `${sign}${str}`
  const pad = str.padStart(scale + 1, '0')
  const frac = pad.slice(-scale).replace(/0+$/, '')
  return `${sign}${frac ? `${pad.slice(0, -scale)}.${frac}` : pad.slice(0, -scale)}`
}

/** 安全归一化任意日期值（YYYY-MM-DD / 时间戳 / Date）为 YYYY-MM-DD，空或非法返回 "" */
export function normalizeIsoDateString(val: number | string | Date | null | undefined): string {
  if (val === null || val === undefined || val === '') return ''
  const fmt = (d: Date) =>
    Number.isNaN(d.getTime())
      ? ''
      : `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
  if (val instanceof Date) return fmt(val)
  const raw = String(val).trim()
  const iso = raw ? /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(raw) : null
  if (iso && +iso[2] >= 1 && +iso[2] <= 12 && +iso[3] >= 1 && +iso[3] <= 31)
    return `${+iso[1]}-${pad2(+iso[2])}-${pad2(+iso[3])}`
  const ts = raw ? parseSafeNumber(raw) : null
  return raw ? fmt(ts !== null ? new Date(ts) : new Date(raw)) : ''
}

/** 生成默认流程标题（对齐旧 LaborSubcontract.vue:1756） */
export const buildLaborSubcontractTitle = (
  f: Pick<Form, 'orgName' | 'applyManName' | 'xmqc'>
): string => `${toStr(f.orgName)}_${toStr(f.applyManName)}_${toStr(f.xmqc)}_劳务分包合同`

/** 人民币金额转中文大写（对齐旧 convertCurrency 并防御空串/非法值/浮点精度） */
export function convertAmountToChinese(money: number | string | null | undefined): string {
  const parsed = parseSafeNumber(money)
  if (parsed === null || parsed < 0 || parsed >= 1e15) return ''
  if (parsed === 0) return '零元整'
  const [nums, rad, units, decs] = ['零壹贰叁肆伍陆柒捌玖', ' 拾佰仟', ' 万亿兆', '角分毫厘']
  const [intPart, rawDec = ''] = parsed.toFixed(4).split('.')
  const decPart = rawDec.replace(/0+$/, '')
  let res = ''
  if (Number(intPart) > 0) {
    let zeros = 0
    for (let i = 0; i < intPart.length; i += 1) {
      const [d, p] = [intPart[i], intPart.length - i - 1]
      if (d === '0') zeros += 1
      else
        [res, zeros] = [res + (zeros > 0 ? nums[0] : '') + nums[Number(d)] + rad[p % 4].trim(), 0]
      if (p % 4 === 0 && zeros < 4) res += units[Math.floor(p / 4)].trim()
    }
    res += '元'
  }
  if (!decPart) return `${res || '零元'}整`
  for (let i = 0; i < decPart.length; i += 1)
    if (decPart[i] !== '0') res += nums[Number(decPart[i])] + decs[i]
  return res || '零元整'
}

/** BigInt 精确计算履约保证金（(zdhtzj * lybzjzhtzjbl) / 100，完整保留精确小数仅去尾零），空或非法返 "/" */
export function calculatePerformanceBondAmount(
  totalPrice: number | string | null | undefined,
  ratioPercent: number | string | null | undefined
): string {
  const [t, r] = [parseDecimal(totalPrice), parseDecimal(ratioPercent)]
  return t && r ? formatBigDecimal(t.digits * r.digits, t.scale + r.scale + 2) : '/'
}

/** BigInt 动态缩放精确合计劳务计价清单金额（跳过 "" / "/" / 非数值，杜绝预舍入与 NaN） */
export function calculateLaborPricingTotal(rows: ReadonlyArray<T.LaborPricingItem>): string {
  const ds = rows.map((r) => parseDecimal(r.jjqd_je)).filter((d): d is Dec => d !== null)
  const s = ds.reduce((m, d) => Math.max(m, d.scale), 0)
  return formatBigDecimal(
    ds.reduce((a, d) => a + d.digits * 10n ** BigInt(s - d.scale), 0n),
    s
  )
}

/** 当起止日期均为 YYYY-MM-DD 时计算工期天数，遇“项目完工止”或空串返回 null */
export function calculateContractDurationDays(
  start?: string | null,
  end?: string | null
): number | null {
  const [s, e] = [normalizeIsoDateString(start), normalizeIsoDateString(end)]
  if (!s || !e) return null
  const [[sy, sm, sd], [ey, em, ed]] = [s.split('-').map(Number), e.split('-').map(Number)]
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86_400_000)
}

/** 构造安全的 Word 导出文件名 */
export const resolveLaborSubcontractWordFilename = (xmqc?: string | null): string => {
  const clean = (xmqc ?? '').replace(/[\\/:*?"<>|]/g, '').trim()
  return clean ? `${clean}_劳务分包合同.doc` : '劳务分包合同.doc'
}

/* ------------------------------------------------------------------ */
/* 三、详情反序列化与双套无副作用序列化                                    */
/* ------------------------------------------------------------------ */

function decodePrice(v: string): [T.LaborSubcontractPriceMode, string] {
  if (!v) return ['', '']
  return v === '①' ? ['0', '固定总价合同'] : v === '②' ? ['1', '固定综合单价合同'] : ['2', v]
}
const decodeQuality = (v: string): [T.LaborSubcontractQualityLevel, string] =>
  v === '合格' ? ['0', '合格'] : v === '优良' ? ['1', '优良'] : ['', v === '/' ? '' : v]
function decodePay(v: string): [T.LaborSubcontractPayMethod, string] {
  const found = v ? LABOR_ZFFS_OPTIONS.find((opt) => opt.value !== '4' && opt.label === v) : null
  return !v ? ['', ''] : found ? [found.value, v] : ['4', v]
}

/** 将后端 GET /busi/laborSubcontractController/info 详情全量回填至强类型表单态（routeWfInstId 非空时无条件优先保位） */
export function mapInfoToLaborSubcontractForm(
  detail: T.LaborSubcontractDetail | '' | null | undefined,
  options?: { preserveSlashPlaceholder?: boolean; routeWfInstId?: string }
): Form {
  const form = createInitialLaborSubcontractForm()
  const keepSlash = options?.preserveSlashPlaceholder === true
  const obj = asObj(detail)
  const [base, ext] = [asObj(obj?.wfBaseMsg), asObj(obj?.laborSubcontractExtend)]
  if (base) {
    for (const k of BASE_KEYS) form[k] = toStr(base[k])
    form.importance = toStr(base.importance, '1')
    form.isHide = toStr(base.isHide, '0')
  }
  if (ext) {
    if (hasNonEmptyValue(ext.wfInstId)) form.wfInstId = toStr(ext.wfInstId)
    for (const k of ['applyMan', 'applyManName', 'orgName', 'finishState'] as const)
      form[k] = toStr(ext[k])
    form.applyDate = normalizeIsoDateString(ext.applyDate)
    form.htqsrq = normalizeIsoDateString(ext.htqsrq)
    form.gcmcjhtd = toStr(ext.gcmcGcmcjhtd)
    for (const k of PLAIN_KEYS) form[k] = toStr(ext[k])
    for (const k of [...SLASH_KEYS, ...SLASH_ZERO_KEYS]) {
      const v = toStr(ext[k])
      form[k] = !keepSlash && v.trim() === '/' ? '' : v
    }
    const ymd =
      hasNonEmptyValue(ext.year) && hasNonEmptyValue(ext.month) && hasNonEmptyValue(ext.day)
        ? `${ext.year}-${ext.month}-${ext.day}`
        : ''
    form.htqdrq = normalizeIsoDateString(ext.htqdrq) || normalizeIsoDateString(ymd)
    ;[form.htjk, form.htjkName] = decodePrice(trimStr(ext.htjk))
    ;[form.jgyszlpd, form.jgyszlpdName] = decodeQuality(trimStr(ext.jgyszlpd))
    ;[form.jgyspdzl, form.jgyspdzlName] = decodeQuality(trimStr(ext.jgyspdzl))
    ;[form.zffs, form.zffsName] = decodePay(trimStr(ext.zffs))
  }
  if (hasNonEmptyValue(options?.routeWfInstId)) form.wfInstId = String(options.routeWfInstId).trim()
  return form
}

const encPrice = (m: T.LaborSubcontractPriceMode, name: string): string =>
  m === '0' ? '①' : m === '1' ? '②' : m === '2' ? toStr(name) : ''
const encQuality = (v: T.LaborSubcontractQualityLevel): string =>
  v === '0' ? '合格' : v === '1' ? '优良' : ''

function buildCore(form: Form): { core: Core; htqdrq: string } {
  const htqdrq = normalizeIsoDateString(form.htqdrq)
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(htqdrq)
  const direct = emptyRec<CoreKey>([...PLAIN_KEYS, ...SLASH_KEYS, ...SLASH_ZERO_KEYS])
  for (const k of PLAIN_KEYS) direct[k] = toStr(form[k])
  for (const k of SLASH_KEYS) direct[k] = trimStr(form[k]) ? toStr(form[k]) : '/'
  for (const k of SLASH_ZERO_KEYS)
    direct[k] = !trimStr(form[k]) || trimStr(form[k]) === '0' ? '/' : trimStr(form[k])
  const payOpt = LABOR_ZFFS_OPTIONS.find((o) => o.value !== '4' && o.value === form.zffs)
  return {
    htqdrq,
    core: {
      ...direct,
      htjk: encPrice(form.htjk, form.htjkName),
      zdhtzjcn: convertAmountToChinese(form.zdhtzj),
      htqsrq: normalizeIsoDateString(form.htqsrq),
      jgyszlpd: encQuality(form.jgyszlpd),
      jgyspdzl: encQuality(form.jgyspdzl),
      lybzj: calculatePerformanceBondAmount(form.zdhtzj, form.lybzjzhtzjbl),
      zffs: payOpt ? payOpt.label : form.zffs === '4' ? toStr(form.zffsName) : '',
      year: parts ? String(Number(parts[1])) : '',
      month: parts ? String(Number(parts[2])) : '',
      day: parts ? String(Number(parts[3])) : ''
    }
  }
}

/** 构造流程保存/提交信封（对齐 busi/dto/WfLaborSubcontract，剔除 applyDate 并映射 gcmcGcmcjhtd） */
export function buildLaborSubcontractPayload(form: Form): T.LaborSubcontractSavePayload {
  const { core, htqdrq } = buildCore(form)
  const wfInstId = isPositiveIdString(form.wfInstId) ? trimStr(form.wfInstId) : undefined
  return {
    wfBaseMsg: {
      wfInstId,
      wfId: toStr(form.wfId),
      wfTitle: buildLaborSubcontractTitle(form),
      importance: toStr(form.importance, '1'),
      isHide: toStr(form.isHide, '0'),
      nextStaffId: hasNonEmptyValue(form.nextStaffId) ? form.nextStaffId : undefined
    },
    laborSubcontractExtend: {
      ...core,
      wfInstId,
      wfCode: 'laborSubcontract',
      applyMan: hasNonEmptyValue(form.applyMan) ? form.applyMan : undefined,
      applyManName: toStr(form.applyManName),
      orgName: toStr(form.orgName),
      htqdrq,
      gcmcGcmcjhtd: toStr(form.gcmcjhtd)
    }
  }
}

function sanitizeRows<R extends object>(
  rows: ReadonlyArray<R>,
  idxKey: keyof R,
  keys: ReadonlyArray<keyof R>
): R[] {
  return rows
    .filter((row) => keys.some((k) => hasNonEmptyValue(row[k])))
    .map((row, idx) => {
      const copy: R = { ...row }
      copy[idxKey] = (idx + 1) as R[keyof R]
      for (const k of keys) if (!hasNonEmptyValue(copy[k])) copy[k] = '/' as R[keyof R]
      return copy
    })
}

/** 构造 Word 合同生成 JSON 请求体（严格对齐 documentGenerate/domain/LaborSubcontract + FTL） */
export function buildLaborSubcontractWordParams(form: Form): T.LaborSubcontractWordParams {
  const { core } = buildCore(form)
  const jjqd = sanitizeRows(form.itemsLwjjqd, 'jjqd_index', ROW_KEYS.jjqd)
  return {
    ...core,
    gcmcjhtd: toStr(form.gcmcjhtd),
    jjqd_hjje: calculateLaborPricingTotal(jjqd),
    jjqd,
    jftgclqd: sanitizeRows(form.itemsJftgclqd, 'jftgclqd_index', ROW_KEYS.jftgclqd),
    jfdbclqd: sanitizeRows(form.itemsJfdbclqd, 'jfdbclqd_index', ROW_KEYS.jfdbclqd),
    jftgjxsbqd: sanitizeRows(form.itemsJftgjxsbqd, 'jftgjxsbqd_index', ROW_KEYS.jftgjxsbqd),
    yftrzyryb: sanitizeRows(form.itemsYftrzyryb, 'yftrzyryb_index', ROW_KEYS.yftrzyryb)
  }
}

/* ------------------------------------------------------------------ */
/* 四、提交前全量校验纯函数（对齐旧 checkForm:2512-2839）                   */
/* ------------------------------------------------------------------ */

const REQ_BEFORE =
  'xmqc:项目全称|htjf:甲方全称|htyf:乙方全称|gcmc:工程名称|gcdd:工程地点|' +
  'lwfbzymc:劳务分包作业名称|lwfbzhfw:劳务分包桩号范围|lwfbsgbw:劳务分包施工部位|lwfbnr:劳务分包内容'
const REQ_AFTER =
  'bhtqddd:本合同签订地点|jffddbr:甲方法定代表人姓名|jfnsrsbh:甲方纳税人识别号|jfyhlb:甲方银行类别|' +
  'jfkhyh:甲方开户银行|jfkhhhh:甲方开户行行号|jfkhhzh:甲方开户行账号|jffrzsd:甲方法人住所地|' +
  'jftxdz:甲方通讯地址|jfyzbm:甲方邮政编码|jflxdh:甲方联系电话|yffddbr:乙方法定代表人姓名|' +
  'yfnsrsbh:乙方纳税人识别号|yfyhlb:乙方银行类别|yfkhyh:乙方开户银行|yfkhhzh:乙方开户行账号|' +
  'yffrzsd:乙方法人住所地|yftxdz:乙方通讯地址|yflxdh:乙方联系电话'
const NUM_SPECS = (
  'zzssl:增值税税率:1:0:100|zdhtzj:暂定合同总价:1:0:|qxzrq:缺陷责任期:1:0:|yqjgwyj:逾期交工违约金:1:0:|' +
  'aqscsgcfxq:安全生产事故偿付限期:0:0:|lsjrgdj:临时计日工单价:1:0:|htydfwwshclj:合同约定范围外损耗材料价:1:0:|' +
  'cldsshpcj:材料丢失损坏赔偿价:1:0:|yfgjsbbzwyj:乙方工具设备不足违约金:1:0:|lybzjjnqx:履约保证金交纳期限:0:0:|' +
  'lybzjzhtzjbl:履约保证金占合同总价比例:0:0:100|zlbzjzwgjszjbl:质量保证金占完工结算总价比例:0:0:100|' +
  'zlbzjzzqjljskbl:质量保证金占中期计量结算款比例:0:0:100|aqsctrbzjzzqjljskbl:安全生产投入保证金占中期计量结算款比例:0:0:100|' +
  'aqsgbzjwfybzxq:安全事故保证金外费用补足限期:0:0:|nmggzbzjzzqjljskbl:农民工工资保证金占中期计量结算款比例:0:0:100|' +
  'nmggzbzjbzxq:农民工工资保证金补足限期:0:0:|myzqjsrq:每月中期结算日期:1:1:31|zgzfbl:最高支付比例:1:0:100|' +
  'yfycqcwyj:乙方延迟清场违约金:1:0:|qrwglwsljjjxq:确认完工劳务数量及计价限期:1:0:'
).split('|')

const fail = (field: keyof Form, message: string): VR => ({ valid: false, field, message })
const reqIf = (cond: boolean, field: keyof Form, msg: string): VR | null =>
  cond ? fail(field, msg) : null

function checkTexts(form: Form, spec: string): VR | null {
  for (const item of spec.split('|')) {
    const [field, label] = item.split(':') as [StrKey, string]
    if (!trimStr(form[field])) return fail(field, `请输入${label}！`)
  }
  return null
}

function checkNums(form: Form, from: number, to: number): VR | null {
  for (let i = from; i <= to; i += 1) {
    const [f, label, req, minS, maxS] = NUM_SPECS[i].split(':')
    const [field, raw] = [f as StrKey, trimStr(form[f as StrKey])]
    if (!raw) {
      if (req === '1') return fail(field, `请输入${label}！`)
      continue
    }
    const num = parseSafeNumber(raw)
    if (num === null || num < Number(minS) || (maxS !== '' && num > Number(maxS)))
      return fail(field, `请确认${label}为有效值！`)
  }
  return null
}

/** 提交流程前全量表单校验（对齐旧 checkForm 并修复 htjk/zlbzjzwgjszjbl 类型校验漏洞） */
export function validateLaborSubcontractForm(form: Form): VR {
  const err =
    checkTexts(form, REQ_BEFORE) ??
    checkNums(form, 0, 0) ??
    reqIf(!form.htjk, 'htjk', '请确认合同价款方式！') ??
    reqIf(form.htjk === '2' && !trimStr(form.htjkName), 'htjkName', '请输入合同价款方式！') ??
    checkNums(form, 1, 1) ??
    reqIf(!trimStr(form.htqsrq), 'htqsrq', '请选择合同起始日期！') ??
    reqIf(!trimStr(form.htzzrq), 'htzzrq', '请选择合同终止日期！') ??
    reqIf(!form.jgyszlpd, 'jgyszlpd', '请确认交工验收质量评定标准！') ??
    reqIf(!form.jgyspdzl, 'jgyspdzl', '请确认竣工验收质量评定标准！') ??
    checkNums(form, 2, 17) ??
    reqIf(!form.zffs, 'zffs', '请选择支付方式！') ??
    reqIf(form.zffs === '4' && !trimStr(form.zffsName), 'zffsName', '请输入支付方式！') ??
    checkNums(form, 18, NUM_SPECS.length - 1) ??
    checkTexts(form, REQ_AFTER)
  return err ?? { valid: true, message: '' }
}
