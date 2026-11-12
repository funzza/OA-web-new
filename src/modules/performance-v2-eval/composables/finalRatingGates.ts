/**
 * 绩效 V2 部门最终评定 —— 命令装配与按钮门禁纯函数（T-0039）
 *
 * 对照旧 `finalRatingModel.js:332-524` 等价改写（TypeScript，行为零改动）：
 * - buildSaveDraftBody：PUT 草稿冻结负载，expectedVersion 唯一来源是
 *   deptPeriod.version（绝不用 draftVersion）；草稿允许不完整（levelCode/
 *   comment trim 后非空才携带，二者可同时缺省）。
 * - buildSubmitFinalBody：POST 提交冻结负载，draftVersion 唯一来源是
 *   currentDraft.draftVersion，confirm 恒为 true。
 * - 门禁/标签：isTargetReadOnly、canSaveDraftNow、canSubmitFinalNow、
 *   targetStatusLabel、targetStatusTagType 与旧判定逐条一致。
 * 页面从不发明平均分/投票/建议等级/streak/系数等客户端计算。
 */
import type { FinalDraftSaveBody, FinalSubmitBody, PerfV2Period } from '@/api/performance-v2-eval'
import { isPositiveInteger } from './finalRatingModel'
import type { FinalGradeOptionNormalized } from './finalRatingDraftModel'

/** 互评阶段状态（旧 STAGE_STATES） */
export const STAGE_STATES = { MUTUAL_CLOSED: 'MUTUAL_CLOSED' } as const

/** 已完结部门标记（writeWindow.blockedReason 命中即只读） */
const BLOCKED_REASON_ALREADY_COMPLETED = 'PERF_ALREADY_COMPLETED'

/** 周期身份宽松判定（旧 isPeriodIdentity：字符串非空双键） */
function isPeriodIdentity(value: unknown): value is PerfV2Period {
  return Boolean(
    value &&
    typeof value === 'object' &&
    typeof (value as PerfV2Period).periodType === 'string' &&
    (value as PerfV2Period).periodType &&
    typeof (value as PerfV2Period).periodKey === 'string' &&
    (value as PerfV2Period).periodKey
  )
}

/** 草稿完整性来源的宽松结构（列表行 currentDraft 带 completeness；详情 currentDraft 无） */
export interface DraftCompletenessSource {
  completeness?: { levelComplete?: unknown; commentComplete?: unknown } | null
  levelCode?: unknown
  comment?: unknown
}

/** 门禁/标签消费的目标行宽松结构 */
export interface GateTargetLike {
  stageState?: unknown
  draftRoot?: { exists?: unknown } | null
  currentDraft?: (DraftCompletenessSource & { draftVersion?: unknown }) | null
  officialResult?: { exists?: unknown } | null
  writeWindow?: { saveLegal?: unknown; submitLegal?: unknown; blockedReason?: unknown } | null
}

/**
 * 组装冻结的 PUT /departments/{orgId}/final-result/draft 保存负载
 * （旧 :343-370）：expectedVersion = deptPeriod.version；levelCode/comment
 * trim 后非空才携带进 body，二者可同时缺省（允许不完整草稿）。
 */
export function buildSaveDraftBody(
  period: PerfV2Period | null | undefined,
  deptPeriodVersion: unknown,
  levelCode: unknown,
  comment: unknown
): FinalDraftSaveBody {
  if (!isPeriodIdentity(period)) {
    throw new Error('保存草稿需要显式考核周期 (periodType, periodKey)')
  }
  if (!isPositiveInteger(deptPeriodVersion)) {
    throw new Error('保存草稿需要有效的正整数部门周期版本 (deptPeriod.version)')
  }
  const trimmedCode =
    levelCode != null && String(levelCode).trim().length > 0 ? String(levelCode).trim() : null
  const trimmedComment =
    comment != null && String(comment).trim().length > 0 ? String(comment).trim() : null
  const body: FinalDraftSaveBody = {
    period: { periodType: period.periodType, periodKey: period.periodKey },
    expectedVersion: deptPeriodVersion
  }
  if (trimmedCode != null) {
    body.levelCode = trimmedCode
  }
  if (trimmedComment != null) {
    body.comment = trimmedComment
  }
  return body
}

/**
 * 组装冻结的 POST /departments/{orgId}/final-result/submission 提交负载
 * （旧 :382-401）：draftVersion = currentDraft.draftVersion、
 * expectedVersion = deptPeriod.version、confirm 恒 true。
 */
export function buildSubmitFinalBody(
  period: PerfV2Period | null | undefined,
  draftVersion: unknown,
  deptPeriodVersion: unknown
): FinalSubmitBody {
  if (!isPeriodIdentity(period)) {
    throw new Error('提交正式结果需要显式考核周期 (periodType, periodKey)')
  }
  if (!isPositiveInteger(draftVersion)) {
    throw new Error('提交正式结果需要有效的正整数草稿版本 (draftVersion)')
  }
  if (!isPositiveInteger(deptPeriodVersion)) {
    throw new Error('提交正式结果需要有效的正整数部门周期版本 (deptPeriod.version)')
  }
  return {
    period: { periodType: period.periodType, periodKey: period.periodKey },
    draftVersion: draftVersion,
    expectedVersion: deptPeriodVersion,
    confirm: true
  }
}

/** 草稿完整判定：completeness 投影优先，回退 levelCode/comment 布尔（旧 :420-426） */
export function isDraftComplete(currentDraft: DraftCompletenessSource | null | undefined): boolean {
  if (!currentDraft) return false
  if (currentDraft.completeness && typeof currentDraft.completeness === 'object') {
    return Boolean(
      currentDraft.completeness.levelComplete && currentDraft.completeness.commentComplete
    )
  }
  return isDraftInputComplete(currentDraft.levelCode, currentDraft.comment)
}

/** 输入完整判定：levelCode 与 comment 均非空白（旧 :429-433） */
export function isDraftInputComplete(levelCode: unknown, comment: unknown): boolean {
  const code = levelCode != null ? String(levelCode).trim() : ''
  const cmt = comment != null ? String(comment).trim() : ''
  return code.length > 0 && cmt.length > 0
}

/** 目标是否已有正式生效结果（旧 :436-438） */
export function isTargetOfficial(target: GateTargetLike | null | undefined): boolean {
  return Boolean(target && target.officialResult && target.officialResult.exists === true)
}

/** 阶段非 MUTUAL_CLOSED（存在 stageState 时）即只读 */
function isStageBeyondMutualClosed(target: GateTargetLike): boolean {
  return Boolean(target.stageState && target.stageState !== STAGE_STATES.MUTUAL_CLOSED)
}

/**
 * 只读判定（旧 :445-455，任一命中即只读）：canSave=false；已有正式结果；
 * stageState 存在且 ≠ MUTUAL_CLOSED；blockedReason=PERF_ALREADY_COMPLETED；
 * saveLegal=false 且 submitLegal=false。
 */
export function isTargetReadOnly(
  target: GateTargetLike | null | undefined,
  canSave: boolean
): boolean {
  if (!canSave) return true
  if (!target) return true
  if (isTargetOfficial(target)) return true
  if (isStageBeyondMutualClosed(target)) return true
  if (target.writeWindow && target.writeWindow.blockedReason === BLOCKED_REASON_ALREADY_COMPLETED)
    return true
  if (
    target.writeWindow &&
    target.writeWindow.saveLegal === false &&
    target.writeWindow.submitLegal === false
  ) {
    return true
  }
  return false
}

/** 保存草稿按钮门（旧 :458-466）：writeWindow.saveLegal !== false 才可保存 */
export function canSaveDraftNow(
  target: GateTargetLike | null | undefined,
  canSave: boolean,
  period: { periodType: string | null; periodKey: string | null } | null,
  busy: boolean
): boolean {
  if (!canSave || busy || !target) return false
  if (isTargetOfficial(target)) return false
  if (isStageBeyondMutualClosed(target)) return false
  if (target.writeWindow && target.writeWindow.blockedReason === BLOCKED_REASON_ALREADY_COMPLETED)
    return false
  if (!period || !period.periodType || !period.periodKey) return false
  if (target.writeWindow && target.writeWindow.saveLegal === false) return false
  return true
}

/**
 * 提交正式结果按钮门（旧 :469-478）：非 dirty；writeWindow.submitLegal !==
 * false；currentDraft.draftVersion 为正整数；草稿完整（completeness 投影
 * 优先、本地 trim 校验回退）。
 */
export function canSubmitFinalNow(
  target: GateTargetLike | null | undefined,
  canSubmit: boolean,
  period: { periodType: string | null; periodKey: string | null } | null,
  dirty: boolean,
  busy: boolean,
  currentDraft: (DraftCompletenessSource & { draftVersion?: unknown }) | null | undefined
): boolean {
  if (!canSubmit || dirty || busy || !target) return false
  if (isTargetOfficial(target)) return false
  if (isStageBeyondMutualClosed(target)) return false
  if (target.writeWindow && target.writeWindow.blockedReason === BLOCKED_REASON_ALREADY_COMPLETED)
    return false
  if (!period || !period.periodType || !period.periodKey) return false
  if (target.writeWindow && target.writeWindow.submitLegal === false) return false
  if (!currentDraft || !isPositiveInteger(currentDraft.draftVersion)) return false
  return (
    isDraftComplete(currentDraft) ||
    isDraftInputComplete(currentDraft.levelCode, currentDraft.comment)
  )
}

/** 目标行状态标签（旧 :481-493）：已评定 / 草稿(完整|未完整) / 未评定 */
export function targetStatusLabel(target: GateTargetLike | null | undefined): string {
  if (!target) return '未知'
  if (target.officialResult && target.officialResult.exists) {
    return '已评定'
  }
  if (target.draftRoot && target.draftRoot.exists) {
    if (target.currentDraft && isDraftComplete(target.currentDraft)) {
      return '草稿(完整)'
    }
    return '草稿(未完整)'
  }
  return '未评定'
}

/** 目标行状态标签类型（旧 :496-505）：success / warning / info */
export function targetStatusTagType(
  target: GateTargetLike | null | undefined
): 'success' | 'warning' | 'info' {
  if (!target) return 'info'
  if (target.officialResult && target.officialResult.exists) {
    return 'success'
  }
  if (target.draftRoot && target.draftRoot.exists) {
    return 'warning'
  }
  return 'info'
}

/** 等级选项文案 = name||code + 有 coefficient 时追加「 (系数: x)」（旧页面 :524-532） */
export function formatGradeOptionLabel(opt: FinalGradeOptionNormalized | null | undefined): string {
  if (!opt) return ''
  let label = opt.name || opt.code
  if (opt.coefficient) {
    label += ' (系数: ' + opt.coefficient + ')'
  }
  return label
}
