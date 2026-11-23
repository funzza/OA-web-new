/**
 * 信息管理与寻呼消息中心模块接口契约类型（T-0077 自 src/api/info/index.ts 拆出并由 index.ts 全量重导出）
 * 覆盖路由：/info、/info/index、/info/manage、/info/detail、/info/update、
 * /info/mod、/info/commmanage、/info/commpublish、/info/unreadmsg、/info/officialDocument
 * 对照后端：
 * - InfoController.java、StmInfoServiceImpl.java、DefInfoModServiceImpl.java
 * - MsgController.java、StmMsgServiceImpl.java
 * - OfficeGenerationWordController.java、OfficeGenerationWordServiceImpl.java
 */

import type { OaEmptyResult, PageResult } from '@/types/api'
import type { UploadedFileItem } from '@/api/file'

/* ------------------------------------------------------------------ */
/* 公共结构契约（后端 WfBaseMsg.java:14-19 / StmInfoUser.java:25-31）      */
/* ------------------------------------------------------------------ */

/** 流程基本信息（后端 WfBaseMsg.java:14-19，StmInfoServiceImpl.java:394 逐行回填） */
export interface WfBaseMsgItem {
  wfInstId?: number | string
  wfId?: number | string
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string
  isHide?: number | string
}

/** 查看范围机构（后端 WfInfoMsg.java:21 orgs、StmInfoOrg.java:24、StmInfoServiceImpl.java:334-338） */
export interface InfoOrgItem {
  orgId?: number | string
  orgName?: string
}

/** 信息接收人（后端 StmInfoUser.java:25-31 与 StmInfoServiceImpl.java:350-354 backReceivesList） */
export interface InfoReceiveItem {
  userId?: number | string
  staffId?: number | string
  staffName?: string
}

/** 寻呼接收人（后端 ReceiveDto.java:10-12 仅消费 staffId；旧前端 push 人员分页行对象） */
export interface MsgReceiveItem {
  staffId?: number | string
  staffName?: string
  stationName?: string
  orgId?: number | string
  orgName?: string
  entId?: number | string
  loginName?: string
}

/* ------------------------------------------------------------------ */
/* 信息列表 / 信息管理（/busi/info/pageInfo、/busi/info/info、updateInfo）  */
/* ------------------------------------------------------------------ */

/**
 * 信息列表行契约（pageInfo 列表行）
 * 字段取自 StmInfo.java:15-123 全字段 + StmInfoExtend.java:13-19 扩展字段，
 * 以及 StmInfoMapper.xml:29-41 baseSql 的关联查询列与 StmInfoServiceImpl.java:410-415 的 wfBaseMsg 回填
 */
export interface InfoListItem {
  infoId?: number | string
  wfInstId?: number | string
  entId?: number | string
  bigCate?: number | string
  smallCate?: number | string
  infoTitle?: string
  /** 重要程度：1 一般 / 2 重要 / 3 紧急（StmInfo.java:47-50） */
  importance?: number | string
  issueDate?: string
  issueMan?: number | string
  /** 旧 manage 页「发布日期」列实际渲染 createTime（manage/Index.vue:69） */
  createTime?: string
  deleteMark?: number | string
  finishState?: number | string
  finishTime?: string
  newsType?: string
  promPlatform?: string
  infoDetail?: string
  wordId?: number | string
  fullWord?: string
  remark?: string
  issueManName?: string
  issueOrgName?: string
  bigCateName?: string
  newsTypeName?: string
  promPlatformName?: string
  word?: string
  wfBaseMsg?: WfBaseMsgItem
}

/**
 * 信息分页查询参数
 * /info/index 与 /info/manage 共用同一接口，差异仅在 startTime/endTime 格式与 finishState
 * （旧 Index.vue:94-104,202-203 vs manage/Index.vue:109-118,227-228，由 infoPure.buildInfoListQuery 归一）
 */
export interface InfoPageParams {
  pageNo?: number
  pageSize?: number
  importance?: string | number
  startTime?: string | number
  endTime?: string | number
  infoTitle?: string
  issueManName?: string
  bigCate?: string | number
  /** 仅 /info/index 传 1（表示流程已结束）；/info/manage 不传 */
  finishState?: number
}

/**
 * 信息详情响应（GET /busi/info/info 的 data）
 * 结构即后端 WfInfoMsg.java:19-25，由 StmInfoServiceImpl.java:309-397 组装
 */
export interface InfoDetailData {
  info?: InfoListItem
  wfBaseMsg?: WfBaseMsgItem
  orgs?: InfoOrgItem[]
  receives?: InfoReceiveItem[]
  fileInfos?: UploadedFileItem[]
}

/** 信息修改载荷（严格对齐后端 WfInfoMsg.java:19-25 与旧 update/Index.vue:422-444） */
export interface InfoUpdatePayload {
  fileInfos?: UploadedFileItem[]
  wfBaseMsg?: WfBaseMsgItem
  orgs?: InfoOrgItem[]
  receives?: InfoReceiveItem[]
  info?: Partial<InfoListItem>
}

/* ------------------------------------------------------------------ */
/* 信息模板管理（/busi/info/pageMod、getMod、saveMod、updateMod、removeMod） */
/* ------------------------------------------------------------------ */

/**
 * 信息模板行契约（pageMod / getMod 列表行）
 * 字段取自 DefInfoMod.java:12-72 全字段 + InfoModDto.java:15-17 扩展字段
 * @backend-debt(BD-012) InfoModDto.java:16 与 DefInfoModMapper.xml:24 将修改人姓名拼错锁死为 modifyNanName
 */
export interface InfoModItem {
  infoModId?: number | string
  entId?: number | string
  modName?: string
  modDesc?: string
  state?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
  infoDetail?: string
  createManName?: string
  /** 后端字段名保持原样 modifyNanName（InfoModDto.java:16，历史拼写） */
  modifyNanName?: string
  attachs?: UploadedFileItem[]
}

/** 模板分页查询参数（旧 mod/Index.vue:165-169：modName/pageNo/pageSize） */
export interface InfoModPageParams {
  modName?: string
  pageNo?: number
  pageSize?: number
}

/**
 * 新增信息模板响应契约
 * 后端 DefInfoModServiceImpl.saveMod（:54-78）返回新建雪花主键 `Long infoModId`（JSON number/string），
 * 同时兼容未来 `/api/v2` 标准资源创建体 `{ infoModId }` 及无参空响应
 */
export type InfoModSaveResult =
  | number
  | string
  | OaEmptyResult
  | {
      readonly infoModId?: number | string
    }

/* ------------------------------------------------------------------ */
/* 寻呼消息（/msg/sendMsg、/msg/pageMsg、/msg/remove、/msg/getMsg、/msg/readAll） */
/* ------------------------------------------------------------------ */

/**
 * 寻呼消息行契约（pageMsg 列表行）
 * 字段取自 StmMsg.java:12-72 全字段 + MsgDto.java:16-17 的发送人展示字段
 */
export interface MsgListItem {
  msgId?: number | string
  entId?: number | string
  fromUserId?: number | string
  sendTime?: string
  msgTitle?: string
  msgDetail?: string
  msgType?: number | string
  /** 流程消息对应的流程实例 id（Commmanage.vue:340 跳转判定用） */
  wfInstId?: number | string
  taskId?: number | string
  deleteMark?: number | string
  /** 自定义呼叫类型，1 表示公章（StmMsg.java:69-72） */
  type?: string
  fromUserName?: string
  fromUserAvatar?: string
}

/** 消息分页查询参数（旧 Commmanage.vue:91-99,157-165 的 paramData） */
export interface MsgPageParams {
  fromUserName?: string
  msgTitle?: string
  /** 消息状态：'0' 查所有 / '1' 查自己已收 / '2' 查自己已发 */
  msgState?: string
  startTime?: string
  endTime?: string
  pageNo?: number
  pageSize?: number
}

/** 寻呼消息详情（GET /msg/getMsg 的 data，字段见旧 detail/Index.vue:48-69） */
export interface MsgDetailItem extends MsgListItem {
  attachs?: UploadedFileItem[]
  /** 后端 MsgDto.java:19 receives（ReceiveDto） */
  receives?: MsgReceiveItem[]
  /** 后端 MsgDto.java:20 receivesInfo，StmMsgServiceImpl.java:345-355 仅填 staffId/staffName */
  receivesInfo?: Array<{ staffId?: number | string; staffName?: string }>
}

/**
 * 寻呼发布载荷（旧 publish/index.vue:106-113,251-266 与后端 MsgDto.java:15-21）
 * LI-088：旧代码拼写为 stffIds，统一修正为 staffIds
 */
export interface SendMsgPayload {
  msgTitle: string
  msgDetail: string
  type: string | number
  attachs?: UploadedFileItem[]
  /** 接收人对象数组（旧实现直接提交勾选的人员对象） */
  receives?: MsgReceiveItem[]
  /** 所有接收者员工 id */
  staffIds?: Array<number | string>
}

/* ------------------------------------------------------------------ */
/* 发文字号管理（/administrator/officialWord/*）                          */
/* ------------------------------------------------------------------ */

/**
 * 发文字号行契约
 * 字段取自 OfficeGenerationWord.java:11-40 + OfficeGenerationWordDto.java:13 的 orgName
 */
export interface OfficialWordItem {
  seqId?: number | string
  orgId?: number | string
  orgName?: string
  word?: string
  serial?: number | string
  entId?: number | string
  deleteMark?: number | string
}

/**
 * 发文字号分页响应
 * 后端 OfficeGenerationWordServiceImpl.java:43-51 将 PageInfo 包在 map 的 pageInfo 键下返回，
 * 旧前端 officialDocument.vue:255 取 res.data.pageInfo.list；此处保留该外层结构
 * @backend-debt(BD-003) 在统一 Result.data 内多套一层 `{ pageInfo: PageInfo }` 冗余包装
 */
export interface OfficialWordPageResult {
  pageInfo?: PageResult<OfficialWordItem>
}

/** 发文字号查询参数（旧 officialDocument.vue:246-253 固定 pageNo/pageSize；后端另支持 orgId） */
export interface OfficialWordPageParams {
  pageNo?: number
  pageSize?: number
  orgId?: number | string
}

/** 发文字号新增/修改载荷（旧 officialDocument.vue:190-194 组装的四个字段） */
export interface OfficialWordSavePayload {
  orgId?: number | string
  word?: string
  serial?: number | string
  seqId?: number | string
}
