/**
 * 行政后勤与快递收发管理模块接口（任务卡 T-0026，T-0065 拆出 types.ts，T-0078 强类型与债务锚点收口）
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
 * 对照后端（只读核对，接口契约零改动）：
 * - AdminVegetablesController.java:29-75、AdminVegetablesServiceImpl.java:31-39、AdminVegetablesMapper.xml:18-38
 * - ExpressTransceiverController.java:71-466
 * - DefReceiveDeliveryServiceImpl.java:47-101、DefExpressDeliveryServiceImpl.java:47-174
 * - DefReceiveDeliveryMapper.xml:66-123、DefExpressDeliveryMapper.xml:59-121
 *
 * LI-101-④：快递导出由旧 window.open URL 直拼 token 改为 Blob 鉴权下载（downloadAndSaveBlob）。
 */

import { http, downloadAndSaveBlob } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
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
 * 分页查询菜系列表（POST /administrator/vegetables/info）
 * 对照旧 vegetableEdit.vue:287 与后端 AdminVegetablesController.java:53-69、AdminVegetablesServiceImpl.java:31-39
 *
 * @backend-debt(BD-590) 响应多套一层 { pageInfo }，缺省 pageSize=1 且 AdminVegetablesMapper.xml:24-26 注释掉名称筛选（LI-105）
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.valueOf 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON
 * @security-debt(SEC-590) AdminVegetablesController 全部 4 端点 0 权限注解
 */
export function fetchVegetablesPageApi(
  params?: AdminVegetablesPageParams
): Promise<PageResult<AdminVegetablesItem>> {
  return http
    .post<VegetablesPageResult>('/administrator/vegetables/info', params)
    .then((res) => res?.pageInfo ?? { list: [], total: 0, pageSize: 10, pages: 0 })
}

/**
 * 新增菜系（POST /administrator/vegetables/save，后端 AdminVegetablesController.java:29-44）
 *
 * @backend-debt(BD-590) 直绑 AdminVegetables 实体且蔬菜日期按毫秒时间戳传参
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-011) 日期载荷采用毫秒时间戳与响应 yyyy-MM-dd HH:mm:ss 分裂
 * @security-debt(SEC-590) AdminVegetablesController.save 缺权限注解且直绑实体
 */
export function saveVegetablesApi(data: AdminVegetablesPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/administrator/vegetables/save', data)
}

/**
 * 修改菜系（POST /administrator/vegetables/update，后端 AdminVegetablesController.java:46-51）
 *
 * @backend-debt(BD-590) 直绑实体更新未校验原记录归属当前 ent_id
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 * @security-debt(SEC-590) AdminVegetablesController.update 缺权限注解且直绑实体
 */
export function updateVegetablesApi(data: AdminVegetablesPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/administrator/vegetables/update', data)
}

/**
 * 删除菜系（GET /administrator/vegetables/deleteVegetables，后端 AdminVegetablesController.java:71-75）
 *
 * @backend-debt(BD-590) delteVegetables 拼错且绕过 Mapper logicallyDelete 直接调 AbstractService.deleteById 物理硬删漏 ent_id
 * @backend-debt(BD-006) 删除写操作误用幂等 GET
 * @backend-debt(BD-012) 控制器方法名拼错为 delteVegetables
 * @security-debt(SEC-590) 缺权限注解且按 vegetablesId 无租户边界直接删库
 */
export function deleteVegetablesApi(vegetablesId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/administrator/vegetables/deleteVegetables', { vegetablesId })
}

/* ------------------------------------------------------------------ */
/* 二、我的快递（/administrator/myParcel）                              */
/* ------------------------------------------------------------------ */

/**
 * 我的快递历史列表（POST /express/transceiver/myParcel/history）
 * 对照旧 MyParcel.vue:258（后端 ExpressTransceiverController 无此映射，LI-105 已登记）
 *
 * @backend-debt(BD-591) 后端控制器缺失 /express/transceiver/myParcel/history 映射（404），前端按 MyParcelItem 双字段兼容兜底
 * @backend-debt(BD-006) 只读历史列表沿用 POST 查询语义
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
 * 分页查询行政收件列表（POST /express/transceiver/page/receive）
 * 对照旧 Receive.vue:499 与后端 ExpressTransceiverController.java:245-257
 *
 * @backend-debt(BD-592) 快递列表全误用 POST + Map 裸 parseInt 且零权限注解（Swagger 注释与寄件写反）
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.parseInt 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON
 * @security-debt(SEC-590) ExpressTransceiverController.pageReceive 0 权限注解
 */
export function fetchReceivePageApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelReceiveItem>> {
  return http.post<PageResult<ParcelReceiveItem>>('/express/transceiver/page/receive', params)
}

/**
 * 行政收件录入（POST /express/transceiver/admin/entering，后端 :71-82）
 *
 * @backend-debt(BD-593) 入参混传展示冗余字段 ownerName/departmentName，写成功返无参空串
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 */
export function adminEnterParcelApi(data: ParcelEnteringPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/express/transceiver/admin/entering', data)
}

/**
 * 行政代签收（POST /express/transceiver/admin/sign，后端 :96-119）
 *
 * @backend-debt(BD-593) 用 Map<String,String> 裸调 Long.parseLong 与 Integer.parseInt(payType) 且查人/查件漏验 ent_id（LI-079）
 * @backend-debt(BD-006) 万能 Map<String,String> 弱契约入参
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 */
export function adminSignParcelApi(data: ParcelAdminSignPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/express/transceiver/admin/sign', data)
}

/**
 * 导出收件记录（GET /express/transceiver/receive/download，后端 :423-466）
 * LI-101-④：已由旧 window.open 直拼 token 改为 Blob 鉴权下载
 *
 * @backend-debt(BD-592) 后端 EasyExcel 写出 .xlsx 字节流与 MIME 却在响应头拼接 .xls 后缀
 * @backend-debt(BD-044) 导出扩展名与内容格式双轨不一致
 * @security-debt(SEC-590) ExpressTransceiverController.receiveDownload 0 权限注解，任意员工可导出全公司收件明细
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
 * 分页查询行政寄件列表（POST /express/transceiver/page/express）
 * 对照旧 Express.vue:464 与后端 ExpressTransceiverController.java:229-242
 *
 * @backend-debt(BD-592) 纯只读列表误用 POST + Map 裸 parseInt 且零权限注解
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.parseInt 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON
 * @security-debt(SEC-590) ExpressTransceiverController.pageExpress 0 权限注解
 */
export function fetchExpressPageApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelExpressItem>> {
  return http.post<PageResult<ParcelExpressItem>>('/express/transceiver/page/express', params)
}

/**
 * 行政寄件录入（POST /express/transceiver/admin/post，后端 :126-136、DefExpressDeliveryServiceImpl.java:149-174）
 *
 * @backend-debt(BD-593) DefExpressDeliveryServiceImpl.adminPost 写双表缺少 @Transactional 保护
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 */
export function adminPostParcelApi(data: ParcelEnteringPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/express/transceiver/admin/post', data)
}

/**
 * 行政寄件核实（POST /express/transceiver/admin/verify，后端 :148-166、DefExpressDeliveryServiceImpl.java:78-97）
 *
 * @backend-debt(BD-593) DefExpressDeliveryServiceImpl.verify 缺 @Transactional 且不验 parcel 归属 ent_id
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @backend-debt(BD-007) 写接口成功返回空载荷
 */
export function adminVerifyParcelApi(data: ParcelVerifyPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/express/transceiver/admin/verify', data)
}

/**
 * 导出寄件记录（GET /express/transceiver/express/download，后端 :376-417）
 * LI-101-④：已由旧 window.open 直拼 token 改为 Blob 鉴权下载
 *
 * @backend-debt(BD-592) 后端 EasyExcel 写出 .xlsx 字节流与 MIME 却在响应头拼接 .xls 后缀
 * @backend-debt(BD-044) 导出扩展名与内容格式双轨不一致
 * @security-debt(SEC-590) ExpressTransceiverController.expressDownload 0 权限注解，任意员工可导出全公司寄件明细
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
/* 五、删除（收件与寄件共用，后端 ExpressTransceiverController.java:262-271） */
/* ------------------------------------------------------------------ */

/**
 * 删除快递记录（软删 delete_mark=1，GET /express/transceiver/remove，参数 { parcelId }）
 * 对照旧 Receive.vue:621 / Express.vue:633 / MyExpress.vue:517
 *
 * @backend-debt(BD-593) findById 未判空易 NPE 且未校验 parcel 归属 ent_id
 * @backend-debt(BD-006) 删除写操作误用幂等 GET
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 */
export function removeParcelApi(parcelId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/express/transceiver/remove', { parcelId })
}

/* ------------------------------------------------------------------ */
/* 六、个人收件（/administrator/MyReceive）                             */
/* ------------------------------------------------------------------ */

/**
 * 待领取收件列表（POST /express/transceiver/unTake，后端 :277-289）
 *
 * @backend-debt(BD-592) 只读分页误用 POST + Map 裸 parseInt 且 SQL 漏带 ent_id 条件
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.parseInt 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON
 * @security-debt(SEC-590) ExpressTransceiverController.unTake 0 权限注解
 */
export function fetchUnTakeParcelApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelReceiveItem>> {
  return http.post<PageResult<ParcelReceiveItem>>('/express/transceiver/unTake', params)
}

/**
 * 已领取历史列表（POST /express/transceiver/history/received，后端 :309-321）
 *
 * @backend-debt(BD-592) 只读分页误用 POST + Map 裸 parseInt 且 SQL 漏带 ent_id 条件
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.parseInt 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON
 * @security-debt(SEC-590) ExpressTransceiverController.historyReceived 0 权限注解
 */
export function fetchReceivedHistoryApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelReceiveItem>> {
  return http.post<PageResult<ParcelReceiveItem>>('/express/transceiver/history/received', params)
}

/**
 * 本人签收确认（POST /express/transceiver/client/sign，后端 :179-197）
 *
 * @backend-debt(BD-593) 未校验包裹 owner 归属，且 String.valueOf(null) 把空 payType/remark 变为字面量 "null" 致 parseInt 500
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @security-debt(SEC-590) 0 权限注解且不验本人归属，任意登录员工可凭 seqId 冒签他人包裹
 */
export function clientSignParcelApi(data: ParcelClientSignPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/express/transceiver/client/sign', data)
}

/* ------------------------------------------------------------------ */
/* 七、个人寄件（/administrator/MYExpress）                             */
/* ------------------------------------------------------------------ */

/**
 * 待确认寄件列表（POST /express/transceiver/unConfirmed，后端 :292-304）
 *
 * @backend-debt(BD-592) 只读分页误用 POST + Map 裸 parseInt 且 SQL 漏带 ent_id 条件
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.parseInt 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON
 * @security-debt(SEC-590) ExpressTransceiverController.unConfirmed 0 权限注解
 */
export function fetchUnConfirmedParcelApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelExpressItem>> {
  return http.post<PageResult<ParcelExpressItem>>('/express/transceiver/unConfirmed', params)
}

/**
 * 已寄出历史列表（POST /express/transceiver/history/expressed，后端 :326-338）
 *
 * @backend-debt(BD-592) 只读分页误用 POST + Map 裸 parseInt 且 SQL 漏带 ent_id 条件
 * @backend-debt(BD-005) Map<String,String> 裸调 Integer.parseInt 遇空串崩溃
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON
 * @security-debt(SEC-590) ExpressTransceiverController.historyExpressed 0 权限注解
 */
export function fetchExpressedHistoryApi(
  params?: ParcelPageParams
): Promise<PageResult<ParcelExpressItem>> {
  return http.post<PageResult<ParcelExpressItem>>('/express/transceiver/history/expressed', params)
}

/**
 * 发起寄件（POST /express/transceiver/client/post，后端 :212-224、DefExpressDeliveryServiceImpl.java:47-74）
 *
 * @backend-debt(BD-593) DefExpressDeliveryServiceImpl.post 写双表缺少 @Transactional 保护且返空串
 * @backend-debt(BD-001) 无参 Result.success() 序列化为空串 ""
 * @security-debt(SEC-590) ExpressTransceiverController.clientPost 0 权限注解且缺 @Valid 校验
 */
export function clientPostParcelApi(data: ParcelClientPostPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/express/transceiver/client/post', data)
}
