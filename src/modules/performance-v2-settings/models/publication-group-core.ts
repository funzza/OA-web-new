/**
 * 发布组配置：表单校验、创建/更新载荷、候选分页与选择、展示函数与列表
 * 诊断（T-0038 移植）。
 *
 * 移植自旧 `src/views/performance/v2/publicationGroups/publicationGroupModel.js`
 * 前半部（只读参照 76d3468 基准 :1-377，行为零改动）。契约语义保持：
 * - effectiveFromPeriod 是唯一权威周期口径，不派生"下一周期"值；
 * - 创建提交完整未来配置 + 新幂等键、不带 expectedVersion；更新提交同样
 *   完整配置 + 所选列表行的权威 version（绝不臆造或借用）；
 * - 成员只来自该周期的成员候选，发布人只来自发布人候选；权限被回收的
 *   已配置发布人保持可见并标记，绝不静默丢弃或重新授权；
 * - 后端保存时校验是权威，客户端校验只是即时反馈。
 */

/** 周期引用（{ periodType, periodKey }） */
export interface PeriodRef {
  periodType: string
  periodKey: string
}

/** 组状态展示视图 */
export interface GroupStatusView {
  label: string
  type: string
}

/** 发布组编辑器表单 */
export interface GroupForm {
  name?: unknown
  enabled?: unknown
  publisherIds?: unknown
  staffIds?: unknown
}

/** 组表单校验错误项（code 与后端错误码同词汇表） */
export interface GroupFormError {
  code: string
  message: string
}

/** 组表单校验结果 */
export interface GroupFormValidation {
  valid: boolean
  errors: GroupFormError[]
}

/** 创建载荷（POST /publication-groups，刻意不带 expectedVersion） */
export interface CreateGroupPayload {
  effectiveFromPeriod: { periodType: string; periodKey: string }
  name: string
  publisherIds: unknown[]
  staffIds: unknown[]
  enabled: boolean
}

/** 候选行（成员/发布人候选投影，携带服务端事实） */
export interface CandidateRow {
  staffId: unknown
  name?: unknown
  staffName?: unknown
  orgId?: unknown
  orgName?: unknown
  publicationPermissionValid?: unknown
  groups?: Array<{ groupId: unknown; name?: unknown }> | null
}

/** 候选分页信封（page/pageSize/total/hasNext 按返回值原样承接） */
export interface CandidatePage<T = CandidateRow> {
  items: T[]
  page: number
  pageSize: number
  total: number
  hasNext: boolean
}

/** staffId 键控的候选选择 map */
export type CandidateSelection<T = CandidateRow> = Record<string, T>

/** 重复入组诊断条目 */
export interface DuplicateMembershipEntry {
  staffId: unknown
  name?: unknown
  groups?: Array<{ groupId: unknown; name?: unknown }> | null
}

/** 展开后的重复入组行（模板迭代用，保证行内有合法组身份） */
export interface ExpandedDuplicateMembershipRow {
  staffId: unknown
  name?: unknown
  group: { groupId: unknown; name?: unknown }
  row: unknown
}

/** 列表诊断视图（保留旧 count/ID 诊断 + 可展示明细） */
export interface ListChecksView {
  unassignedStaffCount: number
  duplicateMemberStaffIds: unknown[]
  unassignedStaff: unknown[]
  duplicateMemberships: DuplicateMembershipEntry[]
}

/**
 * 解析组状态用于展示（旧 :27-38）。后端状态值为 ENABLED / DISABLED /
 * FROZEN；enabled 是持久化标志。FROZEN 版本是快照，保持其标签。
 */
export function parseGroupStatus(
  status: string | null | undefined,
  enabled?: unknown
): GroupStatusView {
  switch (status) {
    case 'ENABLED':
      return { label: '启用', type: 'success' }
    case 'FROZEN':
      return { label: '已冻结', type: 'info' }
    case 'DISABLED':
      return { label: '停用', type: 'info' }
    default:
      return {
        label: enabled === true ? '启用' : '停用',
        type: enabled === true ? 'success' : 'info'
      }
  }
}

/** String(id) 键的重复检测（旧 :77-85）。 */
function hasDuplicateIds(ids: unknown[]): boolean {
  const seen: Record<string, boolean> = {}
  return ids.some(function (id) {
    const key = String(id)
    if (seen[key]) return true
    seen[key] = true
    return false
  })
}

/**
 * 校验完整组编辑器表单（旧 :53-75）。即时客户端反馈，后端保存时校验是
 * 权威。规则：组名必填且 ≤100 字符；发布人 ≥1 且不重复；成员 ≥1 且不重复。
 * 注意：旧实现"发布人重复"复用了 PERF_PUBLISHER_PERMISSION_INVALID 错误
 * 码（语义不符，疑似旧问题，按口径原样保留并已登记候选问题）。
 */
export function validateGroupForm(form: GroupForm): GroupFormValidation {
  const errors: GroupFormError[] = []

  if (!form.name || String(form.name).trim() === '') {
    errors.push({ code: 'PERF_GROUP_NAME_REQUIRED', message: '请填写发布组名称' })
  } else if (String(form.name).trim().length > 100) {
    errors.push({ code: 'PERF_GROUP_NAME_TOO_LONG', message: '发布组名称不能超过100个字符' })
  }

  const publisherIds = Array.isArray(form.publisherIds) ? form.publisherIds : null
  if (!publisherIds || publisherIds.length === 0) {
    errors.push({ code: 'PERF_PUBLISHER_REQUIRED', message: '至少选择一名发布人' })
  } else if (hasDuplicateIds(publisherIds)) {
    errors.push({ code: 'PERF_PUBLISHER_PERMISSION_INVALID', message: '发布人不能重复' })
  }

  const staffIds = Array.isArray(form.staffIds) ? form.staffIds : null
  if (!staffIds || staffIds.length === 0) {
    errors.push({ code: 'PERF_GROUP_MEMBER_REQUIRED', message: '发布组至少需要一名员工成员' })
  } else if (hasDuplicateIds(staffIds)) {
    errors.push({ code: 'PERF_STAFF_GROUP_DUPLICATE', message: '同一员工不能重复加入发布组' })
  }

  return { valid: errors.length === 0, errors: errors }
}

/**
 * 构造创建载荷（旧 :95-110）。刻意不带 expectedVersion：创建没有可比版本。
 */
export function buildCreatePayload(form: GroupForm, period: PeriodRef): CreateGroupPayload {
  return {
    effectiveFromPeriod: {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    name: String(form.name || '').trim(),
    publisherIds: (Array.isArray(form.publisherIds) ? form.publisherIds : []).map(function (id) {
      return id
    }),
    staffIds: (Array.isArray(form.staffIds) ? form.staffIds : []).map(function (id) {
      return id
    }),
    enabled: form.enabled === true
  }
}

/**
 * 构造更新载荷（旧 :122-126）。expectedVersion 必须是 GET /publication-groups
 * 所选列表行的权威 version，绝不臆造或借用。
 */
export function buildUpdatePayload(
  form: GroupForm,
  period: PeriodRef,
  expectedVersion: number
): CreateGroupPayload & { expectedVersion: number } {
  const payload = buildCreatePayload(form, period) as CreateGroupPayload & {
    expectedVersion: number
  }
  payload.expectedVersion = expectedVersion
  return payload
}

/**
 * 解析一页候选信封（旧 :135-147）。page/pageSize/total/hasNext 按返回值
 * 原样承接，绝不在本地派生总数或排除身份。
 */
export function parseCandidatePage<T extends CandidateRow = CandidateRow>(
  envelope: unknown
): CandidatePage<T> {
  const data = (
    envelope as
      | {
          data?: {
            items?: unknown
            page?: unknown
            pageSize?: unknown
            total?: unknown
            hasNext?: unknown
          }
        }
      | null
      | undefined
  )?.data
  if (!data || !Array.isArray(data.items)) {
    return { items: [], page: 1, pageSize: 20, total: 0, hasNext: false }
  }
  return {
    items: (data.items as T[]).slice(),
    page: (data.page as number) || 1,
    pageSize: (data.pageSize as number) || 20,
    total: (data.total as number) || 0,
    hasNext: data.hasNext === true
  }
}

/** 切换一个候选的选中态（旧 :156-165）：返回新 map，绝不改旧 map。 */
export function toggleCandidateSelection<T extends CandidateRow>(
  selection: CandidateSelection<T>,
  item: T
): CandidateSelection<T> {
  const next: CandidateSelection<T> = Object.assign({}, selection)
  const key = String(item.staffId)
  if (next[key]) {
    delete next[key]
  } else {
    next[key] = item
  }
  return next
}

/** 某一 staffId 是否已选中（旧 :173-175）。 */
export function isCandidateSelected(
  selection: CandidateSelection | null | undefined,
  staffId: unknown
): boolean {
  return Boolean(selection && selection[String(staffId)])
}

/**
 * 把刚加载的候选页合并进累计列表（旧 :184-202），不丢失累计列表中已存在
 * 的已选身份；按 staffId 去重，保持服务端顺序。
 */
export function mergeCandidatePage<T extends CandidateRow>(
  currentItems: T[] | null | undefined,
  pageItems: T[] | null | undefined
): T[] {
  const seen: Record<string, boolean> = {}
  const merged: T[] = []
  ;(currentItems || []).forEach(function (row) {
    const key = String(row.staffId)
    if (!seen[key]) {
      seen[key] = true
      merged.push(row)
    }
  })
  ;(pageItems || []).forEach(function (row) {
    const key = String(row.staffId)
    if (!seen[key]) {
      seen[key] = true
      merged.push(row)
    }
  })
  return merged
}

/**
 * 选择区展示行（旧 :215-230）：全部累计候选行 + 不在累计行中的选中行
 * （如授权或配置已变化的成员/发布人）。已选但缺席的行保留服务端事实。
 */
export function candidateRowsForDisplay<T extends CandidateRow>(
  accumulatedItems: T[] | null | undefined,
  selection: CandidateSelection<T> | null | undefined
): T[] {
  const seen: Record<string, boolean> = {}
  const rows: T[] = []
  ;(accumulatedItems || []).forEach(function (row) {
    const key = String(row.staffId)
    seen[key] = true
    rows.push(row)
  })
  Object.keys(selection || {}).forEach(function (key) {
    if (!seen[key]) {
      seen[key] = true
      rows.push((selection as CandidateSelection<T>)[key])
    }
  })
  return rows
}

/**
 * 按用户搜索关键字过滤候选展示行（旧 :242-251）：对显示名与 staffId 做
 * 不区分大小写的子串匹配（staffId 只是辅助匹配，绝不替代姓名）。
 */
export function filterCandidateRowsByKeyword<T extends CandidateRow>(
  rows: T[] | null | undefined,
  keyword: unknown
): T[] {
  const kw = String(keyword || '')
    .trim()
    .toLowerCase()
  if (!kw) return rows || []
  return (rows || []).filter(function (row) {
    if (!row) return false
    if (row.name && String(row.name).toLowerCase().indexOf(kw) !== -1) return true
    if (row.staffId != null && String(row.staffId).toLowerCase().indexOf(kw) !== -1) return true
    return false
  })
}

/**
 * 列出发布授权当前无效（publicationPermissionValid === false）的已配置
 * 发布人（旧 :260-265）：服务端事实保留并标记，绝不静默丢弃或重新授权。
 */
export function findInvalidConfiguredPublishers<T extends CandidateRow>(
  publishers: T[] | null | undefined
): T[] {
  if (!Array.isArray(publishers)) return []
  return publishers.filter(function (publisher) {
    return publisher && publisher.publicationPermissionValid === false
  })
}

/**
 * 格式化权威 effectiveFromPeriod（旧 :274-279）。这是组配置唯一的周期
 * 口径，不派生单独的"下一周期"值。
 */
export function formatPeriodLabel(period: Partial<PeriodRef> | null | undefined): string {
  if (!period || !period.periodType || !period.periodKey) return '-'
  const typeLabel =
    period.periodType === 'MONTHLY'
      ? '月度'
      : period.periodType === 'QUARTERLY'
        ? '季度'
        : String(period.periodType)
  return typeLabel + ' ' + period.periodKey
}

/** 格式化员工的权威组身份（旧 :286-293）。 */
export function formatGroupIdentities(
  groups: Array<{ groupId: unknown; name?: unknown }> | null | undefined
): string {
  if (!Array.isArray(groups) || groups.length === 0) return '-'
  return (
    groups
      .map(function (group) {
        return group.name
      })
      .filter(function (name) {
        return name
      })
      .join('、') || '-'
  )
}

/**
 * 发布组投影中人员的权威显示名（旧 :303-308）：绝不回退 '#staffId' 或
 * 工号充当姓名；权威姓名缺席的人员如实标注为 未知。
 */
export function displayPersonName(person: { name?: unknown } | null | undefined): string {
  let name = person && person.name
  if (name === undefined || name === null) return '未知'
  name = String(name).trim()
  return (name as string) || '未知'
}

/**
 * 组行详情区的权威成员名列表（旧 :318-323）：仅用权威姓名渲染，列表
 * payload 的 members 数组是唯一来源，不发逐行请求。
 */
export function formatGroupMemberNames(
  members: Array<{ staffId: unknown; name?: unknown }> | null | undefined
): string {
  if (!Array.isArray(members) || members.length === 0) return '-'
  return members
    .map(function (member) {
      return displayPersonName(member)
    })
    .join('、')
}

export interface ListChecksInput {
  unassignedStaffCount?: unknown
  duplicateMemberStaffIds?: unknown
  unassignedStaff?: unknown
  duplicateMemberships?: unknown
}

/** 解析列表诊断（旧 :333-351）：保留旧 count/ID 诊断并暴露可展示明细。 */
export function parseListChecks(checks: ListChecksInput | null | undefined): ListChecksView {
  if (!checks) {
    return {
      unassignedStaffCount: 0,
      duplicateMemberStaffIds: [],
      unassignedStaff: [],
      duplicateMemberships: []
    }
  }
  return {
    unassignedStaffCount:
      typeof checks.unassignedStaffCount === 'number' ? (checks.unassignedStaffCount as number) : 0,
    duplicateMemberStaffIds: Array.isArray(checks.duplicateMemberStaffIds)
      ? (checks.duplicateMemberStaffIds as unknown[]).slice()
      : [],
    unassignedStaff: Array.isArray(checks.unassignedStaff)
      ? (checks.unassignedStaff as unknown[]).slice()
      : [],
    duplicateMemberships: Array.isArray(checks.duplicateMemberships)
      ? (checks.duplicateMemberships as DuplicateMembershipEntry[]).slice()
      : []
  }
}

/**
 * 把重复入组诊断展开为每 (员工, 组) 一行（旧 :363-377），组行经注入的
 * resolver 解析：模板迭代这些行，每个编辑动作在迭代作用域内总能拿到合法
 * 组身份；不在当前列表页的组解析为 null，不渲染编辑动作。
 */
export function expandDuplicateMemberships(
  duplicateMemberships: DuplicateMembershipEntry[] | null | undefined,
  resolveGroupRow?: ((groupId: unknown) => unknown) | null
): ExpandedDuplicateMembershipRow[] {
  const rows: ExpandedDuplicateMembershipRow[] = []
  if (!Array.isArray(duplicateMemberships)) return []
  duplicateMemberships.forEach(function (entry) {
    ;(entry.groups || []).forEach(function (group) {
      rows.push({
        staffId: entry.staffId,
        name: entry.name,
        group: { groupId: group.groupId, name: group.name },
        row: resolveGroupRow ? resolveGroupRow(group.groupId) : null
      })
    })
  })
  return rows
}
