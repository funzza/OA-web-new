/**
 * 流程费用域接口（任务卡 T-0036）：流程回退/超时、建造师证照费用、履约出场费用统计
 *
 * 对照旧前端 store/modules/stat/index.js:227-236（pageProcBack / pageProcOvertime）
 * 与三页页面直调 httpCall 的接口（constructorLicenceCost 两接口、
 * performanceOfContract 三接口，本卡收敛进 src/api/，D18 零直调 axios）。
 *
 * 契约逐条对应 docs/checklists/stat.md 第六节 #51-#61。流程统计走 GET query：
 * `isH: null` 时键不出现（axios 跳过 null，对齐旧 axios 0.17.1 行为），空串键保留。
 * 导出统一改 Blob 鉴权下载（LI-118②），URL 严禁出现明文 token。
 */

import { downloadAndSaveBlob, http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type { StatDateRangeFields, StatPageFields } from './types'

/* ==================== 类型：流程回退/超时统计 ==================== */

/**
 * 流程回退/超时统计查询参数（旧①② paramData，核对表 5.2.2 / 契约 #51-#52）
 * 走 GET query：`isH: null` 时键不出现（axios 跳过 null），空串键保留 `key=`；
 * `importance` 为无控件冗余参数，原样提交；beginDate/endDate 为 yyyy-MM-dd 字符串
 */
export interface ProcStatParams extends StatPageFields {
  importance?: string
  beginDate?: string
  endDate?: string
  wfCateId?: string | number
  wfId?: string | number
  /** 创建日期：''全部/1今天/2本周/3本月/4本季度/5本年/6指定范围 */
  createTimeType?: string | number
  /** 归档态：null 全部 / 0 未归档 / 1 已归档 */
  isH?: number | null
  wfTitle?: string
}

/**
 * 流程导出参数（契约 #55）：旧拼接固定键序 `fromFlag&beginDate&endDate&wfCateId&
 * wfId&createTimeType&isH&wfTitle`，不含 importance/pageNo/pageSize
 */
export interface ProcStatExportParams {
  beginDate?: string
  endDate?: string
  wfCateId?: string | number
  wfId?: string | number
  createTimeType?: string | number
  isH?: number | null
  wfTitle?: string
}

/** 流程统计明细行（wfName 列旧模板误渲染 wfTitle，见 g4·G-01；baseUrl 用于行点击跳转） */
export interface ProcStatItem {
  wfCateName?: string
  wfName?: string
  wfTitle?: string
  baseUrl?: string
  wfInstId?: string | number
  procInstId?: string | number
  tacheCode?: string
  taskId?: string | number
  isH?: number | string
  userId?: string | number
  createMan?: string
  createTime?: string
  actName?: string
  userName?: string
  processStateName?: string
  /** 回退标记（为真时流程名称标红 + title「此流程有回退记录」） */
  backFlag?: boolean | number | string
}

/* ==================== 类型：建造师证照费用统计 ==================== */

/**
 * 建造师证照费用统计查询参数（旧③ paramData，核对表 5.4.2 / 契约 #56-#57）
 * `entId:'1'`、`wfCode:'constructorLicenceCost'` 为固定字符串，原样提交
 */
export interface ConstructorLicenceCostParams extends StatDateRangeFields, StatPageFields {
  /** 固定字符串 '1' */
  entId?: string
  cateName?: string
  ownerName?: string
  orgName?: string
  /** 计费周期：''/'0'月/'1'年/'2'三年/'3'五年 */
  payMode?: string | number
  /** 是否为公司标准：''/'0'是/'1'否（0=是，语义反转注意 g4·G-08） */
  isCompany?: string | number
  /** 是否增项：''/'0'是/'1'否 */
  addItems?: string | number
  /** 是否已过计费时效：''/'0'是/'1'否 */
  payOut?: string | number
  /** 固定值 'constructorLicenceCost' */
  wfCode?: string
}

/** 证照费用汇总（countCost 响应：顶部 4 个统计位） */
export interface ConstructorCostSummary {
  numPeople?: number | string
  numLicence?: number | string
  numCate?: number | string
  numCost?: number | string
}

/** 证照费用明细行（payMode/isCompany/addItems 列严格等于数字比较，g4·G-09） */
export interface ConstructorLicenceCostItem {
  upCateName?: string
  cateName?: string
  ownerName?: string
  idCard?: string
  constructorOrg?: string
  catePrice?: number | string
  payMode?: number | string
  isCompany?: number | string
  companyStandard?: number | string
  addItems?: number | string
  addItemsStandard?: number | string
  amount?: number | string
  realAmount?: number | string
  payRemark?: string
  dateStart?: string
  dateEnd?: string
  applyManName?: string
  finishTime?: string
}

/* ==================== 类型：履约出场费用统计 ==================== */

/**
 * 履约出场费用统计查询参数（旧④ paramData，核对表 5.5.2 / 契约 #59-#61）
 * `cause` 为动态键：未选过事由则整个键不存在（g4·G-11）；无 entId/wfCode
 */
export interface PerformanceOfContractParams extends StatDateRangeFields, StatPageFields {
  applyManName?: string
  orgName?: string
  projectName?: string
  /** 事由：''/'0'约谈法定代表人/'1'配合项目部履约检查/'2'项目开销户及办理分公司 */
  cause?: string
}

/** 履约出场主表行 */
export interface PerformanceOfContractItem {
  applyManName?: string
  orgName?: string
  createTime?: string
  projectName?: string
  causeName?: string
  users?: string
  totalCost?: number | string
  wfInstId?: string | number
}

/** 履约出场费用明细弹窗行（detailPageInfo 响应，res.data 直接为数组） */
export interface PerformanceDetailItem {
  name?: string
  standard?: number | string
  airFee?: number | string
  trainFee?: number | string
  taxiFee?: number | string
  hotelFee?: number | string
  mealFee?: number | string
  oilFee?: number | string
  otherFee?: number | string
  subtotal?: number | string
  remark?: string
}

/** 履约出场附件行（getAttaches 响应，res.data 直接为数组） */
export interface PerformanceAttachItem {
  fileId?: string | number
  fileName?: string
}

/* ==================== 接口函数：流程回退/超时统计 ==================== */

/**
 * 流程回退统计分页（孪生页 rollback）
 * 路径：GET /rpt/proc/pageProcBack，query = param 全字段（契约 #51）
 * 对照旧 store/stat:227-231、processRollback/Index.vue:391,453
 * @backend-debt(BD-605) ProcRptController.java:51-53 仅 params.entId 为空时补会话租户（禁止前端透传 entId）
 * @security-debt(SEC-600) ProcRptController.pageProcBack 缺失 @RequiresPermissions 且存在 entId 租户覆盖风险
 */
export function pageProcBackApi(params: ProcStatParams): Promise<PageResult<ProcStatItem>> {
  return http.get<PageResult<ProcStatItem>>('/rpt/proc/pageProcBack', params)
}

/**
 * 流程超时统计分页（孪生页 timeout，与 pageProcBack 仅端点不同）
 * 路径：GET /rpt/proc/pageProcOvertime（契约 #52）
 * 对照旧 store/stat:232-236、processTimeout/Index.vue:392,454
 * @backend-debt(BD-605) ProcRptController.java:92-94 仅 params.entId 为空时补会话租户
 * @security-debt(SEC-600) ProcRptController.pageProcOvertime 缺失 @RequiresPermissions 且存在 entId 租户覆盖风险
 */
export function pageProcOvertimeApi(params: ProcStatParams): Promise<PageResult<ProcStatItem>> {
  return http.get<PageResult<ProcStatItem>>('/rpt/proc/pageProcOvertime', params)
}

/**
 * 流程回退/超时导出（rollback/timeout 共用端点，仅 fromFlag 5/6 区分）
 * 路径：GET /process/inst/exportProc（契约 #55）
 * 对照旧 processRollback/Index.vue:412-442、processTimeout/Index.vue:419；
 * 旧拼接固定键序 fromFlag&beginDate&endDate&wfCateId&wfId&createTimeType&isH&wfTitle&token，
 * 不含 importance/pageNo/pageSize——本函数以 fromFlag 首键构造参数对象保持键序一致
 * @backend-debt(BD-605) 统计导出耦合至流程引擎端点且通过 fromFlag=5/6 旁路行级过滤（关联 BD-043）
 */
export function exportProcStatApi(
  fromFlag: '5' | '6',
  params: ProcStatExportParams,
  filename?: string
): Promise<{ filename: string }> {
  const fallbackFilename =
    filename ?? (fromFlag === '5' ? '流程回退统计.xlsx' : '流程超时统计.xlsx')
  return downloadAndSaveBlob('/process/inst/exportProc', { fromFlag, ...params }, fallbackFilename)
}

/* ==================== 接口函数：建造师证照费用统计（/stat/ConstructorLicenceCost） ==================== */

/**
 * 证照费用汇总（人数/证照数/种类/累计费用四统计位）
 * 路径：POST /rpt/constructorLicenceCost/countCost（契约 #56）
 * 对照旧 constructorLicenceCost/index.vue:350-356；与 pageCost 并发同参双发
 * @backend-debt(BD-606) 依赖客户端硬编码 entId='1' 与反转布尔编码 0=是/1=否（BD-012）
 * @security-debt(SEC-601) ConstructorLicenceCostRptController 全 3 端点缺失 @RequiresPermissions
 */
export function constructorLicenceCostCountApi(
  params: ConstructorLicenceCostParams
): Promise<ConstructorCostSummary> {
  return http.post<ConstructorCostSummary>('/rpt/constructorLicenceCost/countCost', params)
}

/**
 * 证照费用明细分页
 * 路径：POST /rpt/constructorLicenceCost/pageCost（契约 #57）
 * 对照旧 constructorLicenceCost/index.vue:358-374
 * @backend-debt(BD-606) 纯读明细误用 POST + Map 且裸返公民身份证号 idCard
 * @security-debt(SEC-601) ConstructorLicenceCostRptController.pageCost 缺失 @RequiresPermissions
 */
export function constructorLicenceCostPageApi(
  params: ConstructorLicenceCostParams
): Promise<PageResult<ConstructorLicenceCostItem>> {
  return http.post<PageResult<ConstructorLicenceCostItem>>(
    '/rpt/constructorLicenceCost/pageCost',
    params
  )
}

/**
 * 证照费用明细导出
 * 路径：GET /rpt/constructorLicenceCost/downCost（契约 #58）
 * 对照旧 constructorLicenceCost/index.vue:385-392（旧 ?token= 在 query 首位）；
 * 参数为 param 的 URLSearchParams 串（本页日期控件旧未注册恒空串，g4·G-03）
 * @backend-debt(BD-600) 证照费用导出零鉴权且裸导出明文身份证号 idCard（关联 BD-043）
 * @security-debt(SEC-601) ConstructorLicenceCostRptController.downCost 缺失 @RequiresPermissions
 */
export function exportConstructorLicenceCostApi(
  params: ConstructorLicenceCostParams,
  filename = '建造师证照费用统计.xlsx'
): Promise<{ filename: string }> {
  return downloadAndSaveBlob('/rpt/constructorLicenceCost/downCost', params, filename)
}

/* ==================== 接口函数：履约出场费用统计（/stat/PerformanceOfContract） ==================== */

/**
 * 履约出场费用主分页
 * 路径：POST /rpt/performanceOfContract/pageInfo（契约 #59）
 * 对照旧 PerformanceOfContract/Index.vue:277-284；cause 为动态键，未选过则整个键不存在
 * @backend-debt(BD-606) 纯读分页误用 POST + Map<String,String>
 * @security-debt(SEC-601) PerformanceOfContractRptController 全 3 端点缺失 @RequiresPermissions
 */
export function performanceOfContractPageApi(
  params: PerformanceOfContractParams
): Promise<PageResult<PerformanceOfContractItem>> {
  return http.post<PageResult<PerformanceOfContractItem>>(
    '/rpt/performanceOfContract/pageInfo',
    params
  )
}

/**
 * 履约出场费用明细弹窗
 * 路径：POST /rpt/performanceOfContract/detailPageInfo，body 仅 `{wfInstId}` 一键（契约 #60）
 * 对照旧 PerformanceOfContract/Index.vue:305-317；响应 res.data 直接为数组
 * @backend-debt(BD-606) 挂名 detailPageInfo 实返裸数组而非 PageInfo，且按 wfInstId 未验租户归属
 * @security-debt(SEC-601) PerformanceOfContractRptController.detailPageInfo 缺失 @RequiresPermissions
 */
export function performanceOfContractDetailApi(params: {
  wfInstId: number | string
}): Promise<PerformanceDetailItem[]> {
  return http.post<PerformanceDetailItem[]>('/rpt/performanceOfContract/detailPageInfo', params)
}

/**
 * 履约出场附件列表
 * 路径：GET /rpt/performanceOfContract/getAttaches，query `{wfInstId}`（契约 #61）
 * 对照旧 PerformanceOfContract/Index.vue:319-326；响应 res.data 直接为数组；
 * 预览/下载复用 @/core 既有文件能力（旧 util.previewFile/downLoadFile）
 * @backend-debt(BD-606) 按 wfInstId 读取附件列表未校验租户及流程参与归属
 * @security-debt(SEC-601) PerformanceOfContractRptController.getAttaches 缺失 @RequiresPermissions
 */
export function performanceOfContractAttachesApi(params: {
  wfInstId: number | string
}): Promise<PerformanceAttachItem[]> {
  return http.get<PerformanceAttachItem[]>('/rpt/performanceOfContract/getAttaches', params)
}
