/**
 * 绩效 V2 方案与方案成员类型（T-0038）
 *
 * 对照旧 `src/api/performanceV2/schemeApi.js`（方案 15 函数）与
 * `schemeMembershipApi.js`（成员投影/划转）的 JSDoc 契约及页面消费字段
 * （PersonalSchemes.vue:443 rootVersion、PersonalSchemeDetail.vue:16/379/
 * 419 version 与 lifecycleHistory、成员行 version 乐观锁身份）。
 */
import type { OaId, PeriodRef } from './types'

// ===== 方案（scheme.ts） =====

/** 方案列表查询参数（旧 schemeApi.js:74-79） */
export interface SchemeQuery {
  periodType?: string
  periodKey?: string
  status?: string
  page?: number
  pageSize?: number
}

/** 方案详情查询参数：version 读取不可变历史版本（旧 schemeApi.js:105-107） */
export interface SchemeDetailQuery extends SchemeQuery {
  version?: number
}

/** 个人方案区间项（旧 schemeApi.js:127-133） */
export interface SchemeIntervalItem {
  /** 整数 0..120 */
  minInclusive: number
  /** 整数 0..120 */
  maxInclusive: number
  grade: string
  /** 十进制字符串（0..9.9999，最多 4 位小数） */
  coefficient: string
  description?: string | null
  sort: number
}

/** 部门方案等级项（旧 schemeApi.js:307-313） */
export interface SchemeLevelItem {
  code: string
  name: string
  /** 十进制字符串（0..9.9999，最多 4 位小数） */
  coefficient: string
  /** REWARD | NEUTRAL | PENALTY */
  category: string
  description?: string | null
  sort: number
}

/** 方案生命周期历史条目（后端 PerformanceV2ConfigLifecycleEntry） */
export interface SchemeLifecycleEntry {
  sequenceNo?: number | null
  command?: string | null
  targetVersion?: number | null
  effectiveFromPeriod?: PeriodRef | null
  effectiveBusinessStartDate?: string | null
  state?: string | null
  createdAtUtc?: string | null
}

/** 方案资源（列表行/详情共用；后端 PerformanceV2SchemeResource） */
export interface SchemeRecord {
  /** 方案根 id（展示/键身份，绝不是绑定用的 enabledVersionId） */
  id?: OaId
  /** 后端 PerformanceV2SchemeResource 根 id 字段名 */
  schemeId?: OaId
  name?: string
  /** DRAFT | ENABLED | DISABLED | DELETED */
  status?: string
  /** 根的权威版本：PUT/enable/disable/delete 的 expectedVersion 唯一来源 */
  rootVersion?: number | null
  /** 详情当前展示版本（PersonalSchemeDetail.vue:16） */
  version?: number | null
  /** 周期生效的 ENABLED 内容版本行 id（正整数或显式 null；缺失即数据异常） */
  enabledVersionId?: number | null
  activeVersion?: number | null
  currentDraftVersion?: number | null
  effectiveFromPeriod?: PeriodRef | null
  associatedCount?: number | null
  /** 个人方案区间项（详情返回） */
  items?: SchemeIntervalItem[]
  /** 部门方案等级项（详情返回） */
  levels?: SchemeLevelItem[]
  /** 部门方案连续月阈值 */
  threshold?: number | null
  /** 生命周期历史轨迹（PersonalSchemeDetail.vue / DepartmentSchemeDetail.vue 消费字段） */
  lifecycleHistory?: SchemeLifecycleEntry[]
}

/** 方案分页列表 data（旧 schemeApi.js:79） */
export interface SchemePageData {
  items: SchemeRecord[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
}

/** 创建个人方案请求体（旧 schemeApi.js:122-133） */
export interface PersonalSchemeCreateBody {
  effectiveFromPeriod: PeriodRef
  name: string
  items: SchemeIntervalItem[]
}

/** 创建部门方案请求体：额外携带连续月阈值（旧 schemeApi.js:302-313） */
export interface DepartmentSchemeCreateBody {
  effectiveFromPeriod: PeriodRef
  name: string
  /** 正整数连续月阈值 */
  threshold: number
  items: SchemeLevelItem[]
}

/** 更新方案请求体：在创建体上追加根的权威 rootVersion（旧 schemeApi.js:153-155） */
export type PersonalSchemeUpdateBody = PersonalSchemeCreateBody & { expectedVersion: number }

export type DepartmentSchemeUpdateBody = DepartmentSchemeCreateBody & { expectedVersion: number }

/** 启用方案请求体：confirm 必须为 true（旧 schemeApi.js:176-180） */
export interface SchemeEnableBody {
  effectiveFromPeriod: { periodType: string | null; periodKey: string | null } | null
  expectedVersion: number
  confirm: boolean
}

/** 停用/删除方案请求体：reason 非空（旧 schemeApi.js:200-204） */
export interface SchemeDisableBody {
  effectiveFromPeriod: { periodType: string | null; periodKey: string | null } | null
  reason: string
  expectedVersion: number
}

// ===== 方案成员（schemeMembership.ts） =====

/** 方案成员查询参数：periodType/periodKey 后端双必填（旧 schemeMembershipApi.js:43-45） */
export interface SchemeMembersQuery {
  periodType: string
  periodKey: string
}

/** 方案成员行（后端 PerformanceV2SchemeMemberResource）：version 是安全 transfer 必须回显的乐观锁身份 */
export interface SchemeMemberRow {
  staffId: OaId
  /** 实时通讯录姓名；无法解析时缺失（JSON NON_NULL），并非 null 占位 */
  staffName?: string | null
  /** 旧兼容展示姓名回落 */
  name?: string | null
  /** 无在属组织时为显式 null 对 */
  orgId?: OaId | null
  orgName?: string | null
  configVerId?: OaId | null
  personalSchemeId?: OaId | null
  status?: string | null
  enabled?: boolean
  cycleType?: string | null
  versionNo?: number | null
  version: number
}

/** 方案成员投影 data（旧 schemeMembershipApi.js:46-48） */
export interface SchemeMembersData {
  schemeId?: OaId
  items: SchemeMemberRow[]
  total?: number
  periodType?: string
  periodKey?: string
}

/** 成员划转请求体（旧 schemeMembershipApi.js:72-79） */
export interface TransferMembersBody {
  period: { periodType?: string; periodKey?: string } | null
  /** 目标个人方案内容版本 id（enabledVersionId 语义，绝非根 id） */
  targetSchemeId: OaId
  /** 每个选中员工一项：expectedVersion 回显成员行的 version */
  items: Array<{ staffId: OaId; expectedVersion: number }>
}

/** 单个员工划转结果（旧 schemeMembershipApi.js:80-83） */
export interface TransferMemberResult {
  staffId: OaId
  success?: boolean
  /** 仅真实移动时为 true；已在目标上的幂等重放为 false */
  transferred?: boolean
  version?: number
  personalSchemeId?: OaId
  errorCode?: string
  errorMessage?: string
}

/** 划转响应 data 即逐员工结果数组（旧 schemeMembershipApi.js:80-83） */
export type TransferMembersData = TransferMemberResult[]
