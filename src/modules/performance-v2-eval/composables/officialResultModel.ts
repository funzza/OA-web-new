/**
 * 部门正式结果解析模型（T-0039 移植）
 *
 * 自旧 `src/views/performance/v2/officialResult/officialResultModel.js`（只读
 * 参照 76d3468 基准）的解析/装配半区等价改写：响应信封防御解析、等级选项
 * 抽取、列表条目查找与展示格式化。命令体构建、按钮开关与预览请求上下文
 * 守卫见 officialResultCommand.ts。
 *
 * 版本来源（backend#62 / M3-BE-DEPT-CORRECTION）：
 * - 正式列表 deptResultVersion 是唯一更正 sourceResultVersion 与路径 {resultVersionId}；
 * - 预览 sourceVersions.deptPeriodVersion 是唯一 expectedVersion；
 * - streakVersion 与受影响员工版本仅经预览授权绑定，绝不作为 expectedVersion 上行。
 * 客户端永不发明系数/连续月/平均分/受影响集合哈希。
 *
 * LI-146（T-0044 按 D17 清理）：旧导出 OFFICIAL_STATUS（旧
 * officialResultModel.js:16-19）开工全仓复核（src 全部 + tests 全部）零生产
 * 消费、零单测命中，仅本文件定义处出现，按裁定删除；status 行字段仍由
 * parseOfficialResultsEnvelope 原样透传（OfficialItemRow.status），契约不变。
 */
import type {
  CorrectionPreviewData,
  FinalDraftData,
  MutualCard,
  OfficialResultRow,
  OfficialResultsData
} from '@/api/performance-v2-eval'

/** 互评卡片规范化行（旧 parseMutualCard，officialResultModel.js:66-91） */
export interface MutualEvidenceCard {
  evaluatingOrgId: number | null
  evaluatingOrgName: string
  evaluatorStaffId: number | null
  evaluatorName: string
  batchState: string
  levelCode: string
  comment: string
  submittedAt: string | null
  reason: string
}

/** 互评依据：已提交卡片 + 未提交来源（旧 parseMutualEvidence，officialResultModel.js:93-101） */
export interface MutualEvidence {
  submittedCards: MutualEvidenceCard[]
  missingSources: MutualEvidenceCard[]
}

/** 正式列表行（旧 parseOfficialResultsEnvelope items 映射，officialResultModel.js:126-139） */
export interface OfficialItemRow {
  orgId: number
  orgName: string
  levelCode: string
  levelName: string
  rawCoefficient: string
  category: string
  streakCount: number | null
  comment: string
  status: string
  deptResultVersion: number
  versionNo: number | null
  mutualEvidence: MutualEvidence
}

/** 聚合列表信封解析结果（旧 officialResultModel.js:142-148） */
export interface OfficialResultsParsed {
  items: OfficialItemRow[]
  total: number
  page: number
  pageSize: number
  hasNext: boolean
}

/** 等级选项（旧 parseGradeOptionsFromDraftEnvelope，officialResultModel.js:165-176） */
export interface GradeOption {
  code: string
  name: string
  category: string
  coefficient: string
  description: string
}

/** 预览 sourceVersions 面（旧 officialResultModel.js:208-220） */
export interface PreviewSourceVersions {
  deptPeriodVersion: number | null
  sourceResultVersion: number | null
  streakVersion: number | null
  affectedEmployeeResultVersions: unknown[]
}

/** 预览 affectedSet 面（旧 officialResultModel.js:222-232） */
export interface PreviewAffectedSet {
  affectedCount: number
  affectedSetHash: string
  staffIds: unknown[]
  resultIds: unknown[]
}

/** 预览硬锁冲突摘要面（旧 officialResultModel.js:234-244） */
export interface PreviewLockSummary {
  lockedCount: number
  lockedStaffIds: unknown[]
  anyLocked: boolean
}

/** 预览安全落点摘要面（旧 officialResultModel.js:246-271） */
export interface PreviewSafePostStateSummary {
  nextDeptResultVersion: number | null
  streakAfter: { category: string; streakCount: number | null } | null
  affectedEmployeeCount: number
  invalidatedConfirmationCount: number
  publicationGroupsReopenedCount: number
}

/** 预览授权解析面（兼容字符串与 {ref,action,expiresAt} 两种形态，旧 :284-292） */
export interface ParsedPreviewAuthority {
  ref: string | null
  action: string
  expiresAt: string | null
}

/** 更正预览信封解析结果（旧 parsePreviewEnvelope 返回，officialResultModel.js:276-294） */
export interface ParsedPreview {
  executable: boolean
  reasonCode: string | null
  sourceVersions: PreviewSourceVersions
  affectedSet: PreviewAffectedSet
  publicationGroups: unknown[]
  confirmations: unknown[]
  hardLockConflictSummary: PreviewLockSummary
  previewAuthority: ParsedPreviewAuthority
  safePostStateSummary: PreviewSafePostStateSummary
}

export function invalidOfficialResponse(message: string): Error {
  const error = new Error(message)
  error.name = 'OfficialResultResponseError'
  ;(error as Error & { code: string }).code = 'PERF_INTERNAL_ERROR'
  return error
}

export function codedError(code: string, message: string): Error & { code: string } {
  const error = new Error(message) as Error & { code: string }
  error.code = code
  return error
}

export function isPeriodIdentity(
  value: unknown
): value is { periodType: string; periodKey: string } {
  const record = value as { periodType?: unknown; periodKey?: unknown } | null
  return Boolean(
    record &&
    typeof record.periodType === 'string' &&
    record.periodType &&
    typeof record.periodKey === 'string' &&
    record.periodKey
  )
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && value > 0 && Math.floor(value) === value
}

function nullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function numberOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function trimNonblank(value: unknown): string {
  if (value == null) return ''
  return String(value).trim()
}

/** 互评卡片规范化（旧 parseMutualCard，officialResultModel.js:66-91） */
function parseMutualCard(item: unknown): MutualEvidenceCard {
  if (!item || typeof item !== 'object') {
    return {
      evaluatingOrgId: null,
      evaluatingOrgName: '',
      evaluatorStaffId: null,
      evaluatorName: '',
      batchState: '',
      levelCode: '',
      comment: '',
      submittedAt: null,
      reason: ''
    }
  }
  const record = item as MutualCard
  return {
    evaluatingOrgId: nullableNumber(record.evaluatingOrgId),
    evaluatingOrgName: (record.evaluatingOrgName as string) || '',
    evaluatorStaffId: nullableNumber(record.evaluatorStaffId),
    evaluatorName: (record.evaluatorName as string) || '',
    batchState: (record.batchState as string) || '',
    levelCode: record.levelCode != null ? String(record.levelCode) : '',
    comment: (record.comment as string) || '',
    submittedAt: (record.submittedAt as string) || null,
    reason: (record.reason as string) || ''
  }
}

/** 互评依据防卸解析（旧 parseMutualEvidence，officialResultModel.js:93-101） */
function parseMutualEvidence(raw: unknown): MutualEvidence {
  if (!raw || typeof raw !== 'object') {
    return { submittedCards: [], missingSources: [] }
  }
  const record = raw as { submittedCards?: unknown; missingSources?: unknown }
  return {
    submittedCards: Array.isArray(record.submittedCards)
      ? record.submittedCards.map(parseMutualCard)
      : [],
    missingSources: Array.isArray(record.missingSources)
      ? record.missingSources.map(parseMutualCard)
      : []
  }
}

/**
 * 解析 GET /departments/final-results 聚合信封。空 items 是诚实的
 * 「本周期无已生效正式结果」状态，不是错误（旧 officialResultModel.js:103-149）。
 */
export function parseOfficialResultsEnvelope(envelope: OfficialResultsData): OfficialResultsParsed {
  const data = envelope as OfficialResultsData | null
  if (!data || typeof data !== 'object') {
    throw invalidOfficialResponse('正式部门结果列表响应无效，请稍后重试')
  }
  if (!Array.isArray(data.items)) {
    throw invalidOfficialResponse('正式部门结果列表无效，请稍后重试')
  }

  const items = (data.items as Array<Partial<OfficialResultRow>>).map((item) => {
    if (!item || typeof item.orgId !== 'number') {
      throw invalidOfficialResponse('正式结果缺少组织标识')
    }
    if (!isPositiveInteger(item.deptResultVersion)) {
      throw invalidOfficialResponse('正式结果缺少有效的 deptResultVersion')
    }
    return {
      orgId: item.orgId,
      orgName: (item.orgName as string) || '部门 ' + item.orgId,
      levelCode: item.levelCode != null ? String(item.levelCode) : '',
      levelName: item.levelName != null ? String(item.levelName) : '',
      rawCoefficient: item.rawCoefficient != null ? String(item.rawCoefficient) : '',
      category: item.category != null ? String(item.category) : '',
      streakCount: nullableNumber(item.streakCount),
      comment: item.comment != null ? String(item.comment) : '',
      status: (item.status as string) || '',
      deptResultVersion: item.deptResultVersion,
      versionNo: nullableNumber(item.versionNo),
      mutualEvidence: parseMutualEvidence(item.mutualEvidence)
    }
  })

  return {
    items: items,
    total: typeof data.total === 'number' ? data.total : items.length,
    page: typeof data.page === 'number' ? data.page : 1,
    pageSize: typeof data.pageSize === 'number' ? data.pageSize : 20,
    hasNext: Boolean(data.hasNext)
  }
}

/**
 * 从只读草稿 GET 抽取服务端等级选项，忽略草稿身份
 * （旧 parseGradeOptionsFromDraftEnvelope，officialResultModel.js:151-177）。
 */
export function parseGradeOptionsFromDraftEnvelope(envelope: unknown): GradeOption[] {
  const data = envelope as FinalDraftData | null
  if (!data || typeof data !== 'object') {
    throw invalidOfficialResponse('等级选项响应无效，请稍后重试')
  }
  if (!Array.isArray(data.gradeOptions)) {
    return []
  }
  return (data.gradeOptions as Array<Partial<GradeOption>>).map((opt) => {
    if (!opt || typeof opt.code !== 'string' || !opt.code) {
      throw invalidOfficialResponse('评定等级选项无效')
    }
    return {
      code: opt.code,
      name: (opt.name as string) || opt.code,
      category: (opt.category as string) || '',
      coefficient: opt.coefficient != null ? String(opt.coefficient) : '',
      description: (opt.description as string) || ''
    }
  })
}

/** 抽取预览授权 ref（兼容字符串与对象两形态，旧 officialResultModel.js:179-188） */
export function extractPreviewAuthorityRef(preview: unknown): string | null {
  if (!preview) return null
  const auth = (preview as { previewAuthority?: unknown }).previewAuthority
  if (typeof auth === 'string' && auth.trim()) return auth.trim()
  if (
    auth &&
    typeof auth === 'object' &&
    typeof (auth as { ref?: unknown }).ref === 'string' &&
    ((auth as { ref: string }).ref as string).trim()
  ) {
    return (auth as { ref: string }).ref.trim()
  }
  return null
}

/**
 * 解析 POST .../correction/preview 信封，服务端投影原样展示
 * （旧 parsePreviewEnvelope，officialResultModel.js:190-295）。
 */
export function parsePreviewEnvelope(envelope: CorrectionPreviewData): ParsedPreview {
  const data = envelope as CorrectionPreviewData | null
  if (!data || typeof data !== 'object') {
    throw invalidOfficialResponse('更正预览响应无效，请稍后重试')
  }

  const rawVersions = data.sourceVersions
  const sourceVersions: PreviewSourceVersions =
    rawVersions && typeof rawVersions === 'object'
      ? {
          deptPeriodVersion: nullableNumber(rawVersions.deptPeriodVersion),
          sourceResultVersion: nullableNumber(rawVersions.sourceResultVersion),
          streakVersion: nullableNumber(rawVersions.streakVersion),
          affectedEmployeeResultVersions: Array.isArray(rawVersions.affectedEmployeeResultVersions)
            ? rawVersions.affectedEmployeeResultVersions.slice()
            : []
        }
      : {
          deptPeriodVersion: null,
          sourceResultVersion: null,
          streakVersion: null,
          affectedEmployeeResultVersions: []
        }

  const rawAffected = data.affectedSet
  const affectedSet: PreviewAffectedSet =
    rawAffected && typeof rawAffected === 'object'
      ? {
          affectedCount: numberOrZero(rawAffected.affectedCount),
          affectedSetHash: (rawAffected.affectedSetHash as string) || '',
          staffIds: Array.isArray(rawAffected.staffIds) ? rawAffected.staffIds.slice() : [],
          resultIds: Array.isArray(rawAffected.resultIds) ? rawAffected.resultIds.slice() : []
        }
      : { affectedCount: 0, affectedSetHash: '', staffIds: [], resultIds: [] }

  const rawLock = data.hardLockConflictSummary
  const lockSummary: PreviewLockSummary =
    rawLock && typeof rawLock === 'object'
      ? {
          lockedCount: numberOrZero(rawLock.lockedCount),
          lockedStaffIds: Array.isArray(rawLock.lockedStaffIds)
            ? rawLock.lockedStaffIds.slice()
            : [],
          anyLocked: Boolean(rawLock.anyLocked)
        }
      : { lockedCount: 0, lockedStaffIds: [], anyLocked: false }

  const rawSummary = data.safePostStateSummary
  const summary: PreviewSafePostStateSummary =
    rawSummary && typeof rawSummary === 'object'
      ? {
          nextDeptResultVersion: nullableNumber(rawSummary.nextDeptResultVersion),
          streakAfter:
            rawSummary.streakAfter && typeof rawSummary.streakAfter === 'object'
              ? {
                  category:
                    rawSummary.streakAfter.category != null
                      ? String(rawSummary.streakAfter.category)
                      : '',
                  streakCount: nullableNumber(rawSummary.streakAfter.streakCount)
                }
              : null,
          affectedEmployeeCount: numberOrZero(rawSummary.affectedEmployeeCount),
          invalidatedConfirmationCount: numberOrZero(rawSummary.invalidatedConfirmationCount),
          publicationGroupsReopenedCount: numberOrZero(rawSummary.publicationGroupsReopenedCount)
        }
      : {
          nextDeptResultVersion: null,
          streakAfter: null,
          affectedEmployeeCount: 0,
          invalidatedConfirmationCount: 0,
          publicationGroupsReopenedCount: 0
        }

  const publicationGroups = Array.isArray(data.publicationGroups)
    ? (data.publicationGroups as unknown[]).slice()
    : []
  const confirmations = Array.isArray(data.confirmations)
    ? (data.confirmations as unknown[]).slice()
    : []

  const rawAuthority = data.previewAuthority
  const previewAuthority: ParsedPreviewAuthority =
    rawAuthority && typeof rawAuthority === 'object'
      ? {
          ref: (rawAuthority.ref as string) || null,
          action: (rawAuthority.action as string) || '',
          expiresAt: (rawAuthority.expiresAt as string) || null
        }
      : typeof rawAuthority === 'string'
        ? { ref: rawAuthority, action: '', expiresAt: null }
        : { ref: null, action: '', expiresAt: null }

  return {
    executable: data.executable === true,
    reasonCode: (data.reasonCode as string) || null,
    sourceVersions: sourceVersions,
    affectedSet: affectedSet,
    publicationGroups: publicationGroups,
    confirmations: confirmations,
    hardLockConflictSummary: lockSummary,
    previewAuthority: previewAuthority,
    safePostStateSummary: summary
  }
}

/** 按组织 ID 查找正式列表条目（旧 findOfficialItem，officialResultModel.js:412-417） */
export function findOfficialItem(
  items: OfficialItemRow[] | unknown,
  orgId: number | null
): OfficialItemRow | null {
  if (!Array.isArray(items) || orgId == null) return null
  return (
    items.find(function (item) {
      return item && (item as OfficialItemRow).orgId === orgId
    }) || null
  )
}

/** 页面周期标签（旧 OfficialResult.vue:522-528 formatPeriodLabel） */
export function formatPeriodLabel(period: unknown): string {
  const record = period as { label?: unknown; periodType?: unknown; periodKey?: unknown } | null
  if (!record) return ''
  if (record.label) return String(record.label)
  if (record.periodType === 'MONTHLY') return record.periodKey + ' (月度)'
  if (record.periodType === 'QUARTERLY') return record.periodKey + ' (季度)'
  return String(record.periodKey)
}

/** 等级选项标签：name||code，coefficient 真值时追加系数后缀（旧 OfficialResult.vue:529-537） */
export function formatGradeOptionLabel(opt: GradeOption | null): string {
  if (!opt) return ''
  let label = opt.name || opt.code
  if (opt.coefficient) {
    label += ' (系数: ' + opt.coefficient + ')'
  }
  return label
}
