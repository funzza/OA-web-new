/**
 * 绩效 V2 部门考评人替换信封解析（T-0040）
 *
 * 移植自旧 `departmentReplaceModel.js` 的解析函数与内部校验器（只读参照
 * 76d3468 基准，旧 :30-231，行为零改动）。命令构造/谓词在同目录
 * departmentReplaceModel.ts（400 行门禁拆分）。
 */
import type {
  DepartmentAssignmentTargetsData,
  DepartmentAssignmentTargetItem
} from '@/api/performance-v2-hr/department-replace'

/** 候选行（B 类冻结面，服务端多余字段丢弃，旧 :126-143） */
export type DepartmentReplaceTarget = DepartmentAssignmentTargetItem

/** 候选列表解析结果（分页字段严格校验，fail-closed，LI-142 #8 统一口径） */
export interface DepartmentTargetsParsed {
  items: DepartmentReplaceTarget[]
  total: number
  page: number
  pageSize: number
  hasNext: boolean
}

/** 预览 sourceVersions（executable 时前两项必填，batchVersion 仅透传展示） */
export interface DepartmentPreviewSourceVersions {
  deptPeriodVersion: number | null
  assignmentVersion: number | null
  batchVersion: number | null
  currentItemVersions: unknown[] | null
}

/** 预览授权（服务端投影 {ref, actorUserId, expiresAt...}；防御兼容字符串形） */
export interface DepartmentPreviewAuthority {
  ref?: unknown
  expiresAt?: unknown
  action?: unknown
  enterpriseId?: unknown
  actorUserId?: number | string | null
  actorStaffId?: unknown
  period?: unknown
  requestHash?: unknown
  versions?: unknown
  affectedSetHash?: unknown
}

/** 预览信封解析结果（旧 parsePreviewEnvelope :210-230） */
export interface DepartmentReplacePreview {
  executable: boolean
  reasonCode: string | null
  frozenTargetSet: unknown
  affectedCount: number | null
  affectedSetHash: string | null
  affectedOpenItems: unknown[] | null
  sourceVersions: DepartmentPreviewSourceVersions | null
  deptCompletionStateBefore: unknown
  /** 预览授权（服务端投影 {ref, expiresAt...} 浅拷贝；防御兼容字符串形） */
  previewAuthority: DepartmentPreviewAuthority | string | null
  safePostStateSummary: unknown
}

interface DepartmentTargetItemWire {
  evaluatingOrgId?: unknown
  evaluatingOrgName?: unknown
  evaluatorId?: unknown
  evaluatorName?: unknown
  assignmentVersion?: unknown
  batchId?: unknown
  batchState?: unknown
  batchVersion?: unknown
  deptPeriod?: { id?: unknown; version?: unknown } | null
  stageState?: unknown
  memberCount?: unknown
}

interface DepartmentTargetsPageWire {
  items?: unknown
  total?: unknown
  page?: unknown
  pageSize?: unknown
  hasNext?: unknown
}

interface DepartmentPreviewSourceVersionsWire {
  deptPeriodVersion?: unknown
  assignmentVersion?: unknown
  batchVersion?: unknown
  currentItemVersions?: unknown
}

interface DepartmentPreviewDataWire {
  executable?: unknown
  reasonCode?: unknown
  frozenTargetSet?: unknown
  affectedCount?: unknown
  affectedSetHash?: unknown
  affectedOpenItems?: unknown
  sourceVersions?: unknown
  deptCompletionStateBefore?: unknown
  previewAuthority?: unknown
  safePostStateSummary?: unknown
}

/** 模型层客户端拒绝（旧 codedError：字符串 code，messageOf 兜底展示） */
export class DepartmentReplaceModelError extends Error {
  public readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = 'DepartmentReplaceModelError'
    this.code = code
  }
}

/** 信封解析失败（旧 invalidResponse：PERF_INTERNAL_ERROR 族） */
export class DepartmentReplaceResponseError extends Error {
  public readonly code = 'PERF_INTERNAL_ERROR'
  constructor(message: string) {
    super(message)
    this.name = 'DepartmentReplaceResponseError'
  }
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

export function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function trimNonblank(value: unknown): string {
  if (value == null) return ''
  return String(value).trim()
}

/**
 * 解析 GET /departments/assignment-targets 信封（旧 :76-153）。
 * 服务端投影保持原样：无客户端兜底名称/状态；多余服务端字段
 * （frozenTargetSet、hash 等）丢弃；total/page/pageSize/hasNext 与 api 侧
 * assertDepartmentTargetsPage 同口径严格校验（LI-142 #8，T-0043 统一；
 * 实际页面走 getAll 跨页聚合路径）。
 */
export function parseDepartmentTargetsEnvelope(envelope: unknown): DepartmentTargetsParsed {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw new DepartmentReplaceResponseError('部门替换候选响应无效，请稍后重试')
  }
  const candidate = envelope as { data?: unknown; items?: unknown }
  const data = 'data' in candidate ? candidate.data : 'items' in candidate ? candidate : undefined
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new DepartmentReplaceResponseError('部门替换候选响应无效，请稍后重试')
  }
  if (!Array.isArray((data as DepartmentAssignmentTargetsData).items)) {
    throw new DepartmentReplaceResponseError('部门替换候选列表无效，请稍后重试')
  }
  const items: DepartmentReplaceTarget[] = (
    (data as DepartmentAssignmentTargetsData).items as unknown[]
  ).map((raw) => {
    const item = raw as DepartmentTargetItemWire | null
    if (!item || typeof item !== 'object') {
      throw new DepartmentReplaceResponseError('部门替换候选缺少批次信息')
    }
    if (!isPositiveInteger(item.evaluatingOrgId)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的评价部门标识')
    }
    if (!isNonblankString(item.evaluatingOrgName)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的评价部门名称')
    }
    if (!isPositiveInteger(item.evaluatorId)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的考评人标识')
    }
    if (!isNonblankString(item.evaluatorName)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的考评人名称')
    }
    if (!isNonNegativeInteger(item.assignmentVersion)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的分配版本')
    }
    if (!isPositiveInteger(item.batchId)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的批次标识')
    }
    if (!isNonblankString(item.batchState)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的批次状态')
    }
    if (!isPositiveInteger(item.batchVersion)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的批次版本')
    }
    const deptPeriod = item.deptPeriod as { id?: unknown; version?: unknown } | null
    if (!deptPeriod || !isPositiveInteger(deptPeriod.id)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的部门周期标识')
    }
    if (!isNonNegativeInteger(deptPeriod.version)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的部门周期版本')
    }
    if (!isNonblankString(item.stageState)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的阶段状态')
    }
    if (!isNonNegativeInteger(item.memberCount)) {
      throw new DepartmentReplaceResponseError('部门替换候选缺少有效的成员数量')
    }
    return {
      evaluatingOrgId: item.evaluatingOrgId,
      evaluatingOrgName: item.evaluatingOrgName,
      evaluatorId: item.evaluatorId,
      evaluatorName: item.evaluatorName,
      assignmentVersion: item.assignmentVersion,
      batchId: item.batchId,
      batchState: item.batchState,
      batchVersion: item.batchVersion,
      deptPeriod: { id: deptPeriod.id, version: deptPeriod.version },
      stageState: item.stageState,
      memberCount: item.memberCount
    }
  })
  const rawPage = data as DepartmentTargetsPageWire
  if (!isNonNegativeInteger(rawPage.total)) {
    throw new DepartmentReplaceResponseError('部门替换候选分页总数无效，请稍后重试')
  }
  if (!isPositiveInteger(rawPage.page)) {
    throw new DepartmentReplaceResponseError('部门替换候选分页页码无效，请稍后重试')
  }
  if (!isNonNegativeInteger(rawPage.pageSize)) {
    throw new DepartmentReplaceResponseError('部门替换候选分页大小无效，请稍后重试')
  }
  if (typeof rawPage.hasNext !== 'boolean') {
    throw new DepartmentReplaceResponseError('部门替换候选分页标记无效，请稍后重试')
  }
  if (rawPage.hasNext && items.length === 0) {
    throw new DepartmentReplaceResponseError('部门替换候选分页不再推进，请稍后重试')
  }
  return {
    items,
    total: rawPage.total,
    page: rawPage.page,
    pageSize: rawPage.pageSize,
    hasNext: rawPage.hasNext
  }
}

/** 读取预览授权 ref（字符串或 {ref} 二形，旧 :155-164） */
export function extractPreviewAuthorityRef(
  preview: DepartmentReplacePreview | null
): string | null {
  const auth: unknown = preview ? preview.previewAuthority : null
  if (!preview || !auth) return null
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

/**
 * 解析 POST /departments/{orgId}/evaluators/replace/preview 信封（旧 :178-231）。
 * executable:true 时 sourceVersions.deptPeriodVersion/assignmentVersion 与
 * previewAuthority.ref 三者强校验。
 */
export function parsePreviewEnvelope(envelope: unknown): DepartmentReplacePreview {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw new DepartmentReplaceResponseError('替换预览响应无效，请稍后重试')
  }
  const candidate = envelope as { data?: unknown; executable?: unknown }
  const data =
    'data' in candidate ? candidate.data : 'executable' in candidate ? candidate : undefined
  const source = data && (data as { sourceVersions?: unknown }).sourceVersions
  let sourceVersions: DepartmentPreviewSourceVersions | null = null
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new DepartmentReplaceResponseError('替换预览响应无效，请稍后重试')
  }
  const record = data as DepartmentPreviewDataWire
  if (record.executable !== true && record.executable !== false) {
    throw new DepartmentReplaceResponseError('替换预览响应缺少 executable 标志')
  }
  if (record.executable === true) {
    if (!source || typeof source !== 'object') {
      throw new DepartmentReplaceResponseError('替换预览缺少有效的 sourceVersions')
    }
    const svCheck = source as DepartmentPreviewSourceVersionsWire
    if (!isNonNegativeInteger(svCheck.deptPeriodVersion)) {
      throw new DepartmentReplaceResponseError('替换预览缺少有效的 deptPeriodVersion')
    }
    if (!isNonNegativeInteger(svCheck.assignmentVersion)) {
      throw new DepartmentReplaceResponseError('替换预览缺少有效的 assignmentVersion')
    }
    const auth = record.previewAuthority as { ref?: unknown } | null
    if (!auth || typeof auth !== 'object' || !isNonblankString(auth.ref)) {
      throw new DepartmentReplaceResponseError('替换预览缺少有效的预览授权')
    }
  }
  if (source && typeof source === 'object') {
    const sv = source as DepartmentPreviewSourceVersionsWire
    sourceVersions = {
      deptPeriodVersion: isNonNegativeInteger(sv.deptPeriodVersion) ? sv.deptPeriodVersion : null,
      assignmentVersion: isNonNegativeInteger(sv.assignmentVersion) ? sv.assignmentVersion : null,
      batchVersion: isNonNegativeInteger(sv.batchVersion) ? sv.batchVersion : null,
      currentItemVersions: Array.isArray(sv.currentItemVersions)
        ? (sv.currentItemVersions as unknown[]).slice()
        : null
    }
  }
  return {
    executable: record.executable === true,
    reasonCode:
      typeof record.reasonCode === 'string' && record.reasonCode !== '' ? record.reasonCode : null,
    frozenTargetSet:
      record.frozenTargetSet != null && record.frozenTargetSet !== ''
        ? record.frozenTargetSet
        : null,
    affectedCount: isNonNegativeInteger(record.affectedCount) ? record.affectedCount : null,
    affectedSetHash:
      typeof record.affectedSetHash === 'string' && record.affectedSetHash !== ''
        ? record.affectedSetHash
        : null,
    affectedOpenItems: Array.isArray(record.affectedOpenItems)
      ? (record.affectedOpenItems as unknown[]).slice()
      : null,
    sourceVersions,
    deptCompletionStateBefore:
      record.deptCompletionStateBefore != null && record.deptCompletionStateBefore !== ''
        ? record.deptCompletionStateBefore
        : null,
    previewAuthority:
      record.previewAuthority && typeof record.previewAuthority === 'object'
        ? { ...(record.previewAuthority as DepartmentPreviewAuthority) }
        : typeof record.previewAuthority === 'string' && record.previewAuthority !== ''
          ? record.previewAuthority
          : null,
    safePostStateSummary:
      record.safePostStateSummary && typeof record.safePostStateSummary === 'object'
        ? record.safePostStateSummary
        : null
  }
}
