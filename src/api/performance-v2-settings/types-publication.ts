/**
 * 绩效 V2 发布组 + 通讯录只读 + 模板列表类型（T-0038）
 *
 * 对照旧 `publicationGroupApi.js`（含 publicationGroupModel.js payload 构造：
 * 95-110 create、122-126 update、415-438 recovery）、`directoryApi.js`、
 * `templateApi.js` 的 JSDoc 契约与页面消费字段（PublicationGroups.vue:
 * 109-133 checks、1254-1257 items/hasNext/checks、742 previewAuthority）。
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

/** 列表周期级诊断 checks（PublicationGroups.vue:109-133 消费字段） */
export interface PublicationGroupChecks {
  unassignedStaffCount?: number
  unassignedStaff?: Array<{ staffId: OaId; name?: string; [key: string]: unknown }>
  duplicateMemberStaffIds?: Array<OaId>
  /** [{ staffId, name, groups: [{ groupId, name }] }] */
  duplicateMemberships?: Array<{
    staffId: OaId
    name?: string
    groups?: Array<{ groupId: OaId; name?: string }>
    [key: string]: unknown
  }>
  [key: string]: unknown
}

/** 发布组列表行（旧 publicationGroupApi.js:41-45） */
export interface PublicationGroupItem {
  /** 发布组 id（行主键，PUT /{groupId} 的路径身份） */
  groupId: OaId
  name: string
  /** 聚合权威版本：PUT expectedVersion 唯一来源 */
  version?: number
  /** 不可变版本序号（仅展示） */
  versionNo?: number
  status?: string
  enabled?: boolean
  memberCount?: number
  effectiveFromPeriod?: PeriodRef
  configuredBy?: { staffId?: OaId; name?: string; [key: string]: unknown }
  configuredAt?: string
  publishers?: Array<{
    staffId: OaId
    name?: string
    publicationPermissionValid?: boolean
    [key: string]: unknown
  }>
  members?: Array<{ staffId: OaId; name?: string; [key: string]: unknown }>
  [key: string]: unknown
}

/** 发布组分页列表 data（旧 publicationGroupApi.js:52） */
export interface PublicationGroupPageData {
  items: PublicationGroupItem[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
  checks?: PublicationGroupChecks
  [key: string]: unknown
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
  name?: string
  groups?: Array<{ groupId: OaId; name?: string; [key: string]: unknown }>
  [key: string]: unknown
}

/** 成员候选分页 data（旧 publicationGroupApi.js:72） */
export interface MemberCandidatesData {
  items: MemberCandidate[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
  meta?: { period?: PeriodRef; [key: string]: unknown }
  [key: string]: unknown
}

/** 发布人候选查询参数：无周期键（旧 publicationGroupApi.js:102-106） */
export interface PublisherCandidatesQuery {
  page?: number
  pageSize?: number
}

/** 发布人候选项（旧 publicationGroupApi.js:100） */
export interface PublisherCandidate {
  staffId: OaId
  name?: string
  [key: string]: unknown
}

/** 发布人候选分页 data（旧 publicationGroupApi.js:100） */
export interface PublisherCandidatesData {
  items: PublisherCandidate[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
  [key: string]: unknown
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
  [key: string]: unknown
}

/** 恢复预览请求体：A 类预览卡，绝不带 Idempotency-Key（旧 publicationGroupApi.js:183-186） */
export interface RecoveryPreviewBody {
  commandDraft: {
    period: PeriodRef
    groups: RecoveryGroupRow[]
  }
}

/** 恢复预览授权引用（服务端签发；执行时原样回传其 ref） */
export interface PreviewAuthority {
  ref?: string
  expiresAt?: string
  [key: string]: unknown
}

/** 恢复预览结果 data（旧 publicationGroupApi.js:192-195） */
export interface RecoveryPreviewData {
  executable?: boolean
  targetCycle?: unknown
  currentGroups?: unknown
  proposedGroups?: unknown
  affectedConfigCount?: number
  affectedResultCount?: number
  affectedMemberCount?: number
  blockers?: Array<{ reasonCode?: string; message?: string; [key: string]: unknown }>
  /** 仅在可执行时返回；执行体原样回传 */
  previewAuthority?: PreviewAuthority
  [key: string]: unknown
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

/** 恢复执行结果 data（旧 publicationGroupApi.js:218-220） */
export interface RecoveryExecuteData {
  committed?: boolean
  targetCycle?: unknown
  recoveredGroups?: unknown
  affectedConfigCount?: number
  affectedResultCount?: number
  affectedMemberCount?: number
  createdGroupCount?: number
  [key: string]: unknown
}

// ===== 通讯录只读（directory.ts） =====

/** 组织树节点（org-api 归一化前的原始口径，含 subOrgs/children 双字段习惯） */
export interface OrgTreeNode {
  orgId: OaId
  shortName?: string
  fullName?: string
  orgName?: string
  orgType?: number
  state?: number
  subOrgs?: unknown
  children?: unknown
  [key: string]: unknown
}

/** 组织详情（departmentConfigModel.js:77-79 按明细 orgId 校验后合并） */
export interface OrgDetail {
  orgId: OaId
  shortName?: string
  fullName?: string
  orgName?: string
  subOrgs?: unknown
  [key: string]: unknown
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
  staffName?: string
  userName?: string
  [key: string]: unknown
}

/** 员工候选分页 data（旧 directoryApi.js:33 兜底 { list: [], total: 0 }） */
export interface StaffCandidatesData {
  list: StaffCandidate[]
  total: number
  [key: string]: unknown
}

// ===== 模板列表（templates.ts，T-0041 前置只读消费） =====

/** 模板列表查询参数（旧 templateApi.js:61-71） */
export interface TemplateListQuery {
  periodType?: string
  periodKey?: string
  templateType?: string
  status?: string
  /** 关联员工姓名过滤（服务端模糊匹配） */
  staffName?: string
  page?: number
  pageSize?: number
}

/** 模板列表行（旧 templateApi.js:38-59） */
export interface TemplateListItem {
  /** 模板根 id（编辑器端点身份，绝不做绑定回退） */
  id: OaId
  name?: string
  activeVersion?: number
  currentDraftVersion?: number
  /** 根的权威版本 */
  rootVersion?: number
  /** 周期生效的 ENABLED 内容版本行 id（选择器提交且仅提交此 id） */
  enabledVersionId?: number | null
  associatedStaffs?: Array<{
    staffId: OaId
    staffName?: string
    orgName?: string
    [key: string]: unknown
  }>
  createdBy?: string
  createdAt?: string
  updatedBy?: string
  updatedAt?: string
  [key: string]: unknown
}

/** 模板分页列表 data（旧 templateApi.js:71） */
export interface TemplateListData {
  items: TemplateListItem[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
  [key: string]: unknown
}
