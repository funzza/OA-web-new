/**
 * 考核人异议处理模型（T-0039 移植）
 *
 * 移植自旧 `frontend/src/views/performance/v2/objectionHandle/objectionHandleModel.js`
 * （只读参照基准 76d3468，380 行，行为零改动）与旧页面局部 `formatPeriodLabel`
 * （ObjectionHandle.vue:436-442，按旧样保真）。
 *
 * 考核人投影冻结后端#81 的 GET /objections 行：每行恰有 itemId、objectionId、
 * objectionStatus、employeeStaffId、employeeStaffName、status、itemVersion、
 * resolutionNoteWritten 八个字段——异议原因文本、目标结果版本、考核人评分副本
 * 均不在该面投影，绝不在客户端重建。itemVersion 是条目命令与补录说明唯一的
 * expectedVersion 来源；异议主记录 version 不在此面出现，也绝不被借用。
 *
 * employeeStaffName 是 E2E-FIX-BE-V2-READ-LABELS-R6-20260919 追加的可空目录
 * 投影：仅作展示文本，绝不作为写入身份或命令坐标——employeeStaffId 保持
 * 内部身份不变，目录名未落地时渲染中性占位而不是回退显示工号。
 */
import type {
  HandlingItemRow,
  ObjectionCorrection,
  ObjectionCorrectionDiff
} from '@/api/performance-v2-eval'
import type { PerfTagType } from './evaluatorScoreModel'
import { preservedResultOf } from './finalRatingErrors'

export { preservedResultOf }

/** 处理项状态四值（旧 MODEL:21-26 ITEM_STATUS） */
export const ITEM_STATUS = {
  PENDING: 'PENDING',
  MAINTAINED: 'MAINTAINED',
  CORRECTED: 'CORRECTED',
  OVERDUE_UNRESOLVED: 'OVERDUE_UNRESOLVED'
} as const

/** 异议主状态四值（旧 MODEL:28-33 MASTER_STATUS） */
export const MASTER_STATUS = {
  OBJECTION_PROCESSING: 'OBJECTION_PROCESSING',
  OBJECTION_OVERDUE_UNRESOLVED_LOCKED: 'OBJECTION_OVERDUE_UNRESOLVED_LOCKED',
  OBJECTION_MAINTAINED: 'OBJECTION_MAINTAINED',
  OBJECTION_CORRECTED: 'OBJECTION_CORRECTED'
} as const

/**
 * 目录名未落地时的中性员工占位（旧 MODEL:40）。刻意不含数字、不含工号，
 * 回退永不至于被误读为员工编号。
 */
export const UNRESOLVED_EMPLOYEE_NAME_LABEL = '未提供姓名'

/** GET /objections 考核人投影冻结行字段（含追加的 employeeStaffName，线序） */
const ITEM_ROW_FIELDS = [
  'itemId',
  'objectionId',
  'objectionStatus',
  'employeeStaffId',
  'employeeStaffName',
  'status',
  'itemVersion',
  'resolutionNoteWritten'
] as const

/** POST items 命令应答冻结字段（旧 MODEL:60-69 HANDLE_RESPONSE_FIELDS） */
const HANDLE_RESPONSE_FIELDS = [
  'itemId',
  'objectionId',
  'state',
  'processedByStaffId',
  'processedAt',
  'correction',
  'waitingForOtherItems',
  'finalConclusion'
] as const

/** POST late-resolution-note 应答冻结字段（旧 MODEL:72-78 LATE_NOTE_RESPONSE_FIELDS） */
const LATE_NOTE_RESPONSE_FIELDS = [
  'itemId',
  'objectionId',
  'itemVersion',
  'lateNoteByStaffId',
  'lateNotedAt'
] as const

/** 处理项状态中文标签（旧 MODEL:80-85） */
const ITEM_STATUS_LABELS: Record<string, string> = {
  PENDING: '待处理',
  MAINTAINED: '已维持',
  CORRECTED: '已更正',
  OVERDUE_UNRESOLVED: '逾期未处理'
}

/** 处理项状态 tag 色（旧 MODEL:87-92） */
const ITEM_STATUS_TAG_TYPES: Record<string, PerfTagType> = {
  PENDING: 'warning',
  MAINTAINED: 'success',
  CORRECTED: 'success',
  OVERDUE_UNRESOLVED: 'info'
}

/** 异议主状态中文标签（旧 MODEL:94-99） */
const MASTER_STATUS_LABELS: Record<string, string> = {
  OBJECTION_PROCESSING: '异议处理中',
  OBJECTION_OVERDUE_UNRESOLVED_LOCKED: '异议逾期未处理并锁定',
  OBJECTION_MAINTAINED: '全部维持',
  OBJECTION_CORRECTED: '包含更正'
}

/** 解析后的考核人投影行：冻结字段齐备，三个坐标已验证为正整数 */
export interface ParsedHandlingItemRow {
  itemId: number
  objectionId: number
  objectionStatus: string
  employeeStaffId: number | null
  employeeStaffName: string | null
  status: string
  itemVersion: number
  resolutionNoteWritten: boolean
}

/** POST items 命令应答冻结结构 */
export interface ParsedHandleResponse {
  itemId: number | null
  objectionId: number | null
  state: string | null
  processedByStaffId: number | null
  processedAt: string | null
  correction: ObjectionCorrectionDiff | null
  waitingForOtherItems: boolean | null
  finalConclusion: { objectionState?: string | null } | null
}

/** POST late-resolution-note 应答冻结结构 */
export interface ParsedLateNoteResponse {
  itemId: number | null
  objectionId: number | null
  itemVersion: number | null
  lateNoteByStaffId: number | null
  lateNotedAt: string | null
}

/** GET /objections 解析结果（分页面） */
export interface ParsedHandlingItems {
  rows: ParsedHandlingItemRow[]
  page: number
  pageSize: number
  total: number
  hasNext: boolean
}

/** 解析失败（fail-closed）错误（旧 MODEL:101-106 invalidEnvelope） */
function invalidEnvelope(message: string): Error & { code: string } {
  const error = new Error(message) as Error & { code: string }
  error.name = 'ObjectionHandleResponseError'
  error.code = 'PERF_INTERNAL_ERROR'
  return error
}

function isPositiveIntegerValue(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function ownOrNull<K extends string>(source: object, field: K): unknown {
  return Object.prototype.hasOwnProperty.call(source, field)
    ? (source as { [P in K]?: unknown })[field]
    : null
}

/**
 * 解析一页 GET /objections 考核人投影（旧 MODEL:129-167，行为零改动）。仅保留
 * 投影自有字段，并验证每行 itemVersion 作为命令来源；异议主版本不属于该面，
 * 绝不读取。畸形载荷 fail-closed。
 *
 * 入参为 api 层解包后的 Result.data（旧页面读 envelope.data.X，经新 core http
 * 解包后等价承接，见 src/api/performance-v2-eval/types.ts 口径说明）。
 */
export function parseHandlingItemsEnvelope(envelope: unknown): ParsedHandlingItems {
  const data =
    envelope && typeof envelope === 'object' ? (envelope as { data?: unknown }).data : null
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    !(data as { items?: unknown }).items
  ) {
    throw invalidEnvelope('异议处理项响应无效，请稍后重试')
  }
  // data.items 缺失或真值但非对象同归「响应无效」（旧 MODEL:132 判定含
  // typeof data.items !== 'object'，文案逐字一致）；data.items 只要为对象
  // （含数组）即进入分页检查，其 items 非数组才报「缺少 items」（旧 :136）
  const page = (data as { items: unknown }).items as {
    items?: unknown
    page?: unknown
    pageSize?: unknown
    total?: unknown
    hasNext?: unknown
  } | null
  if (!page || typeof page !== 'object') {
    throw invalidEnvelope('异议处理项响应无效，请稍后重试')
  }
  if (!Array.isArray(page.items)) {
    throw invalidEnvelope('异议处理项响应缺少 items')
  }
  return {
    rows: (page.items as unknown[]).map((row): ParsedHandlingItemRow => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw invalidEnvelope('异议处理项信息格式无效')
      }
      const itemId = ownOrNull(row, ITEM_ROW_FIELDS[0])
      const objectionId = ownOrNull(row, ITEM_ROW_FIELDS[1])
      const objectionStatus = ownOrNull(row, ITEM_ROW_FIELDS[2])
      const rawStaffId = ownOrNull(row, ITEM_ROW_FIELDS[3])
      const rawStaffName = ownOrNull(row, ITEM_ROW_FIELDS[4])
      const status = ownOrNull(row, ITEM_ROW_FIELDS[5])
      const itemVersion = ownOrNull(row, ITEM_ROW_FIELDS[6])
      const rawNoteWritten = ownOrNull(row, ITEM_ROW_FIELDS[7])

      if (
        !isPositiveIntegerValue(itemId) ||
        !isPositiveIntegerValue(objectionId) ||
        !isPositiveIntegerValue(itemVersion)
      ) {
        throw invalidEnvelope('异议处理项缺少有效的 itemId/objectionId/itemVersion')
      }
      if (typeof status !== 'string' || !status) {
        throw invalidEnvelope('异议处理项缺少处理状态')
      }
      if (typeof objectionStatus !== 'string' || !objectionStatus) {
        throw invalidEnvelope('异议处理项缺少异议主状态')
      }
      return {
        itemId: itemId,
        objectionId: objectionId,
        objectionStatus: objectionStatus,
        employeeStaffId:
          typeof rawStaffId === 'number' && Number.isFinite(rawStaffId) ? rawStaffId : null,
        employeeStaffName: typeof rawStaffName === 'string' ? rawStaffName : null,
        status: status,
        itemVersion: itemVersion,
        resolutionNoteWritten: rawNoteWritten === true
      }
    }),
    page: typeof page.page === 'number' ? page.page : 1,
    pageSize: typeof page.pageSize === 'number' ? page.pageSize : 20,
    total: typeof page.total === 'number' ? page.total : (page.items as unknown[]).length,
    hasNext: page.hasNext === true
  }
}

/** 处理项状态标签（旧 MODEL:169-172） */
export function itemStatusLabel(status: unknown): string {
  if (!status) return '未知状态'
  return ITEM_STATUS_LABELS[status as string] || String(status)
}

/** 处理项状态 tag 色（旧 MODEL:174-176） */
export function itemStatusTagType(status: unknown): PerfTagType {
  return ITEM_STATUS_TAG_TYPES[status as string] || 'info'
}

/** 异议主状态标签（旧 MODEL:178-181） */
export function masterStatusLabel(status: unknown): string {
  if (!status) return '未知状态'
  return MASTER_STATUS_LABELS[status as string] || String(status)
}

/**
 * 考核人看到的员工身份：仅取同一行已维护的目录名（旧 MODEL:193-201）。
 * employeeStaffName 契约可空，因此缺失、空白、非字符串或形似工号的纯数字
 * 值一律渲染中性占位；employeeStaffId 绝不是展示回退，纯数字文本作为泄漏
 * 的工号被拒绝，也绝不从其他主体或分页数据合成姓名。
 */
export function employeeIdentityLabel(row: unknown): string {
  const name = row && typeof row === 'object' ? (row as HandlingItemRow).employeeStaffName : null
  const trimmed: string = typeof name === 'string' ? name.trim() : ''
  if (!trimmed) return UNRESOLVED_EMPLOYEE_NAME_LABEL
  if (/^[0-9]+$/.test(trimmed)) return UNRESOLVED_EMPLOYEE_NAME_LABEL
  return trimmed
}

/**
 * 一条自有行能否提供「处理」命令（MAINTAIN/CORRECT）：恰为冻结的后端资格
 * ——仍处于 OBJECTION_PROCESSING 的异议之 PENDING 处理项（旧 MODEL:208-212）。
 */
export function canOfferItemHandle(row: unknown): boolean {
  if (!row || typeof row !== 'object') return false
  const record = row as HandlingItemRow
  return (
    record.status === ITEM_STATUS.PENDING &&
    record.objectionStatus === MASTER_STATUS.OBJECTION_PROCESSING
  )
}

/**
 * 一条自有行能否提供补录说明入口：恰为冻结的后端资格——已锁定异议的
 * OVERDUE_UNRESOLVED 处理项且尚未写过说明（说明一次性，写入后不可再补）
 * （旧 MODEL:220-225）。
 */
export function canOfferLateNote(row: unknown): boolean {
  if (!row || typeof row !== 'object') return false
  const record = row as HandlingItemRow
  return (
    record.status === ITEM_STATUS.OVERDUE_UNRESOLVED &&
    record.objectionStatus === MASTER_STATUS.OBJECTION_OVERDUE_UNRESOLVED_LOCKED &&
    record.resolutionNoteWritten !== true
  )
}

/** 两个入口皆不可用的行按只读渲染（旧 MODEL:228-230）。 */
export function isItemReadOnly(row: unknown): boolean {
  return !canOfferItemHandle(row) && !canOfferLateNote(row)
}

/**
 * 条目命令坐标（旧 MODEL:239-255）：路径 objectionId、evaluatorId 与 body
 * expectedVersion——expectedVersion 恰为该行 itemVersion，绝不取异议主记录
 * version。缺源即 fail-closed，绝不猜测第二版本来源。
 */
export function itemHandleCommand(
  row: unknown,
  evaluatorStaffId: unknown
): { objectionId: number; evaluatorId: number; expectedVersion: number } {
  const target = row && typeof row === 'object' ? (row as HandlingItemRow) : null
  if (!target || !isPositiveIntegerValue(target.objectionId)) {
    throw invalidEnvelope('缺少该处理项的 objectionId，无法处理')
  }
  if (!isPositiveIntegerValue(target.itemVersion)) {
    throw invalidEnvelope('缺少该处理项的 itemVersion，无法处理')
  }
  if (!isPositiveIntegerValue(evaluatorStaffId)) {
    throw invalidEnvelope('缺少本人（登录考核人）的考核人编号，无法处理')
  }
  return {
    objectionId: target.objectionId,
    evaluatorId: evaluatorStaffId,
    expectedVersion: target.itemVersion
  }
}

/**
 * 补录说明命令坐标（旧 MODEL:263-279）：路径 objectionId 与 body
 * itemId/expectedVersion——expectedVersion 恰为该行 itemVersion。缺源即
 * fail-closed，绝不猜测第二版本来源。
 */
export function lateNoteCommand(row: unknown): {
  objectionId: number
  itemId: number
  expectedVersion: number
} {
  const target = row && typeof row === 'object' ? (row as HandlingItemRow) : null
  if (!target || !isPositiveIntegerValue(target.objectionId)) {
    throw invalidEnvelope('缺少该处理项的 objectionId，无法补录说明')
  }
  if (!isPositiveIntegerValue(target.itemId)) {
    throw invalidEnvelope('缺少该处理项的 itemId，无法补录说明')
  }
  if (!isPositiveIntegerValue(target.itemVersion)) {
    throw invalidEnvelope('缺少该处理项的 itemVersion，无法补录说明')
  }
  return {
    objectionId: target.objectionId,
    itemId: target.itemId,
    expectedVersion: target.itemVersion
  }
}

/** 保留命令更正内容的严格重放同一性（旧 MODEL:282-284，JSON.stringify 严格比较） */
export function sameCorrection(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

/** 解析冻结的 POST items 应答；仅服务端事实，绝不本地收尾（旧 MODEL:287-293）。 */
export function parseHandleResponseEnvelope(envelope: unknown): ParsedHandleResponse {
  const data =
    envelope && typeof envelope === 'object' ? (envelope as { data?: unknown }).data : null
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidEnvelope('异议处理响应无效，请稍后重试')
  }
  return {
    itemId: (ownOrNull(data, HANDLE_RESPONSE_FIELDS[0]) as number | null) ?? null,
    objectionId: (ownOrNull(data, HANDLE_RESPONSE_FIELDS[1]) as number | null) ?? null,
    state: (ownOrNull(data, HANDLE_RESPONSE_FIELDS[2]) as string | null) ?? null,
    processedByStaffId: (ownOrNull(data, HANDLE_RESPONSE_FIELDS[3]) as number | null) ?? null,
    processedAt: (ownOrNull(data, HANDLE_RESPONSE_FIELDS[4]) as string | null) ?? null,
    correction:
      (ownOrNull(data, HANDLE_RESPONSE_FIELDS[5]) as ObjectionCorrectionDiff | null) ?? null,
    waitingForOtherItems: (ownOrNull(data, HANDLE_RESPONSE_FIELDS[6]) as boolean | null) ?? null,
    finalConclusion:
      (ownOrNull(data, HANDLE_RESPONSE_FIELDS[7]) as { objectionState?: string | null } | null) ??
      null
  }
}

/** 解析冻结的 POST late-resolution-note 应答（旧 MODEL:296-302）。 */
export function parseLateNoteResponseEnvelope(envelope: unknown): ParsedLateNoteResponse {
  const data =
    envelope && typeof envelope === 'object' ? (envelope as { data?: unknown }).data : null
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidEnvelope('补录说明响应无效，请稍后重试')
  }
  return {
    itemId: (ownOrNull(data, LATE_NOTE_RESPONSE_FIELDS[0]) as number | null) ?? null,
    objectionId: (ownOrNull(data, LATE_NOTE_RESPONSE_FIELDS[1]) as number | null) ?? null,
    itemVersion: (ownOrNull(data, LATE_NOTE_RESPONSE_FIELDS[2]) as number | null) ?? null,
    lateNoteByStaffId: (ownOrNull(data, LATE_NOTE_RESPONSE_FIELDS[3]) as number | null) ?? null,
    lateNotedAt: (ownOrNull(data, LATE_NOTE_RESPONSE_FIELDS[4]) as string | null) ?? null
  }
}

/**
 * 渲染服务端返回的异议整体结论文本（旧 MODEL:311-320）。全部维持保留当前
 * 结果版本并重开员工确认窗口；包含更正统一重算并把新结果版本回原发布组。
 * 文本只渲染服务端事实——收尾结论绝不在本地计算。
 */
export function finalConclusionLabel(finalConclusion: unknown): string {
  if (!finalConclusion || typeof finalConclusion !== 'object') return ''
  const conclusion = finalConclusion as { objectionState?: unknown }
  if (conclusion.objectionState === MASTER_STATUS.OBJECTION_MAINTAINED) {
    return '全部维持：不生成新结果版本，重新开启员工确认窗口'
  }
  if (conclusion.objectionState === MASTER_STATUS.OBJECTION_CORRECTED) {
    return '包含更正：统一重算，新结果版本已回原发布组待发布'
  }
  return ''
}

/** 仅当服务端声明尚有其他处理项待处理时返回「等待其他处理项」（旧 MODEL:323-327）。 */
export function waitingForOtherItemsLabel(response: unknown): string {
  if (!response || typeof response !== 'object') return ''
  if ((response as { waitingForOtherItems?: unknown }).waitingForOtherItems === true) {
    return '等待其他处理项'
  }
  return finalConclusionLabel((response as { finalConclusion?: unknown }).finalConclusion)
}

/** 更正表单输入形状（对话框本地编辑行） */
export interface CorrectionInput {
  kpiItems: Array<{ key: string | null; score: number | null }>
  bonus: number | null
  deduction: number | null
  remark: string
}

/**
 * 把本地 CORRECT 表单归一化为冻结更正形状（旧 MODEL:335-379，行为零改动）。
 * kpiItems 必须恰好覆盖评分快照的每个冻结 KPI 键一次（服务端强制）；客户端
 * 只校验线形状与整数语义，绝不推导总分。
 */
export function normalizeCorrectionInput(input: unknown): ObjectionCorrection {
  const seenKeys: Record<string, boolean> = Object.create(null)
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw invalidEnvelope('更正内容格式无效')
  }
  const record = input as CorrectionInput
  if (!Array.isArray(record.kpiItems) || record.kpiItems.length === 0) {
    throw invalidEnvelope('更正内容必须包含本人 KPI 评分列表，且需完整覆盖考核表冻结的 KPI 键')
  }
  const kpiItems = record.kpiItems.map((kpiItem) => {
    if (!kpiItem || typeof kpiItem !== 'object' || Array.isArray(kpiItem)) {
      throw invalidEnvelope('更正的 KPI 评分格式无效')
    }
    const key: string = typeof kpiItem.key === 'string' ? kpiItem.key.trim() : ''
    if (!key) {
      throw invalidEnvelope('更正的 KPI 评分必须填写 KPI 键')
    }
    if (seenKeys[key]) {
      throw invalidEnvelope('更正的 KPI 键不得重复：' + key)
    }
    seenKeys[key] = true
    if (
      typeof kpiItem.score !== 'number' ||
      !isFinite(kpiItem.score) ||
      Math.floor(kpiItem.score) !== kpiItem.score ||
      kpiItem.score < 0
    ) {
      throw invalidEnvelope('更正的 KPI 得分必须为非负整数')
    }
    return { key: key, score: kpiItem.score }
  })
  if (
    typeof record.bonus !== 'number' ||
    !isFinite(record.bonus) ||
    Math.floor(record.bonus) !== record.bonus ||
    record.bonus < 0 ||
    record.bonus > 20
  ) {
    throw invalidEnvelope('更正的加分必须为 0~20 的整数')
  }
  if (
    typeof record.deduction !== 'number' ||
    !isFinite(record.deduction) ||
    Math.floor(record.deduction) !== record.deduction ||
    record.deduction < 0
  ) {
    throw invalidEnvelope('更正的减分必须为非负整数')
  }
  return {
    kpiItems: kpiItems,
    bonus: record.bonus,
    deduction: record.deduction,
    remark: typeof record.remark === 'string' && record.remark.trim() ? record.remark.trim() : null
  }
}

/**
 * 周期展示标签（页面局部口径，旧 ObjectionHandle.vue:436-442，按旧样保真
 * 不改用共享 formatHandlingPeriodLabel——两种格式并存已登记为疑似旧问题）。
 */
export function formatPeriodLabel(period: unknown): string {
  const record = period as { label?: unknown; periodType?: unknown; periodKey?: unknown } | null
  if (!record) return ''
  if (record.label) return String(record.label)
  if (record.periodType === 'MONTHLY') return String(record.periodKey) + ' (月度)'
  if (record.periodType === 'QUARTERLY') return String(record.periodKey) + ' (季度)'
  return String(record.periodKey)
}
