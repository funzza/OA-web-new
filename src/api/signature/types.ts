/**
 * 电子签章管理模块接口契约类型（任务卡 T-0065 自 src/api/signature/index.ts 拆出）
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
 * T-0065 收紧说明（向后兼容硬约束）：
 * 1. 原 index.ts 内 19 处字符串索引签名全部移除，字段按后端 Java
 *    Domain/DTO 与 Mapper XML 的真实字段名与可空性逐一声明；
 * 2. **所有字段保持可选 `?`**：已合入模块 src/api/flow/hr-staff 与 src/modules/flow/hr-staff
 *    存在赋 `undefined` 与读取的用法（如 SealSettingItem 参与 HrStaffSealItem 赋值），
 *    收紧为必填会破坏编译，故一律维持可选；
 * 3. 数值/主键/枚举字段保留 `number | string` 宽类型：后端 Jackson2Object 全局把 JSON 中的
 *    null 序列化为空字符串 ""（见 config/Jackson2Object.java:20-26），空串到达前端时
 *    与 null 同义，宽类型可无损承载，读取侧必须显式 `val !== '' && val != null` 非空守卫；
 * 4. 时间字段统一为 string：后端 WebMvcConfigurer.java:102 配置 dateFormat 为
 *    yyyy-MM-dd HH:mm:ss，Date 字段序列化为字符串而非时间戳。
 */

/* ------------------------------------------------------------------ */
/* 一、签章记录（/signatureManagement/SignRecord）                      */
/* ------------------------------------------------------------------ */

/** 签章附件行契约（后端 sys/dto/FileInfo.java:12-14：fileId/fileName/filePath） */
export interface SignAttachItem {
  fileId?: number | string
  fileName?: string
  filePath?: string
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
}

/** 机构下拉项契约（GET /sm/org/listOrg，后端 sys/dto/OrgIdAndNameDto.java:11-12） */
export interface OrgIdAndNameItem {
  orgId?: number | string
  orgName?: string
}

/* ------------------------------------------------------------------ */
/* 二、签章设置（/signatureManagement/SignSetting）                     */
/* ------------------------------------------------------------------ */

/**
 * 签章设置信息契约（GET /esignSettingController/getSettingInfo）
 * 后端 EsignSettingController.java:66-83 返回前将 id/eSignAppId/eSignAppSecret/eSignHost/eSignOrgId 置空，
 * 仅 entId/enableOnlineSignature/signingEntity/transactor/transactorPhone 有效；
 * 空库时直接返回 null，统一归一为 {}
 */
export interface EsignSettingInfo {
  entId?: number | string
  enableOnlineSignature?: boolean
  signingEntity?: string
  transactor?: string
  transactorPhone?: string
}

/** 基础设置更新请求体（后端 :34-47 为 if/else if 单键更新，每次仅传一个字段） */
export interface EsignBaseSettingPayload {
  eSignAppId?: string
  eSignAppSecret?: string
  eSignHost?: string
  eSignOrgId?: string
}

/** 主体设置更新请求体（后端 :53-59 读取三个键） */
export interface EsignEntitySettingPayload {
  signingEntity?: string
  transactor?: string
  transactorPhone?: string
}

/* ------------------------------------------------------------------ */
/* 三、印章设置（/signatureManagement/SealSetting）                     */
/* ------------------------------------------------------------------ */

/** 印章行契约（POST /sealSetting/pageList 的 data.list 行，后端 dto/DefSealInfoExtend.java:11-14 扩展两个名称字段） */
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
}

/** 印章新增/修改请求体（后端 domain/DefSealInfo.java:15-63；save 凭 seqId 是否为空分流增改） */
export interface SealSettingPayload {
  seqId?: number | string | null
  sealCode?: string
  sealName?: string
  sealType?: number | string
  ownershipOfSeal?: string
  relevanceEntity?: number | string | null
  remark?: string
}

/** 印章关联主体更新请求体（后端 update 为 updateByPrimaryKeySelective，仅传主键与变更字段） */
export interface SealRelevancePayload {
  seqId: number | string
  relevanceEntity: number | string
}

/* ------------------------------------------------------------------ */
/* 四、签章主体设置（/signatureManagement/EntitySetting）               */
/* ------------------------------------------------------------------ */

/** 签章主体行契约（POST /EntitySetting/pageList 的 data.list 行，后端 dto/ESignEntityExtend.java:13 扩展录入人） */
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
}

/** 签章主体分页查询参数（对齐旧 EntitySetting.vue:92-95 的 paramData，无筛选项） */
export interface EntitySettingPageParams {
  pageNo?: number
  pageSize?: number
}

/** 签章主体新增/修改请求体（后端 domain/ESignEntity.java:13-75；save 凭 seqId 是否为空分流增改） */
export interface EntitySettingPayload {
  seqId?: number | string | null
  orgId?: string
  orgName?: string
  transactorName?: string
  transactorPhone?: string
  remark?: string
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
}

/** 签章流程详情契约（后端 dto/SignFlowDetailVo.java:13-47） */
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
}

/** 发起解约响应契约（后端 dto/RescindFlowResponse.java:12-18；旧前端取 res.data.data.rescissionUrl） */
export interface RescindFlowResponse {
  code?: number
  message?: string
  data?: {
    rescissionUrl?: string
    rescissionShortUrl?: string
  }
}
