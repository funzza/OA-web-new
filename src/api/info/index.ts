/**
 * 信息管理与寻呼消息中心模块接口（任务卡 T-0020）
 * 覆盖路由：/info、/info/index、/info/manage、/info/detail、/info/update、
 * /info/mod、/info/commmanage、/info/commpublish、/info/unreadmsg、/info/officialDocument
 * 对照旧前端（只读基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/info/Index.vue:94-104,186-211（信息列表查询参数与重置）
 * - src/views/info/manage/Index.vue:109-118,223-235（信息管理查询参数）
 * - src/views/info/detail/Index.vue:86-144（三合一详情分支）
 * - src/views/info/update/Index.vue:376-463（信息修改加载与保存载荷）
 * - src/views/info/mod/Index.vue:165-169,206-219,350-363（模板管理）
 * - src/views/info/comm/publish/Commmanage.vue:91-99,223-241,339-369（消息管理）
 * - src/views/info/comm/publish/index.vue:106-124,200-211,251-267（寻呼发布）
 * - src/views/info/comm/publish/UnReadMsg.vue:130-170（未读消息）
 * - src/views/info/officialDocument/officialDocument.vue:156-262,285-293（发文字号）
 * - src/store/modules/info/index.js:16-29、src/store/modules/info/comm/index.js:16-68、
 *   src/store/modules/info/mod/index.js:16-38（旧 store 动作与接口路径）
 * 对照后端：
 * - InfoController.java:90-94,117-182,196-237（/busi/info/*）
 * - MsgController.java:46-143（/msg/*）
 * - OfficeGenerationWordController.java:25-76（/administrator/officialWord/*）
 *
 * 复用既有 api 模块（按 AGENTS.md §6「接口契约零改动」与本卡 §3.2 约定，不重复造薄封装）：
 * - 字典：@/api/sys/dict 的 getSmDictValByKeyCodeApi('infoBigCate')、
 *   getCustomDictValByKeyCodeApi('msgType')（旧 infoBigCate 走 /sm/dict，msgType 走 /custom/dict）
 * - 机构树：@/api/sys/org 的 getOrgTreeApi（GET /sm/org/tree）
 * - 人员分页：@/api/staff 的 pageStaffApi（GET /staff/base/page）
 * - 流程跳转：@/api/flow/task 的 getProcByWfInstIdApi（GET /process/inst/getProcByWfInstId）
 * - 未读消息：@/api/msg 的 listUnreadMsgApi（GET /msg/listUnreadMsg）
 * - 文件预览/下载：@/api/file 与 @/api/file-url 的 uploadAttachmentApi /
 *   buildOnlinePreviewUrl / buildNotLoginFilePreviewHashUrl / getFileNameApi
 *
 * 未迁移说明：旧 store/modules/info/comm/index.js:17 的 /msg/receiveUserTree 在后端
 * MsgController 中不存在，且旧前端 publish/index.vue 仅 mapActions 声明、无任何调用方，
 * 属死代码（D17），本卡不复刻。
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type { UploadedFileItem } from '@/api/file'

/* ------------------------------------------------------------------ */
/* 信息列表 / 信息管理（/busi/info/pageInfo、/busi/info/removeInfo）      */
/* ------------------------------------------------------------------ */

/** 信息列表行契约（pageInfo 列表行，字段对齐旧 Index.vue:54-62 与 manage/Index.vue:56-80 展示列） */
export interface InfoListItem {
  infoId?: number | string
  wfInstId?: number | string
  infoTitle?: string
  /** 重要程度：1 正常 / 2 重要 / 3 紧急 */
  importance?: number | string
  bigCate?: number | string
  bigCateName?: string
  issueMan?: number | string
  issueManName?: string
  issueDate?: string
  issueOrgName?: string
  /** 旧 manage 页「发布日期」列实际渲染 createTime（manage/Index.vue:69） */
  createTime?: string
  finishState?: number | string
  [key: string]: unknown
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
  [key: string]: unknown
}

/**
 * 分页查询信息
 * 路径：POST /busi/info/pageInfo
 * 对照旧 store/modules/info/index.js:16-18 与 InfoController.java:196-212
 * 注意：后端无论前端是否传 finishState 都会覆盖为「已结束」，
 * 但 /info/index 旧前端显式传 finishState: 1，按零改动原则保留
 */
export function pageInfoApi(params?: InfoPageParams): Promise<PageResult<InfoListItem>> {
  return http.post<PageResult<InfoListItem>>('/busi/info/pageInfo', params)
}

/**
 * 删除信息（请求体为 infoId 数组）
 * 路径：POST /busi/info/removeInfo
 * 对照旧 manage/Index.vue:282-301（ids 数组直接作为 body）与 InfoController.java:220-225
 */
export function removeInfoApi(infoIds: Array<number | string>): Promise<unknown> {
  return http.post<unknown>('/busi/info/removeInfo', infoIds)
}

/** 信息详情响应（GET /busi/info/info 的 data，字段见旧 detail/Index.vue:6-29 与 update/Index.vue:381-412） */
export interface InfoDetailData {
  info?: InfoListItem & {
    infoDetail?: string
    entId?: number | string
  }
  wfBaseMsg?: {
    wfId?: number | string
    wfTitle?: string
    importance?: number | string
    wfInstId?: number | string
    nextStaffId?: number | string
    [key: string]: unknown
  }
  orgs?: Array<{ orgId?: number | string; orgName?: string; [key: string]: unknown }>
  fileInfos?: UploadedFileItem[]
  [key: string]: unknown
}

/**
 * 获取信息详情（按流程实例）
 * 路径：GET /busi/info/info
 * 对照旧 store/modules/info/index.js:26-28 与 InfoController.java:90-94
 */
export function getInfoDetailApi(params: { wfInstId: number | string }): Promise<InfoDetailData> {
  return http.get<InfoDetailData>('/busi/info/info', params)
}

/**
 * 修改信息
 * 路径：POST /busi/info/updateInfo
 * 对照旧 update/Index.vue:456-463 与 InfoController.java:232-237（WfInfoMsg 结构）
 */
export function updateInfoApi(payload: InfoUpdatePayload): Promise<unknown> {
  return http.post<unknown>('/busi/info/updateInfo', payload)
}

/** 信息修改载荷（严格对齐后端 WfInfoMsg.java:19-25 与旧 update/Index.vue:422-444） */
export interface InfoUpdatePayload {
  fileInfos?: UploadedFileItem[]
  wfBaseMsg?: {
    wfId?: number | string
    wfTitle?: string
    importance?: string | number
    wfInstId?: number | string
    nextStaffId?: number | string
  }
  orgs?: Array<{ orgId?: number | string; orgName?: string }>
  info?: {
    infoId?: number | string
    wfInstId?: number | string
    entId?: number | string
    bigCate?: string | number
    infoTitle?: string
    importance?: string | number
    infoDetail?: string
    finishState?: string | number
  }
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 信息模板管理（/busi/info/pageMod 等）                                  */
/* ------------------------------------------------------------------ */

/** 信息模板行契约（pageMod 列表行，字段对齐旧 mod/Index.vue:158-164 列定义） */
export interface InfoModItem {
  infoModId?: number | string
  modName?: string
  modDesc?: string
  infoDetail?: string
  createTime?: string
  attachs?: UploadedFileItem[]
  [key: string]: unknown
}

/** 模板分页查询参数（旧 mod/Index.vue:165-169：modName/pageNo/pageSize） */
export interface InfoModPageParams {
  modName?: string
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 分页查询信息模板：POST /busi/info/pageMod（InfoController.java:141-153） */
export function pageInfoModApi(params?: InfoModPageParams): Promise<PageResult<InfoModItem>> {
  return http.post<PageResult<InfoModItem>>('/busi/info/pageMod', params)
}

/** 获取模板详情：GET /busi/info/getMod（InfoController.java:129-132） */
export function getInfoModApi(infoModId: number | string): Promise<InfoModItem> {
  return http.get<InfoModItem>('/busi/info/getMod', { infoModId })
}

/** 新增模板：POST /busi/info/saveMod（InfoController.java:117-121） */
export function saveInfoModApi(dto: Partial<InfoModItem>): Promise<unknown> {
  return http.post<unknown>('/busi/info/saveMod', dto)
}

/** 修改模板：POST /busi/info/updateMod（InfoController.java:177-182） */
export function updateInfoModApi(dto: Partial<InfoModItem>): Promise<unknown> {
  return http.post<unknown>('/busi/info/updateMod', dto)
}

/** 删除模板（请求体为 infoModId 数组）：POST /busi/info/removeMod（InfoController.java:161-169） */
export function removeInfoModApi(infoModIds: Array<number | string>): Promise<unknown> {
  return http.post<unknown>('/busi/info/removeMod', infoModIds)
}

/* ------------------------------------------------------------------ */
/* 寻呼消息（/msg/sendMsg、/msg/pageMsg、/msg/remove、/msg/getMsg、/msg/readAll） */
/* ------------------------------------------------------------------ */

/** 寻呼消息行契约（pageMsg 列表行，字段对齐旧 Commmanage.vue:146-153 列定义） */
export interface MsgListItem {
  msgId?: number | string
  msgTitle?: string
  msgType?: number | string
  /** 流程消息对应的流程实例 id（Commmanage.vue:340 跳转判定用） */
  wfInstId?: number | string
  fromUserName?: string
  sendTime?: string
  msgState?: number | string
  [key: string]: unknown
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
  [key: string]: unknown
}

/** 寻呼消息详情（GET /msg/getMsg 的 data，字段见旧 detail/Index.vue:48-69） */
export interface MsgDetailItem {
  msgId?: number | string
  msgTitle?: string
  msgDetail?: string
  msgType?: number | string
  fromUserName?: string
  sendTime?: string
  attachs?: UploadedFileItem[]
  receivesInfo?: Array<{ staffName?: string; [key: string]: unknown }>
  [key: string]: unknown
}

/** 寻呼发布载荷（旧 publish/index.vue:106-113,251-266 与后端 MsgDto.java:15-21） */
export interface SendMsgPayload {
  msgTitle: string
  msgDetail: string
  type: string | number
  attachs?: UploadedFileItem[]
  /** 接收人对象数组（旧实现直接提交勾选的人员对象） */
  receives?: Array<Record<string, unknown>>
  /** 所有接收者员工 id（LI-088：旧代码拼写为 stffIds，统一修正为 staffIds） */
  staffIds?: Array<number | string>
}

/**
 * 发送寻呼消息
 * 路径：POST /msg/sendMsg
 * 对照旧 store/modules/info/comm/index.js:21-23 与 MsgController.java:46-53
 */
export function sendMsgApi(payload: SendMsgPayload): Promise<unknown> {
  return http.post<unknown>('/msg/sendMsg', payload)
}

/** 分页查询寻呼消息：POST /msg/pageMsg（MsgController.java:63-67，响应为 PageInfo） */
export function pageMsgApi(params?: MsgPageParams): Promise<PageResult<MsgListItem>> {
  return http.post<PageResult<MsgListItem>>('/msg/pageMsg', params)
}

/** 删除寻呼消息（请求体为 msgId 数组）：POST /msg/remove（MsgController.java:76-81） */
export function removeMsgApi(msgIds: Array<number | string>): Promise<unknown> {
  return http.post<unknown>('/msg/remove', msgIds)
}

/** 获取消息明细：GET /msg/getMsg（MsgController.java:89-99） */
export function getMsgApi(msgId: number | string): Promise<MsgDetailItem> {
  return http.get<MsgDetailItem>('/msg/getMsg', { msgId })
}

/**
 * 未读消息全部设为已读
 * 路径：GET /msg/readAll
 * 对照旧 store/modules/info/comm/index.js:61-68：msgType == -1 时传空串，否则传原值
 */
export function readAllMsgApi(msgType: number): Promise<unknown> {
  return http.get<unknown>('/msg/readAll', { msgType: msgType === -1 ? '' : msgType })
}

/* ------------------------------------------------------------------ */
/* 发文字号管理（/administrator/officialWord/*）                          */
/* ------------------------------------------------------------------ */

/** 发文字号行契约（旧 officialDocument.vue:117-122 列定义与 :255-260 兜底逻辑） */
export interface OfficialWordItem {
  seqId?: number | string
  orgId?: number | string
  orgName?: string
  word?: string
  serial?: number | string
  [key: string]: unknown
}

/**
 * 发文字号分页响应
 * 后端 OfficeGenerationWordServiceImpl.java:43-51 将 PageInfo 包在 map 的 pageInfo 键下返回，
 * 旧前端 officialDocument.vue:255 取 res.data.pageInfo.list；此处保留该外层结构
 */
export interface OfficialWordPageResult {
  pageInfo?: PageResult<OfficialWordItem>
  [key: string]: unknown
}

/** 发文字号查询参数（旧 officialDocument.vue:246-253 固定 pageNo/pageSize） */
export interface OfficialWordPageParams {
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 发文字号新增/修改载荷（旧 officialDocument.vue:190-194 组装的四个字段） */
export interface OfficialWordSavePayload {
  orgId?: number | string
  word?: string
  serial?: number | string
  seqId?: number | string
}

/** 分页查询发文字号：POST /administrator/officialWord/info（OfficeGenerationWordController.java:53-67） */
export function pageOfficialWordApi(
  params?: OfficialWordPageParams
): Promise<OfficialWordPageResult> {
  return http.post<OfficialWordPageResult>('/administrator/officialWord/info', params)
}

/** 新增发文字号：POST /administrator/officialWord/save（OfficeGenerationWordController.java:25-38） */
export function saveOfficialWordApi(payload: OfficialWordSavePayload): Promise<unknown> {
  return http.post<unknown>('/administrator/officialWord/save', payload)
}

/** 修改发文字号：POST /administrator/officialWord/update（OfficeGenerationWordController.java:40-45） */
export function updateOfficialWordApi(payload: OfficialWordSavePayload): Promise<unknown> {
  return http.post<unknown>('/administrator/officialWord/update', payload)
}

/** 删除发文字号：GET /administrator/officialWord/remove?seqId=（OfficeGenerationWordController.java:47-51） */
export function removeOfficialWordApi(seqId: number | string): Promise<unknown> {
  return http.get<unknown>('/administrator/officialWord/remove', { seqId })
}

/** 顺序号批量归零：GET /administrator/officialWord/makeZero（OfficeGenerationWordController.java:72-76） */
export function makeZeroOfficialWordApi(): Promise<unknown> {
  return http.get<unknown>('/administrator/officialWord/makeZero')
}
