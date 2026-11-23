/**
 * 系统日志、文件审计记录与开标人员管理模块接口类型（T-0077 从 auditBid.ts 拆分）
 * 拆分原因：D18 单文件 400 有效行门禁；由 auditBid.ts 以 export * 重导出，业务侧导入路径不变。
 * 对照后端（只读）：
 * - SysLogController.java:37-40、StmSysLogServiceImpl.java:31-52、mapper/sys/StmSysLogMapper.xml:22-57
 * - FileOptionRecordController.java:31-37、dto/FileOperationRecordDto.java:15-22、mapper/sys/StmFileOperationRecordMapper.xml:19-55
 * - FileAccessController.java:92-137、dto/FileNoticeInfo.java、mapper/sys/StmFileAccessRequestsMapper.xml:32-70
 * - StaffHandler.java:677-742、domain/DefOpenManConfig.java、mapper/staff/DefOpenManConfigMapper.xml:15-34
 */

/** 新增写接口返回的雪花主键或后端空串兜底类型（对照 BD-004 Long 主键与 BD-001 空串契约） */
export type SystemSavedId = number | string

/** 日志类型字典项（GET /sm/dict/getDictValByKeyCode?keyCode=logType 列表行，对齐 sm_dict_value 键值对） */
export interface LogTypeDictItem {
  keyValue: string | number
  valueName: string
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
   * （WebMvcConfigurer.java:101）后，Jackson 2.11.4 实际序列化出的 JSON 键名为小写 ua；
   * 旧前端 FileOperationRecord.vue:173 列键 ua 亦印证。视图按 row.ua ?? row.uA 兼容读取。
   */
  ua?: string
  /** 兼容异常命名策略回退键 */
  uA?: string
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
 * 新增开标人员请求体
 * 对照旧前端 BidOpen.vue:396-401（表单值 staffId / staffName / isHeadOrg，isHeadOrg 旧表单默认 '1'）
 * 后端 DefOpenManConfig 仅绑定 staffId / isHeadOrg，staffName 旧版也发送，保持原样
 */
export interface AddBidOpenManPayload {
  staffId: number | string
  staffName: string
  isHeadOrg: number | string
}

/** 开标人员选人分页查询参数（对齐旧 UserGrid.vue:51-58 的 paramData） */
export interface BidOpenStaffQueryParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
}
