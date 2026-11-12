/**
 * 绩效 V2 部门最终评定 —— 详情响应解析纯函数（T-0039）
 *
 * 对照旧 `finalRatingModel.js:164-330` parseFinalDraftEnvelope 等价改写
 * （TypeScript，行为零改动；自 finalRatingModel.ts 拆出以满足 400 行门禁）：
 * deptPeriod.version 必为正整数，否则「评定详情缺少有效的部门版本标识」；
 * currentDraft.draftVersion 非正整数抛「评定草稿版本标识无效」；
 * gradeOptions.code 非空字符串否则「评定等级选项无效」；目标行上下文
 * （final-targets 行）优先供给 orgId/orgName/stageState/officialResult/
 * writeWindow，缺失回退详情自身字段。互评依据仅具名展示，绝不计算平均。
 */
import type { FinalDraftData } from '@/api/performance-v2-eval'
import {
  invalidFinalResponse,
  isPositiveInteger,
  normalizeOfficialResult,
  normalizeWriteWindow
} from './finalRatingModel'
import type {
  FinalCompletenessProjection,
  FinalDeptPeriodProjection,
  FinalDraftRootProjection,
  FinalOfficialResultProjection,
  FinalWriteWindowProjection
} from './finalRatingModel'

/** 互评依据具名卡片（仅展示） */
export interface FinalEvidenceCard {
  evaluatingOrgId: number | null
  evaluatingOrgName: string
  evaluatorStaffId: number | null
  evaluatorName: string
  batchState: string
  levelCode: string
  comment: string
  submittedAt: string | null
}

/** 互评依据缺失来源（仅展示 + 警示） */
export interface FinalEvidenceMissingSource {
  evaluatingOrgId: number | null
  evaluatingOrgName: string
  evaluatorStaffId: number | null
  evaluatorName: string
  batchState: string
  reason: string
}

/** 互评依据汇总：系统不计算平均分或推荐等级 */
export interface FinalMutualEvidenceSummary {
  submittedCards: FinalEvidenceCard[]
  missingSources: FinalEvidenceMissingSource[]
}

/** 等级选项（归一化：coefficient 恒字符串，仅展示不参与计算） */
export interface FinalGradeOptionNormalized {
  code: string
  name: string
  category: string
  coefficient: string
  description: string
}

/** 评定详情（解析归一化产物；orgName/officialResult/writeWindow/stageState 合并自目标行上下文） */
export interface FinalDraftDetail {
  orgId: number | null
  orgName: string
  deptPeriod: FinalDeptPeriodProjection
  stageState: string
  draftRoot: FinalDraftRootProjection
  currentDraft: {
    draftVersion: number
    levelCode: string | null
    comment: string | null
    payloadSha256: string | null
    createdAt: string | null
  } | null
  completeness: FinalCompletenessProjection
  officialResult: FinalOfficialResultProjection
  gradeOptions: FinalGradeOptionNormalized[]
  mutualEvidenceSummary: FinalMutualEvidenceSummary
  deadlines: { mutualCloseAt: string | null; finalDeadlineAt: string | null } | null
  hardLockAt: string | null
  writeWindow: FinalWriteWindowProjection
}

/** 详情响应宽松输入面（嵌套字段一律 unknown，交由运行时 fail-closed 校验） */
interface DraftDataInput {
  orgId?: unknown
  orgName?: unknown
  deptPeriod?: { id?: unknown; version?: unknown } | null
  stageStatus?: unknown
  stageState?: unknown
  draftRoot?: { exists?: unknown; status?: unknown; id?: unknown } | null
  currentDraft?: {
    draftVersion?: unknown
    levelCode?: unknown
    comment?: unknown
    payloadSha256?: unknown
    createdAt?: unknown
  } | null
  completeness?: { levelComplete?: unknown; commentComplete?: unknown } | null
  gradeOptions?: unknown
  mutualEvidenceSummary?: unknown
  deadlines?: { mutualCloseAt?: unknown; finalDeadlineAt?: unknown } | null
  hardLockAt?: unknown
  officialResult?: unknown
  writeWindow?: unknown
}

/** 互评依据卡片原始行（兼容旧字段 evaluatorStaffName 回退，核对表六-8） */
interface EvidenceCardInput {
  evaluatingOrgId?: unknown
  evaluatingOrgName?: unknown
  evaluatorStaffId?: unknown
  evaluatorName?: unknown
  evaluatorStaffName?: unknown
  batchState?: unknown
  levelCode?: unknown
  comment?: unknown
  submittedAt?: unknown
}

/** 互评依据缺失来源原始行 */
interface EvidenceMissingInput {
  evaluatingOrgId?: unknown
  evaluatingOrgName?: unknown
  evaluatorStaffId?: unknown
  evaluatorName?: unknown
  evaluatorStaffName?: unknown
  batchState?: unknown
  reason?: unknown
}

/** submittedCards / 旧字段 items → 具名卡片投影（旧 :246-268，nameFallbackToStaffName=旧 items 分支） */
function normalizeEvidenceCards(
  rawList: unknown,
  nameFallbackToStaffName: boolean
): FinalEvidenceCard[] {
  if (!Array.isArray(rawList)) return []
  return rawList.map(function (raw): FinalEvidenceCard {
    const item = (raw || {}) as EvidenceCardInput
    const evaluatorName = nameFallbackToStaffName
      ? (item.evaluatorName as string) || (item.evaluatorStaffName as string) || ''
      : (item.evaluatorName as string) || ''
    return {
      evaluatingOrgId: item.evaluatingOrgId != null ? (item.evaluatingOrgId as number) : null,
      evaluatingOrgName: (item.evaluatingOrgName as string) || '',
      evaluatorStaffId: item.evaluatorStaffId != null ? (item.evaluatorStaffId as number) : null,
      evaluatorName: evaluatorName,
      batchState: (item.batchState as string) || '',
      levelCode: item.levelCode != null ? String(item.levelCode) : '',
      comment: (item.comment as string) || '',
      submittedAt: (item.submittedAt as string) || null
    }
  })
}

/** missingSources → 缺失来源投影（旧 :269-278，evaluatorName 回退 evaluatorStaffName） */
function normalizeMissingSources(rawList: unknown): FinalEvidenceMissingSource[] {
  if (!Array.isArray(rawList)) return []
  return rawList.map(function (raw): FinalEvidenceMissingSource {
    const item = (raw || {}) as EvidenceMissingInput
    return {
      evaluatingOrgId: item.evaluatingOrgId != null ? (item.evaluatingOrgId as number) : null,
      evaluatingOrgName: (item.evaluatingOrgName as string) || '',
      evaluatorStaffId: item.evaluatorStaffId != null ? (item.evaluatorStaffId as number) : null,
      evaluatorName: (item.evaluatorName as string) || (item.evaluatorStaffName as string) || '',
      batchState: (item.batchState as string) || '',
      reason: (item.reason as string) || ''
    }
  })
}

/** mutualEvidenceSummary 原始对象 → 汇总投影（兼容旧字段 items，旧 :245-279） */
function normalizeMutualEvidenceSummary(raw: unknown): FinalMutualEvidenceSummary {
  if (!raw || typeof raw !== 'object') {
    return { submittedCards: [], missingSources: [] }
  }
  const record = raw as { submittedCards?: unknown; items?: unknown; missingSources?: unknown }
  const submittedCards = Array.isArray(record.submittedCards)
    ? normalizeEvidenceCards(record.submittedCards, false)
    : normalizeEvidenceCards(record.items, true)
  return {
    submittedCards: submittedCards,
    missingSources: normalizeMissingSources(record.missingSources)
  }
}

/**
 * 解析权威 GET /departments/{orgId}/final-result/draft 详情响应。
 * 口径适配：旧函数读 envelope.data，本函数直接接收 api 层解包后的 data 载荷。
 */
export function parseFinalDraftEnvelope(
  data: FinalDraftData | null | undefined,
  targetContext?: FinalTargetContext | null
): FinalDraftDetail {
  const target = (targetContext || {}) as FinalTargetContext
  const envelope = (data && typeof data === 'object' ? data : null) as DraftDataInput | null
  if (!envelope) {
    throw invalidFinalResponse('部门评定详情响应无效，请稍后重试')
  }

  if (
    !envelope.deptPeriod ||
    typeof envelope.deptPeriod !== 'object' ||
    !isPositiveInteger(envelope.deptPeriod.version)
  ) {
    throw invalidFinalResponse('评定详情缺少有效的部门版本标识')
  }

  const deptPeriod: FinalDeptPeriodProjection = {
    id: envelope.deptPeriod.id != null ? (envelope.deptPeriod.id as number) : null,
    version: envelope.deptPeriod.version
  }

  const draftRoot: FinalDraftRootProjection =
    envelope.draftRoot && typeof envelope.draftRoot === 'object'
      ? {
          exists: Boolean(envelope.draftRoot.exists),
          status: (envelope.draftRoot.status as string) || '',
          id: envelope.draftRoot.id != null ? (envelope.draftRoot.id as number) : null
        }
      : { exists: false, status: '', id: null }

  let currentDraft: FinalDraftDetail['currentDraft'] = null
  if (envelope.currentDraft && typeof envelope.currentDraft === 'object') {
    if (!isPositiveInteger(envelope.currentDraft.draftVersion)) {
      throw invalidFinalResponse('评定草稿版本标识无效')
    }
    currentDraft = {
      draftVersion: envelope.currentDraft.draftVersion,
      levelCode:
        envelope.currentDraft.levelCode != null ? String(envelope.currentDraft.levelCode) : null,
      comment: envelope.currentDraft.comment != null ? String(envelope.currentDraft.comment) : null,
      payloadSha256: (envelope.currentDraft.payloadSha256 as string) || null,
      createdAt: (envelope.currentDraft.createdAt as string) || null
    }
  }

  const completeness: FinalCompletenessProjection =
    envelope.completeness && typeof envelope.completeness === 'object'
      ? {
          levelComplete: Boolean(envelope.completeness.levelComplete),
          commentComplete: Boolean(envelope.completeness.commentComplete)
        }
      : {
          levelComplete: Boolean(currentDraft && currentDraft.levelCode),
          commentComplete: Boolean(currentDraft && currentDraft.comment)
        }

  const gradeOptions: FinalGradeOptionNormalized[] = Array.isArray(envelope.gradeOptions)
    ? (
        envelope.gradeOptions as {
          code?: unknown
          name?: unknown
          category?: unknown
          coefficient?: unknown
          description?: unknown
        }[]
      ).map(function (opt) {
        if (!opt || typeof opt.code !== 'string' || !opt.code) {
          throw invalidFinalResponse('评定等级选项无效')
        }
        return {
          code: opt.code,
          name: (opt.name as string) || opt.code,
          category: (opt.category as string) || '',
          coefficient: opt.coefficient != null ? String(opt.coefficient) : '',
          description: (opt.description as string) || ''
        }
      })
    : []

  const orgId =
    target.orgId != null
      ? (target.orgId as number)
      : envelope.orgId != null
        ? (envelope.orgId as number)
        : null
  const orgName =
    (target.orgName as string) ||
    (envelope.orgName as string) ||
    (orgId != null ? '部门 ' + orgId : '')
  const stageState =
    (target.stageState as string) ||
    (envelope.stageStatus as string) ||
    (envelope.stageState as string) ||
    ''

  return {
    orgId: orgId,
    orgName: orgName,
    deptPeriod: deptPeriod,
    stageState: stageState,
    draftRoot: draftRoot,
    currentDraft: currentDraft,
    completeness: completeness,
    // 旧 :285-309 口径：仅当 target 上下文字段是对象时优先，否则回退详情自身
    officialResult:
      target.officialResult && typeof target.officialResult === 'object'
        ? normalizeOfficialResult(target.officialResult)
        : normalizeOfficialResult(envelope.officialResult),
    gradeOptions: gradeOptions,
    mutualEvidenceSummary: normalizeMutualEvidenceSummary(envelope.mutualEvidenceSummary),
    deadlines:
      envelope.deadlines && typeof envelope.deadlines === 'object'
        ? {
            mutualCloseAt: (envelope.deadlines.mutualCloseAt as string) || null,
            finalDeadlineAt: (envelope.deadlines.finalDeadlineAt as string) || null
          }
        : null,
    hardLockAt: (envelope.hardLockAt as string) || null,
    writeWindow:
      target.writeWindow && typeof target.writeWindow === 'object'
        ? normalizeWriteWindow(target.writeWindow)
        : normalizeWriteWindow(envelope.writeWindow)
  }
}

/** 目标行上下文（final-targets 行传入的合并来源面） */
export interface FinalTargetContext {
  orgId?: unknown
  orgName?: unknown
  stageState?: unknown
  officialResult?: unknown
  writeWindow?: unknown
}
