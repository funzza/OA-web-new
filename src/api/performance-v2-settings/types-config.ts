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

/** 部门考评人引用（后端 PerformanceV2DeptConfigItemView.EvaluatorRef） */
export interface DepartmentConfigEvaluator {
  staffId: OaId
  name?: string | null
  /** 旧兼容回落字段 */
  staffName?: string | null
  sortNo?: number | null
}

/** 部门配置根信息 */
export interface DepartmentConfigRoot {
  id?: OaId | null
  version?: number
}

/** 部门配置行（后端 PerformanceV2DeptConfigItemView） */
export interface DepartmentConfigRow {
  orgId: OaId
  enabled?: boolean
  /** 参与方案绑定的内容版本行 id（enabledVersionId 语义） */
  schemeId?: OaId | null
  evaluators?: DepartmentConfigEvaluator[]
  /** 权威配置根：id + 非负整数 version（expectedVersion 唯一来源） */
  configRoot?: DepartmentConfigRoot | null
  hierarchyComplete?: boolean
  relationComplete?: boolean
  persisted?: boolean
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

/** 员工配置列表查询参数（后端 PerformanceV2EmployeeConfigController.listConfigs） */
export interface EmployeeConfigListQuery {
  periodType: string
  periodKey: string
  staffId?: OaId
  orgId?: OaId
  /** INCOMPLETE | READY | FROZEN */
  status?: string
  staffName?: string
  page?: number
  pageSize?: number
}

/** 员工配置列表行（后端 PerformanceV2EmployeeConfigResource） */
export interface EmployeeConfigSummary {
  staffId: OaId
  staffName?: string | null
  staffNameSnapshot?: string | null
  /** 旧兼容展示回落 */
  name?: string | null
  orgId?: OaId | null
  orgName?: string | null
  period?: PeriodRef | null
  enabled?: boolean
  cycleType?: string | null
  /** INCOMPLETE | READY | FROZEN */
  status?: string | null
  templateId?: OaId | null
  templateRootId?: OaId | null
  templateName?: string | null
  personalSchemeId?: OaId | null
  personalSchemeName?: string | null
  publisherGroupId?: OaId | null
  publisherGroupName?: string | null
  evaluators?: EvaluatorWeight[]
  departmentImpact?: DepartmentImpact | null
  /** 列表行乐观锁身份（EmployeeConfigs.vue:884 回显为 expectedVersion） */
  version?: number | null
  versionNo?: number | null
  readiness?: string | null
  missingRequirements?: string[] | null
}

/** 员工配置分页列表 data（旧 employeeConfigApi.js:36） */
export interface EmployeeConfigPageData {
  items: EmployeeConfigSummary[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
}

/** 员工配置详情查询参数（旧 employeeConfigApi.js:61-64） */
export interface EmployeeConfigQuery {
  periodType: string
  periodKey: string
}

/** 考评人及权重（后端 PerformanceV2EmployeeConfigResource.EvaluatorView） */
export interface EvaluatorWeight {
  staffId: OaId
  nameSnapshot?: string | null
  /** 旧兼容回落字段 */
  staffName?: string | null
  /** 旧兼容回落字段 */
  name?: string | null
  weight: number | string
  sortNo?: number | null
}

/** 部门影响配置（后端 PerformanceV2EmployeeConfigResource.DepartmentImpactView） */
export interface DepartmentImpact {
  enabled?: boolean
  orgId?: OaId | null
  orgNameSnapshot?: string | null
  /** 旧兼容回落字段 */
  orgName?: string | null
  mode?: string | null
}

/** 员工配置聚合详情（后端 PerformanceV2EmployeeConfigResource） */
export interface EmployeeConfigAggregate {
  staffId?: OaId
  staffName?: string | null
  staffNameSnapshot?: string | null
  orgId?: OaId | null
  orgName?: string | null
  period?: PeriodRef | null
  enabled?: boolean
  /** MONTHLY | QUARTERLY */
  cycleType?: string | null
  /** 模板内容版本行 id（周期 enabledVersionId 语义，绝非模板根 id） */
  templateId?: OaId | null
  templateRootId?: OaId | null
  templateName?: string | null
  /** 个人方案内容版本行 id（周期 enabledVersionId 语义，绝非方案根 id） */
  personalSchemeId?: OaId | null
  personalSchemeName?: string | null
  evaluators?: EvaluatorWeight[]
  departmentImpact?: DepartmentImpact | null
  publisherGroupId?: OaId | null
  publisherGroupName?: string | null
  status?: string | null
  readiness?: string | null
  missingRequirements?: string[] | null
  /** GET 返回的权威配置版本：PUT 的 expectedVersion 唯一来源 */
  version?: number | null
  versionNo?: number | null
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
}

/** 原子批量保存体（旧 employeeConfigApi.js:125-129） */
export interface EmployeeBatchBody {
  period: PeriodRef
  operations: EmployeeBatchOperation[]
  /** staffId -> 各自 GET 返回的版本号映射 */
  expectedVersionByStaffId: Record<string, number>
}

/** 批量保存单行校验错误（后端 PerformanceV2BatchValidationException + 旧前端展示字段） */
export interface EmployeeBatchErrorWire {
  staffId?: OaId
  staffName?: string | null
  field?: string
  code?: string
  reason?: string
  message?: string
}

/** 批量保存结果（旧 employeeConfigApi.js:130）：committed=false 即零变更 */
export interface EmployeeBatchData {
  committed?: boolean
  errors?: EmployeeBatchErrorWire[]
  configs?: EmployeeConfigAggregate[]
  versions?: Record<string, number>
}

// ===== 完整性检查（preflight.ts） =====

/** 周期详情查询参数（Preflight.vue:446 实传 periodType） */
export interface CycleDetailQuery {
  periodType?: string
  periodKey?: string
}

/** 周期详情 data（后端 PerformanceV2CyclePreflightOwner.cycleDetail）：聚合 version 是完整性检查 expectedVersion 的唯一来源 */
export interface CycleDetailData {
  periodType?: string
  periodKey?: string
  businessPeriodStart?: string | null
  businessPeriodEnd?: string | null
  state?: string
  departmentStageState?: string | null
  windowOpenAt?: string | null
  selfReportDeadlineAt?: string | null
  evaluatorDeadlineAt?: string | null
  mutualDeadlineAt?: string | null
  finalDeadlineAt?: string | null
  hardLockAt?: string | null
  /** 快照内容引用，绝不可替代 version 作为 expectedVersion */
  snapshotVersion?: number | null
  version?: number
  /** 仅为旧前端 Preflight.vue 兼容保留，后端实际返回 state 字段 */
  status?: string | null
}

/** 完整性检查阻断/告警条目（后端 PerformanceV2PreflightWriteCommand） */
export interface PreflightIssueItem {
  code?: string
  fields?: string[]
}

/** 完整性检查被检查对象条目（后端 PerformanceV2PreflightWriteCommand） */
export interface PreflightSubjectItem {
  subjectType?: string
  subjectId?: OaId
  status?: string
}

/** 完整性检查统计摘要（后端 PerformanceV2PreflightWriteCommand） */
export interface PreflightSummaryData {
  eligibleEmployees?: number
  blockedEmployees?: number
  eligibleDepartments?: number
  blockedDepartments?: number
  globalErrors?: number
}

/** 完整性检查结果 data（后端 PerformanceV2PreflightWriteCommand） */
export interface PreflightResultData {
  preflightId?: string
  runMode?: string
  inputHash?: string
  scopeVersion?: number | null
  coverageHash?: string
  status?: string
  summary?: PreflightSummaryData | null
  subjects?: PreflightSubjectItem[]
  issues?: PreflightIssueItem[]
  checkedAt?: string
  period?: PeriodRef | null
}

// ===== 互评关系（mutualRelation.ts） =====

/** 互评参与部门节点 */
export interface MutualRelationParticipant {
  orgId: OaId
  orgName?: string | null
  shortName?: string | null
  fullName?: string | null
}

/** 互评关系行（mutualRelationApi.js:54 有序对，兼容 source/target 与 evaluating/evaluated） */
export interface MutualRelationPair {
  sourceOrgId?: OaId
  targetOrgId?: OaId
  evaluatingOrgId?: OaId
  evaluatedOrgId?: OaId
}

/** 互评关系完整性聚合（后端 PerformanceV2MutualRelationCompleteness） */
export interface MutualRelationCompletenessWire {
  complete?: boolean
  missingIncomingOrgIds?: Array<OaId>
  missingOutgoingOrgIds?: Array<OaId>
  invalidRelations?: Array<{ evaluatingOrgId?: OaId; evaluatedOrgId?: OaId; reasonCode?: string }>
  invalidEvaluatorOrgIds?: Array<OaId>
}

/** GET /mutual-relations 的 data（后端 PerformanceV2MutualRelationResource） */
export interface MutualRelationsData {
  /** 关系根权威版本；无根的首建态为 version=0 而非错误 */
  version?: number
  period?: PeriodRef | null
  relationRoot?: { id?: OaId; version?: number } | null
  participants?: MutualRelationParticipant[]
  participantOrgIds?: Array<OaId>
  completeness?: MutualRelationCompletenessWire | null
  relations?: MutualRelationPair[]
  items?: MutualRelationPair[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
}

/** 互评关系保存项（后端 PerformanceV2MutualRelationItemView，兼容 source/target 回落） */
export interface MutualRelationWireItem {
  evaluatingOrgId?: OaId
  evaluatedOrgId?: OaId
  sourceOrgId?: OaId
  targetOrgId?: OaId
}

/** 互评关系全量替换保存体（旧 mutualRelationApi.js:52-58） */
export interface MutualRelationsSaveBody {
  period: PeriodRef
  /** 完整有序对集合；严禁以可见页/筛选结果/客户端子集充当全量替换 */
  relations: MutualRelationWireItem[]
  /** 首建 0；此后为最新正数关系根版本 */
  expectedVersion: number
}
