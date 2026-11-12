/**
 * 绩效 V2 配置域类型：部门配置 + 员工配置 + 完整性检查 + 互评关系（T-0038）
 *
 * 对照旧 `departmentConfigApi.js`（含 departmentConfigModel.js body 构造）、
 * `employeeConfigApi.js`、`preflightApi.js`、`mutualRelationApi.js` 的 JSDoc
 * 契约与页面消费字段（Departments.vue:776-784 configRoot.version、
 * Preflight.vue:454 data.version、EmployeeConfigs.vue:569-573/884 items 与
 * 行 version）。
 */
import type { OaId, PeriodRef } from './types'

// ===== 部门配置（departmentConfig.ts） =====

/**
 * 部门配置周期参数（departmentConfigApi.js:7-12 periodParams 同构）：
 * period 缺省时以 null 占位（axios 序列化时跳过 null，与旧行为一致）。
 */
export interface DepartmentPeriodQuery {
  periodType?: string | null
  periodKey?: string | null
}

/** 部门配置行（departmentConfigModel.js:100-122 assertConfigItem 消费字段） */
export interface DepartmentConfigRow {
  orgId: OaId
  enabled?: boolean
  /** 参与方案绑定的内容版本行 id（enabledVersionId 语义） */
  schemeId?: OaId | null
  evaluators?: Array<{ staffId: OaId; name?: string; [key: string]: unknown }>
  /** 权威配置根：id + 非负整数 version（expectedVersion 唯一来源） */
  configRoot?: { id?: OaId; version?: number; [key: string]: unknown }
  persisted?: boolean
  [key: string]: unknown
}

/** GET /departments/config 的 data：直接是企业部门配置行数组 */
export type DepartmentConfigData = DepartmentConfigRow[]

/** 部门参与配置保存体（departmentConfigModel.js:353-364 buildParticipationBody） */
export interface DepartmentParticipationBody {
  period: PeriodRef
  enabled: boolean
  /** 停用时回显行上原 schemeId；空串归一为 null */
  schemeId: OaId | null
  /** 考评人 staffId 集合 */
  evaluators: Array<OaId>
  /** 行上 configRoot.version；未持久化为 0 */
  expectedVersion: number
}

/** 部门未来考评人保存体（departmentConfigModel.js:366-371 buildEvaluatorsBody） */
export interface DepartmentEvaluatorsBody {
  period: PeriodRef
  evaluatorIds: Array<OaId>
  expectedVersion: number
}

// ===== 员工配置（employeeConfig.ts） =====

/** 员工配置列表查询参数（旧 employeeConfigApi.js:28-36） */
export interface EmployeeConfigListQuery {
  periodType: string
  periodKey: string
  staffId?: OaId
  orgId?: OaId
  /** INCOMPLETE | READY | FROZEN */
  status?: string
  page?: number
  pageSize?: number
}

/** 员工配置列表行（EmployeeConfigs.vue:569-573 消费字段） */
export interface EmployeeConfigSummary {
  staffId: OaId
  staffName?: string
  orgId?: OaId | null
  orgName?: string | null
  enabled?: boolean
  cycleType?: string
  /** INCOMPLETE | READY | FROZEN */
  status?: string
  templateId?: OaId | null
  personalSchemeId?: OaId | null
  publisherGroupId?: OaId | null
  /** 列表行乐观锁身份（EmployeeConfigs.vue:884 回显为 expectedVersion） */
  version?: number
  readiness?: unknown
  [key: string]: unknown
}

/** 员工配置分页列表 data（旧 employeeConfigApi.js:36） */
export interface EmployeeConfigPageData {
  items: EmployeeConfigSummary[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
  [key: string]: unknown
}

/** 员工配置详情查询参数（旧 employeeConfigApi.js:61-64） */
export interface EmployeeConfigQuery {
  periodType: string
  periodKey: string
}

/** 考评人及权重（旧 employeeConfigApi.js:97） */
export interface EvaluatorWeight {
  staffId: OaId
  weight: number | string
  [key: string]: unknown
}

/** 部门影响配置（旧 employeeConfigApi.js:98） */
export interface DepartmentImpact {
  enabled?: boolean
  orgId?: OaId | null
  mode?: string
  [key: string]: unknown
}

/** 员工配置聚合详情（旧 employeeConfigApi.js:52-59） */
export interface EmployeeConfigAggregate {
  period?: PeriodRef
  enabled?: boolean
  /** MONTHLY | QUARTERLY */
  cycleType?: string
  /** 模板内容版本行 id（周期 enabledVersionId 语义，绝非模板根 id） */
  templateId?: OaId | null
  /** 个人方案内容版本行 id（周期 enabledVersionId 语义，绝非方案根 id） */
  personalSchemeId?: OaId | null
  evaluators?: EvaluatorWeight[]
  departmentImpact?: DepartmentImpact
  publisherGroupId?: OaId | null
  readiness?: unknown
  missingRequirements?: unknown
  /** GET 返回的权威配置版本：PUT 的 expectedVersion 唯一来源 */
  version?: number
  [key: string]: unknown
}

/** 单个员工配置保存体：首次创建不带 fabricated expectedVersion（旧 employeeConfigApi.js:90-100） */
export interface EmployeeConfigSaveBody extends EmployeeConfigAggregate {
  period: PeriodRef
  expectedVersion?: number
}

/** 批量操作项（旧 employeeConfigApi.js:127） */
export interface EmployeeBatchOperation {
  staffId: OaId
  /** patch 中的 templateId/personalSchemeId 均为内容版本行 id */
  patch: Partial<EmployeeConfigAggregate>
  [key: string]: unknown
}

/** 原子批量保存体（旧 employeeConfigApi.js:125-129） */
export interface EmployeeBatchBody {
  period: PeriodRef
  operations: EmployeeBatchOperation[]
  /** staffId -> 各自 GET 返回的版本号映射 */
  expectedVersionByStaffId: Record<string, number>
}

/** 批量保存结果（旧 employeeConfigApi.js:130）：committed=false 即零变更 */
export interface EmployeeBatchData {
  committed?: boolean
  errors?: unknown
  configs?: unknown
  versions?: unknown
  [key: string]: unknown
}

// ===== 完整性检查（preflight.ts） =====

/** 周期详情查询参数（Preflight.vue:446 实传 periodType） */
export interface CycleDetailQuery {
  periodType?: string
  [key: string]: unknown
}

/** 周期详情 data：聚合 version 是完整性检查 expectedVersion 的唯一来源 */
export interface CycleDetailData {
  periodType?: string
  periodKey?: string
  version?: number
  /** 快照内容引用，绝不可替代 version 作为 expectedVersion */
  snapshotVersion?: number | null
  status?: string
  [key: string]: unknown
}

/** 完整性检查结果 data（Preflight.vue:523 envelope.data 原样保存） */
export interface PreflightResultData {
  [key: string]: unknown
}

// ===== 互评关系（mutualRelation.ts） =====

/** 互评关系行（mutualRelationApi.js:54 有序对） */
export interface MutualRelationPair {
  sourceOrgId: OaId
  targetOrgId: OaId
  [key: string]: unknown
}

/** GET /mutual-relations 的 data（旧 mutualRelationApi.js:29-32） */
export interface MutualRelationsData {
  /** 关系根权威版本；无根的首建态为 version=0 而非错误 */
  version?: number
  participants?: unknown
  relations?: MutualRelationPair[]
  [key: string]: unknown
}

/** 互评关系全量替换保存体（旧 mutualRelationApi.js:52-58） */
export interface MutualRelationsSaveBody {
  period: PeriodRef
  /** 完整有序对集合；严禁以可见页/筛选结果/客户端子集充当全量替换 */
  relations: MutualRelationPair[]
  /** 首建 0；此后为最新正数关系根版本 */
  expectedVersion: number
}
