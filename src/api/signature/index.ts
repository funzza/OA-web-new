/**
 * 电子签章管理模块接口（任务卡 T-0029；T-0065 拆出 types.ts；T-0077 强类型防腐与债务锚点收口）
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
 * - EsignSealController.java:74-332、EsignServiceImpl.java:278-841、SysOrgController.java:49-63
 * - EsignSettingController.java:34-111
 * - SealSettingController.java:30-96、DefSealInfoMapper.xml:14-47
 * - EntitySettingController.java:29-98、ESignEntityMapper.xml:14-34
 * - EsignFlowController.java:38-149、EsignFlowServiceImpl.java:72-260,403-443
 *
 * 向后兼容铁律（T-0065 / T-0077）：本目录导出符号被已合入的 src/api/flow/hr-staff 与
 * src/modules/flow/hr-staff 导入（getEsignEnableStatusApi、pageSealSettingApi、SealSettingItem、
 * SignAttachItem、SignFlowDetail、SignFlowSigner 等），类型定义于 ./types 并以 export * 重导出，
 * RescindFlowResponse 嵌套 data 结构与外部调用签名保持 100% 兼容。
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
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
 * 对照旧 SignRecord.vue:283 与后端 EsignSealController.java:157-332
 * @backend-debt(BD-005) EsignSealController.java:198-322 调 findAll() 全表拉入内存后手写 subList(fromIndex, toIndex)，当 fromIndex > result.size() 时直接抛 IndexOutOfBoundsException
 * @backend-debt(BD-006) 纯只读分页查询误用 POST Map<String, Object>
 * @backend-debt(BD-048) EsignServiceImpl.java:386,493 硬编码生产回调域名与不一致端口（LI-025）
 * @backend-debt(BD-049) 签章发起线程内 while + Thread.sleep(1000) 阻塞轮询 20s 且异步归档回调无幂等去重锁，易在 online_seal_attach 产生重复记录
 * @backend-debt(BD-193) EsignSealController.java:163,178-182 对 createName/wfInstName/projectName/contractCategory/contractNum/contractName 六键直接 `.toString()`（漏传任一键即 NPE 500），且逐行触发多表 N+1 查询
 * @security-debt(SEC-055) 同控制器 `/esignSeal/*` 回调端点零 HMAC 验签，可被外部伪造合同完签与解约状态污染本列表数据源
 * @security-debt(SEC-056) POST /esignSeal/pageList 缺失 @RequiresPermissions 且 findAll() 零 ent_id 过滤，跨分子公司裸返全集团已盖章合同附件 ID
 */
export function pageSignRecordApi(
  params: SignRecordPageParams
): Promise<PageResult<SignRecordItem>> {
  return http.post<PageResult<SignRecordItem>>('/esignSeal/pageList', params)
}

/**
 * 获取机构列表（签章记录查询栏"申请人所属部门"下拉）
 * 路径：GET /sm/org/listOrg
 * 对照旧 SignRecord.vue:335 与后端 SysOrgController.java:49-63
 * @backend-debt(BD-001) 空列表分支返回无参 Result.success()，经 null -> "" 序列化为空串 ""
 * @backend-debt(BD-007) 有数据时返回 OrgIdAndNameDto[]、空列表时返回空串 ""，由本防腐层统一归一为 []
 * @backend-debt(BD-194) SysOrgController.listOrg 未标注 @RequiresPermissions 且空集合不返标准 `[]`
 */
export async function listOrgApi(): Promise<OrgIdAndNameItem[]> {
  const res = await http.get<OrgIdAndNameItem[] | OaEmptyResult>('/sm/org/listOrg')
  return Array.isArray(res) ? res : []
}

/* ------------------------------------------------------------------ */
/* 二、签章设置（/signatureManagement/SignSetting）                     */
/* ------------------------------------------------------------------ */

/**
 * 查询线上签章启用状态
 * 路径：GET /esignSettingController/getEnableStatus
 * 对照旧 SignSetting.vue:169 与后端 EsignSettingController.java:104-111
 * @backend-debt(BD-001) 空表分支返回无参 Result.success()，序列化为空串 ""（Boolean("") 归一为 false）
 * @backend-debt(BD-012) 控制器路由暴露 Java 类名后缀 `/esignSettingController/*`
 * @backend-debt(BD-195) EsignSettingController 全类直接 `findAll().get(0)` 读取单行全局配置，完全缺失 ent_id 多租户隔离
 * @security-debt(SEC-193) /esignSettingController/getEnableStatus 无权限注解且多租户共享单一开关
 */
export async function getEsignEnableStatusApi(): Promise<boolean> {
  const res = await http.get<boolean | OaEmptyResult>('/esignSettingController/getEnableStatus')
  return Boolean(res)
}

/**
 * 切换线上签章启用状态（服务端取反，无参数，成功返回无参 Result.success()）
 * 路径：GET /esignSettingController/enableStatusSwitch
 * 对照旧 SignSetting.vue:164 与后端 EsignSettingController.java:85-103
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 翻转全局签章开关的高危写操作误用无参 HTTP GET（非幂等取反，并发或重试即反向误关停）
 * @backend-debt(BD-007) 状态切换后未返回切换后的最新布尔状态
 * @backend-debt(BD-195) EsignSettingController.enableStatusSwitch 无 ent_id 隔离，切换即影响全库所有企业
 * @security-debt(SEC-193) GET /esignSettingController/enableStatusSwitch 零权限注解，任意登录账号可一键关停全平台电子签章
 */
export function switchEsignEnableStatusApi(): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/esignSettingController/enableStatusSwitch')
}

/**
 * 查询签章设置信息
 * 路径：GET /esignSettingController/getSettingInfo
 * 对照旧 SignSetting.vue:176 与后端 EsignSettingController.java:66-83
 * @backend-debt(BD-001) Jackson2Object 全局 null -> "" 序列化后 `?? {}` 失效，须显式对象非空守卫
 * @backend-debt(BD-003) EsignSettingController.java:70-71 空表时直接 `return null`（连外层 Result 信封都缺失，返回空 HTTP Body）
 * @backend-debt(BD-195) EsignSettingController.getSettingInfo 采用 `findAll().get(0)` 无 ent_id 租户隔离，且原地置空实体敏感属性再返回
 * @security-debt(SEC-193) GET /esignSettingController/getSettingInfo 零权限注解，任意普通员工可读取平台签章主体与经办人配置
 */
export async function getEsignSettingInfoApi(): Promise<EsignSettingInfo> {
  const res = await http.get<EsignSettingInfo | OaEmptyResult>(
    '/esignSettingController/getSettingInfo'
  )
  return typeof res === 'object' && res !== null ? res : {}
}

/**
 * 更新基础设置（易签宝应用ID/应用密钥/接口域名/企业ID，单字段提交，返回无参 Result.success()）
 * 路径：POST /esignSettingController/baseSettingUpdate
 * 对照旧 SignSetting.vue:185-186 与后端 EsignSettingController.java:34-51
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-007) 更新成功返回空载荷 Result.success()
 * @backend-debt(BD-195) EsignSettingController.java:37-47 在空表时 `findAll().get(0)` 直接抛 IndexOutOfBoundsException，且用 `if / else if` 互斥分支每次仅更新单一字段
 * @security-debt(SEC-193) POST /esignSettingController/baseSettingUpdate 零权限注解且通过 Web 接口直接改写三方平台密钥 AppSecret
 */
export function updateEsignBaseSettingApi(
  payload: EsignBaseSettingPayload
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/esignSettingController/baseSettingUpdate', payload)
}

/**
 * 更新签章主体设置（签章主体/经办人/经办人电话，返回无参 Result.success()）
 * 路径：POST /esignSettingController/entitySettingUpdate
 * 对照旧 SignSetting.vue:260 与后端 EsignSettingController.java:53-64
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-007) 更新成功返回空载荷 Result.success()
 * @backend-debt(BD-195) EsignSettingController.java:55 空表时 `findAll().get(0)` 抛 IndexOutOfBoundsException，且无 ent_id 租户隔离
 * @security-debt(SEC-193) POST /esignSettingController/entitySettingUpdate 零权限注解，任意用户可覆写全局签章主体与经办人手机号
 */
export function updateEsignEntitySettingApi(
  payload: EsignEntitySettingPayload
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/esignSettingController/entitySettingUpdate', payload)
}

/* ------------------------------------------------------------------ */
/* 三、印章设置（/signatureManagement/SealSetting）                     */
/* ------------------------------------------------------------------ */

/**
 * 分页查询印章
 * 路径：POST /sealSetting/pageList
 * 对照旧 SealSetting.vue:362 与后端 SealSettingController.java:85-96
 * @backend-debt(BD-006) 纯只读分页查询误用 POST
 * @backend-debt(BD-196) DefSealInfo 表与 DefSealInfoMapper.xml:14-47 完全无 ent_id 列与租户过滤（且 `:45-47` selectBySealName 误写不存在列 `status = 1`，实际列名为 `state`）
 * @security-debt(SEC-195) POST /sealSetting/pageList 缺失 @RequiresPermissions 注解且全平台共用无租户隔离印章表
 */
export function pageSealSettingApi(
  params: SealSettingPageParams
): Promise<PageResult<SealSettingItem>> {
  return http.post<PageResult<SealSettingItem>>('/sealSetting/pageList', params)
}

/**
 * 新增/修改印章（新增与编辑均走 save，后端凭 seqId 分流，返回无参 Result.success()）
 * 路径：POST /sealSetting/save
 * 对照旧 SealSetting.vue:342 与后端 SealSettingController.java:30-48
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-007) 创建/更新混用同一端点且返回空载荷 Result.success()
 * @backend-debt(BD-009) 直接绑定持久化实体 `@RequestBody DefSealInfo`
 * @backend-debt(BD-196) SealSettingController.save 以 `seqId != null` 混载新增与修改且无 ent_id 隔离
 * @security-debt(SEC-195) POST /sealSetting/save 零权限注解且直绑 DefSealInfo 实体存在 Mass Assignment 风险
 */
export function saveSealApi(payload: SealSettingPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sealSetting/save', payload)
}

/**
 * 更新印章（关联签章主体，返回无参 Result.success()）
 * 路径：POST /sealSetting/update
 * 对照旧 SealSetting.vue:425 与后端 SealSettingController.java:79-83
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-007) 更新成功返回空载荷 Result.success()
 * @backend-debt(BD-009) 直接绑定持久化实体 `@RequestBody DefSealInfo`
 * @backend-debt(BD-196) 与 `/sealSetting/save` 编辑职责重叠且无 ent_id 归属校验
 * @security-debt(SEC-195) POST /sealSetting/update 零权限注解，任意用户可改绑印章关联法人主体
 */
export function updateSealApi(payload: SealRelevancePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sealSetting/update', payload)
}

/**
 * 停用印章（请求体为裸 Long，返回无参 Result.success()）
 * 路径：POST /sealSetting/disable
 * 对照旧 SealSetting.vue:378 与后端 SealSettingController.java:64-70
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 请求体直接声明 `@RequestBody Long sealId` 裸标量而非路径参数或标准 JSON 对象
 * @backend-debt(BD-007) 状态变更返回空载荷 Result.success()
 * @backend-debt(BD-196) SealSettingController.disable 直接 findById 后调用 setState，记录不存在即抛 NPE 500 且无 ent_id 隔离
 * @security-debt(SEC-195) POST /sealSetting/disable 零权限注解，任意用户可停用企业公章/合同章
 */
export function disableSealApi(sealId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sealSetting/disable', sealId)
}

/**
 * 启用印章（请求体为裸 Long，返回无参 Result.success()）
 * 路径：POST /sealSetting/enable
 * 对照旧 SealSetting.vue:388 与后端 SealSettingController.java:71-77
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 请求体为裸标量 `@RequestBody Long sealId`
 * @backend-debt(BD-007) 状态变更返回空载荷 Result.success()
 * @backend-debt(BD-196) SealSettingController.enable 未判空 findById 结果且无 ent_id 隔离
 * @security-debt(SEC-195) POST /sealSetting/enable 零权限注解
 */
export function enableSealApi(sealId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sealSetting/enable', sealId)
}

/**
 * 删除印章（逻辑删除，请求体为裸 Long，返回无参 Result.success()）
 * 路径：POST /sealSetting/delete
 * 对照旧 SealSetting.vue:398 与后端 SealSettingController.java:56-62
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 删除动作误用 POST 传递裸标量 `@RequestBody Long sealId`
 * @backend-debt(BD-007) 删除成功返回空载荷 Result.success()
 * @backend-debt(BD-196) SealSettingController.delete 未判空 findById 结果且无 ent_id 租户隔离
 * @security-debt(SEC-195) POST /sealSetting/delete 零权限注解，任意登录用户可删除企业印章配置
 */
export function deleteSealApi(sealId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sealSetting/delete', sealId)
}

/* ------------------------------------------------------------------ */
/* 四、签章主体设置（/signatureManagement/EntitySetting）               */
/* ------------------------------------------------------------------ */

/**
 * 分页查询签章主体（路径保留大写 /EntitySetting，与旧前端及后端 RequestMapping 一致）
 * 路径：POST /EntitySetting/pageList
 * 对照旧 EntitySetting.vue:253 与后端 EntitySettingController.java:78-89
 * @backend-debt(BD-006) 纯只读分页查询误用 POST
 * @backend-debt(BD-012) 控制器顶层路径采用大驼峰 `/EntitySetting/*` 破坏全站 URL 大小写一致性
 * @backend-debt(BD-197) ESignEntity 表与 ESignEntityMapper.xml:14-34 完全缺失 ent_id 租户列与多租户过滤
 * @security-debt(SEC-195) POST /EntitySetting/pageList 缺失 @RequiresPermissions 注解
 */
export function pageEntitySettingApi(
  params: EntitySettingPageParams
): Promise<PageResult<EntitySettingItem>> {
  return http.post<PageResult<EntitySettingItem>>('/EntitySetting/pageList', params)
}

/**
 * 新增/修改签章主体（后端凭 seqId 分流，返回无参 Result.success()）
 * 路径：POST /EntitySetting/save
 * 对照旧 EntitySetting.vue:234 与后端 EntitySettingController.java:35-52
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-007) 创建与修改共用 save 端点且返回空载荷 Result.success()
 * @backend-debt(BD-009) 直接绑定持久化实体 `@RequestBody ESignEntity`
 * @backend-debt(BD-012) 大驼峰路径 `/EntitySetting/save`
 * @backend-debt(BD-197) EntitySettingController.save 无 ent_id 隔离且直绑实体暴露 state/deleteMark 控制列
 * @security-debt(SEC-195) POST /EntitySetting/save 零权限注解且存在 Mass Assignment 风险
 */
export function saveEntityApi(payload: EntitySettingPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/EntitySetting/save', payload)
}

/**
 * 停用签章主体（请求体为裸 Long，返回无参 Result.success()）
 * 路径：POST /EntitySetting/disable
 * 对照旧 EntitySetting.vue:265 与后端 EntitySettingController.java:63-69
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 请求体为裸标量 `@RequestBody Long entityId`
 * @backend-debt(BD-007) 状态变更返回空载荷 Result.success()
 * @backend-debt(BD-012) 大驼峰路径 `/EntitySetting/disable`
 * @backend-debt(BD-197) EntitySettingController.disable 未判空 findById 结果（不存在抛 NPE 500）且无 ent_id 隔离
 * @security-debt(SEC-195) POST /EntitySetting/disable 零权限注解
 */
export function disableEntityApi(entityId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/EntitySetting/disable', entityId)
}

/**
 * 启用签章主体（请求体为裸 Long，返回无参 Result.success()）
 * 路径：POST /EntitySetting/enable
 * 对照旧 EntitySetting.vue:276 与后端 EntitySettingController.java:70-76
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 请求体为裸标量 `@RequestBody Long entityId`
 * @backend-debt(BD-007) 状态变更返回空载荷 Result.success()
 * @backend-debt(BD-012) 大驼峰路径 `/EntitySetting/enable`
 * @backend-debt(BD-197) EntitySettingController.enable 未判空 findById 结果且无 ent_id 隔离
 * @security-debt(SEC-195) POST /EntitySetting/enable 零权限注解
 */
export function enableEntityApi(entityId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/EntitySetting/enable', entityId)
}

/**
 * 删除签章主体（逻辑删除，请求体为裸 Long，返回无参 Result.success()）
 * 路径：POST /EntitySetting/delete
 * 对照旧 EntitySetting.vue:286 与后端 EntitySettingController.java:55-61
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 删除动作误用 POST 传递裸标量 `@RequestBody Long entityId`
 * @backend-debt(BD-007) 删除成功返回空载荷 Result.success()
 * @backend-debt(BD-012) 大驼峰路径 `/EntitySetting/delete`
 * @backend-debt(BD-197) EntitySettingController.delete 未判空 findById 结果且无 ent_id 隔离
 * @security-debt(SEC-195) POST /EntitySetting/delete 零权限注解，任意用户可删除法人签章主体
 */
export function deleteEntityApi(entityId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/EntitySetting/delete', entityId)
}

/* ------------------------------------------------------------------ */
/* 五、签章流程管理（/signatureManagement/SignFlowManage）              */
/* ------------------------------------------------------------------ */

/**
 * 分页查询签章流程
 * 路径：POST /esignFlow/signFlowList
 * 对照旧 SignFlowManage.vue:391 与后端 EsignFlowController.java:38-54
 * @backend-debt(BD-001) 空响应分支返回 Result.success()，经 null -> "" 序列化为空串 ""，须显式对象非空守卫
 * @backend-debt(BD-006) 纯只读列表查询误用 POST Map<String, Object>
 * @backend-debt(BD-007) 有数据时返回分页结构、e签宝空响应时返回空串 ""，由本防腐层统一归一为空分页
 * @backend-debt(BD-198) EsignFlowServiceImpl.java:72-92,169-185 同步直连 e签宝 `/v3/sign-flow/sign-flow-list` 无本地 ent_id 租户隔离，且 buildFlowListQuery 静默丢弃前端传入的 signFlowFinishTimeFrom/To 与 initiatorOrgId（并对时间戳用 `instanceof Long` 误过滤 Integer 值）
 * @security-debt(SEC-194) POST /esignFlow/signFlowList 零权限注解，任意员工可枚举企业全量电子签章流程列表
 */
export async function pageSignFlowApi(
  params: SignFlowPageParams
): Promise<PageResult<SignFlowItem>> {
  const res = await http.post<PageResult<SignFlowItem> | OaEmptyResult>(
    '/esignFlow/signFlowList',
    params
  )
  return typeof res === 'object' && res !== null
    ? res
    : { list: [], total: 0, pageSize: params.pageSize ?? 10, pages: 0 }
}

/**
 * 查询签章流程详情（请求体为裸签章流程 ID）
 * 路径：POST /esignFlow/signFlowDetail
 * 对照旧 SignFlowManage.vue:307 与后端 EsignFlowController.java:57-60
 * @backend-debt(BD-001) 空结果时经 null -> "" 序列化为空串 ""，由本防腐层统一归一为空对象 `{}`
 * @backend-debt(BD-006) 详情查询误用 POST `@RequestBody String signFlowId` 裸字符串请求体
 * @backend-debt(BD-199) EsignFlowServiceImpl.signFlowDetail（:95-106）手工剥离请求体双引号并同步查询三方详情，缺本地租户与经办人核验
 * @security-debt(SEC-194) POST /esignFlow/signFlowDetail 零权限注解且无合同归属校验，可越权调取签署人手机号及合同原件
 */
export async function getSignFlowDetailApi(flowId: number | string): Promise<SignFlowDetail> {
  const res = await http.post<SignFlowDetail | OaEmptyResult>('/esignFlow/signFlowDetail', flowId)
  return typeof res === 'object' && res !== null ? res : {}
}

/**
 * 催办签章流程（请求体为裸签章流程 ID，返回 `Result.success("催签成功")`）
 * 路径：POST /esignFlow/signFlowUrge
 * 对照旧 SignFlowManage.vue:322 与后端 EsignFlowController.java:87-100
 * @backend-debt(BD-006) 接收 `@RequestBody String signFlowId` 并手写 `replaceAll("^\"|\"$", "")` 剥引号
 * @backend-debt(BD-007) 返回提示字符串 `"催签成功"`
 * @backend-debt(BD-199) EsignFlowServiceImpl.flowUrge 未校验流程所属企业与发起人权限即向外部签署人下发催签短信
 * @security-debt(SEC-194) POST /esignFlow/signFlowUrge 零权限注解，可被滥用对任意合同签署方高频发送催办短信
 */
export function urgeSignFlowApi(flowId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/esignFlow/signFlowUrge', flowId)
}

/**
 * 撤销签章流程（请求体为裸签章流程 ID）
 * 路径：POST /esignFlow/signFlowRevoke
 * 对照旧 SignFlowManage.vue:337 与后端 EsignFlowController.java:78-85
 * @backend-debt(BD-002) EsignFlowServiceImpl.java:123-135 在 e签宝返回非 0 错误码时仍走 `Result.success(response.getMessage())` 返回 `code=0` 假成功！
 * @backend-debt(BD-006) 接收 `@RequestBody String signFlowId` 并手工正则剥离 JSON 双引号
 * @backend-debt(BD-199) flowRevoke 吞没三方撤销失败状态码为 HTTP 200 + `code=0` 文本消息，前端须警惕业务假成功
 * @security-debt(SEC-194) POST /esignFlow/signFlowRevoke 零权限注解且无归属核验，任意登录用户可强行撤销他人劳动/工程合同签署流
 */
export function revokeSignFlowApi(flowId: number | string): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/esignFlow/signFlowRevoke', flowId)
}

/**
 * 发起合同解约（请求体为裸签章流程 ID；响应携带双层嵌套 e签宝解约签署地址）
 * 路径：POST /esignFlow/initiateRescission
 * 对照旧 SignFlowManage.vue:352-354 与后端 EsignFlowController.java:108-127
 * @backend-debt(BD-003) EsignFlowController.initiateRescission 将三方 `RescindFlowResponse { code, message, data: { rescissionUrl } }` 再塞入 `Result.data` 形成双层 `data.data` 信封
 * @backend-debt(BD-006) 接收 `@RequestBody String signFlowId` 并手写 `replaceAll("^\"|\"$", "")` 剥引号
 * @backend-debt(BD-199) EsignFlowServiceImpl.rescission（:154-166，参数组装 buildRescissionQuery 位于 :403-427）未做本地解约前置状态锁、缓存空判与幂等保护，直接透传三方原始响应体
 * @security-debt(SEC-016) 返回的外部跳转地址 `rescissionUrl` 在视图打开前须做 http/https 协议白名单与 noopener 隔离（Phase 2 `T-0083` 收口）
 * @security-debt(SEC-194) POST /esignFlow/initiateRescission 零权限注解且无合同归属校验，任意登录用户可对已归档合同发起法定解约
 */
export function initiateSignRescissionApi(flowId: number | string): Promise<RescindFlowResponse> {
  return http.post<RescindFlowResponse>('/esignFlow/initiateRescission', flowId)
}
