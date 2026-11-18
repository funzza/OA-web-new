/**
 * 员工考评人替换预览展示纯函数（T-0040 移植）
 * 对照旧前端：src/views/performance/v2/employeeReplace/employeeReplaceModel.js
 * 的展示类函数（:326-489，行为零改动；状态机函数在 employeeReplaceModel.ts）。
 *
 * 汇总口径（旧 :326-446）：
 * - 影响摘要「将影响 N 名员工、M 条评分关系」只用服务端 affectedCount 与
 *   affectedOpenItems 推导，绝不以可见表格行数凑数；任一口径缺失 → null，
 *   页面展示 missingEmployeeImpactSummary 的诚实提示。
 * - 受影响员工标签仅当预览真正带名字段（staffName/name/employeeName）时渲染；
 *   缺名行显示 未知，绝不用 id 充当姓名。
 */

import type { EmployeeEvaluatorSnapshot, ReplacePreview } from './employeeReplaceModel'

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

export function isPeriodIdentity(
  value: unknown
): value is { periodType: string; periodKey: string } {
  return Boolean(
    value &&
    typeof (value as { periodType?: unknown }).periodType === 'string' &&
    (value as { periodType: string }).periodType &&
    typeof (value as { periodKey?: unknown }).periodKey === 'string' &&
    (value as { periodKey: string }).periodKey
  )
}

export function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function trimNonblank(value: unknown): string {
  if (value == null) return ''
  return String(value).trim()
}

/** 读取预览授权 ref（字符串或 {ref} 两种投影，旧 :123-132） */
export function extractPreviewAuthorityRef(preview: unknown): string | null {
  const record = preview as { previewAuthority?: unknown } | null
  if (!record) return null
  const auth = record.previewAuthority
  if (typeof auth === 'string' && auth.trim()) return auth.trim()
  if (
    auth &&
    typeof auth === 'object' &&
    typeof (auth as { ref?: unknown }).ref === 'string' &&
    (auth as { ref: string }).ref.trim()
  ) {
    return (auth as { ref: string }).ref.trim()
  }
  return null
}

/** reason 非空判定（trim 后非空，旧 :182-184） */
export function isReplaceReasonPresent(reason: unknown): boolean {
  return trimNonblank(reason).length > 0
}

/** 预览受影响待办条目线结构 */
export interface EmployeeAffectedOpenItem {
  staffId?: number
  staffName?: string
  name?: string
  employeeName?: string
  scoreCopyId?: number
  assignmentNo?: number
  status?: string
}

/** 快照考评人行线结构 */
export interface SnapshotEvaluatorRowWire {
  evaluatorId?: unknown
  evaluatorName?: unknown
  assignmentNo?: unknown
  weight?: unknown
  scoreCopyId?: unknown
  status?: unknown
  operable?: unknown
}

/** 预览版本线结构 */
export interface EmployeePreviewSourceVersionsWire {
  formVersion?: unknown
  assignmentVersion?: unknown
}

/** 预览响应 data 线结构 */
export interface EmployeePreviewDataWire {
  executable?: unknown
  reasonCode?: unknown
  scope?: unknown
  sourceVersions?: unknown
  inheritWeight?: unknown
  affectedCount?: unknown
  affectedSetHash?: unknown
  affectedOpenItems?: unknown
  previewAuthority?: unknown
  safePostStateSummary?: unknown
}

/** 影响口径缺失时的诚实提示（旧 :326-328） */
export function missingEmployeeImpactSummary(): string {
  return '预览未返回完整的影响人数或评分关系数量，无法给出业务影响摘要。'
}

/**
 * 业务姓名渲染（旧 :337-342）：非字符串或空白 → 未知，绝不用 id 充当姓名。
 */
export function displayBusinessName(name: unknown): string {
  if (typeof name !== 'string') return '未知'
  const trimmed = name.trim()
  return trimmed ? trimmed : '未知'
}

/** 数组内某 key 的去重正整数计数；无有效项返回 null（旧 :344-370） */
function uniquePositiveIntegerCount(
  items: unknown,
  key: keyof EmployeeAffectedOpenItem
): number | null {
  if (!Array.isArray(items)) return null
  const seen: Record<number, boolean> = {}
  let count = 0
  let found = false
  items.forEach(function (item) {
    if (!item || typeof item !== 'object') return
    const raw = (item as EmployeeAffectedOpenItem)[key]
    if (typeof raw !== 'number') return
    if (!Number.isInteger(raw) || raw <= 0) return
    found = true
    if (!seen[raw]) {
      seen[raw] = true
      count += 1
    }
  })
  return found ? count : null
}

/** 评分关系数：优先服务端 affectedCount，回退 affectedOpenItems.length（旧 :380-385） */
export function deriveScoringRelationCount(preview: unknown): number | null {
  const record = preview as { affectedCount?: unknown; affectedOpenItems?: unknown } | null
  if (!record) return null
  if (isNonNegativeInteger(record.affectedCount)) return record.affectedCount
  if (Array.isArray(record.affectedOpenItems)) return record.affectedOpenItems.length
  return null
}

/** 受影响员工数：affectedOpenItems 去重 staffId，回退 affectedCount（旧 :395-402） */
export function deriveEmployeeCount(preview: unknown): number | null {
  const record = preview as { affectedOpenItems?: unknown; affectedCount?: unknown } | null
  if (!record) return null
  const unique = uniquePositiveIntegerCount(record.affectedOpenItems, 'staffId')
  if (unique != null) return unique
  if (isNonNegativeInteger(record.affectedCount)) return record.affectedCount
  return null
}

/** 影响摘要文案；任一口径缺失返回 null（旧 :409-414） */
export function formatEmployeeReplaceImpactSummary(preview: unknown): string | null {
  const employeeCount = deriveEmployeeCount(preview)
  const relationCount = deriveScoringRelationCount(preview)
  if (employeeCount == null || relationCount == null) return null
  return '将影响 ' + employeeCount + ' 名员工、' + relationCount + ' 条评分关系'
}

/**
 * 受影响行标签（旧 :425-446）：预览真正带名字段才产出标签；缺名行为 未知，
 * 仅 id 的行不产出任何标签（绝不用 id 充当姓名）。
 */
export function formatAffectedBusinessLabels(
  items: unknown,
  nameKeys: Array<keyof EmployeeAffectedOpenItem>
): string[] {
  let hasNameField = false
  const labels: string[] = []
  if (!Array.isArray(items) || !Array.isArray(nameKeys) || nameKeys.length === 0) return []
  ;(items as EmployeeAffectedOpenItem[]).forEach(function (item) {
    let name = ''
    if (!item || typeof item !== 'object') return
    nameKeys.forEach(function (key) {
      if (name) return
      if (!Object.prototype.hasOwnProperty.call(item, key)) return
      hasNameField = true
      const value = item[key]
      if (typeof value === 'string' && value.trim()) {
        name = value.trim()
      }
    })
    labels.push(name)
  })
  if (!hasNameField) return []
  return labels.map(function (name) {
    return name ? name : '未知'
  })
}

/** 快照中被选考评人的展示名（旧 :455-465） */
export function evaluatorNameFromSnapshot(snapshot: unknown, evaluatorId: unknown): string {
  let name = ''
  const record = snapshot as EmployeeEvaluatorSnapshot | null
  if (!record || !Array.isArray(record.evaluators)) return displayBusinessName('')
  record.evaluators.forEach(function (row) {
    if (!row || row.evaluatorId !== evaluatorId) return
    if (typeof row.evaluatorName === 'string' && !name) {
      name = row.evaluatorName
    }
  })
  return displayBusinessName(name)
}

/** 预览展示身份摘要（旧 :474-489） */
export interface EmployeeReplacePreviewView {
  sourceName: string
  fromName: string
  toName: string
  impactSummary: string | null
  missingImpactCounts: boolean
  inheritWeight: number | null
  affectedLabels: string[]
}

/**
 * 预览主展示视图（旧 :474-489）：技术 token 留在 preview 本体。
 */
export function buildEmployeeReplacePreviewView(
  preview: unknown,
  identities: { sourceName?: unknown; fromName?: unknown; toName?: unknown }
): EmployeeReplacePreviewView {
  const names = identities || {}
  const record = preview as ReplacePreview | null
  const summary = formatEmployeeReplaceImpactSummary(record)
  return {
    sourceName: displayBusinessName(names.sourceName),
    fromName: displayBusinessName(names.fromName),
    toName: displayBusinessName(names.toName),
    impactSummary: summary,
    missingImpactCounts: summary == null,
    inheritWeight: record && record.inheritWeight != null ? record.inheritWeight : null,
    affectedLabels: formatAffectedBusinessLabels(record && record.affectedOpenItems, [
      'staffName',
      'name',
      'employeeName'
    ])
  }
}
