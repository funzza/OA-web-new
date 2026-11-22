/**
 * 信息管理与寻呼消息中心模块接口（任务卡 T-0020 / T-0062 类型收紧）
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
 * - 实体与 DTO：StmInfo.java、StmInfoExtend.java、StmInfoAttach.java、StmInfoOrg.java、
 *   StmInfoUser.java、DefInfoMod.java、DefInfoModAttach.java、InfoModDto.java、WfInfoMsg.java、
 *   WfBaseMsg.java、StmMsg.java、MsgDto.java、ReceiveDto.java、FileInfo.java、
 *   OfficeGenerationWord.java、OfficeGenerationWordDto.java
 * - Mapper XML：busi/{StmInfoMapper,StmInfoAttachMapper,StmInfoOrgMapper,StmInfoUserMapper,
 *   DefInfoModMapper,DefInfoModAttachMapper}.xml、msg/{StmMsgMapper,StmMsgReceiveMapper,
 *   StmMsgAttachMapper}.xml、administrative/OfficeGenerationWordMapper.xml
 *
 * 复用既有 api 模块（按 AGENTS.md §4「接口契约零改动」与本卡 §3.2 约定，不重复造薄封装）：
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
/* 信息列表 / 信息管理（/busi/info/pageInfo、/busi/info/removeInfo）      */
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
  wfBaseMsg?: WfBaseMsgItem
  orgs?: InfoOrgItem[]
  receives?: InfoReceiveItem[]
  info?: Partial<InfoListItem>
}

/* ------------------------------------------------------------------ */
/* 信息模板管理（/busi/info/pageMod 等）                                  */
/* ------------------------------------------------------------------ */

/**
 * 信息模板行契约（pageMod / getMod 列表行）
 * 字段取自 DefInfoMod.java:12-72 全字段 + InfoModDto.java:15-17 扩展字段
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

/**
 * 发送寻呼消息
 * 路径：POST /msg/sendMsg
 * 对照旧 store/modules/info/comm/index.js:21-23 与 MsgController.java:46-53
 */
export function sendMsgApi(payload: SendMsgPayload): Promise<unknown> {
  return http.post<unknown>('/msg/sendMsg', payload)
}

/** 分页查询寻呼消息：POST /msg/pageMsg（MsgController.java:63-67，响应为 PageInfo；慢查询交由表格局部 loading 承接，避免全屏遮罩阻塞导航） */
export function pageMsgApi(params?: MsgPageParams): Promise<PageResult<MsgListItem>> {
  return http.post<PageResult<MsgListItem>>('/msg/pageMsg', params, { showLoading: false })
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
