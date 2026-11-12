/**
 * 绩效 V2 部门考评人替换命令构造与谓词（T-0040）
 *
 * 移植自旧 `departmentReplaceModel.js`（只读参照 76d3468 基准）的
 * buildXxxBody/canXxxNow/isReplaceStaleError/预览绑定/候选定位（旧
 * :233-404,574-579，行为零改动）；信封解析在 departmentReplaceEnvelope.ts。
 *
 * 乐观锁铁律（旧 :24-25,281-282）：expectedVersion 只取预览
 * sourceVersions.deptPeriodVersion，expectedAssignmentVersion 只取预览
 * sourceVersions.assignmentVersion；不得把 assignmentVersion 当
 * expectedVersion、batchVersion 当两者。
 */
import { reasonOf } from '@/modules/performance-shared'
import type {
  DepartmentPeriodSelector,
  DepartmentReplaceCommandDraft,
  DepartmentReplaceExecuteBody
} from '@/api/performance-v2-hr/department-replace'
import {
  DepartmentReplaceModelError,
  extractPreviewAuthorityRef,
  isNonNegativeInteger,
  isPositiveInteger,
  trimNonblank
} from './departmentReplaceEnvelope'
import type { DepartmentReplacePreview, DepartmentReplaceTarget } from './departmentReplaceEnvelope'

export type { DepartmentReplacePreview, DepartmentReplaceTarget } from './departmentReplaceEnvelope'
export type { DepartmentTargetsParsed } from './departmentReplaceEnvelope'
export {
  parseDepartmentTargetsEnvelope,
  parsePreviewEnvelope,
  extractPreviewAuthorityRef
} from './departmentReplaceEnvelope'

/** 预览请求绑定上下文（旧 buildPreviewRequestContext :360-378） */
export interface DepartmentPreviewRequestContext {
  periodType: string
  periodKey: string
  orgId: number
  fromEvaluatorId: number
  toEvaluatorId: number
  commandDraft: DepartmentReplaceCommandDraft
}

function isPeriodIdentity(value: unknown): value is DepartmentPeriodSelector {
  return Boolean(
    value &&
    typeof value === 'object' &&
    typeof (value as DepartmentPeriodSelector).periodType === 'string' &&
    (value as DepartmentPeriodSelector).periodType &&
    typeof (value as DepartmentPeriodSelector).periodKey === 'string' &&
    (value as DepartmentPeriodSelector).periodKey
  )
}

/** 替换原因非空校验（旧 :233-235） */
export function isReplaceReasonPresent(reason: unknown): boolean {
  return trimNonblank(reason).length > 0
}

/**
 * 构造预览请求体（旧 :247-275）：恰 { commandDraft:{period,fromEvaluatorId,
 * toEvaluatorId,reason} }，前后考评人不得相同，原因必填非空。
 */
export function buildPreviewBody(
  period: unknown,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown
): { commandDraft: DepartmentReplaceCommandDraft } {
  const rsn = trimNonblank(reason)
  if (!isPeriodIdentity(period)) {
    throw new DepartmentReplaceModelError(
      'PERF_PERIOD_REQUIRED',
      '替换预览需要显式考核周期 (periodType, periodKey)'
    )
  }
  if (!isPositiveInteger(fromEvaluatorId)) {
    throw new DepartmentReplaceModelError(
      'PERF_EVALUATOR_PERMISSION_INVALID',
      '请选择候选列表中的被替换考评人'
    )
  }
  if (!isPositiveInteger(toEvaluatorId)) {
    throw new DepartmentReplaceModelError('PERF_EVALUATOR_PERMISSION_INVALID', '请选择新的考评人')
  }
  if (fromEvaluatorId === toEvaluatorId) {
    throw new DepartmentReplaceModelError('PERF_CONFIG_CONFLICT', '替换前后不能是同一考评人')
  }
  if (!rsn) {
    throw new DepartmentReplaceModelError('PERF_REASON_REQUIRED', '请填写替换原因')
  }
  return {
    commandDraft: {
      period: { periodType: period.periodType, periodKey: period.periodKey },
      fromEvaluatorId,
      toEvaluatorId,
      reason: rsn
    }
  }
}

/**
 * 构造执行请求体（旧 :291-327）。乐观锁映射铁律：
 * expectedVersion = 预览 sourceVersions.deptPeriodVersion；
 * expectedAssignmentVersion = 预览 sourceVersions.assignmentVersion；
 * 不得把 assignmentVersion 当 expectedVersion、batchVersion 当两者——
 * batchVersion 仅在预览上透传展示，绝不进入执行体。
 */
export function buildExecuteBody(
  period: unknown,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown,
  preview: DepartmentReplacePreview | null
): DepartmentReplaceExecuteBody {
  const previewBody = buildPreviewBody(period, fromEvaluatorId, toEvaluatorId, reason)
  const draft = previewBody.commandDraft
  if (!preview || preview.executable !== true) {
    throw new DepartmentReplaceModelError('PERF_CONFIG_STATE_INVALID', '预览不可执行，不能提交替换')
  }
  const ref = extractPreviewAuthorityRef(preview)
  if (!ref) {
    throw new DepartmentReplaceModelError('PERF_PREVIEW_STALE', '缺少可用的预览授权')
  }
  if (!preview.sourceVersions || typeof preview.sourceVersions !== 'object') {
    throw new DepartmentReplaceModelError(
      'PERF_EXPECTED_VERSION_REQUIRED',
      '缺少预览返回的版本信息'
    )
  }
  const expectedVersion = preview.sourceVersions.deptPeriodVersion
  const expectedAssignmentVersion = preview.sourceVersions.assignmentVersion
  if (!isNonNegativeInteger(expectedVersion)) {
    throw new DepartmentReplaceModelError(
      'PERF_EXPECTED_VERSION_REQUIRED',
      '缺少预览返回的部门周期版本 (expectedVersion)'
    )
  }
  if (!isNonNegativeInteger(expectedAssignmentVersion)) {
    throw new DepartmentReplaceModelError(
      'PERF_EXPECTED_VERSION_REQUIRED',
      '缺少预览返回的 assignment 版本 (expectedAssignmentVersion)'
    )
  }
  return {
    period: { periodType: draft.period.periodType, periodKey: draft.period.periodKey },
    fromEvaluatorId: draft.fromEvaluatorId,
    toEvaluatorId: draft.toEvaluatorId,
    reason: draft.reason,
    expectedVersion,
    expectedAssignmentVersion,
    previewAuthority: { ref }
  }
}

/** 预览按钮可点判定（旧 :329-337） */
export function canPreviewNow(
  target: DepartmentReplaceTarget | null,
  canReplace: boolean,
  period: unknown,
  busy: boolean,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown
): boolean {
  if (!canReplace || busy || !target) return false
  if (!isPositiveInteger(target.evaluatingOrgId)) return false
  if (!isPositiveInteger(target.evaluatorId)) return false
  if (!isPositiveInteger(fromEvaluatorId)) return false
  if (!isPositiveInteger(toEvaluatorId)) return false
  if (!period || !isPeriodIdentity(period)) return false
  return isReplaceReasonPresent(reason)
}

/** 执行按钮可点判定（旧 :339-347）：预览可执行 + 授权 ref + 双版本齐备 */
export function canExecuteNow(
  target: DepartmentReplaceTarget | null,
  canReplace: boolean,
  period: unknown,
  busy: boolean,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown,
  preview: DepartmentReplacePreview | null
): boolean {
  if (!canPreviewNow(target, canReplace, period, busy, fromEvaluatorId, toEvaluatorId, reason)) {
    return false
  }
  if (!preview || preview.executable !== true) return false
  if (!extractPreviewAuthorityRef(preview)) return false
  if (!preview.sourceVersions) return false
  if (!isNonNegativeInteger(preview.sourceVersions.deptPeriodVersion)) return false
  if (!isNonNegativeInteger(preview.sourceVersions.assignmentVersion)) return false
  return true
}

/**
 * 冲突判定（旧 :349-358）：PERF_STALE_VERSION/PERF_CONCURRENT_UPDATE/
 * PERF_PREVIEW_STALE/PERF_PREVIEW_EXPIRED/PERF_HARD_LOCKED/
 * PERF_FINAL_STAGE_REQUIRED——比员工替换页多 PERF_FINAL_STAGE_REQUIRED。
 */
export function isReplaceStaleError(error: unknown): boolean {
  const r = reasonOf(error)
  if (!r) return false
  return (
    r === 'PERF_STALE_VERSION' ||
    r === 'PERF_CONCURRENT_UPDATE' ||
    r === 'PERF_PREVIEW_STALE' ||
    r === 'PERF_PREVIEW_EXPIRED' ||
    r === 'PERF_HARD_LOCKED' ||
    r === 'PERF_FINAL_STAGE_REQUIRED'
  )
}

/** 构造预览绑定上下文（旧 :360-378） */
export function buildPreviewRequestContext(
  period: unknown,
  target: DepartmentReplaceTarget | null,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  commandDraft: DepartmentReplaceCommandDraft | null
): DepartmentPreviewRequestContext | null {
  if (!isPeriodIdentity(period) || !target || !commandDraft || !commandDraft.period) return null
  return {
    periodType: period.periodType,
    periodKey: period.periodKey,
    orgId: target.evaluatingOrgId,
    fromEvaluatorId: fromEvaluatorId as number,
    toEvaluatorId: toEvaluatorId as number,
    commandDraft: {
      period: {
        periodType: commandDraft.period.periodType,
        periodKey: commandDraft.period.periodKey
      },
      fromEvaluatorId: commandDraft.fromEvaluatorId,
      toEvaluatorId: commandDraft.toEvaluatorId,
      reason: commandDraft.reason
    }
  }
}

/** 预览是否仍绑定当前页面状态（period+orgId+from+to+reason，旧 :380-400） */
export function previewRequestMatchesPage(
  requestContext: DepartmentPreviewRequestContext | null,
  period: unknown,
  target: DepartmentReplaceTarget | null,
  fromEvaluatorId: unknown,
  toEvaluatorId: unknown,
  reason: unknown
): boolean {
  let currentDraft: DepartmentReplaceCommandDraft
  if (!requestContext || !isPeriodIdentity(period) || !target) return false
  if (
    period.periodType !== requestContext.periodType ||
    period.periodKey !== requestContext.periodKey
  ) {
    return false
  }
  if (target.evaluatingOrgId !== requestContext.orgId) return false
  if (fromEvaluatorId !== requestContext.fromEvaluatorId) return false
  if (toEvaluatorId !== requestContext.toEvaluatorId) return false
  try {
    currentDraft = buildPreviewBody(period, fromEvaluatorId, toEvaluatorId, reason).commandDraft
  } catch {
    return false
  }
  return (
    currentDraft.reason === requestContext.commandDraft.reason &&
    currentDraft.fromEvaluatorId === requestContext.commandDraft.fromEvaluatorId &&
    currentDraft.toEvaluatorId === requestContext.commandDraft.toEvaluatorId &&
    currentDraft.period.periodType === requestContext.commandDraft.period.periodType &&
    currentDraft.period.periodKey === requestContext.commandDraft.period.periodKey
  )
}

/** 按 evaluatingOrgId+evaluatorId 定位候选行（旧 :574-579） */
export function findDepartmentTarget(
  items: DepartmentReplaceTarget[] | null | undefined,
  evaluatingOrgId: unknown,
  evaluatorId: unknown
): DepartmentReplaceTarget | null {
  if (!Array.isArray(items) || evaluatingOrgId == null || evaluatorId == null) return null
  return (
    items.find(
      (item) => item && item.evaluatingOrgId === evaluatingOrgId && item.evaluatorId === evaluatorId
    ) || null
  )
}
