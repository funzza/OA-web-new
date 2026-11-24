/**
 * 投标资金域接口（任务卡 T-0036）：投标/中标项目、保证金支付/返还、工程款支付统计
 *
 * 对照旧前端 store/modules/stat/index.js:62-72（bid）、100-118（bidResult）、
 * 122-163（depositPay / depositBack）、196-200（bidPay）。
 *
 * 契约逐条对应 docs/checklists/stat.md 第六节 #29-#34、#35-#37、#38-#40、#41、
 * 导出 #46-#50。明细接口日期为 yyyy-MM-dd 字符串（空值丢键）；走势/统计接口旧把
 * this.param 原样提交（Date→ISO），由视图层按旧页保真（g3·bid-4 等）。
 *
 * 复用既有实现（不重复定义，经 index.ts 转发导出）：
 * - 明细分页 POST /busi/bid/page → @/api/bid-detection 的 pageBidApi（契约 #29）
 * - 省市两级 GET /sys/area/listProvince、/sys/area/listSubArea → @/api/system/entConfig
 * - 关联流程 GET /busi/bid/listBidProc → @/api/flow/inst 的 listBidProcApi（契约 #44）
 */

import { downloadAndSaveBlob, http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type { StatDateRangeFields, StatPageFields, StatTrendBase } from './types'

/* ==================== 类型：投标项目统计 ==================== */

/**
 * 投标项目统计查询参数（核对表 4.2.2；明细走 POST /busi/bid/page 复用
 * @/api/bid-detection 的 pageBidApi，走势/统计走本域）
 */
export interface BidStatParams extends StatDateRangeFields, StatPageFields {
  projectCate?: string
  tenderMethod?: string
  province?: string | number
  city?: string | number
  /** 饼图维度 1 项目类别/2 招标方式/3 省/4 市，随明细请求一并提交 */
  statType?: number | string
}

/** 投标走势行（`{xAxis, yAxisNum, yAxisCost}`） */
export interface BidTrendItem extends StatTrendBase {
  yAxisNum?: number | string
  yAxisCost?: number | string
}

/** 投标占比行（statBid 响应；labels 按 statType 取对应字段） */
export interface BidStatItem {
  projectCateName?: string
  tenderMethodName?: string
  provinceName?: string
  cityName?: string
  num?: number | string
}

/* ==================== 类型：中标项目统计 ==================== */

/**
 * 中标项目统计查询参数（核对表 4.3.2 / 契约 #32-#34）
 * `minPrice/maxPrice` 为金额预设联动动态键（bidMoneyChange 写入，g3·bidResult-4）
 */
export interface BidResultStatParams extends StatDateRangeFields, StatPageFields {
  isBided?: string
  projectCode?: string
  /** 固定值 2（注释「2 开标人名称」，原样提交） */
  statType?: number | string
  bidName?: string
  bidedOrg?: string
  isProvince?: string
  bidOpenManName?: string
  /** 中标金额下限（动态键：选过金额预设后才存在） */
  minPrice?: number | string
  /** 中标金额上限（动态键；「1亿以上」时为空串） */
  maxPrice?: number | string
}

/** 中标明细行 */
export interface BidResultStatItem {
  projectCode?: string
  bidName?: string
  bidedOrg?: string
  bidPrice?: number | string
  bidOpenManName?: string
  finalOpenDate?: string
  provinceName?: string
  cityName?: string
  createTime?: string
  bidId?: number | string
}

/**
 * 中标分页响应（`res.data.pageInfo` + 顶层 `sumBidPrice` 中标金额合计）
 * @backend-debt(BD-601) BidResultRptController.java:73-75 异构外包 { pageInfo, sumBidPrice }
 */
export interface BidResultPageResult extends Partial<PageResult<BidResultStatItem>> {
  pageInfo: PageResult<BidResultStatItem>
  /** 中标金额合计（工具栏「中标金额合计：N 万元」，初始 0） */
  sumBidPrice?: number | string
}

/** 中标走势行（`{xAxis, yAxisNum, yAxisBidPrice}`；labels 取 xAxis || '未知'） */
export interface BidResultTrendItem extends StatTrendBase {
  yAxisNum?: number | string
  yAxisBidPrice?: number | string
}

/** 开标人员统计/占比行（`{bidOpenManName, num, bidPrice}`，一鱼两吃） */
export interface BidResultStatSummaryItem {
  bidOpenManName?: string
  num?: number | string
  bidPrice?: number | string
}

/* ==================== 类型：保证金支付/返还统计 ==================== */

/** 保证金支付/返还统计查询参数（核对表 4.4.2/4.5.2；statType:1 固定值照抄公章模板） */
export interface DepositStatParams extends StatDateRangeFields, StatPageFields {
  projectCode?: string
  /** 固定值 1（本组页实际无维度切换语义，原样提交） */
  statType?: number | string
  projectName?: string
  applyManName?: string
}

/** 保证金支付明细行 */
export interface DepositPayStatItem {
  applyManName?: string
  projectCode?: string
  bidName?: string
  bidId?: number | string
  depositTypeName?: string
  deposit?: number | string
  transferAmount?: number | string
  bidAmount?: number | string
  projectCateName?: string
  applyDate?: string
}

/** 保证金支付走势行（四维度：次数/金额/转款/项目金额） */
export interface DepositPayTrendItem extends StatTrendBase {
  yAxisTimes?: number | string
  yAxisDeposit?: number | string
  yAxisTransferAmount?: number | string
  yAxisBidAmount?: number | string
}

/** 保证金类型占比行（depositTypeName + 四个数值维度） */
export interface DepositPayStatSummaryItem {
  depositTypeName?: string
  times?: number | string
  deposit?: number | string
  transferAmount?: number | string
  bidAmount?: number | string
}

/** 保证金返还明细行 */
export interface DepositBackStatItem {
  applyManName?: string
  projectCode?: string
  bidName?: string
  bidId?: number | string
  depositTypeName?: string
  backAmount?: number | string
  backDate?: string
  projectCateName?: string
  applyDate?: string
}

/** 保证金返还走势行（两维度：次数/返还金额） */
export interface DepositBackTrendItem extends StatTrendBase {
  yAxisTimes?: number | string
  yAxisBackAmount?: number | string
}

/** 保证金返还占比行（times/backAmount 两维度） */
export interface DepositBackStatSummaryItem {
  depositTypeName?: string
  times?: number | string
  backAmount?: number | string
}

/* ==================== 类型：工程款支付统计 ==================== */

/** 工程款支付统计查询参数（核对表 4.6.2；本页无 statType，是五页中唯一） */
export interface BidPayStatParams extends StatDateRangeFields, StatPageFields {
  applyManName?: string
}

/** 工程款支付明细行 */
export interface BidPayStatItem {
  applyManName?: string
  projectName?: string
  projectCode?: string
  oldPrice?: number | string
  newPrice?: number | string
  nature?: string
  currRec?: number | string
  currPay?: number | string
  applyDate?: string
}

/* ==================== 接口函数：投标项目统计（/stat/bid） ==================== */

/**
 * 投标项目走势
 * 路径：POST /rpt/bid/statTrend（契约 #30）
 * 对照旧 store/stat:62-66、bid/Index.vue:389-417；this.param 原样提交；
 * 响应 res.data 数组 `{xAxis, yAxisNum, yAxisCost}`
 * @backend-debt(BD-603) 空趋势返无参 Result.success()（BD-001 序列化为 ""）
 * @security-debt(SEC-601) BidRptController.statTrend/statBid 缺失 @RequiresPermissions
 */
export function bidStatTrendApi(params: BidStatParams): Promise<BidTrendItem[]> {
  return http.post<BidTrendItem[]>('/rpt/bid/statTrend', params)
}

/**
 * 投标项目占比（labels 按 statType 取 projectCateName/tenderMethodName/provinceName/cityName）
 * 路径：POST /rpt/bid/statBid（契约 #31）
 * 对照旧 store/stat:68-72、bid/Index.vue:418-448；响应 res.data 数组 `{..., num}`
 * @backend-debt(BD-603) 纯读聚合误用 POST + Map<String,String>
 */
export function bidStatApi(params: BidStatParams): Promise<BidStatItem[]> {
  return http.post<BidStatItem[]>('/rpt/bid/statBid', params)
}

/**
 * 投标项目统计导出
 * 路径：GET /rpt/bid/export（契约 #46）
 * 对照旧 bid/Index.vue:497-512（旧导出前 formatTime 且写回污染 param，g3·bid-3，
 * 新实现不得污染查询态；参数键集按旧 paramData 键序）
 * @backend-debt(BD-600) BidRptController.java:182-189 流写完再返 Result.success()（LI-170 / BD-043）
 */
export function exportBidStatApi(
  params: BidStatParams,
  filename = '投标项目统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/bid/export', params, filename)
}

/* ==================== 接口函数：中标项目统计（/stat/bidresult） ==================== */

/**
 * 中标项目明细分页
 * 路径：POST /rpt/bidResult/page（契约 #32）
 * 对照旧 store/stat:100-104、bidResult/Index.vue:402-421；响应特殊：
 * res.data.pageInfo 为分页对象 + res.data.sumBidPrice 中标金额合计
 * @backend-debt(BD-601) BidResultRptController.java:73-75 异构外包 { pageInfo, sumBidPrice }
 * @security-debt(SEC-601) BidResultRptController.page/statBidResult/statTrend 缺失 @RequiresPermissions
 */
export function pageBidResultApi(params: BidResultStatParams): Promise<BidResultPageResult> {
  return http.post<BidResultPageResult>('/rpt/bidResult/page', params)
}

/** 中标明细行（pageBidResult 响应 pageInfo.list 元素） */
export type BidResultPageItem = BidResultStatItem

/**
 * 中标项目走势
 * 路径：POST /rpt/bidResult/statTrend（契约 #33）
 * 对照旧 store/stat:107-111、bidResult/Index.vue:434-461；labels 取 xAxis || '未知'；
 * 响应 res.data 数组 `{xAxis, yAxisNum, yAxisBidPrice}`
 * @backend-debt(BD-603) 空趋势返无参 Result.success()（BD-001 序列化为 ""）
 */
export function bidResultStatTrendApi(params: BidResultStatParams): Promise<BidResultTrendItem[]> {
  return http.post<BidResultTrendItem[]>('/rpt/bidResult/statTrend', params)
}

/**
 * 开标人员统计/占比（同一响应喂统计表与饼图）
 * 路径：POST /rpt/bidResult/statBidResult（契约 #34）
 * 对照旧 store/stat:114-118、bidResult/Index.vue:420-427；
 * 响应 res.data 数组 `{bidOpenManName, num, bidPrice}`
 * @backend-debt(BD-603) 纯读聚合误用 POST + Map<String,String>
 */
export function bidResultStatApi(params: BidResultStatParams): Promise<BidResultStatSummaryItem[]> {
  return http.post<BidResultStatSummaryItem[]>('/rpt/bidResult/statBidResult', params)
}

/**
 * 中标项目统计导出
 * 路径：GET /rpt/bidResult/export（契约 #47）
 * 对照旧 bidResult/Index.vue:491-499（旧未格式化日期，Date.toString 形态，g3·bidResult-2）
 * @backend-debt(BD-600) 流写完再返 Result.success()（LI-170 / BD-043）
 */
export function exportBidResultApi(
  params: BidResultStatParams,
  filename = '中标项目统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/bidResult/export', params, filename)
}

/* ==================== 接口函数：保证金支付统计（/stat/depositpay） ==================== */

/**
 * 保证金支付明细分页
 * 路径：POST /rpt/depositPay/page（契约 #35）
 * 对照旧 store/stat:122-126、depositPay/Index.vue:317-336；param 含固定 statType:1
 * @backend-debt(BD-603) 纯读明细分页误用 POST + Map<String,String>
 * @security-debt(SEC-601) DepositPayRptController.page/statDepositPay/statTrend 缺失 @RequiresPermissions
 */
export function pageDepositPayApi(
  params: DepositStatParams
): Promise<PageResult<DepositPayStatItem>> {
  return http.post<PageResult<DepositPayStatItem>>('/rpt/depositPay/page', params)
}

/**
 * 保证金支付走势（四维度切换：次数/金额/转款/项目金额）
 * 路径：POST /rpt/depositPay/statTrend（契约 #36）
 * 对照旧 store/stat:129-133、depositPay/Index.vue:338-374；labels 取 xAxis（无未知兜底）
 * @backend-debt(BD-603) 空趋势返无参 Result.success()（BD-001 序列化为 ""）
 */
export function depositPayStatTrendApi(params: DepositStatParams): Promise<DepositPayTrendItem[]> {
  return http.post<DepositPayTrendItem[]>('/rpt/depositPay/statTrend', params)
}

/**
 * 保证金类型占比（pieType 切换 times/deposit/transferAmount/bidAmount）
 * 路径：POST /rpt/depositPay/statDepositPay（契约 #37）
 * 对照旧 store/stat:136-140、depositPay/Index.vue:375-407
 * @backend-debt(BD-603) 纯读聚合误用 POST + Map<String,String>
 */
export function depositPayStatApi(params: DepositStatParams): Promise<DepositPayStatSummaryItem[]> {
  return http.post<DepositPayStatSummaryItem[]>('/rpt/depositPay/statDepositPay', params)
}

/**
 * 保证金支付统计导出
 * 路径：GET /rpt/depositPay/export（契约 #48）
 * 对照旧 depositPay/Index.vue:436-445（旧未格式化日期）
 * @backend-debt(BD-600) 流写完再返 Result.success()（LI-170 / BD-043）
 */
export function exportDepositPayApi(
  params: DepositStatParams,
  filename = '保证金支付统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/depositPay/export', params, filename)
}

/* ==================== 接口函数：保证金返还统计（/stat/depositback） ==================== */

/**
 * 保证金返还明细分页
 * 路径：POST /rpt/depositBack/page（契约 #38）
 * 对照旧 store/stat:145-149、depositBack/Index.vue:315-335
 * @backend-debt(BD-603) 纯读明细分页误用 POST + Map<String,String>
 * @security-debt(SEC-601) DepositBackRptController.page/statDepositBack/statTrend 缺失 @RequiresPermissions
 */
export function pageDepositBackApi(
  params: DepositStatParams
): Promise<PageResult<DepositBackStatItem>> {
  return http.post<PageResult<DepositBackStatItem>>('/rpt/depositBack/page', params)
}

/**
 * 保证金返还走势（两维度：次数/返还金额；labels 取 xAxis || '未知'）
 * 路径：POST /rpt/depositBack/statTrend（契约 #39）
 * 对照旧 store/stat:152-156、depositBack/Index.vue:336-364
 * @backend-debt(BD-603) 空趋势返无参 Result.success()（BD-001 序列化为 ""）
 */
export function depositBackStatTrendApi(
  params: DepositStatParams
): Promise<DepositBackTrendItem[]> {
  return http.post<DepositBackTrendItem[]>('/rpt/depositBack/statTrend', params)
}

/**
 * 保证金类型占比（times/backAmount 两维度）
 * 路径：POST /rpt/depositBack/statDepositBack（契约 #40）
 * 对照旧 store/stat:159-163、depositBack/Index.vue:365-392
 * @backend-debt(BD-603) 纯读聚合误用 POST + Map<String,String>
 */
export function depositBackStatApi(
  params: DepositStatParams
): Promise<DepositBackStatSummaryItem[]> {
  return http.post<DepositBackStatSummaryItem[]>('/rpt/depositBack/statDepositBack', params)
}

/**
 * 保证金返还统计导出
 * 路径：GET /rpt/depositBack/export（契约 #49）
 * 对照旧 depositBack/Index.vue:421-430（旧未格式化日期）
 * @backend-debt(BD-600) 流写完再返 Result.success()（LI-170 / BD-043）
 */
export function exportDepositBackApi(
  params: DepositStatParams,
  filename = '保证金返还统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/depositBack/export', params, filename)
}

/* ==================== 接口函数：工程款支付统计（/stat/bidpay） ==================== */

/**
 * 工程款支付明细分页（本页无图表接口、无 statType）
 * 路径：POST /rpt/bidPay/page（契约 #41）
 * 对照旧 store/stat:196-200、bidPay/Index.vue:249-265
 * @backend-debt(BD-604) 纯读明细分页误用 POST + Map<String,String>
 * @security-debt(SEC-601) BidPayRptController.page 缺失 @RequiresPermissions
 */
export function pageBidPayApi(params: BidPayStatParams): Promise<PageResult<BidPayStatItem>> {
  return http.post<PageResult<BidPayStatItem>>('/rpt/bidPay/page', params)
}

/**
 * 工程款支付统计导出
 * 路径：GET /rpt/bidPay/export（契约 #50）
 * 对照旧 bidPay/Index.vue:288-297（旧未格式化日期）
 * @backend-debt(BD-600) 流写完再返 Result.success()（LI-170 / BD-043）
 */
export function exportBidPayApi(
  params: BidPayStatParams,
  filename = '工程款支付统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/bidPay/export', params, filename)
}

/*
 * 不承接（死映射，LI-118③ 口径）：listBusiDepartStaff →
 * GET /staff/base/listBusiDepartStaff（store/stat:165-169）：唯一调用点被注释
 * （bidResult/Index.vue:348-350,363）；bidPay 页死映射 getDictValByKeyCode 亦不承接。
 */
