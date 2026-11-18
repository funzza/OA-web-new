/**
 * 行政后勤与快递收发管理模块接口（任务卡 T-0026，T-0065 拆出 types.ts）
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
import type {
  AdminVegetablesItem,
  AdminVegetablesPageParams,
  AdminVegetablesPayload,
  MyParcelItem,
  ParcelAdminSignPayload,
  ParcelClientPostPayload,
  ParcelClientSignPayload,
  ParcelEnteringPayload,
  ParcelExpressItem,
  ParcelPageParams,
  ParcelReceiveItem,
  ParcelVerifyPayload,
  VegetablesPageResult
} from './types'

/** 精确 DTO 契约统一定位于 ./types，此处重导出保持既有导入路径兼容 */
export * from './types'

/* ------------------------------------------------------------------ */
/* 一、食堂菜系管理（/administrator/vegeTables）                        */
/* ------------------------------------------------------------------ */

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
/* 二、我的快递（/administrator/myParcel）                              */
/* ------------------------------------------------------------------ */

/**
 * 我的快递历史列表
 * 路径：POST /express/transceiver/myParcel/history
 * 对照旧 MyParcel.vue:258（旧版 param.flag 由页签决定：0 待收包裹 / 1 历史记录）
 * 注意：该路径在后端不存在（LI-105 已登记），行契约按 MyParcelItem 做新旧双字段兼容兜底
 */
export function fetchMyParcelHistoryApi(
  params?: ParcelPageParams
): Promise<PageResult<MyParcelItem>> {
  return http.post<PageResult<MyParcelItem>>('/express/transceiver/myParcel/history', params)
}

/* ------------------------------------------------------------------ */
/* 三、行政收件管理（/administrator/Receive）                           */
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
/* 四、行政寄件管理（/administrator/Express）                           */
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
/* 五、删除（收件与寄件共用，后端 ExpressTransceiverController.java:262-263） */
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
/* 六、个人收件（/administrator/MyReceive）                             */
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
/* 七、个人寄件（/administrator/MYExpress）                             */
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
