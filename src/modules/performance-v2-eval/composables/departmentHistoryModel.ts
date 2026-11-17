/**
 * 部门正式结果历史模型纯函数（T-0039）
 *
 * 自旧 `src/views/performance/v2/departmentHistory/departmentHistoryModel.js`
 * （只读参照 76d3468 基准，235 行）的等价移植，行为零改动。
 *
 * 历史页只消费 GET /departments/final-results/history：本模块绝不把
 * GET /departments/final-results 当作历史来源，也绝不构造更正或撤回命令。
 * 行内容按服务端原样渲染：period、orgId、orgName、status、deptResultVersion、
 * versionNo、等级、系数、类别、连续月、评语、按当前用户过滤的具名互评依据，
 * 以及存在时的更正来源溯源。
 *
 * 已登记未移植的死代码（docs 核对表 08「疑似旧问题」，全仓无外部调用方）：
 * isHistoryCursorRefreshError / isLegacyEmptyHistory /
 * hasDistinguishableVersionPair / HISTORY_CURSOR_REFRESH_CODES。
 */
import { reasonOf } from '@/modules/performance-shared'

/** 历史结果状态枚举（旧 departmentHistoryModel.js:14-17） */
export const HISTORY_STATUS = {
  EFFECTIVE: 'EFFECTIVE',
  INVALIDATED: 'INVALIDATED'
} as const

/** 历史游标分页固定页大小（旧 departmentHistoryModel.js:19） */
export const HISTORY_PAGE_SIZE = 20

/** 历史行归一后的周期四字段（旧 parsePeriod :100-115） */
export interface DepartmentHistoryPeriod {
  periodType: string
  periodKey: string
  businessPeriodStart: string
  businessPeriodEnd: string
}

/** 互评卡片/缺失来源行（旧 parseMutualCard :37-62 的九字段面） */
export interface DepartmentHistoryMutualCard {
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

/** 互评依据：具名已提交卡片 + 缺失来源（旧 parseMutualEvidence :90-98） */
export interface DepartmentHistoryMutualEvidence {
  submittedCards: DepartmentHistoryMutualCard[]
  missingSources: DepartmentHistoryMutualCard[]
}

/** 更正来源溯源六字段（旧 parseCorrectionProvenance :117-129） */
export interface DepartmentHistoryCorrection {
  correctionId: number | null
  correctionType: string
  reason: string
  processedBy: number | null
  previousVersionId: number | null
  createdAt: string | null
}

/** 历史行归一结果（旧 parseHistoryEnvelope :155-171 的行形状） */
export interface DepartmentHistoryItem {
  period: DepartmentHistoryPeriod
  orgId: number
  orgName: string
  status: string
  deptResultVersion: number
  versionNo: number | null
  levelCode: string
  levelName: string
  rawCoefficient: string
  category: string
  streakCount: number | null
  comment: string
  regime: string
  mutualEvidence: DepartmentHistoryMutualEvidence
  correction: DepartmentHistoryCorrection | null
}

/** 解析结果（旧 parseHistoryEnvelope 返回面 :174-179） */
export interface ParsedHistoryEnvelope {
  items: DepartmentHistoryItem[]
  pageSize: number
  nextCursor: string | null
  hasNext: boolean
}

/** 解析失败错误：code=PERF_INTERNAL_ERROR（旧 invalidHistoryResponse :26-31） */
export class DepartmentHistoryResponseError extends Error {
  public readonly code = 'PERF_INTERNAL_ERROR'

  constructor(message: string) {
    super(message)
    this.name = 'DepartmentHistoryResponseError'
  }
}

function invalidHistoryResponse(message: string): DepartmentHistoryResponseError {
  return new DepartmentHistoryResponseError(message)
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && value > 0 && Math.floor(value) === value
}

function nullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asString(value: unknown): string {
  return value != null ? String(value) : ''
}

/** 互评卡片归一：非对象给全空默认（旧 parseMutualCard :37-62） */
function parseMutualCard(item: unknown): DepartmentHistoryMutualCard {
  const raw = item as Partial<DepartmentHistoryMutualCard> | null
  if (!raw || typeof raw !== 'object') {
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
  return {
    evaluatingOrgId: nullableNumber(raw.evaluatingOrgId),
    evaluatingOrgName: raw.evaluatingOrgName || '',
    evaluatorStaffId: nullableNumber(raw.evaluatorStaffId),
    evaluatorName: raw.evaluatorName || '',
    batchState: raw.batchState || '',
    levelCode: raw.levelCode != null ? String(raw.levelCode) : '',
    comment: raw.comment || '',
    submittedAt: raw.submittedAt || null,
    reason: raw.reason || ''
  }
}

/** 缺失来源宽松入参形状（服务端字段面，id 字段保持 unknown 以容忍字符串数值） */
interface MissingSourceLike {
  evaluatingOrgName?: unknown
  evaluatingOrgId?: unknown
  evaluatorName?: unknown
  evaluatorStaffId?: unknown
  reason?: unknown
}

/**
 * 只渲染服务端实际投影的字段。backend#65 的缺失来源可能只带 evaluatorStaffId
 * 与 reason：组织名缺失时不虚构「部门 null」，也不隐藏 staffId
 * （旧 formatMissingSourceLabel :64-88 JSDoc 与实现）。
 */
export function formatMissingSourceLabel(source: unknown): string {
  const record = source as MissingSourceLike | null
  const parts: string[] = []
  let text: string
  if (!record || typeof record !== 'object') return ''
  if (record.evaluatingOrgName) {
    parts.push(String(record.evaluatingOrgName))
  } else if (record.evaluatingOrgId != null && record.evaluatingOrgId !== '') {
    parts.push('部门 ' + String(record.evaluatingOrgId))
  }
  if (record.evaluatorName) {
    parts.push('(' + String(record.evaluatorName) + ')')
  } else if (record.evaluatorStaffId != null && record.evaluatorStaffId !== '') {
    parts.push('evaluatorStaffId: ' + String(record.evaluatorStaffId))
  }
  text = parts.join(' ')
  if (record.reason) {
    text = text ? text + ' - ' + String(record.reason) : String(record.reason)
  }
  return text
}

/** 互评依据归一：两数组非数组即空（旧 parseMutualEvidence :90-98） */
function parseMutualEvidence(raw: unknown): DepartmentHistoryMutualEvidence {
  const record = raw as { submittedCards?: unknown; missingSources?: unknown } | null
  if (!record || typeof record !== 'object') {
    return { submittedCards: [], missingSources: [] }
  }
  return {
    submittedCards: Array.isArray(record.submittedCards)
      ? record.submittedCards.map(parseMutualCard)
      : [],
    missingSources: Array.isArray(record.missingSources)
      ? record.missingSources.map(parseMutualCard)
      : []
  }
}

/** 行内周期归一四字段，缺省空串（旧 parsePeriod :100-115） */
function parsePeriod(raw: unknown): DepartmentHistoryPeriod {
  const record = raw as Partial<DepartmentHistoryPeriod> | null
  if (!record || typeof record !== 'object') {
    return { periodType: '', periodKey: '', businessPeriodStart: '', businessPeriodEnd: '' }
  }
  return {
    periodType: record.periodType || '',
    periodKey: record.periodKey || '',
    businessPeriodStart: record.businessPeriodStart || '',
    businessPeriodEnd: record.businessPeriodEnd || ''
  }
}

/** 更正来源归一：非对象回 null（旧 parseCorrectionProvenance :117-129） */
function parseCorrectionProvenance(raw: unknown): DepartmentHistoryCorrection | null {
  const record = raw as Partial<DepartmentHistoryCorrection> | null
  if (!record || typeof record !== 'object') {
    return null
  }
  return {
    correctionId: nullableNumber(record.correctionId),
    correctionType: record.correctionType || '',
    reason: record.reason || '',
    processedBy: nullableNumber(record.processedBy),
    previousVersionId: nullableNumber(record.previousVersionId),
    createdAt: record.createdAt || null
  }
}

interface HistoryItemInput {
  period?: unknown
  orgId?: unknown
  orgName?: unknown
  status?: unknown
  deptResultVersion?: unknown
  versionNo?: unknown
  levelCode?: unknown
  levelName?: unknown
  rawCoefficient?: unknown
  category?: unknown
  streakCount?: unknown
  comment?: unknown
  regime?: unknown
  mutualEvidence?: unknown
  correction?: unknown
}

/**
 * 解析 GET /departments/final-results/history 回包。入参为新 API 层解包后的
 * Result.data 载荷（src/core/http/instance.ts:228），为最小化改动保留旧函数
 * 形状：调用方以 { data } 传入（旧 httpAdapter 成功 resolve 完整 Result，
 * parseHistoryEnvelope 读 envelope.data，等价承接）。items 为空是诚实的
 * 无历史态，包括 regime=LEGACY 的授权合法空页
 * （旧 departmentHistoryModel.js:131-137 注释）。
 */
export function parseHistoryEnvelope(envelope: unknown): ParsedHistoryEnvelope {
  const holder = envelope as { data?: unknown } | null
  const data = holder && holder.data
  const record = data as
    | {
        items?: unknown
        pageSize?: unknown
        nextCursor?: unknown
        hasNext?: unknown
      }
    | null
    | undefined
  if (!record || typeof record !== 'object') {
    throw invalidHistoryResponse('部门正式结果历史响应无效，请稍后重试')
  }
  if (!Array.isArray(record.items)) {
    throw invalidHistoryResponse('部门正式结果历史列表无效，请稍后重试')
  }

  const items: DepartmentHistoryItem[] = record.items.map(function (
    rawItem: unknown
  ): DepartmentHistoryItem {
    const item = rawItem as HistoryItemInput | null
    if (!item || typeof item.orgId !== 'number') {
      throw invalidHistoryResponse('历史结果缺少组织标识')
    }
    if (!isPositiveInteger(item.deptResultVersion)) {
      throw invalidHistoryResponse('历史结果缺少有效的 deptResultVersion')
    }
    return {
      period: parsePeriod(item.period),
      orgId: item.orgId,
      orgName: (item.orgName as string) || '部门 ' + item.orgId,
      status: (item.status as string) || '',
      deptResultVersion: item.deptResultVersion,
      versionNo: nullableNumber(item.versionNo),
      levelCode: asString(item.levelCode),
      levelName: asString(item.levelName),
      rawCoefficient: asString(item.rawCoefficient),
      category: asString(item.category),
      streakCount: nullableNumber(item.streakCount),
      comment: asString(item.comment),
      regime: (item.regime as string) || '',
      mutualEvidence: parseMutualEvidence(item.mutualEvidence),
      correction: parseCorrectionProvenance(item.correction)
    }
  })

  return {
    items: items,
    pageSize: typeof record.pageSize === 'number' ? record.pageSize : items.length,
    nextCursor:
      typeof record.nextCursor === 'string' && record.nextCursor ? record.nextCursor : null,
    hasNext: record.hasNext === true
  }
}

/** 游标失效：PERF_CURSOR_INVALID（旧 isHistoryCursorInvalidError :182-184） */
export function isHistoryCursorInvalidError(error: unknown): boolean {
  return reasonOf(error) === 'PERF_CURSOR_INVALID'
}

/** 周期选择失效：PERF_PERIOD_SELECTOR_INVALID（旧 :186-188） */
export function isHistoryPeriodSelectorInvalidError(error: unknown): boolean {
  return reasonOf(error) === 'PERF_PERIOD_SELECTOR_INVALID'
}

/**
 * 历史行稳定键：orgId|deptResultVersion|versionNo|status 字符串拼接
 * （旧 historyRowKey :218-221）。
 */
export function historyRowKey(item: unknown): string {
  if (!item) return ''
  const record = item as Partial<DepartmentHistoryItem>
  return (
    String(record.orgId) +
    '|' +
    String(record.deptResultVersion) +
    '|' +
    String(record.versionNo) +
    '|' +
    String(record.status)
  )
}

/**
 * 状态 tag 类型：EFFECTIVE→success、INVALIDATED→info、其余无类型（旧 Vue
 * :373-377 返回空串，Element UI 空串即默认主色 tag；Element Plus 的 type
 * 档位不含空串，返回 undefined 由组件落默认档，运行时视觉等价）。
 */
export function statusTagType(status: unknown): 'success' | 'info' | undefined {
  if (status === HISTORY_STATUS.EFFECTIVE) return 'success'
  if (status === HISTORY_STATUS.INVALIDATED) return 'info'
  return undefined
}

/** 状态标签文本：直接显示英文原值，未知显示原值或 '-'（旧 Vue :378-382） */
export function statusLabel(status: unknown): string {
  if (status === HISTORY_STATUS.EFFECTIVE) return 'EFFECTIVE'
  if (status === HISTORY_STATUS.INVALIDATED) return 'INVALIDATED'
  return (status as string) || '-'
}

/** 行内周期展示：两段齐全 periodKey + ' / ' + periodType，否则 periodKey 或 '-'（旧 Vue :366-372） */
export function formatItemPeriod(period: unknown): string {
  const record = period as Partial<DepartmentHistoryPeriod> | null
  if (!record) return '-'
  if (record.periodType && record.periodKey) {
    return record.periodKey + ' / ' + record.periodType
  }
  return record.periodKey || '-'
}

/** 发现项周期标签：label 优先，其次月度/季度后缀，最后 periodKey（旧 Vue :359-365） */
export function formatPeriodLabel(period: unknown): string {
  const record = period as { label?: unknown; periodType?: unknown; periodKey?: unknown } | null
  if (!record) return ''
  if (record.label) return String(record.label)
  if (record.periodType === 'MONTHLY') return String(record.periodKey) + ' (月度)'
  if (record.periodType === 'QUARTERLY') return String(record.periodKey) + ' (季度)'
  return (record.periodKey ? String(record.periodKey) : '') || ''
}
