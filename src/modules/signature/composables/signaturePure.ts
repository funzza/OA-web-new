/**
 * 电子签章管理模块纯函数
 * 全部为无副作用纯函数，供视图与组件复用，便于单测（任务卡 T-0029 §3.2）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 * LI-104-②：关联 OA 流程路径归一化（剥离旧 '#' + flowPath 硬编码前缀）
 * LI-104-③：签章流程时间参数组装（旧 getData 毫秒转换语义）与启停用状态判定
 */

import type {
  SealRelevancePayload,
  SealSettingPageParams,
  SealSettingPayload,
  EntitySettingPayload,
  SignFlowPageParams,
  SignRecordPageParams
} from '@/api/signature'
import {
  CONTRACT_WF_ID_LIST,
  DEFAULT_SIGN_FLOW_STATUS,
  SEAL_TYPE_OPTIONS,
  STAFF_CONTRACT_SIGN_APPLY_WF_ID,
  STAFF_CONTRACT_SIGN_URL,
  CONTRACT_WF_URL,
  type EntityFormModel,
  type SealFormModel,
  type SignFlowQuery
} from '../types'

/** 表单校验结果 */
export interface FieldCheckResult {
  valid: boolean
  message: string
}

/** 签章记录查询模型（对齐旧 SignRecord.vue:142-155 的 paramData；机构/流程类别允许字符串回填） */
export interface SignRecordQueryModel {
  pageNo: number
  pageSize: number
  createName: string
  createOrgId: number | string | null
  wfId: number | string | null
  wfInstName: string
  projectName: string
  contractCategory: string
  contractNum: string
  contractName: string
  startTime: string | null
  endTime: string | null
}

/** 印章设置查询模型（对齐旧 SealSetting.vue:152-160 的 paramData） */
export interface SealSettingQueryModel {
  pageNo: number
  pageSize: number
  sealCode: string
  sealName: string
  sealType: number | string
  ownershipOfSeal: string
  state: number | string
}

/* ------------------------------------------------------------------ */
/* 一、LI-104-②：关联 OA 流程路径归一化                                 */
/* ------------------------------------------------------------------ */

/**
 * 剥离路径前导 '#' 前缀（LI-104-②）
 * 对照旧 SignFlowManage.vue:428 与 SignFlowDetailModal.vue:201 的 window.open('#' + flowPath + wfInstId)：
 * 旧系统 hash 模式下靠 '#' 前缀拼串；新仓统一走 vue-router 的 router.resolve(path).href，
 * 由纯函数先行剥离前导 '#'（多 '#' 与空白一并清理），保证 History/hash 两种模式下均正确
 */
export function normalizeHashPath(path: unknown): string {
  return String(path ?? '')
    .trim()
    .replace(/^#+/, '')
}

/**
 * 关联 OA 流程跳转路径映射（LI-104-②）
 * 对照旧 SignRecord.vue:297-311（仅合同类 8 个 wfId）与 SignFlowManage.vue:416-429 /
 * SignFlowDetailModal.vue:189-202（合同类 8 个 wfId + 员工合同签申 wfId）；
 * 无匹配时返回空串，由调用方守卫不跳转（旧代码会 push/window.open 拼接出的数字路径落入 404）
 */
export function buildSignFlowPath(wfId: unknown, wfInstId: unknown): string {
  const id = Number(wfId)
  if (CONTRACT_WF_ID_LIST.some((item) => Number(item.wfId) === id)) {
    return `${CONTRACT_WF_URL}${wfInstId ?? ''}`
  }
  if (id === STAFF_CONTRACT_SIGN_APPLY_WF_ID) {
    return `${STAFF_CONTRACT_SIGN_URL}${wfInstId ?? ''}`
  }
  return ''
}

/* ------------------------------------------------------------------ */
/* 二、查询载荷组装（接口契约零改动）                                    */
/* ------------------------------------------------------------------ */

/** id 筛选项归一：空串/null/undefined 归一为 null（后端对 createOrgId 强转 Long，空串会 ClassCastException） */
export function toIdOrNull(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) {
    return null
  }
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

/**
 * 签章记录查询载荷
 * 后端 EsignSealController.pageList:163-182 对六个字符串键直接 .toString()，缺失即 NPE，
 * 故 createName/wfInstName/projectName/contractCategory/contractNum/contractName 恒传（旧前端同）；
 * startTime/endTime 为 'YYYY-MM-DD' 字符串或 null（旧模板绑定 endTime，paramData 的 entTime 为死键不迁）
 */
export function buildSignRecordQuery(query: SignRecordQueryModel): SignRecordPageParams {
  return {
    pageNo: query.pageNo,
    pageSize: query.pageSize,
    createName: query.createName ?? '',
    createOrgId: toIdOrNull(query.createOrgId),
    wfId: toIdOrNull(query.wfId),
    wfInstName: query.wfInstName ?? '',
    projectName: query.projectName ?? '',
    contractCategory: query.contractCategory ?? '',
    contractNum: query.contractNum ?? '',
    contractName: query.contractName ?? '',
    startTime: query.startTime ?? null,
    endTime: query.endTime ?? null
  }
}

/**
 * 印章查询载荷（对齐旧 SealSetting.vue:359-362 getData 发送的 params）
 * sealType/state 为空串时不过滤（后端 mapper 仅对 Number 类型的 sealType 与 state 生效）
 */
export function buildSealSettingQuery(query: SealSettingQueryModel): SealSettingPageParams {
  return {
    pageNo: query.pageNo,
    pageSize: query.pageSize,
    sealCode: query.sealCode ?? '',
    sealName: query.sealName ?? '',
    sealType: query.sealType ?? '',
    ownershipOfSeal: query.ownershipOfSeal ?? '',
    state: query.state ?? ''
  }
}

/** 日期串转毫秒时间戳；空值或非法值返回空串（后端按 instanceof Long 忽略非 Long 值，与旧版 NaN→null 等效） */
function toFlowTimestamp(value: unknown, endOfDay: boolean): number | string {
  if (!value) {
    return ''
  }
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  if (endOfDay) {
    // 旧 SignFlowManage.vue:378-379：发起时间截止日取当天 23:59:00
    date.setHours(23, 59, 0, 0)
  }
  return date.getTime()
}

/**
 * 签章流程列表载荷（复刻旧 SignFlowManage.vue:366-397 getData 的毫秒转换语义）
 * 后端 EsignFlowServiceImpl.buildFlowListQuery:169-185 仅消费 pageNo/pageSize/signFlowStatus/
 * signFlowStartTimeFrom/signFlowStartTimeTo；finish 时间与 initiatorOrgId 为旧前端冗余参数，原样保留
 */
export function buildSignFlowListParams(query: SignFlowQuery): SignFlowPageParams {
  return {
    pageNo: query.pageNo,
    pageSize: query.pageSize,
    signFlowStatus: [...query.signFlowStatus],
    signFlowStartTimeFrom: toFlowTimestamp(query.signFlowStartTimeFrom, false),
    signFlowStartTimeTo: toFlowTimestamp(query.signFlowStartTimeTo, true),
    signFlowFinishTimeFrom: toFlowTimestamp(query.signFlowFinishTimeFrom, false),
    signFlowFinishTimeTo: toFlowTimestamp(query.signFlowFinishTimeTo, false),
    initiatorOrgId: query.initiatorOrgId
  }
}

/** 日期格式化为 'YYYY-MM-DD'（零填充，供 el-date-picker 使用） */
export function formatDateValue(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 默认签章流程查询（旧 SignFlowManage.vue:150-166：当月 1 日至当天、五状态全选）
 * 旧版默认串未零填充（'2026-11-1'），新实现零填充仅影响日期选择器展示，载荷均为毫秒时间戳与旧一致
 */
export function buildDefaultSignFlowQuery(now: Date = new Date()): SignFlowQuery {
  const today = formatDateValue(now)
  return {
    pageNo: 1,
    pageSize: 10,
    signFlowStatus: [...DEFAULT_SIGN_FLOW_STATUS],
    signFlowStartTimeFrom: `${today.slice(0, 8)}01`,
    signFlowStartTimeTo: today,
    signFlowFinishTimeFrom: '',
    signFlowFinishTimeTo: '',
    initiatorOrgId: ''
  }
}

/* ------------------------------------------------------------------ */
/* 三、表单校验（任务卡 §3.2 要求；必填规则取自旧弹窗 placeholder 标注）   */
/* ------------------------------------------------------------------ */

/**
 * 印章表单校验（必填：印章编号、印章名称）
 * 旧 SealSetting.vue 弹窗零校验可直接提交空表单；按任务卡 §3.2 要求新增纯函数校验，
 * 必填规则取自旧弹窗 placeholder「请填入印章编号 / 请填入印章名称」
 */
export function validateSealForm(form: Partial<SealFormModel>): FieldCheckResult {
  if (!String(form.sealCode ?? '').trim()) {
    return { valid: false, message: '请填入印章编号' }
  }
  if (!String(form.sealName ?? '').trim()) {
    return { valid: false, message: '请填入印章名称' }
  }
  return { valid: true, message: '' }
}

/**
 * 签章主体表单校验（必填：主体名称、经办人、经办人电话）
 * 必填规则取自旧 EntitySetting.vue:48,58,67 的 placeholder「请输入主体名称 必填」等标注
 */
export function validateEntityForm(form: Partial<EntityFormModel>): FieldCheckResult {
  if (!String(form.orgName ?? '').trim()) {
    return { valid: false, message: '请输入主体名称' }
  }
  if (!String(form.transactorName ?? '').trim()) {
    return { valid: false, message: '请输入经办人姓名' }
  }
  if (!String(form.transactorPhone ?? '').trim()) {
    return { valid: false, message: '请输入经办人电话' }
  }
  return { valid: true, message: '' }
}

/* ------------------------------------------------------------------ */
/* 四、保存载荷组装（后端 save 凭 seqId 分流增改；update 为选择性更新）     */
/* ------------------------------------------------------------------ */

/** relevanceEntity 归一：空串归一为 null（后端 relevance_entity 为 BIGINT，旧版传空串依赖数据库宽松转换） */
function toRelevanceValue(value: unknown): number | string | null {
  if (value === '' || value === null || value === undefined) {
    return null
  }
  return value as number | string
}

/**
 * 印章保存载荷（新增/编辑均走 POST /sealSetting/save）
 * 新增态六字段（对齐旧 onAddSeal 的 sealInfo 模板）；编辑态带 seqId（后端 save:33-36 分流至 update）；
 * 旧版编辑回传整行（含 createTime 等只读字段），新实现按 updateByPrimaryKeySelective 语义仅传业务字段
 */
export function buildSealSavePayload(
  form: SealFormModel,
  seqId?: number | string | null
): SealSettingPayload {
  return {
    ...(seqId != null ? { seqId } : {}),
    sealCode: form.sealCode,
    sealName: form.sealName,
    sealType: form.sealType,
    ownershipOfSeal: form.ownershipOfSeal,
    relevanceEntity: toRelevanceValue(form.relevanceEntity),
    remark: form.remark
  }
}

/**
 * 签章主体保存载荷（新增/编辑均走 POST /EntitySetting/save）
 * 新增态五字段（对齐旧 onAddEntity 的 entityInfo 模板）；编辑态带 seqId
 */
export function buildEntitySavePayload(
  form: EntityFormModel,
  seqId?: number | string | null
): EntitySettingPayload {
  return {
    ...(seqId != null ? { seqId } : {}),
    orgId: form.orgId,
    orgName: form.orgName,
    transactorName: form.transactorName,
    transactorPhone: form.transactorPhone,
    remark: form.remark
  }
}

/**
 * 关联签章主体更新载荷（POST /sealSetting/update）
 * 旧 SealSetting.vue:424-429 回传整行；后端为 updateByPrimaryKeySelective，仅传主键与变更字段数据库效果等价
 */
export function buildSealRelevancePayload(
  seqId: number | string,
  relevanceEntity: number | string
): SealRelevancePayload {
  return { seqId, relevanceEntity }
}

/* ------------------------------------------------------------------ */
/* 五、状态映射与操作显隐                                              */
/* ------------------------------------------------------------------ */

/** 印章类别名称（复刻旧 SealSetting.vue:294-303 transformedSealList，未知类型回退"未知类型"） */
export function resolveSealTypeName(sealType: unknown): string {
  const target = Number(sealType)
  const matched = SEAL_TYPE_OPTIONS.find((item) => item.value === target)
  return matched ? matched.text : '未知类型'
}

/** 启停用状态判定（旧 SealSetting.vue:55-56 与 EntitySetting.vue:18-19 的 state == 1） */
export function isEnabledState(state: unknown): boolean {
  return Number(state) === 1
}

/** 启停用状态文本（已启用 / 已停用） */
export function formatEnableState(state: unknown): string {
  return isEnabledState(state) ? '已启用' : '已停用'
}

/** 催办/撤销显隐（旧 SignFlowManage.vue:83-84 的 flowStatus == 1 签署中） */
export function canUrgeOrRevokeSignFlow(flowStatus: unknown): boolean {
  return Number(flowStatus) === 1
}

/** 解约显隐（旧 SignFlowManage.vue:86 的 flowStatus == 2 已完成） */
export function canRescindSignFlow(flowStatus: unknown): boolean {
  return Number(flowStatus) === 2
}

/** 文本截断（复刻旧 SignRecord.vue:290-295 与 SignFlowManage.vue:409-414 的 truncate） */
export function truncateText(text: unknown, num: number): string {
  const str = text == null ? '' : String(text)
  if (str && str.length > num) {
    return `${str.slice(0, num)}...`
  }
  return str
}
