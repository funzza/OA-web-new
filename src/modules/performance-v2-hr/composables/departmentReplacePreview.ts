/**
 * 绩效 V2 部门考评人替换预览视图投影（T-0040）
 *
 * 移植自旧 `departmentReplaceModel.js` 的预览展示函数（只读参照 76d3468
 * 基准，旧 :402-572，行为零改动）。仅做服务端预览事实的展示投影：
 * 影响摘要只从预览事实（affectedCount / affectedOpenItems /
 * frozenTargetSet）推导，绝不数前端表格；技术字段保留在 preview 本体。
 */
import type { DepartmentReplacePreview } from './departmentReplaceModel'

/** 预览主展示视图（旧 buildDepartmentReplacePreviewView :561-572） */
export interface DepartmentReplacePreviewView {
  sourceName: string
  fromName: string
  toName: string
  impactSummary: string | null
  missingImpactCounts: boolean
  affectedLabels: string[]
}

/** 影响摘要缺失时的诚实兜底文案（旧 :402-404） */
export function missingDepartmentImpactSummary(): string {
  return '预览未返回完整的影响部门数或评分关系数量，无法给出业务影响摘要。'
}

/**
 * 渲染业务名（旧 :413-418）：缺失或非字符串诚实为「未知」，
 * 绝不把 id 字符串化充当名称。
 */
export function displayBusinessName(name: unknown): string {
  if (typeof name !== 'string') return '未知'
  const trimmed = name.trim()
  return trimmed ? trimmed : '未知'
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

interface DepartmentOrgIdCarrier {
  evaluatedOrgId?: unknown
  targetOrgId?: unknown
}

interface DepartmentNameCarrier {
  evaluatedOrgName?: unknown
  targetOrgName?: unknown
  orgName?: unknown
  name?: unknown
}

/** items 内正整数唯一键计数（旧 :420-442）；出现过的键缺失时为 null */
function uniquePositiveIntegerCount(
  items: unknown,
  key: keyof DepartmentOrgIdCarrier
): number | null {
  const seen: Record<number, boolean> = {}
  let count = 0
  let found = false
  if (!Array.isArray(items)) return null
  ;(items as unknown[]).forEach((raw) => {
    if (!raw || typeof raw !== 'object') return
    const value = (raw as DepartmentOrgIdCarrier)[key]
    if (!isPositiveInteger(value)) return
    found = true
    if (!seen[value]) {
      seen[value] = true
      count += 1
    }
  })
  return found ? count : null
}

/** 评分关系数（旧 :452-457）：优先服务端 affectedCount，回退 affectedOpenItems 数量 */
export function deriveScoringRelationCount(
  preview: DepartmentReplacePreview | null
): number | null {
  if (!preview) return null
  if (isNonNegativeInteger(preview.affectedCount)) return preview.affectedCount
  if (Array.isArray(preview.affectedOpenItems)) return preview.affectedOpenItems.length
  return null
}

function evaluatedOrgIdsFromFrozenTargetSet(
  frozenTargetSet: unknown
): { evaluatedOrgId?: unknown }[] | null {
  if (!frozenTargetSet) return null
  const record = frozenTargetSet as { evaluatedOrgIds?: unknown }
  if (Array.isArray(record.evaluatedOrgIds)) {
    return (record.evaluatedOrgIds as unknown[]).map((id) => ({ evaluatedOrgId: id }))
  }
  if (Array.isArray(frozenTargetSet)) return frozenTargetSet as { evaluatedOrgId?: unknown }[]
  return null
}

/**
 * 受影响部门数（旧 :478-491）：仅从预览事实推导——affectedOpenItems 内
 * 唯一 evaluatedOrgId → frozenTargetSet.evaluatedOrgIds → 唯一
 * targetOrgId / 具名 frozenTargetSet 列表长度。
 */
export function deriveEvaluatedDepartmentCount(
  preview: DepartmentReplacePreview | null
): number | null {
  if (!preview) return null
  let unique = uniquePositiveIntegerCount(preview.affectedOpenItems, 'evaluatedOrgId')
  if (unique != null) return unique
  const fromSet: { evaluatedOrgId?: unknown; targetOrgId?: unknown }[] | null =
    evaluatedOrgIdsFromFrozenTargetSet(preview.frozenTargetSet)
  unique = uniquePositiveIntegerCount(fromSet, 'evaluatedOrgId')
  if (unique != null) return unique
  unique = uniquePositiveIntegerCount(fromSet, 'targetOrgId')
  if (unique != null) return unique
  if (Array.isArray(fromSet)) return fromSet.length
  return null
}

/** 影响摘要「将影响 N 个部门、M 条评分关系」（旧 :497-502）；任一缺失为 null */
export function formatDepartmentReplaceImpactSummary(
  preview: DepartmentReplacePreview | null
): string | null {
  const departmentCount = deriveEvaluatedDepartmentCount(preview)
  const relationCount = deriveScoringRelationCount(preview)
  if (departmentCount == null || relationCount == null) return null
  return '将影响 ' + departmentCount + ' 个部门、' + relationCount + ' 条评分关系'
}

/** 命中任一名字段才算有名称面（旧 :531-552）；未解析名诚实为「未知」 */
function formatAffectedBusinessLabels(
  items: unknown,
  nameKeys: Array<keyof DepartmentNameCarrier>
): string[] {
  let hasNameField = false
  const labels: string[] = []
  if (!Array.isArray(items) || nameKeys.length === 0) return []
  ;(items as unknown[]).forEach((raw) => {
    let name = ''
    if (!raw || typeof raw !== 'object') return
    nameKeys.forEach((key) => {
      if (name) return
      if (!Object.prototype.hasOwnProperty.call(raw as object, key)) return
      hasNameField = true
      const value = (raw as DepartmentNameCarrier)[key]
      if (typeof value === 'string' && value.trim()) name = value.trim()
    })
    labels.push(name)
  })
  if (!hasNameField) return []
  return labels.map((name) => (name ? name : '未知'))
}

/**
 * 受影响部门标签（旧 :511-529）：affectedOpenItems 的名称字段优先，
 * 回退 frozenTargetSet 列表；仅有 id 无名的行不产标签。
 */
export function formatDepartmentAffectedLabels(preview: DepartmentReplacePreview | null): string[] {
  if (!preview) return []
  const fromItems = formatAffectedBusinessLabels(preview.affectedOpenItems, [
    'evaluatedOrgName',
    'targetOrgName',
    'orgName',
    'name'
  ])
  if (fromItems.length) return fromItems
  const set = preview.frozenTargetSet
  return formatAffectedBusinessLabels(Array.isArray(set) ? set : null, [
    'targetOrgName',
    'evaluatedOrgName',
    'orgName',
    'name'
  ])
}

/** 预览主视图装配（旧 :561-572）：业务名 + 影响摘要 + 受影响部门标签 */
export function buildDepartmentReplacePreviewView(
  preview: DepartmentReplacePreview | null,
  identities: { sourceName?: unknown; fromName?: unknown; toName?: unknown }
): DepartmentReplacePreviewView {
  const summary = formatDepartmentReplaceImpactSummary(preview)
  return {
    sourceName: displayBusinessName(identities.sourceName),
    fromName: displayBusinessName(identities.fromName),
    toName: displayBusinessName(identities.toName),
    impactSummary: summary,
    missingImpactCounts: summary == null,
    affectedLabels: formatDepartmentAffectedLabels(preview)
  }
}
