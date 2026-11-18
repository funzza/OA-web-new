/**
 * 部门互评关系：矩阵投影、校验、请求体与命令构造（T-0038 移植）。
 *
 * 移植自旧 `src/views/performance/v2/departments/mutualRelationModel.js`
 * （只读参照 76d3468 基准，348 行，行为零改动），并按任务口径补充第 9 个
 * 导出：保存成功后的版本回填口径（出处旧 `departments/Departments.vue`
 * :716-718——解析结果带 relationRoot.version 且为整数则用之，否则
 * currentVersion + 1）。
 *
 * 语义保持：
 * - 关系根（relation root）是整份矩阵的权威：绝不把可见页面、过滤结果或
 *   客户端派生子集作为整体替换提交；
 * - 关系编辑只使用关系根版本，绝不使用部门配置的 configRoot.version。
 */

import type { OaId } from '@/api/performance-v2-settings'
import { isPresentValue } from './valueGuards'

/** 周期引用（{ periodType, periodKey }） */
export interface PeriodRef {
  periodType: string
  periodKey: string
}

/** 互评无效关系条目（后端 PerformanceV2MutualRelationCompleteness.InvalidRelation） */
export interface InvalidMutualRelation {
  evaluatingOrgId?: OaId
  evaluatedOrgId?: OaId
  reasonCode?: string
}

/** 互评关系响应 data（GET /mutual-relations 收敛后的 Result wire） */
export interface MutualRelationEnvelopeData {
  version?: number
  period?: PeriodRef
  participantOrgIds?: OaId[]
  items?: Array<{ evaluatingOrgId?: OaId; evaluatedOrgId?: OaId }>
  completeness?: {
    complete?: boolean
    missingIncomingOrgIds?: OaId[]
    missingOutgoingOrgIds?: OaId[]
    invalidRelations?: InvalidMutualRelation[]
    invalidEvaluatorOrgIds?: OaId[]
  } | null
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
}

/** 解析后的互评关系资源 */
export interface ParsedMutualRelationEnvelope {
  relationRoot: { version: number } | null
  version: number
  participants: Array<{ orgId: OaId; orgName: string }>
  relations: Array<{ sourceOrgId: OaId; targetOrgId: OaId }>
  completeness: {
    complete: boolean
    missingIncoming: OaId[]
    missingOutgoing: OaId[]
    invalidRelations: InvalidMutualRelation[]
    invalidEvaluators: OaId[]
  }
}

/** 互评参与方（页面侧会回填 orgName） */
export interface RelationParticipant {
  orgId: OaId
  orgName?: string | null
}

/** 矩阵投影结果：cell [sourceIndex][targetIndex] = true 表示存在关系 */
export interface RelationMatrixProjection {
  participantIds: string[]
  indexById: Record<string, number>
  matrix: boolean[][]
  relationSet: Record<string, boolean>
}

/** 矩阵校验结果 */
export interface RelationMatrixValidation {
  valid: boolean
  errors: string[]
  warnings: string[]
  missingIncoming: OaId[]
  missingOutgoing: OaId[]
}

/** 互评关系保存请求体（整体替换，契约字段名零改动） */
export interface MutualRelationBody {
  period: { periodType: string; periodKey: string }
  relations: Array<{ evaluatingOrgId: OaId; evaluatedOrgId: OaId }>
  expectedVersion: number
}

/** 互评关系逻辑命令 */
export interface RelationCommand {
  kind: string
  body: MutualRelationBody
  idempotencyKey: string
}

/** 完整性摘要（展示用） */
export interface CompletenessSummary {
  complete: boolean
  totalParticipants: number
  missingIncomingCount: number
  missingOutgoingCount: number
  invalidRelationCount: number
  invalidEvaluatorCount: number
  missingIncoming: OaId[]
  missingOutgoing: OaId[]
  invalidRelations: InvalidMutualRelation[]
  invalidEvaluators: OaId[]
}

/** 后端校验错误到矩阵字段的映射结果 */
export interface RelationFieldErrors {
  matrix: boolean
  participants: boolean
  version: boolean
  general: boolean
}

function keyOf(id: unknown): string {
  return id === null || id === undefined ? '' : String(id)
}

/**
 * 解析互评关系响应（旧 :40-78）。所选周期由显式请求查询固定，缺失回显
 * 属正常，存在回显则必须一致（fail closed）；version 非负整数，否则抛错。
 */
export function parseMutualRelationEnvelope(
  result: unknown,
  expectedPeriod: PeriodRef | null | undefined
): ParsedMutualRelationEnvelope {
  const envelope = result && typeof result === 'object' ? (result as { data?: unknown }) : null
  const data = envelope ? envelope.data : undefined
  const record =
    data && typeof data === 'object' && !Array.isArray(data)
      ? (data as MutualRelationEnvelopeData)
      : null
  const echoedPeriod = record ? record.period : undefined
  const version =
    record &&
    typeof record.version === 'number' &&
    Number.isInteger(record.version) &&
    record.version >= 0
      ? record.version
      : 0
  if (
    !record ||
    typeof record.version !== 'number' ||
    !Number.isInteger(record.version) ||
    record.version < 0 ||
    (echoedPeriod &&
      (!expectedPeriod ||
        echoedPeriod.periodType !== expectedPeriod.periodType ||
        echoedPeriod.periodKey !== expectedPeriod.periodKey))
  ) {
    throw new Error('互评关系响应与所选考核周期不一致')
  }

  return {
    relationRoot: version > 0 ? { version: version } : null,
    version: version,
    participants: Array.isArray(record.participantOrgIds)
      ? record.participantOrgIds
          .filter((orgId): orgId is OaId => isPresentValue(orgId))
          .map(function (orgId) {
            return { orgId: orgId, orgName: '' }
          })
      : [],
    relations: Array.isArray(record.items)
      ? record.items
          .filter(
            (item): item is { evaluatingOrgId: OaId; evaluatedOrgId: OaId } =>
              item != null &&
              isPresentValue(item.evaluatingOrgId) &&
              isPresentValue(item.evaluatedOrgId)
          )
          .map(function (item) {
            return {
              sourceOrgId: item.evaluatingOrgId,
              targetOrgId: item.evaluatedOrgId
            }
          })
      : [],
    completeness: {
      complete: Boolean(record.completeness && record.completeness.complete === true),
      missingIncoming: (record.completeness && record.completeness.missingIncomingOrgIds) || [],
      missingOutgoing: (record.completeness && record.completeness.missingOutgoingOrgIds) || [],
      invalidRelations: (record.completeness && record.completeness.invalidRelations) || [],
      invalidEvaluators: (record.completeness && record.completeness.invalidEvaluatorOrgIds) || []
    }
  }
}

/**
 * 由参与方与关系构建矩阵表示（旧 :90-129）。对角线（自评）恒为 false。
 */
export function buildRelationMatrix(
  participants: RelationParticipant[],
  relations: Array<{ sourceOrgId?: unknown; targetOrgId?: unknown }> | null | undefined
): RelationMatrixProjection {
  const participantIds = participants.map(function (p) {
    return keyOf(p.orgId)
  })
  const indexById: Record<string, number> = {}
  const size = participantIds.length
  const matrix: boolean[][] = []
  const relationSet: Record<string, boolean> = {}
  let i: number
  let j: number
  participantIds.forEach(function (id, index) {
    indexById[id] = index
  })

  // 初始化空矩阵
  for (i = 0; i < size; i++) {
    matrix[i] = []
    for (j = 0; j < size; j++) {
      matrix[i][j] = false
    }
  }

  // 用关系填充
  ;(relations || []).forEach(function (relation) {
    const sourceKey = keyOf(relation.sourceOrgId)
    const targetKey = keyOf(relation.targetOrgId)
    const sourceIndex = indexById[sourceKey]
    const targetIndex = indexById[targetKey]

    if (sourceIndex !== undefined && targetIndex !== undefined && sourceIndex !== targetIndex) {
      matrix[sourceIndex][targetIndex] = true
      relationSet[sourceKey + '->' + targetKey] = true
    }
  })

  return {
    participantIds: participantIds,
    indexById: indexById,
    matrix: matrix,
    relationSet: relationSet
  }
}

/** 从矩阵状态提取关系数组（旧 :138-156）。 */
export function extractRelationsFromMatrix(
  participants: RelationParticipant[],
  matrix: boolean[][] | null | undefined
): Array<{ sourceOrgId: OaId; targetOrgId: OaId }> {
  const relations: Array<{ sourceOrgId: OaId; targetOrgId: OaId }> = []
  const size = participants.length
  // 矩阵缺省时按空矩阵处理（行级空判与旧 :138-156 一致）
  const rows = matrix || []
  let i: number
  let j: number

  for (i = 0; i < size; i++) {
    for (j = 0; j < size; j++) {
      if (i !== j && rows[i] && rows[i][j] === true) {
        relations.push({
          sourceOrgId: participants[i].orgId,
          targetOrgId: participants[j].orgId
        })
      }
    }
  }

  return relations
}

/**
 * 提交前校验关系矩阵（旧 :169-236）：拦截自评、缺入向/出向等明显缺陷，
 * 参与方/考评人/完整性校验仍以后端为权威。
 */
export function validateRelationMatrix(
  participants: RelationParticipant[],
  matrix: boolean[][] | null | undefined
): RelationMatrixValidation {
  const errors: string[] = []
  const warnings: string[] = []
  const size = participants.length
  const missingIncoming: OaId[] = []
  const missingOutgoing: OaId[] = []
  // 矩阵缺省时按空矩阵处理（行级空判与旧 :169-236 一致）
  const rows = matrix || []
  let i: number
  let targetIdx: number
  let sourceIdx: number
  let sourceIdx2: number
  let targetIdx2: number
  let hasIncoming: boolean
  let hasOutgoing: boolean

  if (size === 0) {
    return {
      valid: false,
      errors: ['没有参与部门，无法配置互评关系'],
      warnings: [],
      missingIncoming: [],
      missingOutgoing: []
    }
  }

  // 自评检查（对角线必须为 false）
  for (i = 0; i < size; i++) {
    if (rows[i] && rows[i][i] === true) {
      errors.push('部门不能评价自身：' + (participants[i].orgName || participants[i].orgId))
    }
  }

  // 入向/出向完整性检查
  for (targetIdx = 0; targetIdx < size; targetIdx++) {
    hasIncoming = false
    for (sourceIdx = 0; sourceIdx < size; sourceIdx++) {
      if (sourceIdx !== targetIdx && rows[sourceIdx] && rows[sourceIdx][targetIdx] === true) {
        hasIncoming = true
        break
      }
    }
    if (!hasIncoming) {
      missingIncoming.push(participants[targetIdx].orgName || participants[targetIdx].orgId)
    }
  }

  for (sourceIdx2 = 0; sourceIdx2 < size; sourceIdx2++) {
    hasOutgoing = false
    for (targetIdx2 = 0; targetIdx2 < size; targetIdx2++) {
      if (sourceIdx2 !== targetIdx2 && rows[sourceIdx2] && rows[sourceIdx2][targetIdx2] === true) {
        hasOutgoing = true
        break
      }
    }
    if (!hasOutgoing) {
      missingOutgoing.push(participants[sourceIdx2].orgName || participants[sourceIdx2].orgId)
    }
  }

  if (missingIncoming.length > 0) {
    warnings.push('以下部门没有被任何部门评价（缺少入向关系）：' + missingIncoming.join('、'))
  }
  if (missingOutgoing.length > 0) {
    warnings.push('以下部门没有评价任何其他部门（缺少出向关系）：' + missingOutgoing.join('、'))
  }

  return {
    valid: errors.length === 0,
    errors: errors,
    warnings: warnings,
    missingIncoming: missingIncoming,
    missingOutgoing: missingOutgoing
  }
}

/**
 * 构造 PUT /mutual-relations 请求体（旧 :255-269）。保存提交完整替换关系
 * + 显式周期 + 权威 expectedVersion；首次创建使用契约的关系根 version=0，
 * 之后保存使用最新正数关系根版本。wire 关系项命名是
 * { evaluatingOrgId, evaluatedOrgId }，绝非矩阵内部命名。
 */
export function buildMutualRelationBody(
  period: PeriodRef,
  participants: RelationParticipant[],
  matrix: boolean[][] | null | undefined,
  expectedVersion: unknown
): MutualRelationBody {
  return {
    period: {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    relations: extractRelationsFromMatrix(participants, matrix).map(function (relation) {
      return {
        evaluatingOrgId: relation.sourceOrgId,
        evaluatedOrgId: relation.targetOrgId
      }
    }),
    expectedVersion:
      typeof expectedVersion === 'number' &&
      Number.isInteger(expectedVersion) &&
      expectedVersion >= 0
        ? expectedVersion
        : 0
  }
}

/** 构造互评关系保存的逻辑命令（旧 :278-284）：body 深拷贝。 */
export function createRelationCommand(
  body: MutualRelationBody,
  idempotencyKey: string
): RelationCommand {
  return {
    kind: 'mutual-relations',
    body: JSON.parse(JSON.stringify(body)) as MutualRelationBody,
    idempotencyKey: idempotencyKey
  }
}

/** 由后端权威完整性数据计算展示摘要（旧 :293-312）。 */
export function computeCompletenessSummary(
  completeness: ParsedMutualRelationEnvelope['completeness'] | null | undefined,
  participants: RelationParticipant[]
): CompletenessSummary {
  const total = participants.length
  const missingIncoming = (completeness && completeness.missingIncoming) || []
  const missingOutgoing = (completeness && completeness.missingOutgoing) || []
  const invalidRelations = (completeness && completeness.invalidRelations) || []
  const invalidEvaluators = (completeness && completeness.invalidEvaluators) || []

  return {
    complete: Boolean(completeness && completeness.complete === true),
    totalParticipants: total,
    missingIncomingCount: missingIncoming.length,
    missingOutgoingCount: missingOutgoing.length,
    invalidRelationCount: invalidRelations.length,
    invalidEvaluatorCount: invalidEvaluators.length,
    missingIncoming: missingIncoming,
    missingOutgoing: missingOutgoing,
    invalidRelations: invalidRelations,
    invalidEvaluators: invalidEvaluators
  }
}

/** 把后端稳定校验错误映射到矩阵字段（旧 :320-348）。 */
export function mapRelationValidationError(
  error: { data?: { reasonCode?: string } | null } | null | undefined
): RelationFieldErrors {
  const code = error && error.data ? error.data.reasonCode : undefined
  const result: RelationFieldErrors = {
    matrix: false,
    participants: false,
    version: false,
    general: false
  }

  if (
    code === 'PERF_RELATION_SELF_FORBIDDEN' ||
    code === 'PERF_RELATION_DUPLICATE' ||
    code === 'PERF_RELATION_NON_PARTICIPANT' ||
    code === 'PERF_RELATION_INCOMPLETE'
  ) {
    result.matrix = true
  }
  if (code === 'PERF_PARTICIPANT_NOT_FOUND' || code === 'PERF_PARTICIPANT_INACTIVE') {
    result.participants = true
  }
  if (code === 'PERF_STALE_VERSION' || code === 'PERF_EXPECTED_VERSION_REQUIRED') {
    result.version = true
  }
  if (!result.matrix && !result.participants && !result.version) {
    result.general = true
  }

  return result
}

/**
 * 保存成功后的版本回填口径（旧 `departments/Departments.vue` :716-718）：
 * 解析结果带 relationRoot.version 且为整数则用之，否则 currentVersion + 1。
 * 该口径由旧页面方法原样提纯为纯函数，行为零改动。
 */
export function nextRelationVersionAfterSave(
  parsed: ParsedMutualRelationEnvelope | null | undefined,
  currentVersion: number
): number {
  return parsed && parsed.relationRoot && Number.isInteger(parsed.relationRoot.version)
    ? parsed.relationRoot.version
    : currentVersion + 1
}
