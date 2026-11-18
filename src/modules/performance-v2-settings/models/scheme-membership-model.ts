/**
 * 个人方案成员/转移视图模型（T-0038 移植）
 *
 * 移植自旧 `src/views/performance/v2/schemes/schemeMembershipModel.js`
 * （只读参照 76d3468 基准，372 行），语义零改动，仅做 TypeScript 类型化
 * 与中文 JSDoc。
 *
 * 契约（后端任务 P1-BE-V2-PERSONAL-SCHEME-MEMBERS-TRANSFER-20260915，
 * PR #175 增量交付）：
 * - 成员行 staffName 是 live 目录事实，未解析时缺省。UI 绝不用 staffId/
 *   工号顶替姓名——展示诚实的未解析姓名态，同时保留稳定 staffId 供授权
 *   命令使用。
 * - 成员行 version 是乐观锁并发标识，转移必须原样回显为该项的
 *   expectedVersion。
 * - 转移响应对每个请求员工恰好返回一条关联结果；本模型绝不把该答案压缩
 *   成一个批量结论。
 *
 * 失败展示遵循共享 resultReasons 原则：稳定后端码映射准确中文引导，未映射
 * 码回落中性兜底，原始后端文本只留在开发者日志。
 */

import { isUnknownResultError } from '@/modules/performance-shared'
import { isPresentValue } from './valueGuards'

/** 周期定位参数 */
export interface PeriodRef {
  periodType: string
  periodKey: string
}

/** 成员读取的原始行（宽松形状：字段以读契约为准） */
export interface MemberRawRowItem {
  staffId?: unknown
  staffName?: unknown
  orgId?: unknown
  orgName?: unknown
  status?: unknown
  version?: unknown
  personalSchemeId?: unknown
  configVerId?: unknown
  enabled?: unknown
  cycleType?: unknown
}

export type MemberRawRow = MemberRawRowItem | null | undefined

/** 成员视图行（含诚实的展示事实与转移命令所需的并发标识） */
export interface MemberRow {
  staffId: unknown
  staffName: string
  nameUnresolved: boolean
  orgDisplay: string
  statusRaw: string
  statusText: string
  version: unknown
  personalSchemeId: unknown
  configVerId: unknown
  enabled: unknown
  cycleType: unknown
}

/** 转移命令项（staffId + 该行乐观锁版本） */
export interface TransferItem {
  staffId: number
  expectedVersion: number
}

/** 转移提交前置校验结果（reason ∈ EMPTY_SELECTION|NO_TARGET|MISSING_VERSION|SAME_TARGET） */
export interface TransferGate {
  ok: boolean
  reason?: 'EMPTY_SELECTION' | 'NO_TARGET' | 'MISSING_VERSION' | 'SAME_TARGET'
}

/** 转移目标选项（含禁用标记与禁用原因后缀） */
export interface TransferTargetOption {
  label: string
  value: string | number
  disabled: boolean
}

/** 转移请求体 */
export interface TransferPayload {
  period: { periodType: string; periodKey: string }
  targetSchemeId: unknown
  items: TransferItem[]
}

/** 单员工转移结果行（后端逐人应答） */
export interface TransferResultItem {
  staffId?: unknown
  success?: unknown
  transferred?: unknown
  errorCode?: unknown
  errorMessage?: unknown
}

/** 关联到请求员工的单行结果 */
export interface TransferOutcomeRow {
  staffId: unknown
  nameDisplay: string
  outcome: 'MISSING' | 'ALREADY_ON_TARGET' | 'MOVED' | 'FAILED'
  outcomeText: string
  failureText: string
}

/** 转移结果汇总（complete 表示应答与请求一一对应） */
export interface TransferResultSummary {
  complete: boolean
  rows: TransferOutcomeRow[]
  movedCount: number
  alreadyCount: number
  failedCount: number
  missingCount: number
  extraCount: number
}

/** 员工配置绑定状态的中文标签词汇表 */
const MEMBER_STATUS_TEXTS: Record<string, string> = {
  INCOMPLETE: '待完善',
  READY: '就绪',
  FROZEN: '已冻结'
}

/**
 * 各稳定逐人转移 errorCode 的中文引导。这是已知稳定码的展示文案，不是
 * 业务登记表：未映射码回落，绝不外泄后端文本。
 */
const TRANSFER_FAILURE_TEXTS: Record<string, string> = {
  PERF_PERIOD_FROZEN: '考核周期已冻结，不能转移该员工',
  PERF_HARD_LOCKED: '该员工数据已锁定，不能转移',
  PERF_STAGE_CLOSED: '当前阶段已关闭，不能转移该员工',
  PERF_STAGE_NOT_OPEN: '当前阶段未开放，不能转移该员工',
  PERF_STAGE_NOT_CLOSED: '当前阶段状态不允许转移该员工',
  PERF_STALE_VERSION: '该员工的配置已被他人更新，请刷新成员列表后重试',
  PERF_CONCURRENT_UPDATE: '该员工的配置正在被他人修改，请刷新成员列表后重试',
  PERF_DATA_SCOPE_DENIED: '您没有转移该员工的权限',
  PERF_FORBIDDEN: '您没有转移该员工的权限',
  PERF_STAFF_NOT_FOUND: '该员工不存在或不在当前企业范围内',
  PERF_CONFIG_CONFLICT: '该员工的配置状态不允许转移',
  PERF_SCHEME_REQUIRED: '该员工没有可转移的个人方案绑定',
  PERF_EXPECTED_VERSION_REQUIRED: '缺少该员工的版本标识，请刷新成员列表后重试',
  PERF_PERIOD_REQUIRED: '考核周期缺失，请重新选择考核周期',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择考核周期',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在，请重新选择考核周期',
  PERF_PERIOD_SELECTOR_INVALID: '考核周期无效，请重新选择考核周期',
  PERF_SCHEME_NOT_FOUND: '目标方案不存在或不可用'
}

const TRANSFER_FALLBACK_TEXT = '转移失败，请刷新成员列表后重试'

/**
 * 把后端成员读取项映射为成员视图行（旧 schemeMembershipModel.js:67-98）。
 * items 为 null/undefined 时视为显式空成员集合；非对象行跳过。
 */
export function mapMemberRows(items: MemberRawRow[] | null | undefined): MemberRow[] {
  const rows: MemberRow[] = []
  if (!Array.isArray(items)) {
    return rows
  }
  for (let i = 0; i < items.length; i++) {
    const raw = items[i]
    if (!raw || typeof raw !== 'object') {
      continue
    }
    const staffName = typeof raw.staffName === 'string' ? raw.staffName : ''
    rows.push({
      staffId: raw.staffId,
      staffName: staffName,
      nameUnresolved: !staffName,
      orgDisplay: typeof raw.orgName === 'string' && raw.orgName ? raw.orgName : '-',
      statusRaw: raw.status === null || raw.status === undefined ? '' : String(raw.status),
      statusText:
        MEMBER_STATUS_TEXTS[String(raw.status)] ||
        (raw.status === null || raw.status === undefined ? '-' : String(raw.status)),
      // 转移项 expectedVersion 的并发标识
      version: raw.version,
      personalSchemeId: raw.personalSchemeId,
      configVerId: raw.configVerId,
      enabled: raw.enabled,
      cycleType: raw.cycleType
    })
  }
  return rows
}

/**
 * 把成员选择拆分为可转移项与不合格行（旧 :109-126）。仅同时携带稳定
 * staffId（数字）与并发标识（数字）的行可进入命令；其余上抛给操作者，
 * 绝不静默丢弃。
 */
export function buildTransferItems(selection: unknown): {
  items: TransferItem[]
  ineligible: unknown[]
} {
  const items: TransferItem[] = []
  const ineligible: unknown[] = []
  if (!Array.isArray(selection)) {
    return { items, ineligible }
  }
  for (let i = 0; i < selection.length; i++) {
    const row = selection[i] as MemberRow | null
    if (row && typeof row.staffId === 'number' && typeof row.version === 'number') {
      items.push({ staffId: row.staffId, expectedVersion: row.version })
    } else {
      ineligible.push(row)
    }
  }
  return { items, ineligible }
}

/**
 * 是否存在已绑定到目标内容版本的选中成员（旧 :136-147）——页面必须阻止
 * 的同目标提交。
 */
export function isSameTargetSelection(selection: unknown, targetSchemeId: unknown): boolean {
  if (!Array.isArray(selection) || !isPresentValue(targetSchemeId)) {
    return false
  }
  for (let i = 0; i < selection.length; i++) {
    const row = selection[i] as MemberRow | null
    if (row && row.personalSchemeId === targetSchemeId) {
      return true
    }
  }
  return false
}

/**
 * 发送任何请求前的转移提交校验（旧 :157-175）。拦截明显的空选择/
 * 同目标/缺失并发标识提交。
 */
export function canSubmitTransfer(
  payload: {
    selection?: unknown
    targetSchemeId?: unknown
  } | null
): TransferGate {
  const selection = payload && Array.isArray(payload.selection) ? payload.selection : []
  const target = payload ? payload.targetSchemeId : null
  if (selection.length === 0) {
    return { ok: false, reason: 'EMPTY_SELECTION' }
  }
  if (!isPresentValue(target)) {
    return { ok: false, reason: 'NO_TARGET' }
  }
  const built = buildTransferItems(selection)
  if (built.items.length !== selection.length) {
    return { ok: false, reason: 'MISSING_VERSION' }
  }
  if (isSameTargetSelection(selection, target)) {
    return { ok: false, reason: 'SAME_TARGET' }
  }
  return { ok: true }
}

/**
 * 把共享选项状态（由 template-scheme-options 从个人方案列表构建）映射为
 * 转移目标选项（旧 :193-216）：
 * - 源方案根本身绝不可作为目标（禁用并显式标记）；
 * - 值命中任一选中成员当前绑定的选项即同目标提交，禁用并显式标记；
 * - 无本期生效版本的行经其自身冻结契约标签保持禁用。
 */
export function targetOptionsForTransfer(
  optionState: { items?: unknown } | null | undefined,
  currentSchemeId: unknown,
  selection: unknown
): TransferTargetOption[] {
  const options: TransferTargetOption[] = []
  const items =
    optionState && Array.isArray(optionState.items)
      ? (optionState.items as Array<{
          // label 由共享管道（mapOptionRow/保留行）产出，恒为 string
          label: string
          value: string | number
          key: unknown
          selectable: boolean
        }>)
      : []
  for (let i = 0; i < items.length; i++) {
    const option = items[i]
    if (!option) {
      continue
    }
    const label = option.label
    if (isPresentValue(currentSchemeId) && option.key === currentSchemeId) {
      options.push({ label: label + '（当前方案）', value: option.value, disabled: true })
      continue
    }
    if (option.selectable && isSameTargetSelection(selection, option.value)) {
      options.push({ label: label + '（所选员工当前方案）', value: option.value, disabled: true })
      continue
    }
    options.push({ label: label, value: option.value, disabled: !option.selectable })
  }
  return options
}

/**
 * 从已校验输入构建转移请求体（旧 :226-232）：items 为
 * buildTransferItems().items，浅拷贝防外部篡改。
 */
export function buildTransferPayload(
  period: PeriodRef,
  targetSchemeId: unknown,
  items: TransferItem[]
): TransferPayload {
  return {
    period: { periodType: period.periodType, periodKey: period.periodKey },
    targetSchemeId: targetSchemeId,
    items: items.slice()
  }
}

/**
 * 单员工失败的中文引导（旧 :242-252）。稳定映射码优先；未映射码回落，
 * 原始后端文本绝不进 UI。原始码与 message 始终留在开发者日志。
 */
export function transferFailureText(item: TransferResultItem | null | undefined): string {
  const code = item && item.errorCode
  const raw = item && typeof item.errorMessage === 'string' ? item.errorMessage : ''
  if (typeof console !== 'undefined' && typeof console.warn === 'function') {
    console.warn('[perf-v2] transfer failure:', code || '(no code)', 'message:', raw)
  }
  if (code && typeof TRANSFER_FAILURE_TEXTS[String(code)] === 'string') {
    return TRANSFER_FAILURE_TEXTS[String(code)]
  }
  return TRANSFER_FALLBACK_TEXT
}

/**
 * 把后端应答关联回请求员工（旧 :265-347）。每个请求行恰好得到一条结果；
 * 应答未与请求一一对应时报告不完整，由页面触发安全刷新而不是宣称成功。
 */
export function summarizeTransferResults(
  requestedRows: Array<MemberRow | null | undefined> | null | undefined,
  resultItems: TransferResultItem[] | null | undefined
): TransferResultSummary {
  const byStaffId: Record<string, TransferResultItem> = {}
  const rows: TransferOutcomeRow[] = []
  let movedCount = 0
  let alreadyCount = 0
  let failedCount = 0
  let missingCount = 0
  let extraCount = 0
  if (Array.isArray(resultItems)) {
    for (let i = 0; i < resultItems.length; i++) {
      const item = resultItems[i]
      if (item && typeof item === 'object' && item.staffId !== null && item.staffId !== undefined) {
        byStaffId[String(item.staffId)] = item
      }
    }
  }
  if (Array.isArray(requestedRows)) {
    for (let i = 0; i < requestedRows.length; i++) {
      const row = requestedRows[i] as MemberRow | null
      if (!row) {
        // 请求行缺失（null/undefined）：无从关联应答，同样报告 MISSING（旧
        // :289-298 的 row 为空分支，nameDisplay 落"未知员工"）
        missingCount++
        rows.push({
          staffId: null,
          nameDisplay: '未知员工',
          outcome: 'MISSING',
          outcomeText: '后端未返回该员工的结果，请刷新成员列表核对',
          failureText: ''
        })
        delete byStaffId[String(null)]
        continue
      }
      const item = byStaffId[String(row.staffId)]
      if (!item) {
        missingCount++
        rows.push({
          staffId: row.staffId,
          nameDisplay: row.nameUnresolved ? '未解析姓名' : row.staffName,
          outcome: 'MISSING',
          outcomeText: '后端未返回该员工的结果，请刷新成员列表核对',
          failureText: ''
        })
        delete byStaffId[String(row.staffId)]
        continue
      }
      delete byStaffId[String(row.staffId)]
      if (item.success === true) {
        if (item.transferred === false) {
          alreadyCount++
          rows.push({
            staffId: row.staffId,
            nameDisplay: row.nameUnresolved ? '未解析姓名' : row.staffName,
            outcome: 'ALREADY_ON_TARGET',
            outcomeText: '该员工已在目标方案中，未产生新的变更',
            failureText: ''
          })
        } else {
          movedCount++
          rows.push({
            staffId: row.staffId,
            nameDisplay: row.nameUnresolved ? '未解析姓名' : row.staffName,
            outcome: 'MOVED',
            outcomeText: '已转移到目标方案',
            failureText: ''
          })
        }
      } else {
        failedCount++
        rows.push({
          staffId: row.staffId,
          nameDisplay: row.nameUnresolved ? '未解析姓名' : row.staffName,
          outcome: 'FAILED',
          outcomeText: '未转移，仍保留在当前方案',
          failureText: transferFailureText(item)
        })
      }
    }
  }
  extraCount = Object.keys(byStaffId).length
  return {
    complete: missingCount === 0 && extraCount === 0,
    rows: rows,
    movedCount: movedCount,
    alreadyCount: alreadyCount,
    failedCount: failedCount,
    missingCount: missingCount,
    extraCount: extraCount
  }
}

/**
 * 转移提交后的传输失败业务结果未知（旧 :357-359）：页面不得宣称任何员工
 * 已转移，必须先做一次安全的成员刷新再重试。
 */
export function isTransportUnknown(rejection: unknown): boolean {
  return isUnknownResultError(rejection)
}
