/**
 * 部门考核配置：参与/考评人草稿校验、请求体与逻辑命令构造、后端校验错误
 * 映射（T-0038 移植）。
 *
 * 移植自旧 `src/views/performance/v2/departments/departmentConfigModel.js`
 * （只读参照 76d3468 基准 :286-412 及私有 helper :10-35、:231-240，行为零
 * 改动）。语义保持：
 * - 提交词汇表只有 enabledVersionId（白名单校验 fail closed）；
 * - 停用参与时沿用行上已持久化的 schemeId/考评人（幂等回填）；
 * - 期望版本仅取持久化行的 configRoot.version；
 * - 逻辑命令 body 深拷贝，一次逻辑动作一个幂等键。
 */

import {
  evaluatorIds,
  getExpectedVersion,
  mapDepartmentSchemeOptions,
  markHierarchyConflicts,
  type DepartmentSchemeRow,
  type DirectoryRow,
  type PeriodRef
} from './department-config-tree'
import { cloneEvaluators, keyOf } from './department-shared'

/** 参与配置草稿（编辑器当前值） */
export interface ParticipationDraft {
  enabled?: unknown
  schemeId?: unknown
  evaluators?: unknown
}

/** 字符串列表型校验结果 */
export interface DraftValidation {
  valid: boolean
  errors: string[]
}

/** 参与保存请求体（PUT/POST 参与配置，契约字段名零改动） */
export interface ParticipationBody {
  period: { periodType: string; periodKey: string }
  enabled: boolean
  schemeId: unknown
  evaluators: unknown[]
  expectedVersion: number
}

/** 考评人保存请求体 */
export interface EvaluatorsBody {
  period: { periodType: string; periodKey: string }
  evaluatorIds: unknown[]
  expectedVersion: number
}

/** 逻辑命令（一次逻辑动作的不可变快照 + 幂等键） */
export interface LogicalCommand<T = unknown> {
  kind: string
  orgId: unknown
  body: T
  idempotencyKey: string
}

/** 后端校验错误到编辑器字段/选中项的映射结果 */
export interface DepartmentFieldErrors {
  organization: boolean
  scheme: boolean
  evaluators: boolean
  evaluatorIds: unknown[]
}

/** 保留失败 Result 的形状（reasonCode + details[].field） */
export interface PreservedResultError {
  data?: {
    reasonCode?: string
    details?: Array<{ field?: unknown } | null | undefined> | null
  } | null
}

/** 空外的重复 id（旧 :231-240：空串也算重复） */
function duplicateIds(ids: unknown[]): unknown[] {
  const seen: Record<string, boolean> = {}
  const duplicates: unknown[] = []
  ids.forEach(function (id) {
    const idKey = keyOf(id)
    if (!idKey || seen[idKey]) duplicates.push(id)
    seen[idKey] = true
  })
  return duplicates
}

/**
 * 可提交版本 id 白名单（旧 :286-294）：仅映射结果中 selectable 的
 * enabledVersionId；列表本身为数据异常时返回空白名单（fail closed）。
 */
export function departmentSchemeSelectableValues(
  schemes: DepartmentSchemeRow[] | null | undefined
): Array<number | string> {
  const mapped = mapDepartmentSchemeOptions(schemes)
  if (!mapped.ok) return []
  return mapped.options
    .filter(function (option) {
      return option.selectable
    })
    .map(function (option) {
      return option.value
    })
}

/**
 * 校验参与配置草稿（旧 :311-341）。仅启用（enabled === true）时校验：
 * 目录可用性、方案白名单、考评人非空且不重复、启用后的上下级冲突预览。
 */
export function validateParticipationDraft(
  row: DirectoryRow | null | undefined,
  draft: ParticipationDraft | null | undefined,
  rows: DirectoryRow[] | null | undefined,
  availableSchemeIds: Array<number | string> | null | undefined
): DraftValidation {
  const errors: string[] = []
  if (!row || !draft) return { valid: false, errors: ['请选择要配置的组织'] }
  if (draft.enabled === true) {
    if (!row.selectable) errors.push(row.directoryReason || '组织不可配置')
    if (draft.schemeId === null || draft.schemeId === undefined || draft.schemeId === '') {
      errors.push('请选择部门系数方案')
    } else if ((availableSchemeIds || []).map(keyOf).indexOf(keyOf(draft.schemeId)) === -1) {
      // 白名单只装启用版本 id：根 id、过期版本或不可用方案都在此 fail closed。
      errors.push('所选方案当前不可用，请重新选择')
    }
    const ids = evaluatorIds(draft.evaluators)
    if (!ids.length) errors.push('至少选择一名考评人')
    if (duplicateIds(ids).length) errors.push('考评人不能重复')
    const previewRows = markHierarchyConflicts(rows || [], {
      orgId: row.orgId,
      enabled: true
    })
    const previewRow = previewRows.find(function (item) {
      return keyOf(item.orgId) === keyOf(row.orgId)
    })
    if (previewRow && previewRow.conflictOrgNames.length) {
      errors.push('与 ' + previewRow.conflictOrgNames.join('、') + ' 存在上下级参与冲突')
    }
  }
  return { valid: errors.length === 0, errors: errors }
}

/**
 * 校验未来考评人草稿（旧 :343-351）：仅参与考核的部门可配置；
 * 考评人非空且不重复。
 */
export function validateEvaluatorDraft(
  row: DirectoryRow | null | undefined,
  evaluators: unknown
): DraftValidation {
  const errors: string[] = []
  if (!row || !row.enabled) errors.push('仅参与考核的部门可以配置未来考评人')
  const ids = evaluatorIds(evaluators)
  if (!ids.length) errors.push('至少选择一名考评人')
  if (duplicateIds(ids).length) errors.push('考评人不能重复')
  return { valid: errors.length === 0, errors: errors }
}

/**
 * 构造参与保存请求体（旧 :353-364）。停用时沿用行上已持久化的
 * schemeId/考评人；空串 schemeId 归一为 null；期望版本取持久化行。
 */
export function buildParticipationBody(
  period: PeriodRef,
  row: DirectoryRow,
  draft: ParticipationDraft
): ParticipationBody {
  const disabling = draft.enabled !== true
  const schemeId = disabling ? row.schemeId : draft.schemeId
  const evaluators = disabling ? row.evaluators : draft.evaluators
  return {
    period: { periodType: period.periodType, periodKey: period.periodKey },
    enabled: draft.enabled === true,
    schemeId: schemeId === '' ? null : schemeId,
    evaluators: evaluatorIds(evaluators),
    expectedVersion: getExpectedVersion(row)
  }
}

/** 构造考评人保存请求体（旧 :366-372）。 */
export function buildEvaluatorsBody(
  period: PeriodRef,
  row: DirectoryRow,
  evaluators: unknown
): EvaluatorsBody {
  return {
    period: { periodType: period.periodType, periodKey: period.periodKey },
    evaluatorIds: evaluatorIds(evaluators),
    expectedVersion: getExpectedVersion(row)
  }
}

/** 构造逻辑命令（旧 :374-381）：body 深拷贝，一次逻辑动作一个幂等键。 */
export function createLogicalCommand<T>(
  kind: string,
  orgId: unknown,
  body: T,
  idempotencyKey: string
): LogicalCommand<T> {
  return {
    kind: kind,
    orgId: orgId,
    body: JSON.parse(JSON.stringify(body)) as T,
    idempotencyKey: idempotencyKey
  }
}

/**
 * 把后端稳定校验错误映射到受影响的编辑器字段/选中项（旧 :384-412）。
 * details 中 evaluators[N]/evaluatorIds[N] 形态的字段定位到具体考评人；
 * 分类命中考评人错误但无明细时，回退标记草稿全部考评人。
 */
export function mapDepartmentValidationError(
  error: PreservedResultError | null | undefined,
  draftEvaluators: unknown
): DepartmentFieldErrors {
  const code = error && error.data ? error.data.reasonCode : undefined
  const details = error && error.data && Array.isArray(error.data.details) ? error.data.details : []
  const result: DepartmentFieldErrors = {
    organization: false,
    scheme: false,
    evaluators: false,
    evaluatorIds: []
  }
  if (code === 'PERF_TEMP_ORG_FORBIDDEN' || code === 'PERF_PARENT_CHILD_CONFLICT') {
    result.organization = true
  }
  if (
    code === 'PERF_SCHEME_REQUIRED' ||
    code === 'PERF_SCHEME_NOT_FOUND' ||
    code === 'PERF_PERIOD_CONFLICT'
  ) {
    result.scheme = true
  }
  if (
    code === 'PERF_EVALUATOR_REQUIRED' ||
    code === 'PERF_DUPLICATE_EVALUATOR' ||
    code === 'PERF_EVALUATOR_PERMISSION_INVALID' ||
    code === 'PERF_STAFF_NOT_FOUND'
  ) {
    result.evaluators = true
  }

  const selected = cloneEvaluators(draftEvaluators)
  details.forEach(function (detail) {
    const match =
      detail && detail.field ? String(detail.field).match(/evaluators?(?:Ids)?\[(\d+)\]/) : null
    if (match && selected[Number(match[1])]) {
      result.evaluatorIds.push(selected[Number(match[1])].staffId)
    }
  })
  if (result.evaluators && !result.evaluatorIds.length) {
    result.evaluatorIds = selected.map(function (item) {
      return item.staffId
    })
  }
  return result
}
