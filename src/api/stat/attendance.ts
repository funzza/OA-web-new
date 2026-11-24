/**
 * 考勤外出域接口（任务卡 T-0036）：考勤异常、休假、加班、外出、出差统计
 *
 * 对照旧前端 store/modules/stat/index.js:40-58（attenAllege）、77-95（holiday）、
 * 188-200（trip / bidPay）、203-224（overtime / busiOut）。
 *
 * 契约逐条对应 docs/checklists/stat.md 第六节 #12-#14、#15-#17、#18-#19、
 * #20-#21、#22 与导出 #23-#28。方法与旧 store 一致：考勤/休假/出差走 POST JSON
 * body，加班/外出走 GET query string；导出统一改 Blob 鉴权下载（LI-118②）。
 */

import { downloadAndSaveBlob, http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type { StatDateRangeFields, StatPageFields, StatTrendBase } from './types'

/* ==================== 类型：考勤异常统计 ==================== */

/** 考勤异常统计查询参数（旧 paramData，核对表 3.2 / 契约 #12-#14） */
export interface AttenAllegeStatParams extends StatDateRangeFields, StatPageFields {
  applyManName?: string
  orgName?: string
  reason?: string
}

/** 考勤异常明细行（后端 `StmAttenAllegeExtend extends StmAttenAllege` 逐字段核对） */
export interface AttenAllegeStatItem {
  wfInstId?: number | string
  entId?: number | string
  /** 考勤异常日期（后端 Date） */
  clockDate?: string
  /** 未打卡时间 */
  clockTime?: string
  /** 异常原因 */
  clockReason?: string
  applyMan?: number | string
  applyDate?: string
  createTime?: string
  finishState?: number | string
  finishTime?: string
  /** 考勤类型（数字值） */
  clockType?: number | string
  applyManName?: string
  orgName?: string
  /** 考勤类型中文名（Extend 扩展） */
  clockTypeName?: string
}

/** 考勤异常走势行（`{xAxis, yAxis}`） */
export interface AttenAllegeTrendItem extends StatTrendBase {
  yAxis?: number | string
}

/** 考勤异常部门占比行（后端 `AttenAllegeData`；该接口 res.data 直接为数组） */
export interface AttenAllegeTimesItem {
  orgId?: number | string
  orgName?: string
  /** 异常次数 */
  times?: number | string
  days?: number | string
  years?: number | string
  months?: number | string
}

/* ==================== 类型：休假统计 ==================== */

/**
 * 休假统计查询参数（核对表 3.3 / 契约 #15-#17）
 * `statType: 1` 固定值随请求提交（g2·④）；`orgName` 为模板动态属性，
 * paramData 未声明（g2·⑤），类型上以可选字段表达"重置后键消失"语义
 */
export interface HolidayStatParams extends StatDateRangeFields, StatPageFields {
  applyManName?: string
  orgName?: string
  /** 固定值 1（复制残留，后端语义待定，原样提交） */
  statType?: number | string
}

/** 休假明细行（后端 `StmHolidayExtend extends StmHoliday`；startToEnd 由前端拼接） */
export interface HolidayStatItem {
  wfInstId?: number | string
  entId?: number | string
  /** 休假类型编码 */
  holidayType?: string
  /** 休假开始日期（后端 Date） */
  beginDate?: string
  /** 起始时刻 */
  beginHour?: string
  /** 休假结束日期（后端 Date） */
  endDate?: string
  /** 结束时刻 */
  endHour?: string
  /** 休假天数（后端 BigDecimal） */
  totalDays?: number | string
  /** 休假事由 */
  tripReason?: string
  applyMan?: number | string
  applyDate?: string
  createTime?: string
  finishState?: number | string
  finishTime?: string
  applyManName?: string
  orgName?: string
  /** 休假类型名称（Extend 扩展） */
  holidayTypeName?: string
}

/** 休假走势行（`{xAxis, yAxisTimes, yAxisTotalDays}`，双序列柱图） */
export interface HolidayTrendItem extends StatTrendBase {
  yAxisTimes?: number | string
  yAxisTotalDays?: number | string
}

/** 休假类别统计行（后端 `HolidayData`，喂「休假类别统计」表） */
export interface HolidayTypeStatItem {
  applyManName?: string
  orgName?: string
  holidayTypeName?: string
  /** 休假次数 */
  times?: number | string
  /** 休假天数 */
  totalDays?: number | string
  days?: number | string
  years?: number | string
  months?: number | string
}

/* ==================== 类型：加班统计 ==================== */

/** 加班统计查询参数（核对表 3.4 / 契约 #18-#19；isHoliday 为数字字面量选项） */
export interface OvertimeStatParams extends StatDateRangeFields, StatPageFields {
  applyManName?: string
  orgName?: string
  /** 是否节假日：'' / 1 / 0（''空串语义由后端解释，g2·⑳） */
  isHoliday?: string | number
}

/** 加班明细行（后端 `StmOvertimeExtend extends StmOvertime`；startToEnd 由前端拼接） */
export interface OvertimeStatItem {
  wfInstId?: number | string
  entId?: number | string
  /** 加班开始时间（后端 Date） */
  beginTime?: string
  /** 加班结束时间（后端 Date） */
  endTime?: string
  /** 加班时长（后端 BigDecimal） */
  workHours?: number | string
  /** 是否节假日：1 是 / 0 否 */
  isHoliday?: number | string
  /** 加班事由 */
  workReason?: string
  applyMan?: number | string
  applyDate?: string
  createTime?: string
  finishState?: number | string
  finishTime?: string
  applyManName?: string
  orgName?: string
  /** 是否法定假日中文名（Extend 扩展） */
  isHolidayName?: string
}

/** 加班统计行（后端 `OvertimeData`，pageStat 响应 list 元素） */
export interface OvertimeStatSummaryItem {
  applyManName?: string
  orgName?: string
  /** 加班次数 */
  times?: number | string
  /** 加班总时长 */
  totalHours?: number | string
}

/* ==================== 类型：外出统计 ==================== */

/** 外出统计查询参数（核对表 3.5 / 契约 #20-#21） */
export interface OutStatParams extends StatDateRangeFields, StatPageFields {
  applyManName?: string
  orgName?: string
}

/** 外出明细行（后端 `BusiOutDto extends StmOut` 逐字段核对） */
export interface OutStatItem {
  wfInstId?: number | string
  entId?: number | string
  /** 外出开始日期（后端 Date） */
  beginDate?: string
  /** 外出结束日期（后端 Date） */
  endDate?: string
  /** 外出时长（后端 BigDecimal） */
  totalHours?: number | string
  /** 外出原因 */
  outReason?: string
  applyMan?: number | string
  applyDate?: string
  createTime?: string
  finishState?: number | string
  finishTime?: string
  applyManName?: string
  orgName?: string
  /** 流程标题（Dto 扩展） */
  wfTitle?: string
}

/** 外出统计行（后端 `BusiOutData`；注意字段名与加班页不同：sumTotalHours） */
export interface OutStatSummaryItem {
  applyManName?: string
  orgName?: string
  /** 申请次数 */
  times?: number | string
  /** 累计小时 */
  sumTotalHours?: number | string
}

/* ==================== 类型：出差统计 ==================== */

/** 出差统计查询参数（核对表 3.6 / 契约 #22） */
export interface TripStatParams extends StatDateRangeFields, StatPageFields {
  applyManName?: string
}

/** 出差明细行（后端 `TripDto extends StmBusiTrip` 逐字段核对） */
export interface TripStatItem {
  wfInstId?: number | string
  entId?: number | string
  /** 目的地 */
  dest?: string
  /** 同行人员（字符串拼接，旧列表展示） */
  together?: string
  /** 交通工具编码 */
  vehicle?: string
  /** 出差开始日期（后端 Date） */
  beginDate?: string
  /** 出差结束日期（后端 Date） */
  endDate?: string
  /** 出差天数（后端 BigDecimal） */
  totalDays?: number | string
  /** 出差时长（后端 BigDecimal） */
  totalHours?: number | string
  /** 出差事由 */
  tripReason?: string
  applyMan?: number | string
  applyDate?: string
  createTime?: string
  finishState?: number | string
  finishTime?: string
  /** 是否新版本（数字值） */
  newVersion?: number | string
  applyManName?: string
  orgName?: string
  /** 交通工具名称（Dto 扩展） */
  vehicleName?: string
  /** 流程标题（Dto 扩展） */
  wfTitle?: string
}

/**
 * 出差分页响应（后端 `rs = {pageInfo, sumTotalDays}` 累计天数）
 * @backend-debt(BD-601) TripRptController.java:64-66 异构外包 { pageInfo, sumTotalDays }
 */
export interface TripPageResult extends Partial<PageResult<TripStatItem>> {
  pageInfo: PageResult<TripStatItem>
  /** 出差累计天数（表格上方工具栏「出差累计天数：N 天」） */
  sumTotalDays?: number | string
}

/* ==================== 接口函数：考勤异常统计（/stat/attenallege） ==================== */

/**
 * 考勤异常明细分页
 * 路径：POST /rpt/attenAllege/page（契约 #12）
 * 对照旧 store:40-44、attenAllege/Index.vue:299-302；空串字段原样上送
 * @backend-debt(BD-603) 纯读统计分页误用 POST + Map<String,String>
 * @security-debt(SEC-601) AttenAllegeRptController.page/statTimes/statTrend 缺失 @RequiresPermissions
 */
export function pageAttenAllegeApi(
  params: AttenAllegeStatParams
): Promise<PageResult<AttenAllegeStatItem>> {
  return http.post<PageResult<AttenAllegeStatItem>>('/rpt/attenAllege/page', params)
}

/**
 * 考勤异常走势
 * 路径：POST /rpt/attenAllege/statTrend（契约 #13）
 * 对照旧 store:54-58；响应 res.data 数组 `{xAxis, yAxis}`
 * @backend-debt(BD-603) 空趋势返无参 Result.success()（BD-001 序列化为 ""）
 */
export function attenAllegeStatTrendApi(
  params: AttenAllegeStatParams
): Promise<AttenAllegeTrendItem[]> {
  return http.post<AttenAllegeTrendItem[]>('/rpt/attenAllege/statTrend', params)
}

/**
 * 考勤异常部门占比
 * 路径：POST /rpt/attenAllege/statTimes（契约 #14）
 * 对照旧 store:47-51；注意与公章页不同：res.data 直接为数组 `{orgName, times}`
 * @backend-debt(BD-603) 占比返回裸 List 与公章页 PageInfo 结构分裂
 */
export function attenAllegeStatTimesApi(
  params: AttenAllegeStatParams
): Promise<AttenAllegeTimesItem[]> {
  return http.post<AttenAllegeTimesItem[]>('/rpt/attenAllege/statTimes', params)
}

/**
 * 考勤异常导出
 * 路径：GET /rpt/attenAllege/export（契约 #23）
 * 对照旧 attenAllege/Index.vue:346-355（旧遍历原始 this.param 拼 URL，g2·⑰）
 * @backend-debt(BD-600) 流式写出 Excel 后仍返 Result.success()（LI-170 / BD-043）
 */
export function exportAttenAllegeApi(
  params: AttenAllegeStatParams,
  filename = '考勤异常统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/attenAllege/export', params, filename)
}

/* ==================== 接口函数：休假统计（/stat/holiday） ==================== */

/**
 * 休假明细分页
 * 路径：POST /rpt/holiday/page（契约 #15）
 * 对照旧 store:77-81、holiday/Index.vue:310-313；param 含固定 statType:1（g2·④）
 * @backend-debt(BD-603) 纯读明细分页误用 POST + Map<String,String>
 * @security-debt(SEC-601) HolidayRptController.page/statHoliday/statTrend 缺失 @RequiresPermissions
 */
export function pageHolidayApi(params: HolidayStatParams): Promise<PageResult<HolidayStatItem>> {
  return http.post<PageResult<HolidayStatItem>>('/rpt/holiday/page', params)
}

/**
 * 休假走势（双序列：次数/天数）
 * 路径：POST /rpt/holiday/statTrend（契约 #16）
 * 对照旧 store:84-88；响应 res.data 数组 `{xAxis, yAxisTimes, yAxisTotalDays}`
 * @backend-debt(BD-603) 空趋势返无参 Result.success()（BD-001 序列化为 ""）
 */
export function holidayStatTrendApi(params: HolidayStatParams): Promise<HolidayTrendItem[]> {
  return http.post<HolidayTrendItem[]>('/rpt/holiday/statTrend', params)
}

/**
 * 休假类别统计（喂「休假类别统计」表）
 * 路径：POST /rpt/holiday/statHoliday（契约 #17）
 * 对照旧 store:91-95；响应 res.data 数组 `{holidayTypeName, times, totalDays}`
 * @backend-debt(BD-603) 纯读聚合误用 POST + Map<String,String>
 */
export function holidayStatApi(params: HolidayStatParams): Promise<HolidayTypeStatItem[]> {
  return http.post<HolidayTypeStatItem[]>('/rpt/holiday/statHoliday', params)
}

/**
 * 休假导出
 * 路径：GET /rpt/holiday/export（契约 #24）
 * 对照旧 holiday/Index.vue:360-370
 * @backend-debt(BD-600) 流式写出 Excel 后仍返 Result.success()（LI-170 / BD-043）
 */
export function exportHolidayApi(
  params: HolidayStatParams,
  filename = '休假统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/holiday/export', params, filename)
}

/* ==================== 接口函数：加班统计（/stat/overtime，GET query 族） ==================== */

/**
 * 加班明细分页（参数走 query string）
 * 路径：GET /rpt/overtime/pageDetail（契约 #18）
 * 对照旧 store:203-207、workOvertime/Index.vue:299-302；undefined 值字段不上送
 * @backend-debt(BD-604) 加班/外出读接口走 GET 与同类 POST 报表协议分裂
 * @security-debt(SEC-601) OvertimeRptController.pageDetail/pageStat 缺失 @RequiresPermissions
 */
export function pageOvertimeApi(params: OvertimeStatParams): Promise<PageResult<OvertimeStatItem>> {
  return http.get<PageResult<OvertimeStatItem>>('/rpt/overtime/pageDetail', params)
}

/**
 * 加班统计（statType 无关，后端一次返回全量）
 * 路径：GET /rpt/overtime/pageStat（契约 #19）
 * 对照旧 store:209-213、workOvertime/Index.vue:303-311；响应取 res.data.list
 * @backend-debt(BD-604) 汇总统计伪装 PageInfo 返回且字段 totalHours 与外出页 sumTotalHours 分裂
 */
export function overtimeStatApi(
  params: OvertimeStatParams
): Promise<PageResult<OvertimeStatSummaryItem>> {
  return http.get<PageResult<OvertimeStatSummaryItem>>('/rpt/overtime/pageStat', params)
}

/**
 * 加班明细导出（type==0 分支）
 * 路径：GET /rpt/overtime/exportDetail（契约 #25）
 * 对照旧 workOvertime/Index.vue:338-352
 * @backend-debt(BD-600) 流式写出 Excel 后仍返 Result.success()（LI-170 / BD-043）
 */
export function exportOvertimeDetailApi(
  params: OvertimeStatParams,
  filename = '加班统计明细.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/overtime/exportDetail', params, filename)
}

/**
 * 加班统计导出（type==1 分支；旧无独立权限码，g2·⑩）
 * 路径：GET /rpt/overtime/exportStat（契约 #26）
 * 对照旧 workOvertime/Index.vue:338-352
 * @backend-debt(BD-600) 流式写出 Excel 后仍返 Result.success()（LI-170 / BD-043）
 */
export function exportOvertimeStatApi(
  params: OvertimeStatParams,
  filename = '加班统计汇总.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/overtime/exportStat', params, filename)
}

/* ==================== 接口函数：外出统计（/stat/out，GET query 族） ==================== */

/**
 * 外出明细分页
 * 路径：GET /rpt/busiOut/page（契约 #20）
 * 对照旧 store:215-219、out/Index.vue:271-273
 * @backend-debt(BD-604) 读端点与同类 POST 报表协议分裂
 * @security-debt(SEC-601) BusiOutRptController.page 缺失 @RequiresPermissions
 */
export function pageOutApi(params: OutStatParams): Promise<PageResult<OutStatItem>> {
  return http.get<PageResult<OutStatItem>>('/rpt/busiOut/page', params)
}

/**
 * 外出统计（注意字段名 sumTotalHours 与加班页 totalHours 不同）
 * 路径：GET /rpt/busiOut/stat（契约 #21）
 * 对照旧 store:220-224、out/Index.vue:274-278；响应取 res.data.list
 * @backend-debt(BD-604) 汇总统计伪装 PageInfo 返回且字段 sumTotalHours 与加班页 totalHours 不一致
 */
export function outStatApi(params: OutStatParams): Promise<PageResult<OutStatSummaryItem>> {
  return http.get<PageResult<OutStatSummaryItem>>('/rpt/busiOut/stat', params)
}

/**
 * 外出导出
 * 路径：GET /rpt/busiOut/export（契约 #27）
 * 对照旧 out/Index.vue:302-312
 * @backend-debt(BD-600) 流式写出 Excel 后仍返 Result.success()（LI-170 / BD-043）
 */
export function exportOutApi(
  params: OutStatParams,
  filename = '外出统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/busiOut/export', params, filename)
}

/* ==================== 接口函数：出差统计（/stat/trip） ==================== */

/**
 * 出差明细分页
 * 路径：POST /rpt/trip/page（契约 #22）
 * 对照旧 store:188-192、trip/Index.vue:258-276；响应结构特殊：
 * res.data.pageInfo 为分页对象 + res.data.sumTotalDays 累计天数
 * @backend-debt(BD-601) TripRptController.java:64-66 异构外包 { pageInfo, sumTotalDays }
 * @security-debt(SEC-601) TripRptController.page 缺失 @RequiresPermissions
 */
export function pageTripApi(params: TripStatParams): Promise<TripPageResult> {
  return http.post<TripPageResult>('/rpt/trip/page', params)
}

/** 出差明细行（pageTrip 响应 pageInfo.list 元素） */
export type TripPageItem = TripStatItem

/**
 * 出差导出
 * 路径：GET /rpt/trip/export（契约 #28）
 * 对照旧 trip/Index.vue:299-309
 * @backend-debt(BD-600) 流式写出 Excel 后仍返 Result.success()（LI-170 / BD-043）
 */
export function exportTripApi(
  params: TripStatParams,
  filename = '出差统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/trip/export', params, filename)
}

/*
 * 不承接（死映射，LI-118③ 口径）：trip/Index.vue:236-239 误映射的
 * sealStatTimes / sealStatTrend / getDictValByKeyCode 均从未调用，新仓不定义。
 */
