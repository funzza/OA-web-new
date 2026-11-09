/**
 * 电子签章管理模块接口（任务卡 T-0029）
 * 覆盖路由：/signatureManagement、/signatureManagement/SignRecord、/signatureManagement/SignSetting、
 * /signatureManagement/SealSetting、/signatureManagement/EntitySetting、/signatureManagement/SignFlowManage
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/signatureManagement/index.js:7-56（6 条路由，LI-104 根重定向修正）
 * - src/views/signatureManagement/SignRecord.vue:283,335（签章记录与机构列表）
 * - src/views/signatureManagement/SignSetting.vue:164-186（签章设置开关与基础/主体配置）
 * - src/views/signatureManagement/SealSetting.vue:342-429（印章设置增删改与启停用）
 * - src/views/signatureManagement/EntitySetting.vue:234-291（签章主体增删与启停用）
 * - src/views/signatureManagement/SignFlowManage.vue:307-397 与 SignFlowDetailModal.vue（签章流程管理）
 * 对照后端：
 * - EsignSealController.java:157-323、SysOrgController.java:49-62
 * - EsignSettingController.java:34-111
 * - SealSettingController.java:30-96、EntitySettingController.java:35-89
 * - EsignFlowController.java:38-149
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/* ------------------------------------------------------------------ */
/* 一、签章记录（/signatureManagement/SignRecord）                      */
/* ------------------------------------------------------------------ */

/** 签章附件行契约（后端 sys/dto/FileInfo.java：fileId/fileName/filePath） */
export interface SignAttachItem {
  fileId?: number | string
  fileName?: string
  filePath?: string
  [key: string]: unknown
}

/** 签章记录行契约（POST /esignSeal/pageList 的 data.list 行，后端 dto/SignatureInfo.java:14-31） */
export interface SignRecordItem {
  createManName?: string
  createOrgName?: string
  createOrgId?: number | string
  wfId?: number | string
  wfType?: string
  wfInstId?: number | string
  wfInstName?: string
  projectName?: string
  contractCategoryName?: string
  contractNum?: string
  contractName?: string
  createTime?: string
  signFileNum?: number | string
  originalAttachList?: SignAttachItem[]
  signedAttachList?: SignAttachItem[]
  [key: string]: unknown
}

/**
 * 签章记录分页查询参数
 * 注意：后端 EsignSealController.pageList:163-182 对 createName/wfInstName/projectName/
 * contractCategory/contractNum/contractName 直接 .toString()，任一字符串键缺失即 NPE，
 * 故六个字符串键必须始终随载荷发送（旧前端 paramData 同样恒传，含无入口的 contractNum）
 */
export interface SignRecordPageParams {
  pageNo?: number
  pageSize?: number
  createName?: string
  createOrgId?: number | null
  wfId?: number | null
  wfInstName?: string
  projectName?: string
  contractCategory?: string
  contractNum?: string
  contractName?: string
  startTime?: string | null
  endTime?: string | null
  [key: string]: unknown
}

/** 机构下拉项契约（GET /sm/org/listOrg，后端 sys/dto/OrgIdAndNameDto.java） */
export interface OrgIdAndNameItem {
  orgId?: number | string
  orgName?: string
  [key: string]: unknown
}

/**
 * 分页查询签章记录
 * 路径：POST /esignSeal/pageList
 * 对照旧 SignRecord.vue:283 与后端 EsignSealController.java:157-158
 */
export function pageSignRecordApi(
  params: SignRecordPageParams
): Promise<PageResult<SignRecordItem>> {
  return http.post<PageResult<SignRecordItem>>('/esignSeal/pageList', params)
}

/**
 * 获取机构列表（签章记录查询栏"申请人所属部门"下拉）
 * 路径：GET /sm/org/listOrg
 * 对照旧 SignRecord.vue:335 与后端 SysOrgController.java:49-62（空列表时后端返回 data 为 null，统一归一为 []）
 */
export async function listOrgApi(): Promise<OrgIdAndNameItem[]> {
  const res = await http.get<OrgIdAndNameItem[] | null>('/sm/org/listOrg')
  return Array.isArray(res) ? res : []
}

/* ------------------------------------------------------------------ */
/* 二、签章设置（/signatureManagement/SignSetting）                     */
/* ------------------------------------------------------------------ */

/**
 * 签章设置信息契约（GET /esignSettingController/getSettingInfo）
 * 后端 EsignSettingController.java:66-83 返回前将 id/eSignAppId/eSignAppSecret/eSignHost/eSignOrgId 置空，
 * 仅 signingEntity/transactor/transactorPhone 等有效；空库时直接返回 null，统一归一为 {}
 */
export interface EsignSettingInfo {
  signingEntity?: string
  transactor?: string
  transactorPhone?: string
  enableOnlineSignature?: boolean
  [key: string]: unknown
}

/** 基础设置更新请求体（后端 :34-47 为 if/else if 单键更新，每次仅传一个字段） */
export interface EsignBaseSettingPayload {
  eSignAppId?: string
  eSignAppSecret?: string
  eSignHost?: string
  eSignOrgId?: string
  [key: string]: unknown
}

/** 主体设置更新请求体（后端 :53-59 读取三个键） */
export interface EsignEntitySettingPayload {
  signingEntity?: string
  transactor?: string
  transactorPhone?: string
  [key: string]: unknown
}

/**
 * 查询线上签章启用状态
 * 路径：GET /esignSettingController/getEnableStatus
 * 对照旧 SignSetting.vue:169 与后端 EsignSettingController.java:104-111（空库返回 data 为 null，归一为 false）
 */
export async function getEsignEnableStatusApi(): Promise<boolean> {
  const res = await http.get<boolean | null>('/esignSettingController/getEnableStatus')
  return Boolean(res)
}

/**
 * 切换线上签章启用状态（服务端取反，无参数）
 * 路径：GET /esignSettingController/enableStatusSwitch
 * 对照旧 SignSetting.vue:164 与后端 EsignSettingController.java:85-103
 */
export function switchEsignEnableStatusApi(): Promise<unknown> {
  return http.get('/esignSettingController/enableStatusSwitch')
}

/**
 * 查询签章设置信息
 * 路径：GET /esignSettingController/getSettingInfo
 * 对照旧 SignSetting.vue:176 与后端 EsignSettingController.java:66-83
 */
export async function getEsignSettingInfoApi(): Promise<EsignSettingInfo> {
  const res = await http.get<EsignSettingInfo | null>('/esignSettingController/getSettingInfo')
  return res ?? {}
}

/**
 * 更新基础设置（易签宝应用ID/应用密钥/接口域名/企业ID，单字段提交）
 * 路径：POST /esignSettingController/baseSettingUpdate
 * 对照旧 SignSetting.vue:185-186 与后端 EsignSettingController.java:34-51
 */
export function updateEsignBaseSettingApi(payload: EsignBaseSettingPayload): Promise<unknown> {
  return http.post('/esignSettingController/baseSettingUpdate', payload)
}

/**
 * 更新签章主体设置（签章主体/经办人/经办人电话）
 * 路径：POST /esignSettingController/entitySettingUpdate
 * 对照旧 SignSetting.vue:260 与后端 EsignSettingController.java:53-64
 */
export function updateEsignEntitySettingApi(payload: EsignEntitySettingPayload): Promise<unknown> {
  return http.post('/esignSettingController/entitySettingUpdate', payload)
}

/* ------------------------------------------------------------------ */
/* 三、印章设置（/signatureManagement/SealSetting）                     */
/* ------------------------------------------------------------------ */

/** 印章行契约（POST /sealSetting/pageList 的 data.list 行，后端 dto/DefSealInfoExtend.java 扩展两个名称字段） */
export interface SealSettingItem {
  seqId?: number | string
  sealCode?: string
  sealName?: string
  sealType?: number | string
  ownershipOfSeal?: string
  relevanceEntity?: number | string | null
  remark?: string
  createMan?: number | string
  createTime?: string
  modifyMan?: number | string
  modifyTime?: string
  state?: number | string
  deleteMark?: number | string
  createManName?: string
  relevanceEntityName?: string
  [key: string]: unknown
}

/** 印章分页查询参数（对齐旧 SealSetting.vue:152-160 的 paramData，state 仅嵌入态传） */
export interface SealSettingPageParams {
  pageNo?: number
  pageSize?: number
  sealCode?: string
  sealName?: string
  sealType?: number | string
  ownershipOfSeal?: string
  state?: number | string
  [key: string]: unknown
}

/** 印章新增/修改请求体（后端 domain/DefSealInfo.java；save 凭 seqId 是否为空分流增改） */
export interface SealSettingPayload {
  seqId?: number | string | null
  sealCode?: string
  sealName?: string
  sealType?: number | string
  ownershipOfSeal?: string
  relevanceEntity?: number | string | null
  remark?: string
  [key: string]: unknown
}

/** 印章关联主体更新请求体（后端 update 为 updateByPrimaryKeySelective，仅传主键与变更字段） */
export interface SealRelevancePayload {
  seqId: number | string
  relevanceEntity: number | string
}

/**
 * 分页查询印章
 * 路径：POST /sealSetting/pageList
 * 对照旧 SealSetting.vue:362 与后端 SealSettingController.java:85-96
 */
export function pageSealSettingApi(
  params: SealSettingPageParams
): Promise<PageResult<SealSettingItem>> {
  return http.post<PageResult<SealSettingItem>>('/sealSetting/pageList', params)
}

/**
 * 新增/修改印章（新增与编辑均走 save，后端凭 seqId 分流）
 * 路径：POST /sealSetting/save
 * 对照旧 SealSetting.vue:342 与后端 SealSettingController.java:30-48
 */
export function saveSealApi(payload: SealSettingPayload): Promise<unknown> {
  return http.post('/sealSetting/save', payload)
}

/**
 * 更新印章（关联签章主体）
 * 路径：POST /sealSetting/update
 * 对照旧 SealSetting.vue:425 与后端 SealSettingController.java:79-83
 */
export function updateSealApi(payload: SealRelevancePayload): Promise<unknown> {
  return http.post('/sealSetting/update', payload)
}

/**
 * 停用印章（请求体为裸 Long）
 * 路径：POST /sealSetting/disable
 * 对照旧 SealSetting.vue:378 与后端 SealSettingController.java:64-70
 */
export function disableSealApi(sealId: number | string): Promise<unknown> {
  return http.post('/sealSetting/disable', sealId)
}

/**
 * 启用印章（请求体为裸 Long）
 * 路径：POST /sealSetting/enable
 * 对照旧 SealSetting.vue:388 与后端 SealSettingController.java:71-77
 */
export function enableSealApi(sealId: number | string): Promise<unknown> {
  return http.post('/sealSetting/enable', sealId)
}

/**
 * 删除印章（逻辑删除，请求体为裸 Long）
 * 路径：POST /sealSetting/delete
 * 对照旧 SealSetting.vue:398 与后端 SealSettingController.java:56-62
 */
export function deleteSealApi(sealId: number | string): Promise<unknown> {
  return http.post('/sealSetting/delete', sealId)
}

/* ------------------------------------------------------------------ */
/* 四、签章主体设置（/signatureManagement/EntitySetting）               */
/* ------------------------------------------------------------------ */

/** 签章主体行契约（POST /EntitySetting/pageList 的 data.list 行，后端 dto/ESignEntityExtend.java） */
export interface EntitySettingItem {
  seqId?: number | string
  orgId?: string
  orgName?: string
  transactorName?: string
  transactorPhone?: string
  createMan?: number | string
  createTime?: string
  modifyMan?: number | string
  modifyTime?: string
  state?: number | string
  deleteMark?: number | string
  remark?: string
  entryManName?: string
  [key: string]: unknown
}

/** 签章主体分页查询参数（对齐旧 EntitySetting.vue:92-95 的 paramData，无筛选项） */
export interface EntitySettingPageParams {
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 签章主体新增/修改请求体（后端 domain/ESignEntity.java；save 凭 seqId 是否为空分流增改） */
export interface EntitySettingPayload {
  seqId?: number | string | null
  orgId?: string
  orgName?: string
  transactorName?: string
  transactorPhone?: string
  remark?: string
  [key: string]: unknown
}

/**
 * 分页查询签章主体（路径保留大写 /EntitySetting，与旧前端及后端 RequestMapping 一致）
 * 路径：POST /EntitySetting/pageList
 * 对照旧 EntitySetting.vue:253 与后端 EntitySettingController.java:78-89
 */
export function pageEntitySettingApi(
  params: EntitySettingPageParams
): Promise<PageResult<EntitySettingItem>> {
  return http.post<PageResult<EntitySettingItem>>('/EntitySetting/pageList', params)
}

/**
 * 新增/修改签章主体（后端凭 seqId 分流）
 * 路径：POST /EntitySetting/save
 * 对照旧 EntitySetting.vue:234 与后端 EntitySettingController.java:35-52
 */
export function saveEntityApi(payload: EntitySettingPayload): Promise<unknown> {
  return http.post('/EntitySetting/save', payload)
}

/**
 * 停用签章主体（请求体为裸 Long）
 * 路径：POST /EntitySetting/disable
 * 对照旧 EntitySetting.vue:265 与后端 EntitySettingController.java:63-69
 */
export function disableEntityApi(entityId: number | string): Promise<unknown> {
  return http.post('/EntitySetting/disable', entityId)
}

/**
 * 启用签章主体（请求体为裸 Long）
 * 路径：POST /EntitySetting/enable
 * 对照旧 EntitySetting.vue:276 与后端 EntitySettingController.java:70-76
 */
export function enableEntityApi(entityId: number | string): Promise<unknown> {
  return http.post('/EntitySetting/enable', entityId)
}

/**
 * 删除签章主体（逻辑删除，请求体为裸 Long）
 * 路径：POST /EntitySetting/delete
 * 对照旧 EntitySetting.vue:286 与后端 EntitySettingController.java:55-61
 */
export function deleteEntityApi(entityId: number | string): Promise<unknown> {
  return http.post('/EntitySetting/delete', entityId)
}

/* ------------------------------------------------------------------ */
/* 五、签章流程管理（/signatureManagement/SignFlowManage）              */
/* ------------------------------------------------------------------ */

/** 签署人子表契约（后端 dto/SignFlowDetailVo.java:51-66 的 Signer） */
export interface SignFlowSigner {
  signOrder?: number
  signerType?: number
  psnName?: string
  accountMobile?: string
  orgName?: string
  signStatus?: number
  signStatusDesc?: string
  statusUpdateTimeStr?: string
  [key: string]: unknown
}

/** 签章流程行契约（POST /esignFlow/signFlowList 的 data.list 行，后端 dto/SignFlowVo.java:10-39） */
export interface SignFlowItem {
  flowId?: string
  flowTitle?: string
  flowCreateMan?: number | string
  flowCreateManName?: string
  flowCreateEnt?: string
  flowCreateEntName?: string
  projectId?: number | string
  projectName?: string
  flowStartTime?: string
  flowEndTime?: string
  flowStatus?: number
  flowStatusStr?: string
  orgInitiator?: string
  orgInitiatorName?: string
  wfId?: number | string
  wfInstId?: number | string
  wfInstName?: string
  flowType?: string
  [key: string]: unknown
}

/**
 * 签章流程分页查询参数
 * 注意：后端 EsignFlowServiceImpl.buildFlowListQuery:169-185 仅消费 pageNo/pageSize/signFlowStatus/
 * signFlowStartTimeFrom/signFlowStartTimeTo（值须为 Integer/Long/List）；
 * signFlowFinishTimeFrom/To 与 initiatorOrgId 后端不读，旧前端原样发送，按接口契约零改动保留
 */
export interface SignFlowPageParams {
  pageNo?: number
  pageSize?: number
  signFlowStatus?: number[]
  signFlowStartTimeFrom?: number | string
  signFlowStartTimeTo?: number | string
  signFlowFinishTimeFrom?: number | string
  signFlowFinishTimeTo?: number | string
  initiatorOrgId?: string
  [key: string]: unknown
}

/** 签章流程详情契约（后端 dto/SignFlowDetailVo.java:13-48） */
export interface SignFlowDetail {
  signFlowTitle?: string
  initiatorOrgName?: string
  signFlowExpireTimeStr?: string
  signFlowStatus?: number
  signFlowDescription?: string
  signFlowStartTimeStr?: string
  signFlowFinishTimeStr?: string
  signers?: SignFlowSigner[]
  wfId?: number | string
  wfInstId?: number | string
  wfInstName?: string
  flowCreateMan?: number | string
  flowCreateManName?: string
  projectId?: number | string
  projectName?: string
  rescissionStatus?: string
  originalAttachList?: SignAttachItem[]
  signedAttachList?: SignAttachItem[]
  [key: string]: unknown
}

/** 发起解约响应契约（后端 dto/RescindFlowResponse.java:10-18；旧前端取 res.data.data.rescissionUrl） */
export interface RescindFlowResponse {
  code?: number
  message?: string
  data?: {
    rescissionUrl?: string
    rescissionShortUrl?: string
    [key: string]: unknown
  }
  [key: string]: unknown
}

/**
 * 分页查询签章流程
 * 路径：POST /esignFlow/signFlowList
 * 对照旧 SignFlowManage.vue:391 与后端 EsignFlowController.java:38-54
 * （后端 FlowListResponse 为空时返回 data 为 null，统一归一为空分页）
 */
export async function pageSignFlowApi(
  params: SignFlowPageParams
): Promise<PageResult<SignFlowItem>> {
  const res = await http.post<PageResult<SignFlowItem> | null>('/esignFlow/signFlowList', params)
  return res ?? { list: [], total: 0, pageSize: params.pageSize ?? 10, pages: 0 }
}

/**
 * 查询签章流程详情（请求体为签章流程 ID）
 * 路径：POST /esignFlow/signFlowDetail
 * 对照旧 SignFlowManage.vue:307 与后端 EsignFlowController.java:57-60
 */
export function getSignFlowDetailApi(flowId: number | string): Promise<SignFlowDetail> {
  return http.post<SignFlowDetail>('/esignFlow/signFlowDetail', flowId)
}

/**
 * 催办签章流程（请求体为签章流程 ID）
 * 路径：POST /esignFlow/signFlowUrge
 * 对照旧 SignFlowManage.vue:322 与后端 EsignFlowController.java:87-100
 */
export function urgeSignFlowApi(flowId: number | string): Promise<unknown> {
  return http.post('/esignFlow/signFlowUrge', flowId)
}

/**
 * 撤销签章流程（请求体为签章流程 ID）
 * 路径：POST /esignFlow/signFlowRevoke
 * 对照旧 SignFlowManage.vue:337 与后端 EsignFlowController.java:78-85
 */
export function revokeSignFlowApi(flowId: number | string): Promise<unknown> {
  return http.post('/esignFlow/signFlowRevoke', flowId)
}

/**
 * 发起合同解约（请求体为签章流程 ID；响应携带 e签宝解约签署地址）
 * 路径：POST /esignFlow/initiateRescission
 * 对照旧 SignFlowManage.vue:352-354 与后端 EsignFlowController.java:108-127
 */
export function initiateSignRescissionApi(flowId: number | string): Promise<RescindFlowResponse> {
  return http.post<RescindFlowResponse>('/esignFlow/initiateRescission', flowId)
}
