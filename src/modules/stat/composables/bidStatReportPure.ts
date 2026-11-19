/**
 * 投标资金组（g3 五页）统计报表纯函数与常量（任务卡 T-0036）
 *
 * 对照旧源码（只读，`文件:行` 相对 D:/hf-project/oa/frontend/src/）：
 * - stat/bid/Index.vue:189-201（paramData）、:389-448（getBarDate/getPieDate switch）
 * - stat/bidResult/Index.vue:208-222（paramData）、:304-311（bidMoneyList）、:366-374（bidMoneyChange）
 * - stat/depositPay/Index.vue:156-167、:338-407；stat/depositBack/Index.vue:155-166、:336-392
 * - stat/bidPay/Index.vue:107-115（paramData，无 statType）
 *
 * 两组接口日期形态按旧页保真（核对表 §4.1 / 契约 #29-#41）：
 * - 明细分页：deepCopy(param) + startTime/endTime 转 yyyy-MM-dd（空值 undefined，
 *   JSON 序列化丢键，等价旧 util.formatTime，utils/util.js:143-166）；
 * - 走势/统计：this.param 原样提交，日期为 Date 对象 → axios JSON 序列化为 ISO 字符串
 *   （g3·bid-4 等，本组以 toISOString 显式等价承接）。
 */

import { formatStatDate } from './useStatDateRange'
import type {
  BidStatParams,
  BidResultStatParams,
  DepositStatParams,
  BidPayStatParams,
  BidTrendItem,
  BidStatItem,
  BidResultTrendItem,
  DepositPayTrendItem,
  DepositPayStatSummaryItem,
  DepositBackTrendItem,
  DepositBackStatSummaryItem
} from '@/api/stat'

/* ==================== 维度切换定义（旧 getBarDate / getPieData switch） ==================== */

/**
 * 统计图维度切换项：走势图带序列名 name（进入图例），占比图只带数值字段 field。
 * 旧 switch 的 default 分支一律回落第一项（如 bid/Index.vue:403-406），resolve 同此。
 */
export interface StatSwitchDef<T> {
  /** 旧 switch case 值（trendType / pieType / statType） */
  type: number
  /** 切换按钮文案（旧模板按钮组逐字一致） */
  label: string
  /** 响应行取值字段 */
  field: keyof T & string
  /** 走势序列名（旧 trendDatasets[0].label）；占比图无 */
  name?: string
}

/** 按 type 取维度定义；未命中回落第一项（旧 switch default 行为） */
export function resolveStatSwitchDef<T>(
  list: Array<StatSwitchDef<T>>,
  type: number
): StatSwitchDef<T> {
  return list.find((item) => item.type === type) ?? list[0]
}

/** 投标项目走势维度（旧 bid/Index.vue:394-406）：1 项目总数量 / 2 项目总造价 */
export const BID_TREND_SWITCHES: Array<StatSwitchDef<BidTrendItem>> = [
  { type: 1, label: '项目总数量(个)', field: 'yAxisNum', name: '项目总数量' },
  { type: 2, label: '项目总造价(万元)', field: 'yAxisCost', name: '项目总造价' }
]

/** 投标占比维度 = param.statType（旧 bid/Index.vue:423-438）：1 类别/2 招标方式/3 省/4 市 */
export const BID_STAT_TYPE_SWITCHES: Array<StatSwitchDef<BidStatItem>> = [
  { type: 1, label: '项目类别', field: 'projectCateName' },
  { type: 2, label: '招标方式', field: 'tenderMethodName' },
  { type: 3, label: '省份', field: 'provinceName' },
  { type: 4, label: '市', field: 'cityName' }
]

/** 中标项目走势维度（旧 bidResult/Index.vue:439-451） */
export const BID_RESULT_TREND_SWITCHES: Array<StatSwitchDef<BidResultTrendItem>> = [
  { type: 1, label: '中标项目数量(个)', field: 'yAxisNum', name: '中标项目数量' },
  { type: 2, label: '中标价格(万元)', field: 'yAxisBidPrice', name: '中标价格' }
]

/** 保证金支付走势维度（旧 depositPay/Index.vue:343-363，四维度） */
export const DEPOSIT_PAY_TREND_SWITCHES: Array<StatSwitchDef<DepositPayTrendItem>> = [
  { type: 1, label: '申请次数(次)', field: 'yAxisTimes', name: '申请次数' },
  { type: 2, label: '保证金金额(万元)', field: 'yAxisDeposit', name: '保证金金额' },
  { type: 3, label: '工程转款合计(万元)', field: 'yAxisTransferAmount', name: '工程转款合计' },
  { type: 4, label: '项目金额(万元)', field: 'yAxisBidAmount', name: '项目金额' }
]

/** 保证金类型占比维度（旧 depositPay/Index.vue:382-397，四维度） */
export const DEPOSIT_PAY_PIE_SWITCHES: Array<StatSwitchDef<DepositPayStatSummaryItem>> = [
  { type: 1, label: '申请次数(次)', field: 'times' },
  { type: 2, label: '保证金金额(万元)', field: 'deposit' },
  { type: 3, label: '工程转款合计(万元)', field: 'transferAmount' },
  { type: 4, label: '项目金额(万元)', field: 'bidAmount' }
]

/** 保证金返还走势维度（旧 depositBack/Index.vue:341-353，两维度） */
export const DEPOSIT_BACK_TREND_SWITCHES: Array<StatSwitchDef<DepositBackTrendItem>> = [
  { type: 1, label: '申请次数(次)', field: 'yAxisTimes', name: '申请次数' },
  { type: 2, label: '返还金额(万元)', field: 'yAxisBackAmount', name: '返还金额' }
]

/** 保证金返还占比维度（旧 depositBack/Index.vue:372-381，两维度） */
export const DEPOSIT_BACK_PIE_SWITCHES: Array<StatSwitchDef<DepositBackStatSummaryItem>> = [
  { type: 1, label: '申请次数(次)', field: 'times' },
  { type: 2, label: '返还金额(万元)', field: 'backAmount' }
]

/** 走势类目轴「未知」兜底：仅 bidResult/depositBack 两页旧代码有 `xAxis || '未知'` */
export const TREND_UNKNOWN_LABEL = '未知'

/**
 * 分页页码归一（投标资金组 g3 四页 pageNum 回写空串防御）。
 * 后端 `Jackson2Object` 全局把 `null` 序列化为 `''`，且无数据时可能返回 `pageNum: ''` 或 `0`；
 * 裸 `val != null` 不拦截空串（`'' != null` 为真）会把 `''` 写入 `state.pageNo`，`Number('')` 又变 0。
 * 仅当传入值为 ≥1 的有限数值（取整）时返回该页码，否则返回 fallback（调用方据此决定是否回写）。
 * 与 g4 组 `normalizeProcCostPageNo` 同口径，这里自包含以实现 g3 内部零外部依赖。
 */
export function normalizeBidStatPageNo(value: unknown, fallback = 1): number {
  if (value === '' || value === null || value === undefined) return fallback
  const pageNo = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(pageNo) || pageNo < 1) return fallback
  return Math.floor(pageNo)
}

/* ==================== 中标金额预设（旧 bidMoneyList / bidMoneyChange） ==================== */

/** 中标金额预设项（旧 bidResult/Index.vue:304-311；min/max 为万元口径的元数据） */
export interface BidMoneyOption {
  keyValue: number | ''
  valueName: string
  minPrice?: number | ''
  maxPrice?: number | ''
}

/** 中标金额预设列表（旧 :304-311 逐字一致；「全部」无 min/max、「自定义」keyValue 为 ''） */
export const BID_MONEY_LIST: BidMoneyOption[] = [
  { keyValue: 1, valueName: '全部' },
  { keyValue: 2, valueName: '1亿以上', minPrice: 10000, maxPrice: '' },
  { keyValue: 3, valueName: '5000万-1亿', minPrice: 5000, maxPrice: 10000 },
  { keyValue: 4, valueName: '1000万-5000万', minPrice: 1000, maxPrice: 5000 },
  { keyValue: 5, valueName: '1000万以下', minPrice: '', maxPrice: 1000 },
  { keyValue: '', valueName: '自定义' }
]

/** 中标金额预设默认值（旧 data bidMoney: 1；不在 param 内） */
export const BID_MONEY_DEFAULT: number | '' = 1

/**
 * 中标金额预设联动（旧 bidResult/Index.vue:366-374 bidMoneyChange）
 * - keyValue 为 ''（自定义）时旧代码 `if (!e) return` 直接返回 → null 表示不改动 param；
 * - 其余以 `e-1` 作数组索引（g3·bidResult-4：隐含 keyValue == index+1），
 *   「全部」项无 minPrice/maxPrice → 覆写为 undefined（POST 丢键）。
 */
export function resolveBidMoneyRange(
  keyValue: number | ''
): { minPrice?: number | ''; maxPrice?: number | '' } | null {
  if (keyValue === '' || keyValue === null || keyValue === undefined) return null
  const option = BID_MONEY_LIST[keyValue - 1]
  if (!option) return null
  return { minPrice: option.minPrice, maxPrice: option.maxPrice }
}

/* ==================== paramData 默认值（旧各页 paramData 除四件套外子集） ==================== */

/** 时间段四件套在视图层的来源形状（useStatDateRange 的四个 ref 值） */
export interface StatDateRangeSource {
  dateMod: string | number
  someYear: string | number
  startTime: string | Date
  endTime: string | Date
}

/** 投标项目统计默认查询（旧 bid/Index.vue:189-201；statType 随明细一并提交） */
export interface BidStatFilterState {
  statType: number
  pageNo: number
  pageSize: number
  projectCate: string
  tenderMethod: string
  province: string | number
  city: string | number
}

export const BID_STAT_PARAM_DEFAULTS: BidStatFilterState = {
  statType: 1,
  pageNo: 1,
  pageSize: 10,
  projectCate: '',
  tenderMethod: '',
  province: '',
  city: ''
}

/** 中标项目统计默认查询（旧 bidResult/Index.vue:208-222；statType 固定 2） */
export interface BidResultStatFilterState {
  isBided: string
  projectCode: string
  statType: number
  bidName: string
  bidedOrg: string
  isProvince: string
  bidOpenManName: string
  pageNo: number
  pageSize: number
  /** 金额区间下限（动态键：初始不存在，bidMoneyChange/自定义输入后才写入） */
  minPrice?: number | string
  /** 金额区间上限（动态键；「1亿以上」时为空串） */
  maxPrice?: number | string
}

export const BID_RESULT_STAT_PARAM_DEFAULTS: BidResultStatFilterState = {
  isBided: '',
  projectCode: '',
  statType: 2,
  bidName: '',
  bidedOrg: '',
  isProvince: '',
  bidOpenManName: '',
  pageNo: 1,
  pageSize: 10
}

/** 保证金支付/返还统计默认查询（旧 depositPay:156-167、depositBack:155-166 完全同构） */
export interface DepositStatFilterState {
  projectCode: string
  statType: number
  projectName: string
  applyManName: string
  pageNo: number
  pageSize: number
}

export const DEPOSIT_STAT_PARAM_DEFAULTS: DepositStatFilterState = {
  projectCode: '',
  statType: 1,
  projectName: '',
  applyManName: '',
  pageNo: 1,
  pageSize: 10
}

/** 工程款支付统计默认查询（旧 bidPay/Index.vue:107-115；五页中唯一无 statType） */
export interface BidPayStatFilterState {
  applyManName: string
  pageNo: number
  pageSize: number
}

export const BID_PAY_STAT_PARAM_DEFAULTS: BidPayStatFilterState = {
  applyManName: '',
  pageNo: 1,
  pageSize: 10
}

/* ==================== 请求参数构造 ==================== */

/** 原样查询参数：startTime/endTime 保持 Date 或 ''（走势/统计接口直接提交前的中间形态） */
export type WithRawDateRange<T> = Omit<T, 'startTime' | 'endTime'> & {
  startTime: string | Date
  endTime: string | Date
}

function buildParamWithRange<T extends object>(state: T, range: StatDateRangeSource): T {
  return {
    ...state,
    dateMod: range.dateMod,
    someYear: range.someYear,
    startTime: range.startTime,
    endTime: range.endTime
  } as T
}

/** 投标项目统计原样参数（旧 this.param：含 statType/pageNo/pageSize 与省市筛选） */
export function buildBidStatParam(
  state: BidStatFilterState,
  range: StatDateRangeSource
): WithRawDateRange<BidStatParams> {
  return buildParamWithRange(state, range) as WithRawDateRange<BidStatParams>
}

/** 中标项目统计原样参数（含固定 statType:2 与动态 minPrice/maxPrice） */
export function buildBidResultStatParam(
  state: BidResultStatFilterState,
  range: StatDateRangeSource
): WithRawDateRange<BidResultStatParams> {
  return buildParamWithRange(state, range) as WithRawDateRange<BidResultStatParams>
}

/** 保证金支付/返还统计原样参数（statType:1 固定值随请求提交） */
export function buildDepositStatParam(
  state: DepositStatFilterState,
  range: StatDateRangeSource
): WithRawDateRange<DepositStatParams> {
  return buildParamWithRange(state, range) as WithRawDateRange<DepositStatParams>
}

/** 工程款支付统计原样参数（无 statType） */
export function buildBidPayStatParam(
  state: BidPayStatFilterState,
  range: StatDateRangeSource
): WithRawDateRange<BidPayStatParams> {
  return buildParamWithRange(state, range) as WithRawDateRange<BidPayStatParams>
}

/** 日期字段格式化后的参数形态（startTime/endTime 已收敛为 string，与运行时一致） */
export type WithStringDates<T> = Omit<T, 'startTime' | 'endTime'> & {
  startTime?: string
  endTime?: string
}

/**
 * 明细分页请求参数（旧 getPageInfo：deepCopy(param) + formatTime）
 * startTime/endTime → 'yyyy-MM-dd' 字符串；空值 undefined（JSON 序列化丢键不上送）
 */
export function withStatDetailDates<
  T extends { startTime?: string | Date; endTime?: string | Date }
>(raw: T): WithStringDates<T> {
  return {
    ...raw,
    startTime: formatStatDate(raw.startTime),
    endTime: formatStatDate(raw.endTime)
  } as WithStringDates<T>
}

/** Date → ISO 字符串（与 axios JSON 序列化 Date 的线上形态逐字节一致）；''/空保持 '' */
function toIsoOrKeep(value: string | Date | undefined): string {
  if (value === '' || value === null || value === undefined) return ''
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString()
}

/**
 * 走势/统计接口请求参数（旧 this.param 原样提交，g3·bid-4 等）
 * 日期 Date 对象 → ISO 字符串（旧由 axios JSON.stringify(Date) 产生，此处显式等价）；
 * 空值保持 ''（旧 param 默认空串原样进 JSON 体）。
 */
export function withStatTrendDates<
  T extends { startTime?: string | Date; endTime?: string | Date }
>(raw: T): WithStringDates<T> {
  return {
    ...raw,
    startTime: toIsoOrKeep(raw.startTime),
    endTime: toIsoOrKeep(raw.endTime)
  } as WithStringDates<T>
}
