/**
 * 系统日志、文件审计记录与开标人员管理模块类型定义
 * 线级契约类型统一定义于 src/api/system/auditBid.ts，此处仅做 re-export 与初始查询参数/选项常量收敛
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

export type {
  LogTypeDictItem,
  SysLogItem,
  SysLogPageParams,
  FileOperationRecordItem,
  FileOperationRecordPageParams,
  FileAccessReqRecordItem,
  FileAccessReqRecordPageParams,
  BidOpenManItem,
  BidOpenManPageParams,
  AddBidOpenManPayload,
  BidOpenStaffQueryParams
} from '@/api/system/auditBid'

/** 系统日志查询初始参数（对齐旧 Log.vue:75-85 的 paramData） */
export const DEFAULT_SYS_LOG_QUERY = {
  pageNo: 1,
  pageSize: 10,
  entId: '',
  userName: '',
  logType: '',
  operation: '',
  startTime: '',
  endTime: '',
  state: ''
}

/**
 * 文件操作记录查询初始参数（对齐旧 FileOperationRecord.vue:104-113 的 paramData）
 * clientType: '' 即 LI-078 修复点（旧 paramData 缺失 clientType，导致重置后下拉无默认值）
 */
export const DEFAULT_FILE_OPERATION_QUERY = {
  pageNo: 1,
  pageSize: 10,
  entId: '',
  staffName: '',
  fileName: '',
  operationType: '',
  clientType: '',
  startTime: '',
  endTime: ''
}

/** 文件权限申请记录查询初始参数（对齐旧 FileAccessReqRecord.vue:117-127 的 paramData） */
export const DEFAULT_FILE_ACCESS_QUERY = {
  pageNo: 1,
  pageSize: 10,
  requesterName: '',
  fileName: '',
  startTime: '',
  endTime: '',
  authorized: '',
  accessType: ''
}

/** 开标人员查询初始参数（对齐旧 BidOpen.vue:163-166,249-255，isHeadOrg 初始为 null 即全部） */
export const DEFAULT_BID_OPEN_QUERY = {
  pageNo: 1,
  pageSize: 10,
  staffName: '',
  deleteMark: 0,
  isHeadOrg: null as string | number | null
}

/** 开标人员选人弹窗查询初始参数（对齐旧 UserGrid.vue:51-58，pageSize 固定 5） */
export const DEFAULT_BID_OPEN_STAFF_QUERY = {
  pageNo: 1,
  pageSize: 5,
  staffName: ''
}

/** 文件操作类型下拉选项（对齐旧 FileOperationRecord.vue:183-188） */
export const FILE_OPERATION_TYPE_OPTIONS = [
  { text: '上传', value: '0' },
  { text: '下载', value: '1' },
  { text: '预览', value: '2' },
  { text: '删除', value: '3' }
]

/** 客户端类型下拉选项（对齐旧 FileOperationRecord.vue:189-192） */
export const CLIENT_TYPE_OPTIONS = [
  { text: 'web端', value: 'web' },
  { text: '小程序端', value: 'applet' }
]

/** 文件权限申请状态下拉选项（对齐旧 FileAccessReqRecord.vue:197-203） */
export const FILE_ACCESS_STATUS_OPTIONS = [
  { text: '未处理', value: '0' },
  { text: '允许', value: '1' },
  { text: '拒绝', value: '2' },
  { text: '取消', value: '3' },
  { text: '超时', value: '4' }
]

/** 文件权限申请类型下拉选项（对齐旧 FileAccessReqRecord.vue:205-208，下载项旧版即为数字 1） */
export const FILE_ACCESS_TYPE_OPTIONS = [
  { text: '阅览', value: '0' },
  { text: '下载', value: 1 }
]

/** 是否总公司筛选项（对齐旧 BidOpen.vue:15-19；「请选择」为 null，由视图 clearable 占位表达） */
export const IS_HEAD_ORG_FILTER_OPTIONS = [
  { text: '是', value: '1' },
  { text: '否', value: '0' }
]

/** 是否总公司表单项（对齐旧 BidOpen.vue:87-90） */
export const IS_HEAD_ORG_FORM_OPTIONS = [
  { text: '是', value: '1' },
  { text: '否', value: '0' }
]

/** 开标人员表单模型（BidOpenStaffDialog 使用，对齐旧 BidOpen.vue:110-128 的 postData） */
export interface BidOpenStaffFormModel {
  staffId: number | string | ''
  staffName: string
  isHeadOrg: string
}

/**
 * 开标人员表单初始模型工厂
 * 弹窗重开必须全量重置，严禁残留上一条记录的 staffId/staffName/isHeadOrg
 * （对齐旧 BidOpen.vue:282-286 addBidOpenUser 的 form 重置语义）
 */
export function createBidOpenStaffFormModel(): BidOpenStaffFormModel {
  return {
    staffId: '',
    staffName: '',
    isHeadOrg: '1'
  }
}
