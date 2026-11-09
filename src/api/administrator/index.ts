/**
 * 行政后勤与快递收发管理模块接口（任务卡 T-0026）
 * 覆盖路由：/administrator、/administrator/vegeTables、/administrator/myParcel、
 * /administrator/Receive、/administrator/Express、/administrator/MyReceive、/administrator/MYExpress
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/administrator/index.js:10-73（7 条路由）
 * - src/views/adminitstrator/vegetableEdit.vue:270,277,287,300（食堂菜系）
 * - src/views/adminitstrator/MyParcel.vue:258（我的快递历史）
 * - src/views/adminitstrator/Receive.vue:499,517,599,621,652（行政收件）
 * - src/views/adminitstrator/Express.vue:464,481,563,609,633（行政寄件）
 * - src/views/adminitstrator/MyReceive.vue:331,346,376（个人收件）
 * - src/views/adminitstrator/MyExpress.vue:380,393,481,517（个人寄件）
 * 对照后端（均为只读对照，接口契约零改动）：
 * - AdminVegetablesController.java:29,46,53,71
 * - ExpressTransceiverController.java:71,96,126,148,179,212,229,245,262,277,292,309,327,376,423
 * - ParcelReceiveVo.java / ParcelExpressVo.java / DefParcelInfoDto.java
 * - DefReceiveDeliveryMapper.xml:66-118 / DefExpressDeliveryMapper.xml:59-116
 *
 * LI-101-④：快递导出由旧 window.open URL 直拼 token（Express.vue:480 / Receive.vue:516）
 * 改为 Blob 鉴权下载（downloadAndSaveBlob），后端导出路径与查询参数原样不变。
 */

import { http, downloadAndSaveBlob } from '@/core/http'
import type { PageResult } from '@/types/api'

/* ------------------------------------------------------------------ */
/* 一、食堂菜系管理（/administrator/vegeTables）                        */
/* ------------------------------------------------------------------ */

/**
 * 菜系行契约（POST /administrator/vegetables/info 的 pageInfo.list）
 * 字段对照后端 domain/AdminVegetables.java:12-35；
 * vegetablesDate 后端为 DATE 列，经 WebMvcConfigurer.java:102 序列化为 'yyyy-MM-dd HH:mm:ss' 字符串
 */
export interface AdminVegetablesItem {
  vegetablesId?: number | string
  entId?: number | string
  vegetablesName1?: string
  vegetablesName2?: string
  vegetablesName3?: string
  vegetablesDate?: string | number
  remark?: string
  deleteMark?: number | string
  createTime?: string
  [key: string]: unknown
}

/**
 * 菜系分页查询参数（对齐旧 vegetableEdit.vue:96-102 的 paramData）
 * 注意：vageTableName 为旧前端原始拼写（后端实际读取 vegetablesName，且
 * AdminVegetablesMapper.xml:24-26 的名称条件被注释），按「接口契约零改动」原样保留
 */
export interface AdminVegetablesPageParams {
  pageNo?: number
  pageSize?: number
  vageTableName?: string
  startTime?: string
  endTime?: string
  [key: string]: unknown
}

/** 菜系新增/修改请求体（对齐旧 vegetableEdit.vue:261-284 展平后的 dataInfo） */
export interface AdminVegetablesPayload {
  vegetablesId?: number | string | null
  vegetablesName1: string
  vegetablesName2: string
  vegetablesName3: string
  /** 旧版经 util.formatTimeStamp 转为毫秒时间戳，空值为 '' */
  vegetablesDate: number | string
  remark: string
  [key: string]: unknown
}

/** 菜系分页响应结构（后端 AdminVegetablesServiceImpl.java:36-38 的 Result.data） */
interface VegetablesPageResult {
  pageInfo: PageResult<AdminVegetablesItem>
}

/**
 * 分页查询菜系列表
 * 路径：POST /administrator/vegetables/info
 * 对照旧 vegetableEdit.vue:287 与后端 AdminVegetablesController.java:53-54
 */
export function fetchVegetablesPageApi(
  params?: AdminVegetablesPageParams
): Promise<PageResult<AdminVegetablesItem>> {
  return http
    .post<VegetablesPageResult>('/administrator/vegetables/info', params)
    .then((res) => res?.pageInfo ?? { list: [], total: 0, pageSize: 10, pages: 0 })
}

/** 新增菜系（POST /administrator/vegetables/save，后端 AdminVegetablesController.java:29-30） */
export function saveVegetablesApi(data: AdminVegetablesPayload): Promise<unknown> {
  return http.post('/administrator/vegetables/save', data)
}

/** 修改菜系（POST /administrator/vegetables/update，后端 AdminVegetablesController.java:46-47） */
export function updateVegetablesApi(data: AdminVegetablesPayload): Promise<unknown> {
  return http.post('/administrator/vegetables/update', data)
}

/** 删除菜系（GET /administrator/vegetables/deleteVegetables，后端 AdminVegetablesController.java:71-72 逻辑删除） */
export function deleteVegetablesApi(vegetablesId: number | string): Promise<unknown> {
  return http.get('/administrator/vegetables/deleteVegetables', { vegetablesId })
}

/* ------------------------------------------------------------------ */
/* 二、快递收发通用契约                                                  */
/* ------------------------------------------------------------------ */

/**
 * 收件行契约（ParcelReceiveVo.java:14-28）
 * department/owner/outMan 为后端关联查询出的名称字符串（DefReceiveDeliveryMapper.xml:21-28）
 */
export interface ParcelReceiveItem {
  parcelId?: number | string
  entId?: number | string
  department?: string
  owner?: string
  expressNumber?: string
  /** 0 文件 / 1 物品 */
  type?: number | string
  inMan?: string
  inDate?: string
  /** 0 未取件 / 1 已取件 */
  state?: number | string
  outMan?: string
  outDate?: string
  userId?: number | string
  payer?: string
  /** 0 寄付 / 1 到付 */
  payType?: number | string
  remark?: string
  [key: string]: unknown
}

/**
 * 寄件行契约（ParcelExpressVo.java:14-27）
 * department/sender/verifyMan 为后端关联查询出的名称字符串（DefExpressDeliveryMapper.xml:18-24）
 */
export interface ParcelExpressItem {
  parcelId?: number | string
  department?: string
  sender?: string
  expressNumber?: string
  /** 0 文件 / 1 物品 */
  type?: number | string
  sendTime?: string
  /** 0 未确认 / 1 已确认 */
  state?: number | string
  verifyMan?: string
  verifyDate?: string
  payer?: string
  /** 0 寄付 / 1 到付 */
  payType?: number | string
  remark?: string
  [key: string]: unknown
}

/**
 * 快递分页查询参数（对齐旧 Receive.vue:254-266 / Express.vue:227-239 / MyReceive.vue:176-187 /
 * MyExpress.vue:154-167 的 paramData）
 * ownerName / departmentName 为旧 paramData 中未被模板绑定的冗余键，按「接口契约零改动」原样保留
 */
export interface ParcelPageParams {
  pageNo?: number
  pageSize?: number
  expressNumber?: string
  /** 姓名/寄件人筛选（后端 owner） */
  owner?: string
  ownerName?: string
  /** 部门筛选（后端 department） */
  department?: string
  departmentName?: string
  /** 0 文件 / 1 物品 */
  type?: string | number
  /** 收件 0 未取件/1 已取件；寄件 0 未确认/1 已确认 */
  state?: string | number
  /** 备注关键词（仅个人寄件页使用） */
  remark?: string
  /** 我的快递页签标记：0 待收包裹 / 1 历史记录 */
  flag?: string | number
  /** 包裹关系：0 我的包裹 / 1 我代签收的 */
  inOrOut?: string | number
  inDateStart?: string
  inDateEnd?: string
  outDateStart?: string
  outDateEnd?: string
  [key: string]: unknown
}

/**
 * 行政收件录入 / 行政寄件录入请求体
 * 对照旧 Receive.vue:268-309 与 Express.vue:241-282 的 parcelDate；
 * owner/department 传选人弹窗返回的 userId/orgId（后端 DefParcelInfoDto.java:19-22 为 Long）
 */
export interface ParcelEnteringPayload {
  seqId?: number | string
  expressNumber: string
  owner: number | string
  ownerName?: string
  department: number | string
  departmentName?: string
  type: number | string
  payer?: string
  payType?: number | string
  remark?: string
  [key: string]: unknown
}

/** 行政代签收请求体（对齐旧 Receive.vue:641-646） */
export interface ParcelAdminSignPayload {
  seqId: number | string
  userId: number | string
  payer?: string
  payType?: number | string
  remark?: string
  [key: string]: unknown
}

/** 行政寄件核实请求体（对齐旧 Express.vue:601-604） */
export interface ParcelVerifyPayload {
  seqId: number | string
  payer?: string
  [key: string]: unknown
}

/** 个人签收请求体（对齐旧 MyReceive.vue:366-371） */
export interface ParcelClientSignPayload {
  seqId: number | string
  payer?: string
  payType?: number | string
  remark?: string
  [key: string]: unknown
}

/** 个人寄件发起请求体（对齐旧 MyExpress.vue:169-198 的 parcelDate） */
export interface ParcelClientPostPayload {
  seqId?: number | string
  expressNumber: string
  owner: number | string
  ownerName?: string
  department: number | string
  departmentName?: string
  type: number | string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 三、我的快递（/administrator/myParcel）                              */
/* ------------------------------------------------------------------ */

/**
 * 我的快递历史列表
 * 路径：POST /express/transceiver/myParcel/history
 * 对照旧 MyParcel.vue:258（旧版 param.flag 由页签决定：0 待收包裹 / 1 历史记录）
 */
export function fetchMyParcelHistoryApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelReceiveItem>> {
  return http.post<PageResult<ParcelReceiveItem>>('/express/transceiver/myParcel/history', params)
}

/* ------------------------------------------------------------------ */
/* 四、行政收件管理（/administrator/Receive）                           */
/* ------------------------------------------------------------------ */

/**
 * 分页查询行政收件列表
 * 路径：POST /express/transceiver/page/receive
 * 对照旧 Receive.vue:499 与后端 ExpressTransceiverController.java:245-246
 */
export function fetchReceivePageApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelReceiveItem>> {
  return http.post<PageResult<ParcelReceiveItem>>('/express/transceiver/page/receive', params)
}

/** 行政收件录入（POST /express/transceiver/admin/entering，后端 :71-72） */
export function adminEnterParcelApi(data: ParcelEnteringPayload): Promise<unknown> {
  return http.post('/express/transceiver/admin/entering', data)
}

/** 行政代签收（POST /express/transceiver/admin/sign，后端 :96-97） */
export function adminSignParcelApi(data: ParcelAdminSignPayload): Promise<unknown> {
  return http.post('/express/transceiver/admin/sign', data)
}

/**
 * 导出收件记录
 * 路径：GET /express/transceiver/receive/download
 * 对照旧 Receive.vue:516-518（旧为 window.open 直拼 token）；LI-101-④ 改 Blob 鉴权下载，
 * 查询参数与旧 util.obj2String(this.param) 等价（含 pageNo/pageSize 原样保留）
 */
export function downloadReceiveApi(
  params?: ParcelPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob(
    '/express/transceiver/receive/download',
    params,
    '快递收发记录-收件表.xls'
  )
}

/* ------------------------------------------------------------------ */
/* 五、行政寄件管理（/administrator/Express）                           */
/* ------------------------------------------------------------------ */

/**
 * 分页查询行政寄件列表
 * 路径：POST /express/transceiver/page/express
 * 对照旧 Express.vue:464 与后端 ExpressTransceiverController.java:229-230
 */
export function fetchExpressPageApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelExpressItem>> {
  return http.post<PageResult<ParcelExpressItem>>('/express/transceiver/page/express', params)
}

/** 行政寄件录入（POST /express/transceiver/admin/post，后端 :126-127） */
export function adminPostParcelApi(data: ParcelEnteringPayload): Promise<unknown> {
  return http.post('/express/transceiver/admin/post', data)
}

/** 行政寄件核实（POST /express/transceiver/admin/verify，后端 :148-149） */
export function adminVerifyParcelApi(data: ParcelVerifyPayload): Promise<unknown> {
  return http.post('/express/transceiver/admin/verify', data)
}

/**
 * 导出寄件记录
 * 路径：GET /express/transceiver/express/download
 * 对照旧 Express.vue:480-482；LI-101-④ 改 Blob 鉴权下载，查询参数原样不变
 */
export function downloadExpressApi(
  params?: ParcelPageParams
): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob(
    '/express/transceiver/express/download',
    params,
    '快递收发记录-寄件表.xls'
  )
}

/* ------------------------------------------------------------------ */
/* 六、删除（收件与寄件共用，后端 ExpressTransceiverController.java:262-263） */
/* ------------------------------------------------------------------ */

/**
 * 删除快递记录（软删 delete_mark=1）
 * 路径：GET /express/transceiver/remove，参数 { parcelId }
 * 对照旧 Receive.vue:621 / Express.vue:633 / MyExpress.vue:517
 */
export function removeParcelApi(parcelId: number | string): Promise<unknown> {
  return http.get('/express/transceiver/remove', { parcelId })
}

/* ------------------------------------------------------------------ */
/* 七、个人收件（/administrator/MyReceive）                             */
/* ------------------------------------------------------------------ */

/** 待领取收件列表（POST /express/transceiver/unTake，后端 :277-278） */
export function fetchUnTakeParcelApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelReceiveItem>> {
  return http.post<PageResult<ParcelReceiveItem>>('/express/transceiver/unTake', params)
}

/** 已领取历史列表（POST /express/transceiver/history/received，后端 :309-310） */
export function fetchReceivedHistoryApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelReceiveItem>> {
  return http.post<PageResult<ParcelReceiveItem>>('/express/transceiver/history/received', params)
}

/**
 * 本人签收确认
 * 路径：POST /express/transceiver/client/sign
 * 对照旧 MyReceive.vue:376（旧为相对地址 'express/transceiver/client/sign'，
 * 经 axios baseURL 拼接后等价，新实现统一为绝对路径）
 */
export function clientSignParcelApi(data: ParcelClientSignPayload): Promise<unknown> {
  return http.post('/express/transceiver/client/sign', data)
}

/* ------------------------------------------------------------------ */
/* 八、个人寄件（/administrator/MYExpress）                             */
/* ------------------------------------------------------------------ */

/** 待确认寄件列表（POST /express/transceiver/unConfirmed，后端 :292-293） */
export function fetchUnConfirmedParcelApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelExpressItem>> {
  return http.post<PageResult<ParcelExpressItem>>('/express/transceiver/unConfirmed', params)
}

/** 已寄出历史列表（POST /express/transceiver/history/expressed，后端 :327-328） */
export function fetchExpressedHistoryApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelExpressItem>> {
  return http.post<PageResult<ParcelExpressItem>>('/express/transceiver/history/expressed', params)
}

/**
 * 发起寄件
 * 路径：POST /express/transceiver/client/post
 * 对照旧 MyExpress.vue:481 与后端 ExpressTransceiverController.java:212-213
 */
export function clientPostParcelApi(data: ParcelClientPostPayload): Promise<unknown> {
  return http.post('/express/transceiver/client/post', data)
}
