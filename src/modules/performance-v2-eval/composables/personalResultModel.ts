/**
 * 员工自助个人考核结果模型纯函数（T-0039）
 *
 * 移植自旧 `personalResultModel.js`（只读参照 76d3468 基准）的解析/投影/
 * 命令坐标面。服务端投影是唯一权威：客户端绝不派生任何合计/等级/系数。
 * resultVersion 是不可变内容展示字段；resultRowVersion 才是员工结果根
 * 并发字段，是确认（backend#79）与异议（backend#81）命令 expectedVersion
 * 的唯一合法来源。投影按服务器原样解析，绝不客户端重建。
 *
 * 适配说明：新 core http 成功路径已解包 Result.data（types.ts 口径），故
 * 旧 parseXxxEnvelope(envelope) 在此承接为 parseXxxData(data)，失败文案与
 * fail-closed 规则逐字保留。
 */
import {
  RESULT_STATUS,
  RESULT_VIEWS,
  type ConfirmationProjection,
  type ObjectionRowProjection,
  type OwnObjectionRow,
  type PersonalResultCommand,
  type PersonalResultDataPayload,
  type PersonalResultParsed,
  type PersonalResultRowRecord,
  type PersonalResultSubProjection,
  type PublishedDisplay,
  type ResultActionsProjection,
  type ResultViewName,
  type UnpublishedDisplay
} from './personalResultDisplay'

export type {
  ConfirmationProjection,
  ObjectionRowProjection,
  OwnObjectionRow,
  PersonalResultCommand,
  PersonalResultDataPayload,
  PersonalResultParsed,
  PersonalResultRowRecord,
  PersonalResultSubProjection,
  PublishedDisplay,
  ResultActionsProjection,
  UnpublishedDisplay
}

const MUTUAL_KEYS: Record<string, boolean> = {
  mutualComments: true,
  namedMutualComments: true,
  departmentMutualComments: true,
  mutualEvaluations: true
}

/** 冻结确认投影字段（旧 CONFIRMATION_FIELDS，wire 顺序） */
const CONFIRMATION_FIELDS: Array<keyof ConfirmationProjection> = [
  'confirmationId',
  'roundNo',
  'status',
  'confirmationDeadlineAt',
  'interactionDeadlineAt',
  'applicableDeadline',
  'resultDataLocked',
  'hardLockAt',
  'confirmedAt',
  'confirmedByStaffId'
]

/** 冻结结果根内嵌异议行字段（旧 OBJECTION_ROW_FIELDS，wire 顺序） */
const OBJECTION_ROW_FIELDS: Array<keyof ObjectionRowProjection> = [
  'objectionId',
  'status',
  'submittedAt'
]

/** 本人异议进度行字段（旧 OWN_OBJECTION_MASTER_FIELDS；itemVersion 永不读取） */
const OWN_OBJECTION_MASTER_FIELDS: Array<keyof OwnObjectionRow> = [
  'objectionId',
  'resultId',
  'status',
  'submittedAt',
  'finalizedAt'
]

const ACTION_CLOSED_REASON_LABELS: Record<string, string> = {
  CONFIRMED: '本期结果已确认',
  DEADLINE_PASSED: '已过确认时间，不能再确认或提出异议',
  OBJECTION_PROCESSING: '异议处理中，暂不能确认或再次提出异议',
  NOT_PENDING: '当前不能确认或提出异议'
}

const ACTION_CLOSED_FALLBACK = '当前不能确认或提出异议'
const ACTION_PERMISSION_DENIED = '您没有确认或提出异议的权限'

/** envelope 级 fail-closed 错误（旧 invalidEnvelope，:186-191；code 为稳定字符串标记） */
function invalidEnvelope(message: string): Error & { code: string } {
  const error = new Error(message) as Error & { code: string }
  error.name = 'PersonalResultResponseError'
  error.code = 'PERF_INTERNAL_ERROR'
  return error
}

function isPositiveIntegerValue(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function isPeriodIdentity(value: unknown): value is { periodType: string; periodKey: string } {
  const record = value as { periodType?: unknown; periodKey?: unknown } | null
  return Boolean(
    record &&
    typeof record.periodType === 'string' &&
    record.periodType &&
    typeof record.periodKey === 'string' &&
    record.periodKey
  )
}

/**
 * 剔除 4 个互评系字段（旧 copyWithoutMutual + MUTUAL_KEYS，:115-120、:203-211）。
 * 防御分支与旧实现逐字对齐（复核修复）：仅 `!source || typeof source !==
 * 'object'` 返回 null，数组入参与旧版一致按可枚举键复制，不改防御语义。
 */
function copyWithoutMutual(source: unknown): PersonalResultSubProjection | null {
  const copy: PersonalResultSubProjection = {}
  if (!source || typeof source !== 'object') return null
  const srcObj = source as PersonalResultSubProjection
  Object.keys(srcObj).forEach((key) => {
    if (MUTUAL_KEYS[key] === true) return
    copy[key as keyof PersonalResultSubProjection] =
      srcObj[key as keyof PersonalResultSubProjection]
  })
  return copy
}

function asSubProjectionOrNull(source: unknown): PersonalResultSubProjection | null {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null
  return source as PersonalResultSubProjection
}

/**
 * 解析 GET /results/me 解包 data（旧 parsePersonalResultEnvelope，:218-239）。
 * 服务端投影权威：缺 currentResult 键 fail-closed；null 或 Jackson2Object 空串 ""
 * 的 currentResult 是稳定的空/不可用应答（无结果与 INVALIDATED）。
 */
export function parsePersonalResultData(data: unknown): PersonalResultParsed {
  const record = data as PersonalResultDataPayload | null
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw invalidEnvelope('个人考核结果响应无效，请稍后重试')
  }
  if (!Object.prototype.hasOwnProperty.call(record, 'currentResult')) {
    throw invalidEnvelope('个人考核结果响应缺少 currentResult')
  }
  if (record.period != null && record.period !== '' && !isPeriodIdentity(record.period)) {
    throw invalidEnvelope('个人考核结果响应周期标识无效')
  }
  const currentResult = record.currentResult === '' ? null : record.currentResult
  if (
    currentResult != null &&
    (typeof currentResult !== 'object' || Array.isArray(currentResult))
  ) {
    throw invalidEnvelope('个人考核结果响应格式无效')
  }
  return {
    staffId: record.staffId,
    period: isPeriodIdentity(record.period)
      ? { periodType: record.period.periodType, periodKey: record.period.periodKey }
      : null,
    currentResult: (currentResult as PersonalResultRowRecord) ?? null
  }
}

/** 缺行或 INVALIDATED → EMPTY；published 严格 true → PUBLISHED；否则 UNPUBLISHED（旧 :242-248） */
export function classifyResultView(currentResult: unknown): ResultViewName {
  const row = currentResult as PersonalResultRowRecord | null
  if (!row || typeof row !== 'object' || row.status === RESULT_STATUS.INVALIDATED) {
    return RESULT_VIEWS.EMPTY
  }
  if (row.published === true) return RESULT_VIEWS.PUBLISHED
  return RESULT_VIEWS.UNPUBLISHED
}

/** 未发布行展示：仅状态/版本（评分类字段即使载荷带入也剥离）（旧 :254-263） */
export function unpublishedDisplay(currentResult: unknown): UnpublishedDisplay | null {
  const row = currentResult as PersonalResultRowRecord | null
  if (!row || typeof row !== 'object') return null
  return {
    resultId: row.resultId,
    status: row.status,
    published: false,
    resultVersion: row.resultVersion,
    resultRowVersion: row.resultRowVersion
  }
}

/** 已发布行展示投影（旧 :270-292）：绝不发明缺失分；mappedScore 兼容字段无害忽略 */
export function publishedDisplay(currentResult: unknown): PublishedDisplay | null {
  const row = currentResult as PersonalResultRowRecord | null
  if (!row || typeof row !== 'object') return null
  return {
    resultId: row.resultId,
    status: row.status,
    published: true,
    resultVersion: row.resultVersion,
    resultRowVersion: row.resultRowVersion,
    evaluators: Array.isArray(row.evaluators) ? (row.evaluators as unknown[]).slice() : [],
    weightedRawScore: row.weightedRawScore,
    personalGrade: row.personalGrade,
    personalScheme: asSubProjectionOrNull(row.personalScheme),
    personalCoefficient: asSubProjectionOrNull(row.personalCoefficient),
    department: copyWithoutMutual(row.department),
    comprehensiveReference: asSubProjectionOrNull(row.comprehensiveReference),
    publishedAt:
      Object.prototype.hasOwnProperty.call(row, 'publishedAt') && row.publishedAt !== ''
        ? row.publishedAt
        : null,
    confirmation: parseConfirmationProjection(row),
    objections: parseObjectionsProjection(row),
    actions: parseResultActions(row)
  }
}

/**
 * 解析已发布行的确认投影（旧 parseConfirmationProjection，:353-369）：
 * 缺键/null/Jackson2Object 空串 "" 诚实缺席（无当前轮次），绝不从 result.status 重建；
 * 非对象 fail-closed。
 */
export function parseConfirmationProjection(currentResult: unknown): ConfirmationProjection | null {
  const row = currentResult as PersonalResultRowRecord | null
  if (!row || typeof row !== 'object') return null
  if (!Object.prototype.hasOwnProperty.call(row, 'confirmation')) return null
  const confirmation = row.confirmation
  if (confirmation == null || confirmation === '') return null
  if (typeof confirmation !== 'object' || Array.isArray(confirmation)) {
    throw invalidEnvelope('个人考核结果确认信息格式无效')
  }
  const confRecord = confirmation as Partial<ConfirmationProjection>
  const parsed = {} as ConfirmationProjection
  CONFIRMATION_FIELDS.forEach((field) => {
    parsed[field] = Object.prototype.hasOwnProperty.call(confRecord, field)
      ? confRecord[field]
      : null
  })
  return parsed
}

/**
 * 员工动作块投影（旧 parseResultActions，:388-406）：缺失或不可用即不可
 * 动作，页面绝不回退浏览器时钟；仅严格布尔 true 打开动作。
 */
export function parseResultActions(currentResult: unknown): ResultActionsProjection | null {
  const row = currentResult as PersonalResultRowRecord | null
  if (
    !row ||
    typeof row !== 'object' ||
    !Object.prototype.hasOwnProperty.call(row, 'actions') ||
    row.actions == null ||
    typeof row.actions !== 'object' ||
    Array.isArray(row.actions)
  ) {
    return null
  }
  const actions = row.actions as {
    canConfirm?: unknown
    canObject?: unknown
    deadline?: unknown
    closedReason?: unknown
  }
  return {
    canConfirm: actions.canConfirm === true,
    canObject: actions.canObject === true,
    deadline: typeof actions.deadline === 'string' && actions.deadline ? actions.deadline : null,
    closedReason:
      typeof actions.closedReason === 'string' && actions.closedReason ? actions.closedReason : null
  }
}

/**
 * 确认与异议均不可提供时的一句话说明（旧 personalResultActionNote，:409-425）：
 * 后端 canConfirm/canObject 均非 true → 按 closedReason 映射；后端任一为
 * true 但权限不足 → 权限文案。
 */
export function personalResultActionNote(
  publishedRow: unknown,
  canConfirm: boolean,
  canObject: boolean
): string | null {
  const actions = (publishedRow as PublishedDisplay | null)?.actions
  if (!actions) return ACTION_CLOSED_FALLBACK
  const backendConfirm = actions.canConfirm === true
  const backendObject = actions.canObject === true
  const offerConfirm = backendConfirm && canConfirm === true
  const offerObject = backendObject && canObject === true
  if (!backendConfirm && !backendObject) {
    return ACTION_CLOSED_REASON_LABELS[actions.closedReason as string] || ACTION_CLOSED_FALLBACK
  }
  if (!offerConfirm && !offerObject) return ACTION_PERMISSION_DENIED
  return null
}

/** 确认动作显隐：权限码与后端动作均严格 true；结果状态与时钟都不是门槛（旧 :431-434） */
export function canOfferPersonalResultConfirm(publishedRow: unknown, canConfirm: boolean): boolean {
  if (canConfirm !== true) return false
  return Boolean(
    publishedRow &&
    (publishedRow as PublishedDisplay).actions &&
    (publishedRow as PublishedDisplay).actions?.canConfirm === true
  )
}

/** 异议动作显隐：权限码与后端动作均严格 true；候选人数在提交时校验（旧 :556-559） */
export function canOfferPersonalResultObjection(
  publishedRow: unknown,
  canObject: boolean
): boolean {
  if (canObject !== true) return false
  return Boolean(
    publishedRow &&
    (publishedRow as PublishedDisplay).actions &&
    (publishedRow as PublishedDisplay).actions?.canObject === true
  )
}

/**
 * 从提供确认按钮的同一条展示行构造确认命令坐标（旧
 * personalResultConfirmCommand，:470-484）：路径 resultId 与 body
 * expectedVersion 均来自该行 GET /results/me 身份——expectedVersion 恰为
 * 根并发字段 resultRowVersion，绝不可变内容 resultVersion。取不到
 * fail-closed，绝不猜第二个版本来源。
 */
export function personalResultConfirmCommand(publishedRow: unknown): PersonalResultCommand {
  const row = publishedRow && typeof publishedRow === 'object' ? publishedRow : null
  const record = row as PersonalResultRowRecord | null
  if (
    !record ||
    typeof record.resultId !== 'number' ||
    !(record.resultId > 0) ||
    Math.floor(record.resultId) !== record.resultId
  ) {
    throw invalidEnvelope('无法确认本期考核结果，请刷新后重试')
  }
  if (
    typeof record.resultRowVersion !== 'number' ||
    !(record.resultRowVersion > 0) ||
    Math.floor(record.resultRowVersion) !== record.resultRowVersion
  ) {
    throw invalidEnvelope('考核结果已变化，请刷新后再确认')
  }
  return {
    resultId: record.resultId,
    expectedVersion: record.resultRowVersion
  }
}

/** 结果根内嵌异议投影键是否在场（旧 hasObjectionsProjection，:492-495；内部辅助不外抛） */
function hasObjectionsProjection(currentResult: unknown): boolean {
  return Boolean(
    currentResult &&
    typeof currentResult === 'object' &&
    Object.prototype.hasOwnProperty.call(currentResult, 'objections')
  )
}

/**
 * 解析结果根内嵌异议投影行（旧 parseObjectionsProjection，:503-523）：
 * 仅主记录身份/状态/提交戳，绝无版本 token、原因文本或条目明细；投影键
 * 诚实缺席返回 null，null/Jackson2Object 空串 "" 返回 []，非数组载荷或畸形行 fail-closed。
 */
export function parseObjectionsProjection(currentResult: unknown): ObjectionRowProjection[] | null {
  if (!hasObjectionsProjection(currentResult)) return null
  const rows = (currentResult as PersonalResultRowRecord).objections
  if (rows == null || rows === '') return []
  if (!Array.isArray(rows)) {
    throw invalidEnvelope('个人考核结果异议信息格式无效')
  }
  return rows.map((row) => {
    const parsed = {} as ObjectionRowProjection
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw invalidEnvelope('个人考核结果异议信息格式无效')
    }
    const rowRecord = row as Partial<ObjectionRowProjection>
    OBJECTION_ROW_FIELDS.forEach((field) => {
      parsed[field] = Object.prototype.hasOwnProperty.call(rowRecord, field)
        ? rowRecord[field]
        : null
    })
    return parsed
  })
}

interface EvaluatorCandidateRecord {
  evaluatorId?: unknown
  displayName?: unknown
}

/** 单个服务器考核人行是否为可选异议候选（旧 isSelectableEvaluator，:526-529） */
function isSelectableEvaluator(evaluator: unknown): evaluator is EvaluatorCandidateRecord {
  const record = evaluator as EvaluatorCandidateRecord | null
  return record !== null && typeof record === 'object' && isPositiveIntegerValue(record.evaluatorId)
}

/** 异议考核人多选候选：服务器快照行，绝不客户端造人（旧 :537-550） */
export function personalResultObjectionCandidates(publishedRow: unknown): Array<{
  evaluatorId: number
  displayName: string
}> {
  const row = publishedRow as PublishedDisplay | null
  if (!row || typeof row !== 'object' || !Array.isArray(row.evaluators)) {
    return []
  }
  const evaluators = row.evaluators.filter(isSelectableEvaluator)
  return evaluators.map((evaluator) => ({
    evaluatorId: evaluator.evaluatorId as number,
    displayName: evaluator.displayName == null ? '' : String(evaluator.displayName)
  }))
}

/**
 * 从提供异议按钮的同一条展示行构造异议命令坐标（旧
 * personalResultObjectionCommand，:568-580）：同确认命令，expectedVersion
 * 恰为该行 resultRowVersion，绝不 resultVersion；取不到 fail-closed。
 */
export function personalResultObjectionCommand(publishedRow: unknown): PersonalResultCommand {
  const row = publishedRow && typeof publishedRow === 'object' ? publishedRow : null
  const record = row as PersonalResultRowRecord | null
  if (!record || !isPositiveIntegerValue(record.resultId)) {
    throw invalidEnvelope('无法提交异议，请刷新后重试')
  }
  if (!isPositiveIntegerValue(record.resultRowVersion)) {
    throw invalidEnvelope('考核结果已变化，请刷新后再提交异议')
  }
  return {
    resultId: record.resultId,
    expectedVersion: record.resultRowVersion
  }
}

/**
 * 解析 GET /objections 员工投影解包 data（旧 parseOwnObjectionsEnvelope，
 * :588-610）：仅保留投影主记录进度字段；itemVersion 与条目处理版本绝不
 * 作为提交或进度输入；缺 items 数组 fail-closed。
 */
export function parseOwnObjectionsData(data: unknown): OwnObjectionRow[] {
  const record = data as { objections?: unknown } | null
  if (
    !record ||
    typeof record !== 'object' ||
    !record.objections ||
    typeof record.objections !== 'object'
  ) {
    throw invalidEnvelope('异议进度响应无效，请稍后重试')
  }
  const page = record.objections as { items?: unknown }
  if (!Array.isArray(page.items)) {
    throw invalidEnvelope('异议进度响应缺少 items')
  }
  return page.items.map((master) => {
    const parsed = {} as OwnObjectionRow
    if (!master || typeof master !== 'object' || Array.isArray(master)) {
      throw invalidEnvelope('异议进度信息格式无效')
    }
    const masterRecord = master as Partial<OwnObjectionRow>
    OWN_OBJECTION_MASTER_FIELDS.forEach((field) => {
      parsed[field] = Object.prototype.hasOwnProperty.call(masterRecord, field)
        ? masterRecord[field]
        : null
    })
    return parsed
  })
}
