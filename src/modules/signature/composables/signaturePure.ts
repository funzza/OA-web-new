/**
 * 电子签章管理模块纯函数
 * 全部为无副作用纯函数，供视图与组件复用，便于单测（任务卡 T-0029 §3.2）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 * LI-104-②：关联 OA 流程路径归一化（剥离旧 '#' + flowPath 硬编码前缀）
 * LI-104-③：签章流程时间参数组装（旧 getData 毫秒转换语义）与启停用状态判定
 * T-0065 加固铁律④：后端 Jackson2Object 全局把 JSON null 序列化为 ""，
 *   且 seqId/sealType/state 均为可空包装类型，故所有数值与主键判定统一走
 *   第零节显式非空守卫（toNumberOrNull / isValidSeqId），严禁裸 Number(val)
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
  ENTITY_FORM_DEFAULTS,
  SEAL_FORM_DEFAULTS,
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
/* 零、通用非空守卫（T-0065 加固铁律④）                                  */
/* 后端全局 Jackson2Object 把 JSON 中的 null 序列化为空字符串 ""        */
/* （backend config/Jackson2Object.java:20-26），且 DefSealInfo.java:15/33/60 与           */
/* ESignEntity.java:13/66 的 seqId/sealType/state 均为可空包装类型，   */
/* 空值到达前端即 ""：裸 Number("") === 0、`!= null` 漏判空串，        */
/* 故本模块所有数值/主键判定一律先过显式非空守卫                        */
/* ------------------------------------------------------------------ */

/**
 * 数值归一：显式非空守卫（val !== '' && val != null）后才转数值
 * 空串/空值/非法值一律归一为 null，由调用方走兜底分支；
 * 严禁裸写 Number(val)（会把 "" 变成 0 而误判为有效枚举码）
 */
function toNumberOrNull(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) {
    return null
  }
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

/** id 筛选项归一：空串/null/undefined 归一为 null（后端对 createOrgId 强转 Long，空串会 ClassCastException） */
export function toIdOrNull(value: unknown): number | null {
  return toNumberOrNull(value)
}

/**
 * 主键非空判定（seqId 为后端包装类型 Long，可空）
 * `== null` 漏判空串：`{ seqId: '' }` 发往后端 Long 字段会触发类型转换异常，
 * 故空串与 null/undefined 一视同仁按"无主键"处理（新增态/不发起）
 */
export function isValidSeqId(seqId: unknown): seqId is number | string {
  return seqId !== '' && seqId != null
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
 * 铁律④：wfId 经 toNumberOrNull 显式非空守卫后才比较，空串/null 不再被 Number() 变成 0
 */
export function buildSignFlowPath(wfId: unknown, wfInstId: unknown): string {
  const id = toNumberOrNull(wfId)
  if (id === null) {
    return ''
  }
  if (CONTRACT_WF_ID_LIST.some((item) => toNumberOrNull(item.wfId) === id)) {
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
/* 三、弹窗表单全量重置工厂（加固铁律⑤：重开不得残留上一记录状态）        */
/* ------------------------------------------------------------------ */

/**
 * 印章弹窗表单全量重置工厂（T-0065 加固铁律⑤）
 * 旧实现以 `Object.assign(form, SEAL_FORM_DEFAULTS)` 局部覆盖，一旦默认常量缺键即残留
 * 上一记录的主键 seqId、关联主体或附件状态；改为工厂函数每次返回**全部字段**的新对象，
 * 保证新增/编辑弹窗每次重开都从干净模型起步（默认值仍以 types.ts 常量为唯一来源）
 */
export function createSealForm(): SealFormModel {
  return { ...SEAL_FORM_DEFAULTS }
}

/**
 * 签章主体弹窗表单全量重置工厂（T-0065 加固铁律⑤）
 * 同上：编辑态整行回填、新增态全量重置，杜绝残留上一主体的主键与账号ID
 */
export function createEntityForm(): EntityFormModel {
  return { ...ENTITY_FORM_DEFAULTS }
}

/* ------------------------------------------------------------------ */
/* 四、表单校验（任务卡 §3.2 要求；必填规则取自旧弹窗 placeholder 标注）   */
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
/* 五、保存载荷组装（后端 save 凭 seqId 分流增改；update 为选择性更新）     */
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
 * 铁律④：seqId 经 isValidSeqId 显式判定，空串按新增态处理，不把 `{ seqId: '' }` 发往后端 Long 字段
 */
export function buildSealSavePayload(
  form: SealFormModel,
  seqId?: number | string | null
): SealSettingPayload {
  return {
    ...(isValidSeqId(seqId) ? { seqId } : {}),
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
 * 铁律④：seqId 经 isValidSeqId 显式判定，空串按新增态处理
 */
export function buildEntitySavePayload(
  form: EntityFormModel,
  seqId?: number | string | null
): EntitySettingPayload {
  return {
    ...(isValidSeqId(seqId) ? { seqId } : {}),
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
/* 六、状态映射与操作显隐                                              */
/* ------------------------------------------------------------------ */

/** 印章类别名称（复刻旧 SealSetting.vue:294-303 transformedSealList，未知类型回退"未知类型"）
 *  铁律④：sealType 为包装类型 Integer，空值经 null→"" 到达前端，
 *  裸 Number("") === 0 会误判为有效类别码，故先显式非空守卫，空值直接回退未知类型 */
export function resolveSealTypeName(sealType: unknown): string {
  const target = toNumberOrNull(sealType)
  if (target === null) {
    return '未知类型'
  }
  const matched = SEAL_TYPE_OPTIONS.find((item) => item.value === target)
  return matched ? matched.text : '未知类型'
}

/** 启停用状态判定（旧 SealSetting.vue:55-56 与 EntitySetting.vue:18-19 的 state == 1；铁律④空串不误判） */
export function isEnabledState(state: unknown): boolean {
  return toNumberOrNull(state) === 1
}

/** 启停用状态文本（已启用 / 已停用；展示口径保持旧前端：state==1 已启用、其余已停用） */
export function formatEnableState(state: unknown): string {
  return isEnabledState(state) ? '已启用' : '已停用'
}

/**
 * 停用按钮显隐（T-0065 铁律④）
 * state 非空且为 1（已启用）才渲染「停用」；state 为空串/空值时两个按钮都不渲染，
 * 修复旧模板 `v-if="Number(row.state) === 1"` + `v-else` 把空态行误渲成可点击「启用」的缺陷
 */
export function canDisableRow(state: unknown): boolean {
  return toNumberOrNull(state) === 1
}

/** 启用按钮显隐：state 非空且为 0（已停用）才渲染「启用」；空串/空值不渲染 */
export function canEnableRow(state: unknown): boolean {
  return toNumberOrNull(state) === 0
}

/** 催办/撤销显隐（旧 SignFlowManage.vue:83-84 的 flowStatus == 1 签署中；铁律④空串为 false） */
export function canUrgeOrRevokeSignFlow(flowStatus: unknown): boolean {
  return toNumberOrNull(flowStatus) === 1
}

/** 解约显隐（旧 SignFlowManage.vue:86 的 flowStatus == 2 已完成；铁律④空串为 false） */
export function canRescindSignFlow(flowStatus: unknown): boolean {
  return toNumberOrNull(flowStatus) === 2
}

/** 文本截断（复刻旧 SignRecord.vue:290-295 与 SignFlowManage.vue:409-414 的 truncate） */
export function truncateText(text: unknown, num: number): string {
  const str = text == null ? '' : String(text)
  if (str && str.length > num) {
    return `${str.slice(0, num)}...`
  }
  return str
}
