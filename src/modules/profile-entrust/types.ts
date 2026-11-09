/**
 * 我的资料 / 上传资料 / 流程委托模块类型与初始查询参数
 * 线级契约类型统一定义于 src/api/profile-entrust/index.ts，此处仅做 re-export 与初始查询参数/表单模型收敛
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

export type {
  DatumItem,
  DatumPageParams,
  DatumUploadPayload,
  DatumRenamePayload,
  DatumMovePayload,
  DatumAddBidPayload,
  DatumDelPayload,
  DatumRegistrantItem,
  DatumProjectPageParams,
  DatumProjectItem,
  EntrustItem,
  EntrustPageParams,
  EntrustWfItem,
  EntrustAddPayload,
  EntrustDelPayload,
  EntrustStaffParams
} from '@/api/profile-entrust'

import type { DatumPageParams, EntrustPageParams, EntrustStaffParams } from '@/api/profile-entrust'

/** 我的资料列表初始查询参数（对齐旧 myProfile/Index.vue:112-118 的 paramData） */
export const DEFAULT_MY_PROFILE_QUERY: DatumPageParams = {
  dateFrom: '',
  dateTo: '',
  datumName: '',
  pageNo: 1,
  pageSize: 10
}

/**
 * 资料详细初始查询参数（对齐旧 filedown/Index.vue:117-123 的 paramData）
 * LI-089：旧 paramData 缺失 createman，导致重置后查询不带该字段；新实现默认与重置均带 createman: ''
 */
export const DEFAULT_FILEDOWN_QUERY: DatumPageParams = {
  dateFrom: '',
  dateTo: '',
  datumName: '',
  createman: '',
  pageNo: 1,
  pageSize: 10
}

/** 我的资料详情列表初始查询参数（对齐旧 myProfile/Detail.vue:100-104 的 paramData） */
export const DEFAULT_PROFILE_DETAIL_QUERY: DatumPageParams = {
  datumName: '',
  pageNo: 1,
  pageSize: 10
}

/** 目标文件夹弹窗初始查询参数（对齐旧 DatumModal.vue:102-105，pageSize 固定 5） */
export const DEFAULT_DATUM_FOLDER_QUERY: DatumPageParams = {
  datumName: '',
  pageNo: 1,
  pageSize: 5
}

/** 添加项目弹窗初始查询参数（对齐旧 ProjectModal.vue:113-118，pageSize 固定 5） */
export const DEFAULT_DATUM_PROJECT_QUERY = {
  keyword: '',
  registrant: '',
  pageNo: 1,
  pageSize: 5
}

/** 流程委托列表初始查询参数（对齐旧 processEntrust/Index.vue:151-156 的 filterData） */
export const DEFAULT_ENTRUST_QUERY: EntrustPageParams = {
  beginDate: '',
  endDate: '',
  trusteeUserName: '',
  wfId: ''
}

/** 可委托流程列表初始查询参数（对齐旧 processEntrust/Index.vue:400-405） */
export const DEFAULT_ENTRUST_WF_QUERY: EntrustPageParams = {
  wfName: '',
  state: 1,
  deleteMark: 0,
  pageNo: 1,
  pageSize: 10000
}

/** 受托人选人分页初始查询参数（对齐旧 processEntrust/UserGrid.vue:51-58，pageSize 固定 5） */
export const DEFAULT_ENTRUST_STAFF_QUERY: EntrustStaffParams = {
  staffName: '',
  state: 1,
  hasUser: 1,
  deleteMark: 0,
  pageNo: 1,
  pageSize: 5
}

/** 资料重命名表单模型（对齐旧 myProfile/Index.vue:163-166 与 Detail.vue:148-151 的 form） */
export interface DatumRenameFormModel {
  datumId: number | string | ''
  toName: string
}

/**
 * 流程委托新增表单模型
 * 对齐旧 processEntrust/Index.vue:157-179 的 formData（beginDate/endDate/trusteeUserName 均 required）
 * LI-090：trusteeUserId 同步纳入校验，杜绝手输受托人姓名但无 ID 时仍可提交
 */
export interface EntrustFormModel {
  beginDate: string
  endDate: string
  trusteeUserName: string
  trusteeUserId: number | string | ''
}

/** 流程委托新增表单初始值（对齐旧 processEntrust/Index.vue:494-500 打开弹窗时的重置） */
export const DEFAULT_ENTRUST_FORM: EntrustFormModel = {
  beginDate: '',
  endDate: '',
  trusteeUserName: '',
  trusteeUserId: ''
}

/** 资料删除确认文案（对齐旧 myProfile/Index.vue:412-422 与 Detail.vue:363-373） */
export const DATUM_DELETE_CONFIRM = {
  batch: '您确认要删除选中的资料?',
  single: '您确认要删除该条资料?'
}

/** 流程委托删除确认文案（对齐旧 processEntrust/Index.vue:503 与 :522） */
export const ENTRUST_DELETE_CONFIRM = {
  batch: '您确认删除选中的信息吗？',
  single: '您确认要删除该委托?'
}
