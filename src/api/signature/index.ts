/**
 * 电子签章管理模块接口（任务卡 T-0029；T-0065 拆出 types.ts 并收紧契约）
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
 *
 * 向后兼容铁律（T-0065）：本目录导出符号被已合入的 src/api/flow/hr-staff 与
 * src/modules/flow/hr-staff 导入（getEsignEnableStatusApi、pageSealSettingApi、SealSettingItem、
 * SignAttachItem、SignFlowDetail、SignFlowSigner 等），类型拆至 ./types 后以 export * 重导出，
 * 导出名、字段名与可空性语义、函数签名（参数个数/类型/返回 Promise 泛型）保持不变。
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type {
  EntitySettingItem,
  EntitySettingPageParams,
  EntitySettingPayload,
  EsignBaseSettingPayload,
  EsignEntitySettingPayload,
  EsignSettingInfo,
  OrgIdAndNameItem,
  RescindFlowResponse,
  SealRelevancePayload,
  SealSettingItem,
  SealSettingPageParams,
  SealSettingPayload,
  SignFlowDetail,
  SignFlowItem,
  SignFlowPageParams,
  SignRecordItem,
  SignRecordPageParams
} from './types'

export * from './types'

/* ------------------------------------------------------------------ */
/* 一、签章记录（/signatureManagement/SignRecord）                      */
/* ------------------------------------------------------------------ */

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
 * 空库归一：后端空库返回 null（:70-71），经 Jackson2Object 全局 null→"" 序列化后
 * http 拦截器解包得到的是空字符串 ""（src/core/http/instance.ts:231），`?? {}` 对 "" 不触发，
 * 故必须显式对象非空守卫（T-0065 加固铁律④）
 */
export async function getEsignSettingInfoApi(): Promise<EsignSettingInfo> {
  const res = await http.get<EsignSettingInfo | null | string>(
    '/esignSettingController/getSettingInfo'
  )
  return typeof res === 'object' && res !== null ? res : {}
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

/**
 * 分页查询签章流程
 * 路径：POST /esignFlow/signFlowList
 * 对照旧 SignFlowManage.vue:391 与后端 EsignFlowController.java:38-54
 * 空响应归一：后端 FlowListResponse 为空时返回 Result.success()（:45，data 为 null），
 * 经 Jackson2Object 全局 null→"" 序列化后 http 解包得到空字符串 ""
 * （src/core/http/instance.ts:231），`?? 空分页` 对 "" 不触发，故改为显式对象非空守卫（铁律④）
 */
export async function pageSignFlowApi(
  params: SignFlowPageParams
): Promise<PageResult<SignFlowItem>> {
  const res = await http.post<PageResult<SignFlowItem> | null | string>(
    '/esignFlow/signFlowList',
    params
  )
  return typeof res === 'object' && res !== null
    ? res
    : { list: [], total: 0, pageSize: params.pageSize ?? 10, pages: 0 }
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
