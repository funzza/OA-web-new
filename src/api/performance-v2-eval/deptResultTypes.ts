/**
 * 绩效 V2 部门结果族接口类型（任务卡 T-0039）
 *
 * 承接部门互评、部门最终评定、部门正式结果与更正、部门正式结果历史、
 * 部门互评撤回五域的请求/响应类型；响应面按旧 model 解析代码的最小必要面
 * 定义（不过度建模），其余元数据经索引签名透传。载荷口径见 types.ts 头注。
 */

import type { PerfV2PagedData, PerfV2Period } from './types'

/* ---------------------------------------------------------------- 部门互评 */

/** 互评卡片：cardVersion 是唯一 PUT expectedVersion（mutualEvaluationModel.js:95-121） */
export interface MutualCard {
  cardId?: number | null
  evaluatedOrgId?: number
  evaluatedOrgName?: string
  evaluatingOrgId?: number | null
  evaluatingOrgName?: string
  evaluatorStaffId?: number | null
  evaluatorName?: string
  batchState?: string
  cardVersion?: number
  levelCode?: string | number | null
  comment?: string | null
  reason?: string | null
  status?: string
  state?: string
  submittedAt?: string | null
  updatedAt?: string | null
}

/** 互评批次：batchVersion 是唯一 POST expectedVersion（mutualEvaluationModel.js:86-95） */
export interface MutualBatch {
  batchId?: number
  batchVersion?: number
  evaluatingOrgId?: number | null
  evaluatingOrgName?: string
  evaluatorId?: number | null
  evaluatorName?: string
  state?: string
  status?: string
  stageState?: string
  stageStatus?: string
  deptPeriod?: { id?: number | null; version?: number } | null
  gradeOptions?: FinalGradeOption[]
  deadlines?: { mutualCloseAt?: string | null; hardLockAt?: string | null } | null
  hardLockAt?: string | null
  writeWindow?: { saveLegal?: boolean; submitLegal?: boolean; blockedReason?: string | null } | null
  submittedAt?: string | null
  cards?: MutualCard[]
}

/** GET /mutual/evaluations data 面（mutualEvaluationModel.js:74-86：period + batches） */
export interface MutualEvaluationsData {
  period?: PerfV2Period
  stageState?: string
  stageStatus?: string
  gradeOptions?: FinalGradeOption[]
  deadlines?: unknown
  hardLockAt?: string | null
  batches: MutualBatch[]
}

/** PUT /mutual/evaluations/{evaluatedOrgId} 冻结负载（mutualEvaluationApi.js:62 JSDoc） */
export interface MutualCardSaveBody {
  period: PerfV2Period
  levelCode?: string | null
  comment?: string | null
  expectedVersion: number
}

/** POST /mutual/submissions 冻结负载（mutualEvaluationApi.js:91 JSDoc） */
export interface MutualSubmitBody {
  period: PerfV2Period
  batchId: number
  expectedVersion: number
  confirm: true
}

/* ---------------------------------------------------------------- 部门最终评定 */

/** 最终评定目标行（页面以 orgId/orgName 打开抽屉） */
export interface FinalTargetRow {
  orgId?: number
  orgName?: string
  deptPeriod?: { id?: number | string | null; version?: number } | null
  stageState?: string
  draftRoot?: { exists?: boolean; status?: string; id?: number | string | null } | null
  currentDraft?: {
    draftVersion?: number
    completeness?: { levelComplete?: boolean; commentComplete?: boolean } | null
    levelCode?: string | null
    comment?: string | null
    updatedAt?: string | null
  } | null
  officialResult?: {
    exists?: boolean
    status?: string
    deptResultVersion?: number | string | null
    levelCode?: string | null
    comment?: string | null
    effectiveAt?: string | null
  } | null
  writeWindow?: { saveLegal?: boolean; submitLegal?: boolean; blockedReason?: string | null } | null
}

/** GET /departments/final-targets data 面（finalRatingApi.js:88-107 assertFinalTargetsPage 消费面） */
export type FinalTargetsData = PerfV2PagedData<FinalTargetRow>

/** 评定等级选项（finalRatingModel.js:231-241 gradeOptions 行面） */
export interface FinalGradeOption {
  code: string
  name?: string
  category?: string
  coefficient?: string | number | null
  description?: string
}

/** GET /departments/{orgId}/final-result/draft data 面（finalRatingModel.js:192-262 消费面） */
export interface FinalDraftData {
  deptPeriod?: { id?: number | string | null; version: number }
  draftRoot?: { exists?: boolean; status?: string; id?: number | string | null }
  currentDraft?: {
    draftVersion: number
    levelCode?: string | null
    comment?: string | null
    payloadSha256?: string | null
    createdAt?: string | null
  } | null
  completeness?: { levelComplete?: boolean; commentComplete?: boolean }
  gradeOptions?: FinalGradeOption[]
  mutualEvidenceSummary?: unknown
  officialResult?: unknown
  writeWindow?: unknown
  stageState?: unknown
  stageStatus?: string
  deadlines?: unknown
  hardLockAt?: string | null
}

/** PUT /departments/{orgId}/final-result/draft 冻结负载（finalRatingApi.js:194 JSDoc） */
export interface FinalDraftSaveBody {
  period: PerfV2Period
  levelCode?: string
  comment?: string
  expectedVersion: number
}

/** POST /departments/{orgId}/final-result/submission 冻结负载（finalRatingApi.js:217 JSDoc） */
export interface FinalSubmitBody {
  period: PerfV2Period
  draftVersion: number
  expectedVersion: number
  confirm: true
}

/* ---------------------------------------------------------------- 部门正式结果与更正 */

/** 正式结果行：deptResultVersion 是更正命令路径标识（OfficialResult.vue:750） */
export interface OfficialResultRow {
  orgId?: number
  orgName?: string
  levelCode?: string | number | null
  levelName?: string | null
  rawCoefficient?: string | number | null
  category?: string | null
  streakCount?: number | string | null
  comment?: string | null
  status?: string
  deptResultVersion?: number
  versionNo?: number | string | null
  mutualEvidence?: unknown
}

/** GET /departments/final-results data 面（officialResultModel.js:110-119） */
export type OfficialResultsData = PerfV2PagedData<OfficialResultRow>

/** 更正预览命令草稿：恰为 {commandDraft:{period,newLevelCode,newComment,reason}}（officialResultModel.js:304-330） */
export interface CorrectionCommandDraft {
  period: PerfV2Period
  newLevelCode: string
  newComment: string
  reason: string
}

/** 预览体包装形状（officialResultApi.js:202-207 wrapPreviewBody） */
export interface PreviewBody<T> {
  commandDraft: T
}

/** 预览授权（officialResultModel.js:283-290：ref 为执行命令唯一凭据） */
export interface PreviewAuthority {
  ref?: string | null
  action?: string
  expiresAt?: string | null
}

/** 更正预览 data 面（officialResultModel.js:197-291 parsePreviewEnvelope 消费面） */
export interface CorrectionPreviewData {
  executable?: boolean
  reasonCode?: string | null
  sourceVersions?: {
    deptPeriodVersion?: number | null
    sourceResultVersion?: number | null
    streakVersion?: number | null
    affectedEmployeeResultVersions?: unknown[]
  }
  affectedSet?: {
    affectedCount?: number
    affectedSetHash?: string
    staffIds?: unknown[]
    resultIds?: unknown[]
  }
  publicationGroups?: unknown[]
  confirmations?: unknown[]
  hardLockConflictSummary?: {
    lockedCount?: number
    lockedStaffIds?: unknown[]
    anyLocked?: boolean
  }
  previewAuthority?: PreviewAuthority | string | null
  safePostStateSummary?: {
    nextDeptResultVersion?: number | null
    streakAfter?: { category?: string; streakCount?: number | null } | null
    affectedEmployeeCount?: number
    invalidatedConfirmationCount?: number
    publicationGroupsReopenedCount?: number
  }
}

/** POST .../correction 冻结负载：expectedVersion = 预览 deptPeriodVersion（officialResultModel.js:356-365） */
export interface CorrectionExecuteBody {
  period: PerfV2Period
  newLevelCode: string
  newComment: string
  reason: string
  expectedVersion: number
  previewAuthority: { ref: string | null }
}

/** GET /departments/{orgId}/final-result/draft（更正页只读参考）data 面（officialResultModel.js:162-165） */
export interface OfficialDraftReferenceData {
  gradeOptions?: FinalGradeOption[]
}

/* ---------------------------------------------------------------- 部门正式结果历史 */

/** GET /departments/final-results/history 行（departmentHistoryModel.js:136-179：orgId 必为数字） */
export interface DepartmentHistoryRow {
  orgId: number
  orgName?: string
  period?: {
    periodType?: string
    periodKey?: string
    businessPeriodStart?: string
    businessPeriodEnd?: string
  } | null
  status?: string
  deptResultVersion?: number
  versionNo?: number | string | null
  levelCode?: string | null
  levelName?: string | null
  rawCoefficient?: string | number | null
  category?: string | null
  streakCount?: number | string | null
  comment?: string | null
  regime?: string
  mutualEvidence?: unknown
  correction?: unknown
}

/** GET /departments/final-results/history data 面：游标分页无 total（departmentHistoryModel.js:139-178） */
export interface DepartmentHistoryData {
  items: DepartmentHistoryRow[]
  pageSize?: number
  nextCursor?: string | null
  hasNext?: boolean
  regime?: string
}

/* ---------------------------------------------------------------- 部门互评撤回 */

/** GET /mutual/withdrawal-targets 行（mutualWithdraw 页面以 evaluatingOrgId+evaluatorId 构造预览命令） */
export interface WithdrawalTargetRow {
  batchId?: number
  evaluatingOrgId?: number
  evaluatingOrgName?: string
  evaluatorId?: number
  evaluatorName?: string
  batchState?: string
  batchVersion?: number
  deptPeriod?: { id?: number | null; version?: number } | null
  stageState?: string
  memberCount?: number
}

/** GET /mutual/withdrawal-targets data 面（mutualWithdrawModel.js:60-90） */
export type WithdrawalTargetsData = PerfV2PagedData<WithdrawalTargetRow>

/** 撤回预览命令草稿：恰为 {commandDraft:{period,evaluatingOrgId,evaluatorId,reason}}（mutualWithdrawModel.js:225-230） */
export interface WithdrawCommandDraft {
  period: PerfV2Period
  evaluatingOrgId: number
  evaluatorId: number
  reason: string
}

/** 撤回预览 data 面（mutualWithdrawModel.js:156-223 parsePreviewEnvelope 消费面） */
export interface WithdrawPreviewData {
  executable?: boolean
  reasonCode?: string | null
  scope?: { evaluatingOrgId?: number | null; evaluatorId?: number | null } | null
  sourceVersions?: {
    deptPeriodVersion?: number | null
    batchVersion?: number | null
    currentItemVersions?: unknown[]
  }
  affectedCount?: number
  deptCompletionStateBefore?: string | null
  previewAuthority?: PreviewAuthority | string | null
  safePostStateSummary?: {
    batchStateAfter?: string
    deptCompletionStateAfter?: string | null
    withdrawnItemCount?: number
    obligationGenerationAction?: string
  }
}

/** POST /mutual/withdraw 冻结负载：expectedVersion = 预览 sourceVersions.batchVersion（mutualWithdrawApi.js:213） */
export interface WithdrawExecuteBody {
  period: PerfV2Period
  evaluatingOrgId: number
  evaluatorId: number
  reason: string
  expectedVersion: number
  previewAuthority: { ref: string | null }
}
