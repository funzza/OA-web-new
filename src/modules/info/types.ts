/**
 * 信息管理与寻呼消息中心模块视图层类型与默认值（任务卡 T-0020 / T-0062 收紧类型）
 * 接口契约类型集中在 src/api/info/index.ts，本文件只放视图模型、默认查询常量与选项
 */

import type { UploadedFileItem } from '@/api/file'
import type { InfoOrgItem, MsgReceiveItem } from '@/api/info'

/** 重要程度选项（旧 Index.vue:21-25 硬编码三项，值均为字符串） */
export const IMPORTANCE_OPTIONS: Array<{ value: string; text: string }> = [
  { value: '1', text: '正常' },
  { value: '2', text: '重要' },
  { value: '3', text: '紧急' }
]

/** 消息状态选项（旧 Commmanage.vue:166-175） */
export const MSG_STATE_OPTIONS: Array<{ value: string; text: string }> = [
  { value: '0', text: '查所有' },
  { value: '1', text: '查自己已收' },
  { value: '2', text: '查自己已发' }
]

/** 未读消息页签（旧 UnReadMsg.vue:17-20 与 :156-161 提示文案） */
export const UNREAD_MSG_TABS: Array<{ msgType: number; text: string; tipText: string }> = [
  { msgType: -1, text: '全部', tipText: '系统消息全部' },
  { msgType: 1, text: '寻呼消息', tipText: '【寻呼消息】全部' },
  { msgType: 2, text: '流程消息', tipText: '【流程消息】全部' },
  { msgType: 3, text: '预警消息', tipText: '【预警消息】全部' }
]

/**
 * /info/index 初始查询参数（旧 Index.vue:94-104）
 * startTime/endTime 提交时转换为毫秒时间戳；finishState 固定 1
 * bigCate 允许字符串或数字（字典 keyValue 与路由 query 均可能为两种类型）
 */
export const DEFAULT_INFO_LIST_QUERY: {
  importance: string
  startTime: string
  endTime: string
  infoTitle: string
  issueManName: string
  bigCate: string | number
  pageNo: number
  pageSize: number
  finishState: number
} = {
  importance: '',
  startTime: '',
  endTime: '',
  infoTitle: '',
  issueManName: '',
  bigCate: '',
  pageNo: 1,
  pageSize: 10,
  finishState: 1
}

/**
 * /info/manage 初始查询参数（旧 manage/Index.vue:109-118）
 * startTime/endTime 提交时转换为 'YYYY-MM-DD'；无 finishState、无 importance（旧代码该筛选项被注释）
 */
export const DEFAULT_INFO_MANAGE_QUERY: {
  importance: string
  startTime: string
  endTime: string
  infoTitle: string
  issueManName: string
  bigCate: string | number
  pageNo: number
  pageSize: number
} = {
  importance: '',
  startTime: '',
  endTime: '',
  infoTitle: '',
  issueManName: '',
  bigCate: '',
  pageNo: 1,
  pageSize: 10
}

/** 消息管理初始查询参数（旧 Commmanage.vue:91-99） */
export const DEFAULT_MSG_QUERY = {
  fromUserName: '',
  msgTitle: '',
  msgState: '0',
  startTime: '',
  endTime: '',
  pageNo: 1,
  pageSize: 10
}

/** 模板管理初始查询参数（旧 mod/Index.vue:165-169） */
export const DEFAULT_INFO_MOD_QUERY = {
  modName: '',
  pageNo: 1,
  pageSize: 10
}

/** 发文字号初始查询参数（旧 officialDocument.vue:246-253 固定 pageNo/pageSize） */
export const DEFAULT_OFFICIAL_WORD_QUERY = {
  pageNo: 1,
  pageSize: 10
}

/** 字典下拉选项（keyValue 必填化，供 el-option 绑定；来源 DictValueItem） */
export interface InfoDictOption {
  keyValue: string | number
  valueName: string
}

/**
 * 寻呼发布初始表单工厂（旧 publish/index.vue:106-113，移除拼写错误的 stffIds 与演示死数据 items，LI-088）
 * 每次调用返回全新数组，杜绝重置时与默认常量共享同一可变数组（T-0062）
 */
export function createInitialMsgPublishForm(): {
  msgTitle: string
  msgDetail: string
  type: string
  attachs: UploadedFileItem[]
  receives: MsgReceiveItem[]
} {
  return {
    msgTitle: '',
    msgDetail: '',
    type: '',
    attachs: [],
    receives: []
  }
}

/** 寻呼人员查询初始参数（旧 publish/index.vue:114-124，entId/orgId 允许字符串或数字） */
export const DEFAULT_MSG_STAFF_QUERY: {
  pageSize: number
  pageNo: number
  entId: string | number
  orgId: string | number
  isOnLine: number | null
  loginName: string
  state: number
  deleteMark: number
  valid: number
} = {
  pageSize: 200000,
  pageNo: 1,
  entId: '',
  orgId: '',
  isOnLine: null,
  loginName: '',
  state: 1,
  deleteMark: 0,
  valid: 1
}

/** 发文字号默认企业名称兜底（旧 officialDocument.vue:257-259：orgId == 0 时展示） */
export const DEFAULT_ENTERPRISE_ORG_NAME = '江西省宏发路桥建筑工程有限公司'

/** 发文字号表单初始值工厂（新增态全量重置，杜绝上一条记录残留，T-0062） */
export function createInitialOfficialWordForm(): OfficialWordFormModel {
  return {
    seqId: '',
    orgId: '',
    orgName: '',
    word: '',
    serial: ''
  }
}

/** 三合一详情模式（旧 detail/Index.vue:86-94 的三个 query 分支） */
export type InfoDetailMode = 'info' | 'mod' | 'msg' | 'none'

/** 三合一详情模式解析结果 */
export interface InfoDetailModeResolution {
  mode: InfoDetailMode
  /** 对应查询 id（wfInstId / infoModId / msgId），无则为 0 */
  id: number
}

/** 信息修改表单模型（字段对齐旧 update/Index.vue:177-244 的 form） */
export interface InfoUpdateFormModel {
  applyManName: string
  applyDate: string
  infoTitle: string
  showSelOrgs: string
  importance: string | number
  bigCate: string | number
  bigCateName: string
  infoDetail: string
  fileInfos: UploadedFileItem[]
  /** 查看范围部门（结构同后端 WfInfoMsg.orgs） */
  orgs: InfoOrgItem[]
  infoId: number | string
  wfInstId: number | string
  entId: number | string
  wfId: number | string
  /** 流程标题（详情回填；提交时按 LI-087 以 infoTitle 回填兜底） */
  wfTitle: string
  nextStaffId: number | string
  finishState: string | number
}

/** 发文字号表单模型（字段对齐旧 officialDocument.vue:123-147 的 addWordForm） */
export interface OfficialWordFormModel {
  seqId: number | string
  orgId: number | string
  orgName: string
  word: string
  serial: number | string
}

/** 通用校验结果（对齐旧 validator 的 { isOk, message } 语义） */
export interface FormValidateResult {
  isOk: boolean
  message: string
}
