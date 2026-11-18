/**
 * 绩效 V2 模板管理域类型（T-0041）
 *
 * 对照旧 `src/api/performanceV2/templateApi.js` 与 `templatePresetApi.js`
 * （基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）的 JSDoc 契约与
 * 模板管理页实际消费字段整理。
 *
 * 口径说明：
 * - 根 id 字段以 `templateId`（母版 `presetId`）为权威——后端投影
 *   `PerformanceV2TemplateResource.java:20` 的根 id 字段名即 `templateId`，
 *   旧页面全程读 `record.templateId`；旧 templateApi.js JSDoc 中 `id` 的
 *   表述与线上面不一致（候选旧问题，见核对表 ⑧ #3），故两种形态都建模，
 *   页面读取时 `templateId ?? id` 兼容，线上字段零改写。
 * - `enabledVersionId` 是周期生效的 ENABLED 内容版本行 id（正整数或显式
 *   null）：员工配置选择器提交且仅提交此 id 作为 templateId，绝不是根 id、
 *   版本序号、rootVersion 或草稿行 id；本页不消费。
 */
import type { OaId } from './types'
import type { VFormDocument } from '@/flow/dynamic-form'

// ===== 模板列表与关联投影（templates.ts） =====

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

/** 模板关联员工引用（对照后端 PerformanceV2TemplateAssociatedStaff.java:12-19） */
export interface TemplateAssociatedStaff {
  staffId?: OaId
  staffName?: string | null
  orgName?: string | null
}

/** 模板审计操作人投影（对照后端 PerformanceV2AuditActorResource.java:12-16） */
export interface TemplateAuditActor {
  userId?: OaId | null
  /** 仅作旧前端兼容可选键保留，后端真实返回 userId */
  staffId?: OaId | null
  name?: string | null
}

/** 模板列表行（旧 templateApi.js:38-59；对照 PerformanceV2TemplateResource.java:18-83） */
export interface TemplateListItem {
  /** 模板根 id（编辑器端点身份，绝不做绑定回退） */
  id?: OaId
  /** 后端投影根 id 字段名 */
  templateId?: OaId
  name?: string
  contentType?: string | null
  evaluationType?: string | null
  schemaVersion?: number | null
  status?: string
  version?: number | null
  activeVersion?: number | null
  currentDraftVersion?: number | null
  /** 根的权威版本 */
  rootVersion?: number | null
  /** 周期生效的 ENABLED 内容版本行 id（选择器提交且仅提交此 id） */
  enabledVersionId?: number | null
  declaredKpiTotal?: number | null
  effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
  associatedCount?: number | null
  associatedStaffs?: TemplateAssociatedStaff[]
  createdBy?: TemplateAuditActor | string | null
  createdAt?: string | null
  updatedBy?: TemplateAuditActor | string | null
  updatedAt?: string | null
}

/** 模板分页列表 data（旧 templateApi.js:71） */
export interface TemplateListData {
  items: TemplateListItem[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
}

// ===== 模板详情（templates.ts） =====

/** 模板详情查询参数（旧 templateApi.js:100-103） */
export interface TemplateDetailQuery {
  periodType?: string
  periodKey?: string
  /** 不可变历史内容版本（只读） */
  version?: number
}

/** 生命周期历史条目（旧 TemplateDetail.vue:84-99 消费字段；对照 PerformanceV2ConfigLifecycleEntry.java:14-29） */
export interface TemplateLifecycleEntry {
  sequenceNo?: number
  /** ENABLE | DISABLE | DELETE | CREATE */
  command?: string
  targetVersion?: number
  effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
  effectiveBusinessStartDate?: string | null
  state?: string | null
  createdAtUtc?: string
}

/** 模板权威详情资源（旧 templateApi.js:87-104） */
export interface TemplateDetail {
  /** 模板根 id（权威；后端投影 templateId） */
  templateId?: OaId
  /** 兼容形态：旧 JSDoc 口径的根 id 字段名 */
  id?: OaId
  name?: string
  /** 冻结值 SCORE_TABLE */
  contentType?: string
  /** 冻结值 SCORE */
  evaluationType?: string
  /** 完整 VForm JSON 文档（详情唯一权威） */
  templateDocument?: VFormDocument | null
  /** 冻结值 100 */
  declaredKpiTotal?: number | null
  schemaVersion?: number
  /** 当前内容版本号（展示用 v1/v2…） */
  version?: number
  /** DRAFT | ENABLED | DISABLED | DELETED */
  status?: string
  /** 根权威版本：PUT/enable/disable/delete 的唯一 expectedVersion 来源 */
  rootVersion?: number
  /** 周期解析出的启用内容版本号（只读引用） */
  activeVersion?: number | null
  /** 根草稿指针的内容版本号（只读引用） */
  currentDraftVersion?: number | null
  /** 周期生效的 ENABLED 内容版本行 id（正整数或显式 null）；本页不消费 */
  enabledVersionId?: number | null
  effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
  associatedCount?: number | null
  associatedStaffs?: TemplateAssociatedStaff[]
  lifecycleHistory?: TemplateLifecycleEntry[]
  createdBy?: TemplateAuditActor | string | null
  createdAt?: string | null
  updatedBy?: TemplateAuditActor | string | null
  updatedAt?: string | null
}

/** 周期定位（旧 getPeriodParams() 形状） */
export interface TemplatePeriodRef {
  periodType: string
  periodKey: string
}

/** 模板创建体（旧 templateApi.js:121-127 + templateModel.js:102-111）：无 expectedVersion */
export interface TemplateCreateBody {
  effectiveFromPeriod: TemplatePeriodRef
  name: string
  /** 固定 'SCORE_TABLE' */
  contentType: string
  /** 固定 'SCORE' */
  evaluationType: string
  templateDocument: VFormDocument
  /** 固定 100 */
  declaredKpiTotal: number
}

/** 更新体：五字段白名单 patch + 权威 rootVersion（旧 templateModel.js:121-146） */
export interface TemplateUpdateBody {
  effectiveFromPeriod: TemplatePeriodRef
  patch: {
    name: string
    contentType: string
    evaluationType: string
    templateDocument: VFormDocument
    declaredKpiTotal: number
  }
  expectedVersion: number
}

/** 启用体（旧 templateApi.js:176-179） */
export interface TemplateEnableBody {
  effectiveFromPeriod: TemplatePeriodRef
  expectedVersion: number
  /** 必须为 true */
  confirm: boolean
}

/** 停用体（旧 templateApi.js:200-203） */
export interface TemplateDisableBody {
  effectiveFromPeriod: TemplatePeriodRef
  expectedVersion: number
  /** 非空白原因 */
  reason: string
}

/** 删除体（旧 templateApi.js:226-227）：仅两字段，不带 effectiveFromPeriod */
export interface TemplateDeleteBody {
  expectedVersion: number
  reason: string
}

/** 推送预览查询参数（旧 templateApi.js:256-259） */
export interface TemplatePushQuery {
  /** 推送目标周期类型（后端权威办理周期） */
  periodType: string
  /** 推送目标周期键 */
  periodKey: string
}

/** 推送预览计数（旧 templateApi.js:249-254） */
export interface TemplatePushCounts {
  noForm?: number
  notStarted?: number
  draft?: number
  rejected?: number
  draftsLost?: number
  pushableForms?: number
  protectedForms?: number
  alreadyOnTargetForms?: number
  impactedStaff?: number
}

/** 推送预览响应（旧 templateApi.js:249-254；items 键名见核对表 ⑧ #12） */
export interface TemplatePushPreview {
  counts?: TemplatePushCounts
  items?: Record<string, Array<{ staffId?: OaId; staffName?: string }>> | null
  itemsTruncated?: boolean
  targetTemplateVersion?: number | null
  periodType?: string
  periodKey?: string
  cycleId?: OaId | null
  templateRootId?: OaId
}

/** 推送体：恰四字段（旧 templateApi.js:286-290） */
export interface TemplatePushBody {
  periodType: string
  periodKey: string
  /** 必须为 true */
  confirm: boolean
  /** 非空白原因 */
  reason: string
}

/**
 * 推送执行响应（对照后端 PerformanceV2TemplatePushExecuteOwner.java:416-437 pushPayload）
 */
export interface TemplatePushResult {
  templateRootId?: OaId
  targetTemplateVersion?: number | null
  periodType?: string
  periodKey?: string
  cycleId?: OaId | null
  configVersionsCreated?: number
  subjectsRebound?: number
  formsReset?: number
  formsNotStartedReset?: number
  formsDraftReset?: number
  formsRejectedReset?: number
  draftsCleared?: number
  protectedFormsSkipped?: number
  alreadyOnTargetForms?: number
}

// ===== 模板预设（标准母版，templatePreset.ts） =====

/** 预设列表查询参数（旧 templatePresetApi.js:39-43） */
export interface TemplatePresetListQuery {
  /** ENABLED | DISABLED；省略即全部 */
  status?: string
  name?: string
  page?: number
  pageSize?: number
}

/** 预设列表行（旧 templatePresetApi.js:37-44；Templates.vue:352-372 消费字段） */
export interface TemplatePresetListItem {
  presetId?: OaId
  id?: OaId
  activeVersionId?: OaId | null
  version?: number | null
  name?: string
  status?: string
  rootVersion?: number | null
  updatedByName?: string | null
  updatedAt?: string | null
  createdByName?: string | null
  createdAt?: string | null
}

/** 预设分页列表 data（旧 templatePresetApi.js:44） */
export interface TemplatePresetListData {
  items: TemplatePresetListItem[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
}

/** 预设权威详情（旧 templatePresetApi.js:56-67） */
export interface TemplatePresetDetail {
  presetId?: OaId
  id?: OaId
  activeVersionId?: OaId | null
  version?: number | null
  name?: string
  status?: string
  updatedByName?: string | null
  updatedAt?: string | null
  createdByName?: string | null
  createdAt?: string | null
  /** 根权威版本：PUT/disable 的唯一 expectedVersion 来源 */
  rootVersion?: number | null
  /** 当前可用版本的完整 VForm JSON；DISABLED 仍返回最后版本 */
  templateDocument?: VFormDocument | null
}

/** 预设创建体：恰两字段，无周期、无 expectedVersion（旧 templatePresetApi.js:87-89） */
export interface TemplatePresetCreateBody {
  name: string
  templateDocument: VFormDocument
}

/** 预设更新体：恰三字段（旧 templatePresetApi.js:116-118） */
export interface TemplatePresetUpdateBody {
  expectedVersion: number
  name: string
  templateDocument: VFormDocument
}

/** 预设停用体（旧 templatePresetApi.js:146-148） */
export interface TemplatePresetDisableBody {
  expectedVersion: number
  /** 必须为 true */
  confirm: boolean
  /** 非空白原因 */
  reason: string
}

// ===== 复用来源（templatePreset.ts） =====

/** 复用来源列表查询参数（旧 templatePresetApi.js:175-182）：前三必填 */
export interface TemplateReuseSourceListQuery {
  /** 显式目标部门 id（绝不从部门名或管理员自身部门推断） */
  orgId: OaId
  periodType: string
  periodKey: string
  name?: string
  page?: number
  pageSize?: number
}

/** 复用来源列表行（旧 templatePresetApi.js:183） */
export interface TemplateReuseSourceRow {
  templateRootId?: OaId
  /** 周期生效启用内容版本行 id（回传时精确使用） */
  enabledVersionId?: number | null
  name?: string
  orgId?: OaId
  orgName?: string
}

/** 复用来源分页列表 data */
export interface TemplateReuseSourceListData {
  items: TemplateReuseSourceRow[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
}

/** 精确版本来源详情查询参数（旧 templatePresetApi.js:208-212） */
export interface TemplateReuseSourceQuery {
  orgId: OaId
  periodType: string
  periodKey: string
  /** 必须等于列表行的 enabledVersionId */
  versionId: number | string
}

/** 精确版本来源详情（旧 templatePresetApi.js:203-205） */
export interface TemplateReuseSourceDetail {
  templateRootId?: OaId
  versionId?: number | string
  name?: string
  orgId?: OaId
  orgName?: string
  /** 服务端消毒过的设计副本文档 */
  templateDocument?: VFormDocument | null
}
