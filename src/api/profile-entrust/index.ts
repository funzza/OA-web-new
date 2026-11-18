/**
 * 项目资料管理（我的资料 / 上传资料）与流程委托接口
 * 覆盖路由：/myProfile、/myProfile/list、/myProfile/detail、/filedown、/filedown/index、
 *          /processEntrust、/processEntrust/index
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/myProfile/Index.vue:112-118,224-234,322-348,356-377（我的资料列表查询与参数组装）
 * - src/views/myProfile/Detail.vue:100-104,194-198,293-307,308-328（详情列表查询与上传）
 * - src/views/filedown/Index.vue:117-123,364-386（资料详细查询，多 createman 筛选项）
 * - src/views/processEntrust/Index.vue:151-156,399-409,456-476,597-627（流程委托查询与新增）
 * - src/views/processEntrust/UserGrid.vue:51-58,145-166（受托人选人分页，pageSize 固定 5）
 * - src/store/modules/profile/index.js:13-47（七个资料操作 action 的路径与请求体）
 * - src/components/Business/ProjectModal/ProjectModal.vue:159-191（登记人与项目分页）
 * - src/components/Business/DatumModal/DatumModal.vue:149-173（目标文件夹查询）
 * 对照后端：
 * - BidDatumController.java:35,48-50,68-70,89-91,122-123,153-155,181-183,199-200
 * - BidDatumQueryDto.java:16-63、BidDatumVo.java:16-48、BidDatumMcDto / BidDatumRenameDto / BidDatumUploadDto
 * - WfEntrustController.java:38,51-52,81-82,100-102,115-116、WfEntrustData.java:15-19、WfEntrustMsg.java:16-24
 * - BuildProjectController.java:277-281（GET /project/build/listRegistrant）、BidController.java:120-124（POST /busi/bid/page）
 * - StaffHandler.java:72-78（GET /staff/base/page）
 * 对照后端 Mapper（字段逐项收紧依据）：
 * - project/StmBidDatumMapper.xml:37-44（pageDatum 查询列）、:46-73（查询条件）
 * - project/StmProjectBaseMapper.xml:190-208（listRegistrant 返回 registrant / registrantName）
 * - busi/StmBidMapper.xml:35-58,177-188（bid/page 的 baseSql 与 filter）
 * - wf/DefWfEntrustMapper.xml:20-28,32-50（entrust/page 查询列与筛选条件）
 * 说明：本文件为本任务卡独占接口层，未修改 src/api/index.ts 及其他模块 API 文件；
 *       /project/build/listRegistrant 与 /busi/bid/page 在 src/api/project/build.ts 中另有封装，
 *       按任务卡 §3.2 要求在本卡内集中定义，避免改动公共 API 聚合文件造成并发冲突。
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'
import { pageStaffApi, type StaffItem } from '@/api/staff'

/** 资料行契约（POST /bid/datum/pageDatum 列表行，字段见 BidDatumVo.java:16-48 与 StmBidDatumMapper.xml:37-44） */
export interface DatumItem {
  /** 资料ID */
  datumId?: number | string
  /** 资料名称（文件夹时为所属项目名，见 mapper datumName 计算列） */
  datumName?: string
  /** 附件ID（普通文件才有值） */
  attachId?: number | string
  /**
   * 项目标识：1 文件夹（项目）/ 0 普通文件
   * 依据 StmBidDatumMapper.xml:39 `case when d.attach_id > 0 then 0 else 1 end bidFlag`
   */
  bidFlag?: number | string
  /** 修改时间（后端 ObjectMapper 固定序列化为 'yyyy-MM-dd HH:mm:ss' 字符串） */
  modifyTime?: string
  /** 所属项目（顶层资料固定为「全部项目」，见 mapper bidName 计算列） */
  bidName?: string
  /**
   * 上传者：旧前端 filedown/Index.vue:176 将该列声明在 fields 中（后端 BidDatumVo 与
   * StmBidDatumMapper.xml:37-44 查询列均无此字段，运行时恒缺省为空串），按旧契约保留可选字段
   */
  createman?: string
}

/** 资料分页查询参数（对齐旧三个页面 paramData 与 pageDatumList 组装结果，冗余参数原样保留） */
export interface DatumPageParams {
  pageNo?: number
  pageSize?: number
  datumName?: string
  /** 上级资料ID，顶层填 0；datumName 非空时旧实现删除该字段以支持全局搜索 */
  upperDatumId?: number | string
  deleteMark?: number
  /** 目标文件夹查询时固定传 1（mapper 仅识别 bidFlag == 1） */
  bidFlag?: number
  dateFrom?: string
  dateTo?: string
  /** 仅 /filedown/index 发送（LI-089：默认与重置均须带 ''；后端 DTO 无该字段，按旧契约透传） */
  createman?: string
}

/** 上传资料请求体（BidDatumUploadDto） */
export interface DatumUploadPayload {
  datumId: number | string
  fileIds: Array<number | string>
}

/** 重命名资料请求体（BidDatumRenameDto） */
export interface DatumRenamePayload {
  datumId: number | string
  toName: string
}

/** 复制到 / 移动到请求体（BidDatumMcDto） */
export interface DatumMovePayload {
  fromDatumIds: Array<number | string>
  toDatumId: number | string
}

/** 添加项目资料文件夹请求体：bidId 数组（BidDatumController.java:50） */
export type DatumAddBidPayload = Array<number | string>

/** 删除资料请求体：datumId 数组（BidDatumController.java:70） */
export type DatumDelPayload = Array<number | string>

/** 登记人下拉项（GET /project/build/listRegistrant，键名见 StmProjectBaseMapper.xml:190-208 的 registrant / registrantName） */
export interface DatumRegistrantItem {
  registrant: number | string
  registrantName: string
}

/**
 * 投标项目分页查询参数（POST /busi/bid/page，BidController.java:120-124 收 Map<String, String>）
 * 仅发送旧 ProjectModal.vue:169-176 实际发送的四个字段；后端 StmBidMapper.xml:61-127
 * 另支持 registrantName / projectCode / projectName / startTime / endTime 等筛选项，本页面不使用
 */
export interface DatumProjectPageParams {
  registrant?: string | number
  keyword?: string
  pageNo?: number
  pageSize?: number
}

/** 投标项目行契约（BidDto，字段见 StmBidMapper.xml:35-58 baseSql：sb.* + registrantName 等） */
export interface DatumProjectItem {
  bidId?: number | string
  projectCode?: string
  projectName?: string
  registrantName?: string
  /** 前端选中态（旧 ProjectModal.vue:182-184 逐行置 false） */
  checked?: boolean
}

/** 流程委托行契约（GET /wf/entrust/page 列表行，字段见 WfEntrustMsg.java:16-24 与 DefWfEntrustMapper.xml:20-28） */
export interface EntrustItem {
  entrustId?: number | string
  entrustUserId?: number | string
  entrustUserName?: string
  trusteeUserId?: number | string
  trusteeUserName?: string
  wfId?: number | string
  wfName?: string
  /** 后端序列化为 'yyyy-MM-dd HH:mm:ss' 字符串，前端按 yyyy-MM-dd 展示 */
  beginDate?: string
  endDate?: string
}

/**
 * 流程委托分页查询参数
 * 分页查询（旧 processEntrust/Index.vue:151-156,456-463，查询日期格式 'YYYY-MM-DD'）：
 * beginDate / endDate / trusteeUserName / wfId；
 * 可委托流程列表（LI-098 按旧契约透传，旧 Index.vue:399-405 固定附带）：
 * wfName / state / deleteMark / pageNo / pageSize
 */
export interface EntrustPageParams {
  beginDate?: string
  endDate?: string
  trusteeUserName?: string
  wfId?: string | number
  wfName?: string
  state?: number
  deleteMark?: number
  pageNo?: number
  pageSize?: number
}

/** 可委托流程行契约（GET /wf/entrust/listWf，后端返回 DefWfInfo 列表，本页面仅用 wfId / wfName） */
export interface EntrustWfItem {
  wfId?: number | string
  wfName?: string
}

/** 新增流程委托请求体（WfEntrustData.java:15-19 + 旧前端额外发送的 trusteeUserName） */
export interface EntrustAddPayload {
  /** 毫秒时间戳（旧契约，util.js:172-175 formatTimeStamp） */
  beginDate: number | ''
  endDate: number | ''
  trusteeUserName: string
  trusteeUserId: number | string
  wfIds: Array<number | string>
}

/** 删除流程委托请求体：entrustId 数组（WfEntrustController.java:116） */
export type EntrustDelPayload = Array<number | string>

/** 受托人选人分页参数（旧 UserGrid.vue:51-58 的 paramData，pageSize 固定 5） */
export interface EntrustStaffParams {
  staffName?: string
  state?: number
  hasUser?: number
  deleteMark?: number
  pageNo?: number
  pageSize?: number
}

/**
 * 分页查询资料
 * 路径：POST /bid/datum/pageDatum
 * 对照旧 store/modules/profile/index.js:13-17 与后端 BidDatumController.java:199-200
 */
export function pageDatumApi(params?: DatumPageParams): Promise<PageResult<DatumItem>> {
  return http.post<PageResult<DatumItem>>('/bid/datum/pageDatum', params)
}

/**
 * 添加项目资料文件夹（支持批量）
 * 路径：POST /bid/datum/addBid，请求体为 bidId 数组
 * 对照旧 store/modules/profile/index.js:18-22 与后端 BidDatumController.java:48-50
 */
export function addBidDatumApi(bidIds: DatumAddBidPayload): Promise<unknown> {
  return http.post<unknown>('/bid/datum/addBid', bidIds)
}

/**
 * 上传资料文件
 * 路径：POST /bid/datum/uploadDatum
 * 对照旧 store/modules/profile/index.js:23-27 与后端 BidDatumController.java:181-183
 */
export function uploadDatumApi(payload: DatumUploadPayload): Promise<unknown> {
  return http.post<unknown>('/bid/datum/uploadDatum', payload)
}

/**
 * 重命名资料
 * 路径：POST /bid/datum/reNameDatum
 * 对照旧 store/modules/profile/index.js:28-32 与后端 BidDatumController.java:153-155
 */
export function renameDatumApi(payload: DatumRenamePayload): Promise<unknown> {
  return http.post<unknown>('/bid/datum/reNameDatum', payload)
}

/**
 * 移动资料
 * 路径：POST /bid/datum/moveTo
 * 对照旧 store/modules/profile/index.js:33-37 与后端 BidDatumController.java:89-91
 */
export function moveDatumApi(payload: DatumMovePayload): Promise<unknown> {
  return http.post<unknown>('/bid/datum/moveTo', payload)
}

/**
 * 复制资料
 * 路径：POST /bid/datum/copyTo
 * 对照旧 store/modules/profile/index.js:44-48 与后端 BidDatumController.java:122-123
 */
export function copyDatumApi(payload: DatumMovePayload): Promise<unknown> {
  return http.post<unknown>('/bid/datum/copyTo', payload)
}

/**
 * 删除资料（支持批量）
 * 路径：POST /bid/datum/delDatum，请求体为 datumId 数组
 * 对照旧 store/modules/profile/index.js:38-42 与后端 BidDatumController.java:68-70
 */
export function delDatumApi(ids: DatumDelPayload): Promise<unknown> {
  return http.post<unknown>('/bid/datum/delDatum', ids)
}

/**
 * 获取项目登记人列表
 * 路径：GET /project/build/listRegistrant
 * 对照旧 ProjectModal.vue:159-164 与后端 BuildProjectController.java:277-281
 */
export function listDatumRegistrantApi(): Promise<DatumRegistrantItem[]> {
  return http.get<DatumRegistrantItem[]>('/project/build/listRegistrant')
}

/**
 * 分页查询投标登记项目
 * 路径：POST /busi/bid/page
 * 对照旧 ProjectModal.vue:174-191 与后端 BidController.java:120-124
 */
export function pageDatumProjectApi(
  params?: DatumProjectPageParams
): Promise<PageResult<DatumProjectItem>> {
  return http.post<PageResult<DatumProjectItem>>('/busi/bid/page', params)
}

/**
 * 分页查询流程委托
 * 路径：GET /wf/entrust/page
 * 对照旧 processEntrust/Index.vue:464 与后端 WfEntrustController.java:81-82
 */
export function pageEntrustApi(params?: EntrustPageParams): Promise<PageResult<EntrustItem>> {
  return http.get<PageResult<EntrustItem>>('/wf/entrust/page', params)
}

/**
 * 获取可委托的业务流程列表
 * 路径：GET /wf/entrust/listWf
 * 对照旧 processEntrust/Index.vue:399-408（旧实现固定附带 wfName/state/deleteMark/pageNo/pageSize 参数，
 * 后端 WfEntrustController.java:51-52 并不读取这些参数，按接口契约零改动原则原样发送）
 */
export function listEntrustWfApi(params?: EntrustPageParams): Promise<EntrustWfItem[]> {
  return http.get<EntrustWfItem[]>('/wf/entrust/listWf', params)
}

/**
 * 新增流程委托
 * 路径：POST /wf/entrust/add
 * 对照旧 processEntrust/Index.vue:621 与后端 WfEntrustController.java:100-102
 */
export function addEntrustApi(payload: EntrustAddPayload): Promise<unknown> {
  return http.post<unknown>('/wf/entrust/add', payload)
}

/**
 * 删除流程委托
 * 路径：POST /wf/entrust/delete，请求体为 entrustId 数组
 * 对照旧 processEntrust/Index.vue:590 与后端 WfEntrustController.java:115-116
 */
export function delEntrustApi(ids: EntrustDelPayload): Promise<unknown> {
  return http.post<unknown>('/wf/entrust/delete', ids)
}

/**
 * 受托人选人分页薄封装
 * 路径：GET /staff/base/page（委托 src/api/staff 的 pageStaffApi，避免重复定义同一路径）
 * 固定附带 state: 1、hasUser: 1、deleteMark: 0，pageSize 缺失兜底 5
 * 对照旧 processEntrust/UserGrid.vue:51-58,145-150 与后端 StaffHandler.java:72-78
 */
export function pageEntrustTrusteeApi(params?: EntrustStaffParams): Promise<PageResult<StaffItem>> {
  return pageStaffApi({
    staffName: params?.staffName ?? '',
    state: params?.state ?? 1,
    hasUser: params?.hasUser ?? 1,
    deleteMark: params?.deleteMark ?? 0,
    pageNo: params?.pageNo ?? 1,
    pageSize: params?.pageSize ?? 5
  })
}
