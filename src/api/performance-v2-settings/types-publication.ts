/**
 * 绩效 V2 发布组 + 通讯录只读类型（T-0038）
 *
 * 对照后端 `PerformanceV2PublishGroupResource`、`PerformanceV2AuditActorResource`、
 * `PerformanceV2PublicationGroupRecoveryPreviewOwner`、
 * `PerformanceV2PublicationGroupRecoveryExecuteOwner` 与旧 `publicationGroupApi.js`
 * （含 publicationGroupModel.js payload 构造：95-110 create、122-126 update、
 * 415-438 recovery）、`directoryApi.js` 的 JSDoc 契约与页面消费字段
 * （PublicationGroups.vue: 109-133 checks、1254-1257 items/hasNext/checks、
 * 742 previewAuthority）。
 */
import type { OaId, PeriodRef } from './types'

// ===== 发布组（publicationGroup.ts） =====

/** 发布组列表查询参数（旧 publicationGroupApi.js:46-52） */
export interface PublicationGroupQuery {
  periodType: string
  periodKey: string
  /** ENABLED | DISABLED | FROZEN */
  status?: string
  page?: number
  pageSize?: number
}

/** 发布组关联员工引用 */
export interface PublicationGroupStaffRef {
  staffId: OaId
  name?: string | null
  staffName?: string | null
  orgId?: OaId | null
  orgName?: string | null
}

/** 跨组重复成员诊断项 */
export interface PublicationGroupDuplicateMembership {
  staffId: OaId
  name?: string | null
  staffName?: string | null
  groups?: Array<{ groupId: OaId; name?: string | null; groupName?: string | null }>
}

/** 列表周期级诊断 checks（PublicationGroups.vue:109-133 消费字段） */
export interface PublicationGroupChecks {
  unassignedStaffCount?: number
  unassignedStaff?: PublicationGroupStaffRef[]
  duplicateMemberStaffIds?: Array<OaId>
  /** [{ staffId, name, groups: [{ groupId, name }] }] */
  duplicateMemberships?: PublicationGroupDuplicateMembership[]
}

/** 发布组发布人引用 */
export interface PublicationGroupPublisherRef {
  staffId: OaId
  name?: string | null
  staffName?: string | null
  publicationPermissionValid?: boolean
}

/** 发布组配置人投影（对照 PerformanceV2AuditActorResource:12-16 与 PerformanceV2PublishGroupStaffRefView） */
export interface PublicationAuditActor {
  /** 审计操作者真实用户主键（PerformanceV2AuditActorResource.userId） */
  userId?: OaId | null
  /** 仅作旧前端与 PerformanceV2PublishGroupStaffRefView 兼容可选键保留 */
  staffId?: OaId | null
  name?: string | null
  staffName?: string | null
}

/** 发布组列表行（对照 PerformanceV2PublishGroupResource.java:16-48 与旧 publicationGroupApi.js:41-45） */
export interface PublicationGroupItem {
  /** 发布组 id（行主键，PUT /{groupId} 的路径身份） */
  groupId: OaId
  /** 发布组编码（PerformanceV2PublishGroupResource.groupCode） */
  groupCode?: string | null
  id?: OaId
  name: string
  /** 聚合权威版本：PUT expectedVersion 唯一来源 */
  version?: number
  /** 不可变版本序号（仅展示） */
  versionNo?: number
  status?: string
  enabled?: boolean
  memberCount?: number
  effectiveFromPeriod?: PeriodRef | null
  configuredBy?: PublicationAuditActor | null
  configuredAt?: string | null
  publishers?: PublicationGroupPublisherRef[]
  members?: PublicationGroupStaffRef[]
}

/** 发布组分页列表 data（旧 publicationGroupApi.js:52） */
export interface PublicationGroupPageData {
  items: PublicationGroupItem[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
  checks?: PublicationGroupChecks | null
}

/** 成员候选查询参数：周期双键必填（旧 publicationGroupApi.js:74-79） */
export interface MemberCandidatesQuery {
  periodType: string
  periodKey: string
  page?: number
  pageSize?: number
}

/** 成员候选项（旧 publicationGroupApi.js:72） */
export interface MemberCandidate {
  staffId: OaId
  name?: string | null
  staffName?: string | null
  orgId?: OaId | null
  orgName?: string | null
  groups?: Array<{ groupId: OaId; name?: string | null; groupName?: string | null }>
}

/** 成员候选分页 data（旧 publicationGroupApi.js:72） */
export interface MemberCandidatesData {
  items: MemberCandidate[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
  meta?: { period?: PeriodRef | null } | null
}

/** 发布人候选查询参数：无周期键（旧 publicationGroupApi.js:102-106） */
export interface PublisherCandidatesQuery {
  page?: number
  pageSize?: number
}

/** 发布人候选项（旧 publicationGroupApi.js:100） */
export interface PublisherCandidate {
  staffId: OaId
  name?: string | null
  staffName?: string | null
  orgId?: OaId | null
  orgName?: string | null
  publicationPermissionValid?: boolean
}

/** 发布人候选分页 data（旧 publicationGroupApi.js:100） */
export interface PublisherCandidatesData {
  items: PublisherCandidate[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
}

/** 创建发布组请求体：完整未来配置，无 expectedVersion（publicationGroupModel.js:95-110） */
export interface PublicationGroupCreateBody {
  effectiveFromPeriod: PeriodRef
  name: string
  publisherIds: Array<OaId>
  staffIds: Array<OaId>
  enabled: boolean
}

/** 更新发布组请求体：同创建体 + 列表行权威 version（publicationGroupModel.js:122-126） */
export interface PublicationGroupUpdateBody extends PublicationGroupCreateBody {
  expectedVersion: number
}

/** 恢复分组请求组行（publicationGroupModel.js:415 buildRecoveryGroups：[{ name, publisherIds, staffIds }]） */
export interface RecoveryGroupRow {
  name: string
  publisherIds: Array<OaId>
  staffIds: Array<OaId>
}

/** 恢复预览请求体：A 类预览卡，绝不带 Idempotency-Key（旧 publicationGroupApi.js:183-186） */
export interface RecoveryPreviewBody {
  commandDraft: {
    period: PeriodRef
    groups: RecoveryGroupRow[]
  }
}

/** 恢复预览授权引用（服务端签发；执行时原样回传其 ref，对照 RecoveryPreviewOwner:147-161） */
export interface PreviewAuthority {
  ref?: string
  action?: string
  enterpriseId?: OaId
  actorUserId?: OaId
  period?: PeriodRef
  requestHash?: string
  affectedSetHash?: string
  expiresAt?: string
}

/** 恢复目标考核期摘要（对照 RecoveryPreviewOwner:92-97 与 RecoveryExecuteOwner:435-439） */
export interface RecoveryTargetCycle {
  cycleId?: OaId | null
  periodType?: string
  periodKey?: string
  state?: string | null
}

/** 恢复预览当前分组行（对照 RecoveryPreviewOwner:255-263） */
export interface RecoveryCurrentGroupItem {
  groupVersionId?: OaId | null
  /** 兼容旧字段别名 */
  groupId?: OaId
  groupCode?: string | null
  groupName?: string
  name?: string
  status?: string
  effectivePeriodType?: string | null
  effectivePeriodKey?: string
  referencedAs?: string | string[] | null
}

/** 恢复预览拟恢复分组行（对照 RecoveryPreviewOwner:275-286） */
export interface RecoveryProposedGroupItem {
  groupName?: string
  name?: string
  publisherIds?: Array<OaId>
  staffIds?: Array<OaId>
}

/** 恢复预览阻塞项（后端返回 string 列表，兼容历史对象结构） */
export type RecoveryBlockerItem = string | { reasonCode?: string; code?: string; message?: string }

/** 恢复预览结果 data（对照 RecoveryPreviewOwner:90-163 与旧 publicationGroupApi.js:192-195） */
export interface RecoveryPreviewData {
  executable?: boolean
  targetCycle?: RecoveryTargetCycle | null
  currentGroups?: RecoveryCurrentGroupItem[]
  proposedGroups?: RecoveryProposedGroupItem[]
  affectedEmployeeCount?: number
  affectedConfigCount?: number
  affectedResultCount?: number
  affectedMemberCount?: number
  blockers?: RecoveryBlockerItem[]
  /** 仅在可执行时返回；执行体原样回传 */
  previewAuthority?: PreviewAuthority | string | null
  requestHash?: string
  affectedSetHash?: string
  beforeBindingsJson?: string
  period?: PeriodRef
}

/**
 * 恢复执行请求体：与预览一致的期望分组 + 服务端授权引用（旧
 * publicationGroupApi.js:210-216）。previewAuthority 为服务端签发的透明
 * ref 字符串（旧 publicationGroupModel.js:449-458
 * `previewAuthority: String(previewAuthorityRef || '')`），绝非预览响应里
 * 的对象形态；契约零改动原样回传该字符串。
 */
export interface RecoveryExecuteBody {
  period: PeriodRef
  groups: RecoveryGroupRow[]
  previewAuthority: string
}

/** 恢复执行新建分组行（对照 RecoveryExecuteOwner:441-450） */
export interface RecoveredGroupItem {
  groupVersionId?: OaId | null
  groupCode?: string | null
  groupName?: string
  status?: string
  effectivePeriodType?: string | null
  effectivePeriodKey?: string
}

/** 恢复执行结果 data（对照 RecoveryExecuteOwner:433-457 与旧 publicationGroupApi.js:218-220） */
export interface RecoveryExecuteData {
  committed?: boolean
  targetCycle?: RecoveryTargetCycle | null
  recoveredGroups?: RecoveredGroupItem[]
  affectedConfigCount?: number
  affectedResultCount?: number
  affectedMemberCount?: number
  createdGroupCount?: number
  auditId?: OaId
  period?: PeriodRef
}

// ===== 通讯录只读（directory.ts） =====

/** 组织树节点（对照后端 OrgNode.java:15-31 与 SmOrgServiceImpl.java:240-315） */
export interface OrgTreeNode {
  entId?: OaId | null
  orgId: OaId
  orgCode?: string | null
  shortName?: string | null
  fullName?: string | null
  orgType?: number | null
  upOrgId?: OaId | null
  sort?: number | null
  orgTypeName?: string | null
  isLeaf?: number | null
  state?: number | null
  subOrgs?: OrgTreeNode[] | null
  checked?: boolean
}

/** 组织详情（对照后端 SmOrgExtend.java 与 SmOrg.java，departmentConfigModel.js:77-79 按明细 orgId 校验后合并） */
export interface OrgDetail {
  orgId: OaId
  entId?: OaId | null
  orgCode?: string | null
  fullName?: string | null
  shortName?: string | null
  pinyin?: string | null
  initial?: string | null
  orgType?: number | null
  upOrgId?: OaId | null
  sort?: number | null
  orgMan?: OaId | null
  orgDesc?: string | null
  orgLeader?: OaId | null
  isLeaf?: number | null
  state?: number | null
  type?: number | null
  createTime?: string | null
  createManId?: OaId | null
  modifyTime?: string | null
  modifyManId?: OaId | null
  deleteMark?: number | null
  isVirtual?: number | null
  disableSelfEvaluation?: number | null
  disableMutualEvaluation?: number | null
  disablePerformance?: number | null
  orgTypeName?: string | null
  upOrgShortName?: string | null
  upOrgFullName?: string | null
  orgManName?: string | null
  orgLeaderName?: string | null
  jobStaffNum?: number
  isCheck?: number
}

/**
 * 员工候选查询参数（旧 directoryApi.js:21-34）：调用方仅传 pageNo/pageSize/
 * staffName；state/deleteMark/valid/hasUser 由本接口层固定注入，口径不变。
 */
export interface StaffCandidatesQuery {
  pageNo?: number
  pageSize?: number
  staffName?: string
}

/** 员工候选项（DepartmentConfigEditor.vue:301 / EmployeeConfigEditor.vue:1286 消费 list 行） */
export interface StaffCandidate {
  staffId: OaId
  staffName?: string | null
  name?: string | null
  userName?: string | null
  orgId?: OaId | null
  orgName?: string | null
  deptName?: string | null
}

/** 员工候选分页 data（旧 directoryApi.js:33 兜底 { list: [], total: 0 }） */
export interface StaffCandidatesData {
  list: StaffCandidate[]
  total: number
  pageNo?: number
  pageSize?: number
}
