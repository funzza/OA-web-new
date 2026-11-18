/**
 * 系统日志、文件审计记录与开标人员管理模块接口
 * 覆盖路由：/system/log、/system/FileOperationRecord、/system/FileAccessReqRecord、/system/bidopen
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/system/log/Log.vue:75-85,137-144,162-171,181-242（系统日志查询参数、列与字典映射）
 * - src/store/modules/system/log/index.js:14-19（GET /sm/log/pageSysLog）
 * - src/views/system/fileOperationRecord/FileOperationRecord.vue:104-113,183-192,225-230（文件操作记录）
 * - src/views/system/fileAccessReqRecord/FileAccessReqRecord.vue:117-127,180-208,239-311（文件权限申请记录）
 * - src/views/system/bid_open_user/BidOpen.vue:110-128,249-255,372-407（开标人员管理）
 * - src/views/processEntrust/UserGrid.vue:51-58,145-150（开标人员选人分页，pageSize 固定 5）
 * 对照后端：
 * - SysLogController.java:37-39、StmSysLogServiceImpl.java:31-52、mapper/sys/StmSysLogMapper.xml:22-57
 * - FileOptionRecordController.java:31-36、StmFileOperationRecordServiceImpl.java:36-58、mapper/sys/StmFileOperationRecordMapper.xml:19-55
 * - FileAccessController.java:92-106、StmFileViewRequestsServiceImpl.java:38-56、mapper/sys/StmFileAccessRequestsMapper.xml:32-70
 * - StaffHandler.java:732-742/677-697/705-721/72-78、mapper/staff/DefOpenManConfigMapper.xml:15-34
 */

import { http } from '@/core/http'
import type { OaRequestOptions } from '@/core/http'
import type { PageResult } from '@/types/api'
import { pageStaffApi, type StaffItem } from '@/api/staff'

/** 日志类型字典项（GET /sm/dict/getDictValByKeyCode?keyCode=logType 列表行，对齐 sm_dict_value 键值对） */
export interface LogTypeDictItem {
  keyValue: string | number
  valueName: string
}

/**
 * 查询日志类型字典
 * 路径：GET /sm/dict/getDictValByKeyCode
 * 对照旧前端 Log.vue:163-168（res.data 为字典数组；任务卡 §4.1 写的 getSmDictValByKeyCode 在旧前端与后端均不存在）
 */
export function getLogTypeDictApi(): Promise<LogTypeDictItem[]> {
  return http.get<LogTypeDictItem[]>('/sm/dict/getDictValByKeyCode', { keyCode: 'logType' })
}

/** 系统日志行契约（GET /sm/log/pageSysLog 列表行，字段见 StmSysLogMapper.xml:8-24 与 resultMap） */
export interface SysLogItem {
  seqId?: number | string
  userName?: string
  loginCode?: string
  entId?: number | string
  orgId?: number | string
  logType?: number | string
  /** SQL 顺带算出的日志类型名，旧前端展示以前端字典映射覆盖（见 auditBidPure.formatLogTypeName） */
  logTypeName?: string
  operation?: string
  method?: string
  params?: string
  time?: number | string
  ip?: string
  createTime?: string
}

/**
 * 系统日志分页查询参数
 * 对照旧前端 Log.vue:75-85 的 paramData（pageNo/pageSize/entId/userName/logType/operation/
 * startTime/endTime/state）与后端 StmSysLogMapper.xml:22-57（findSysLog 动态条件：
 * entId/logType/startTime/endTime/userName/loginCode/operation）
 * 说明：state 为旧 paramData 冗余透传项（后端 mapper 未读取该字段），按接口契约零改动保留
 */
export interface SysLogPageParams {
  pageNo?: number
  pageSize?: number
  entId?: string | number
  userName?: string
  /** 登录账号过滤：后端 mapper 实读条件（StmSysLogMapper.xml:48-50）；旧 paramData 与现有视图未使用，按后端契约声明保留 */
  loginCode?: string
  logType?: string | number
  operation?: string
  startTime?: string
  endTime?: string
  /** 冗余透传项：旧 paramData 携带（Log.vue:84），后端 mapper 未读取，按接口契约零改动保留 */
  state?: string | number
}

/**
 * 分页查询系统日志
 * 路径：GET /sm/log/pageSysLog
 * 对照旧前端 store/modules/system/log/index.js:14-19 与后端 SysLogController.java:37-39
 */
export function pageSysLogApi(params?: SysLogPageParams): Promise<PageResult<SysLogItem>> {
  return http.get<PageResult<SysLogItem>>('/sm/log/pageSysLog', params)
}

/** 文件操作记录行契约（GET /sm/fileOperationRecord/listRecord 列表行，字段见 StmFileOperationRecordMapper.xml:19-28 与 dto/FileOperationRecordDto.java:15-22） */
export interface FileOperationRecordItem {
  staffName?: string
  orgName?: string
  fileName?: string
  operationType?: number | string
  ipAddr?: string
  /**
   * UA 解析串（后端 parseUa 生成）。
   * 注意后端 DTO 属性名为 uA（FileOperationRecordDto.java:19，Lombok 生成 getUA()），
   * 但后端 ObjectMapper 显式配置 PropertyNamingStrategy.LOWER_CAMEL_CASE
   * （WebMvcConfigurer.java:101）后，Jackson 2.11.4 实际序列化出的 JSON 键名为小写 ua
   * （已用同版本 jackson-databind-2.11.4.jar 本地实证：getUA() → {"ua": ...}）；
   * 旧前端 FileOperationRecord.vue:173 列键 ua 亦印证。视图按 row.ua ?? row.uA 兼容读取。
   */
  ua?: string
  clientType?: string
  operationTime?: string
}

/**
 * 文件操作记录分页查询参数（对齐旧 FileOperationRecord.vue:104-113 的 paramData）
 * clientType 为 LI-078 裁定修复新增项：旧 paramData 缺失该字段，新默认查询状态必须带 clientType: ''
 */
export interface FileOperationRecordPageParams {
  pageNo?: number
  pageSize?: number
  entId?: string | number
  staffName?: string
  fileName?: string
  operationType?: string | number
  clientType?: string
  startTime?: string
  endTime?: string
}

/**
 * 分页查询文件操作记录
 * 路径：GET /sm/fileOperationRecord/listRecord
 * 对照旧前端 FileOperationRecord.vue:225 与后端 FileOptionRecordController.java:31-36
 * 注：后端 mapper 不按 clientType 过滤，但旧版页面存在该下拉，按接口契约零改动原则原样发送
 */
export function listFileOperationRecordApi(
  params?: FileOperationRecordPageParams
): Promise<PageResult<FileOperationRecordItem>> {
  return http.get<PageResult<FileOperationRecordItem>>('/sm/fileOperationRecord/listRecord', params)
}

/** 文件权限申请记录行契约（GET /fileAccess/listRecord 列表行，字段见 StmFileAccessRequestsMapper.xml:4-21 与 domain/StmFileAccessRequests.java:15-70） */
export interface FileAccessReqRecordItem {
  requestId: number | string
  requesterName?: string
  requestPhoneNumber?: string
  reason?: string
  fileId?: number | string
  createTime?: string
  handler?: number | string
  handleTime?: string
  /** 0 未处理 / 1 允许 / 2 拒绝 / 3 取消 / 4 超时 */
  authorized?: number | string
  noticeLastTime?: string
  noticeNum?: number | string
  queryLastTime?: string
  /** 0 阅览 / 1 下载 */
  accessType?: number | string
  fileName?: string
  /** 旧前端表格列展示用处理人姓名（FileNoticeInfo 扩展字段；后端 DTO 未下发，恒为空展示） */
  handlerName?: string
}

/** 文件权限申请记录分页查询参数（对齐旧 FileAccessReqRecord.vue:117-127 的 paramData） */
export interface FileAccessReqRecordPageParams {
  pageNo?: number
  pageSize?: number
  requesterName?: string
  fileName?: string
  startTime?: string
  endTime?: string
  authorized?: string | number
  accessType?: string | number
}

/**
 * 分页查询文件权限申请记录
 * 路径：GET /fileAccess/listRecord
 * 对照旧前端 FileAccessReqRecord.vue:246 与后端 FileAccessController.java:92-96
 * options 供视图层静默轮询（LI-077）时传 { showLoading: false, showError: false }
 */
export function listFileAccessReqRecordApi(
  params?: FileAccessReqRecordPageParams,
  options?: OaRequestOptions
): Promise<PageResult<FileAccessReqRecordItem>> {
  return http.get<PageResult<FileAccessReqRecordItem>>('/fileAccess/listRecord', params, options)
}

/**
 * 允许文件访问申请
 * 路径：GET /fileAccess/allowed
 * 对照旧前端 FileAccessReqRecord.vue:292 与后端 FileAccessController.java:98-101
 */
export function allowFileAccessApi(reqId: number | string): Promise<unknown> {
  return http.get('/fileAccess/allowed', { reqId })
}

/**
 * 拒绝文件访问申请
 * 路径：GET /fileAccess/rejected
 * 对照旧前端 FileAccessReqRecord.vue:305 与后端 FileAccessController.java:103-106
 */
export function rejectFileAccessApi(reqId: number | string): Promise<unknown> {
  return http.get('/fileAccess/rejected', { reqId })
}

/** 开标人员行契约（POST /staff/base/pageBidOpenMan 列表行，字段见 DefOpenManConfigMapper.xml:15-19 与 resultMap） */
export interface BidOpenManItem {
  seqId: number | string
  entId?: number | string
  staffId: number | string
  isHeadOrg?: number | string
  deleteMark?: number | string
  staffName?: string
  mobile?: string
  orgName?: string
  userId?: number | string
}

/** 开标人员分页查询参数（对齐旧 BidOpen.vue:249-255，isHeadOrg：null 全部 / '1' 是 / '0' 否） */
export interface BidOpenManPageParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  deleteMark?: number
  isHeadOrg?: string | number | null
}

/**
 * 分页查询开标人员
 * 路径：POST /staff/base/pageBidOpenMan
 * 对照旧前端 BidOpen.vue:255 与后端 StaffHandler.java:732-742
 */
export function pageBidOpenManApi(
  params?: BidOpenManPageParams
): Promise<PageResult<BidOpenManItem>> {
  return http.post<PageResult<BidOpenManItem>>('/staff/base/pageBidOpenMan', params)
}

/**
 * 新增开标人员请求体
 * 对照旧前端 BidOpen.vue:396-401（表单值 staffId / staffName / isHeadOrg，isHeadOrg 旧表单默认 '1'）
 * 后端 DefOpenManConfig 仅绑定 staffId / isHeadOrg，staffName 旧版也发送，保持原样
 */
export interface AddBidOpenManPayload {
  staffId: number | string
  staffName: string
  isHeadOrg: number | string
}

/**
 * 新增开标人员
 * 路径：POST /staff/base/addBidOpenMan
 * 对照旧前端 BidOpen.vue:401 与后端 StaffHandler.java:677-697
 */
export function addBidOpenManApi(data: AddBidOpenManPayload): Promise<unknown> {
  return http.post('/staff/base/addBidOpenMan', data)
}

/**
 * 删除开标人员（请求体为 seqId JSON 数组）
 * 路径：POST /staff/base/removeBidOpenMan
 * 对照旧前端 BidOpen.vue:372-380（单行 [row.seqId]）与后端 StaffHandler.java:705-721（批量传选中行 seqId 数组）
 */
export function removeBidOpenManApi(seqIds: Array<number | string>): Promise<unknown> {
  return http.post('/staff/base/removeBidOpenMan', seqIds)
}

/** 开标人员选人分页查询参数（对齐旧 UserGrid.vue:51-58 的 paramData） */
export interface BidOpenStaffQueryParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
}

/**
 * 分页查询开标人员候选员工（选人弹窗）
 * 路径：GET /staff/base/page（委托 src/api/staff 的 pageStaffApi）
 * 对照旧前端 UserGrid.vue:51-58,145-150（固定附带 state: 1, hasUser: 1, deleteMark: 0，pageSize 固定 5）
 * 委托原因：员工分页查询接口集中于 src/api/staff/index.ts，此处仅按旧选人参数固定附加过滤条件，
 * 避免重复定义 /staff/base/page，且不修改其他 API 文件（任务卡 §3.2「员工分页查询接口集中于本文件」的落地方式）
 */
export function pageBidOpenStaffApi(
  params?: BidOpenStaffQueryParams
): Promise<PageResult<StaffItem>> {
  return pageStaffApi({
    staffName: params?.staffName,
    state: 1,
    hasUser: 1,
    deleteMark: 0,
    pageNo: params?.pageNo,
    pageSize: params?.pageSize ?? 5
  })
}
