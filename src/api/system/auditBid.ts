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
 * - SysLogController.java:37-40、StmSysLogServiceImpl.java:31-52、mapper/sys/StmSysLogMapper.xml:22-57
 * - FileOptionRecordController.java:31-37、StmFileOperationRecordServiceImpl.java:36-58、mapper/sys/StmFileOperationRecordMapper.xml:19-55
 * - FileAccessController.java:92-137、StmFileViewRequestsServiceImpl.java:38-56、mapper/sys/StmFileAccessRequestsMapper.xml:32-70
 * - StaffHandler.java:732-742/677-697/705-721/72-78、mapper/staff/DefOpenManConfigMapper.xml:15-34
 */

import { http } from '@/core/http'
import type { OaRequestOptions } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import { pageStaffApi, type StaffItem } from '@/api/staff'
import type {
  AddBidOpenManPayload,
  BidOpenManItem,
  BidOpenManPageParams,
  BidOpenStaffQueryParams,
  FileAccessReqRecordItem,
  FileAccessReqRecordPageParams,
  FileOperationRecordItem,
  FileOperationRecordPageParams,
  LogTypeDictItem,
  SysLogItem,
  SysLogPageParams,
  SystemSavedId
} from './auditBidTypes'

export * from './auditBidTypes'

/**
 * 查询日志类型字典
 * 路径：GET /sm/dict/getDictValByKeyCode
 * 对照旧前端 Log.vue:163-168 与后端 SysDictController.java:43-50
 * @backend-debt(BD-001) 空值经 Jackson2Object 序列化为空串
 * @backend-debt(BD-129) 后端 StmSysLogMapper.xml:24 子查询查 sysLogType，而旧前端拉取 logType 字典覆盖展示（关联 SEC-103）
 */
export function getLogTypeDictApi(): Promise<LogTypeDictItem[]> {
  return http.get<LogTypeDictItem[]>('/sm/dict/getDictValByKeyCode', { keyCode: 'logType' })
}

/**
 * 分页查询系统日志
 * 路径：GET /sm/log/pageSysLog
 * 对照旧前端 store/modules/system/log/index.js:14-19 与后端 SysLogController.java:37-40
 * @backend-debt(BD-004) 64 位雪花主键 seqId/entId/orgId 以 JSON number 下发
 * @backend-debt(BD-005) Map<String, String> 查询参数裸解析分页且忽略 state 透传字段
 * @backend-debt(BD-129) StmSysLogMapper.xml:26 硬编码过滤 login_code not like 'sys%' 隐藏超管操作轨迹
 * @security-debt(SEC-125) SysLogController.java:37 缺失权限注解，普通登录账号可拉取操作日志
 */
export function pageSysLogApi(params?: SysLogPageParams): Promise<PageResult<SysLogItem>> {
  return http.get<PageResult<SysLogItem>>('/sm/log/pageSysLog', params)
}

/**
 * 分页查询文件操作记录
 * 路径：GET /sm/fileOperationRecord/listRecord
 * 对照旧前端 FileOperationRecord.vue:225 与后端 FileOptionRecordController.java:31-37
 * @backend-debt(BD-005) Map<String, Object> 弱类型分页查询入参
 * @backend-debt(BD-130) FileOperationRecordDto.java:19 字段名 uA 依赖 Jackson 命名策略输出 ua，且 Mapper 忽略 clientType 过滤（LI-078②，关联 SEC-160）
 */
export function listFileOperationRecordApi(
  params?: FileOperationRecordPageParams
): Promise<PageResult<FileOperationRecordItem>> {
  return http.get<PageResult<FileOperationRecordItem>>('/sm/fileOperationRecord/listRecord', params)
}

/**
 * 分页查询文件权限申请记录
 * 路径：GET /fileAccess/listRecord
 * 对照旧前端 FileAccessReqRecord.vue:246 与后端 FileAccessController.java:92-96
 * options 供视图层静默轮询（LI-077）时传 { showLoading: false, showError: false }
 * @backend-debt(BD-004) 64 位雪花主键 requestId/fileId 以 JSON number 下发
 * @backend-debt(BD-131) listRecord 未注入会话 entId 造成跨租户混查且未下发 handlerName（LI-086②），依赖前端 3 秒轮询（LI-077）
 * @security-debt(SEC-044) /fileAccess/**=anon 导致申请记录列表免登裸露申请人手机号与文件元数据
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
 * 对照旧前端 FileAccessReqRecord.vue:292 与后端 FileAccessController.java:98-101,136（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 审批状态写操作误用幂等 GET 动词
 * @backend-debt(BD-131) FileAccessController.java:133 注释掉 setHandler(getStaffId()) 导致审批人审计缺失（LI-086①）
 * @security-debt(SEC-040) /fileAccess/allowed 暴露在 anon 免登路径下且无权限注解，存在未授权自审批风险
 */
export function allowFileAccessApi(reqId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/fileAccess/allowed', { reqId })
}

/**
 * 拒绝文件访问申请
 * 路径：GET /fileAccess/rejected
 * 对照旧前端 FileAccessReqRecord.vue:305 与后端 FileAccessController.java:103-106,136（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 审批状态写操作误用幂等 GET 动词
 * @backend-debt(BD-131) FileAccessController.java:133 注释掉 setHandler(getStaffId()) 导致审批人审计缺失（LI-086①）
 * @security-debt(SEC-040) /fileAccess/rejected 暴露在 anon 免登路径下且无权限注解
 */
export function rejectFileAccessApi(reqId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/fileAccess/rejected', { reqId })
}

/**
 * 分页查询开标人员
 * 路径：POST /staff/base/pageBidOpenMan
 * 对照旧前端 BidOpen.vue:255 与后端 StaffHandler.java:732-742
 * @backend-debt(BD-005) StaffHandler.java:735-736 对 Map<String, String> 裸调 Integer.valueOf 解析分页参数
 * @backend-debt(BD-006) 纯只读分页查询误用 POST JSON Map 入参
 * @backend-debt(BD-132) DefOpenManConfigMapper.xml:21-26 在 WHERE 子句过滤 LEFT JOIN 右表 sb.state/sb.ent_id（关联 SEC-150）
 */
export function pageBidOpenManApi(
  params?: BidOpenManPageParams
): Promise<PageResult<BidOpenManItem>> {
  return http.post<PageResult<BidOpenManItem>>('/staff/base/pageBidOpenMan', params)
}

/**
 * 新增开标人员
 * 路径：POST /staff/base/addBidOpenMan
 * 对照旧前端 BidOpen.vue:401 与后端 StaffHandler.java:677-697（返回 Result.success(seqId)）
 * @backend-debt(BD-004) 返回 64 位雪花主键 seqId
 * @backend-debt(BD-132) StaffHandler.java:679 直绑持久化实体 DefOpenManConfig 且忽略旧前端冗余字段 staffName
 */
export function addBidOpenManApi(data: AddBidOpenManPayload): Promise<SystemSavedId> {
  return http.post<SystemSavedId>('/staff/base/addBidOpenMan', data)
}

/**
 * 删除开标人员（请求体为 seqId JSON 数组）
 * 路径：POST /staff/base/removeBidOpenMan
 * 对照旧前端 BidOpen.vue:372-380 与后端 StaffHandler.java:705-721（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 删除资源采用 POST 裸传主键数组而非标准 DELETE
 * @backend-debt(BD-132) StaffHandler.java:705 逐条软删除未在 SQL 条件强绑当前会话 entId
 */
export function removeBidOpenManApi(seqIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/staff/base/removeBidOpenMan', seqIds)
}

/**
 * 分页查询开标人员候选员工（选人弹窗）
 * 路径：GET /staff/base/page（委托 src/api/staff 的 pageStaffApi）
 * 对照旧前端 UserGrid.vue:51-58,145-150（固定附带 state: 1, hasUser: 1, deleteMark: 0，pageSize 固定 5）
 * @backend-debt(BD-132) 复用公共人员分页接口（关联 SEC-150），前端固定 pageSize=5 防止大页全量拉取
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
