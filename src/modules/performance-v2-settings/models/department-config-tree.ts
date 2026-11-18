/**
 * 部门考核配置：组织树投影、配置解析、目录合并与上下级冲突标记（T-0038 移植）。
 *
 * 移植自旧 `src/views/performance/v2/departments/departmentConfigModel.js`
 * （只读参照 76d3468 基准 :1-309，行为零改动）。语义保持：
 * - 组织树只做展平与身份/拓扑投影，不派生业务事实；
 * - 配置以 configRoot（id + version）为权威，响应缺权威根即抛错（fail closed）；
 * - 目录合并把目录身份/拓扑与 v2 自有的绩效状态按 orgId 合成一仧行；
 * - 上下级同时启用属冲突，标记冲突的两端。
 */

import type { DepartmentConfigEvaluator, OaId } from '@/api/performance-v2-settings'
import {
  cloneEvaluators,
  keyOf,
  normalizeEnabledVersionId,
  unavailableOptionValue,
  type EvaluatorPerson
} from './department-shared'
import { isPresentValue } from './valueGuards'

// 考评人形状由 department-shared 承载，此处转出保持本文件类型引用面稳定
export type { EvaluatorPerson }

/** 周期引用（旧各页 selectedPeriod 的 { periodType, periodKey } 结构） */
export interface PeriodRef {
  periodType: string
  periodKey: string
}

/** 组织树节点（旧 flattenOrganizationTree 的输入形状） */
export interface OrganizationNode {
  orgId: number | string | null
  orgCode?: string | null
  fullName?: string | null
  shortName?: string | null
  orgType?: unknown
  upOrgId?: number | string | null
  state?: unknown
  subOrgs?: OrganizationNode[] | null
  children?: OrganizationNode[] | null
}

/** flattenOrganizationTree 输出的一行：目录身份与拓扑投影 */
export interface FlatOrgRow {
  orgId: number | string
  orgCode: string
  orgName: string
  fullName: string
  orgType: unknown
  upOrgId: number | string | null
  depth: number
  treeState: unknown
}

/** 组织详情（后端 SmOrgExtend/SmOrg，旧 detailByOrgId 中按 orgId 键控的一条） */
export interface DirectoryDetail {
  orgId: OaId
  orgCode?: string | null
  shortName?: string | null
  fullName?: string | null
  orgName?: string | null
  orgType?: number | null
  upOrgId?: OaId | null
  state?: number | null
  deleteMark?: number | null
  type?: number | null
  isVirtual?: number | null
}

/** 考评人形状见 ./department-shared（旧 cloneEvaluators 归一化结果） */

/** 部门配置条目（旧 assertConfigItem 校验通过后的形状） */
export interface DepartmentConfigItem {
  orgId: number | string
  configRoot: { id: number | string; version: number }
  enabled?: boolean
  schemeId?: number | string | null
  evaluators?: DepartmentConfigEvaluator[]
  hierarchyComplete?: boolean
  relationComplete?: boolean
}

/** 合并后的部门目录行（目录事实 + v2 绩效状态 + 冲突标记） */
export interface DirectoryRow extends FlatOrgRow {
  directoryDetail: DirectoryDetail | null
  directoryKnown: boolean
  active: boolean
  temporary: boolean
  selectable: boolean
  directoryReason: string
  persisted: boolean
  configRoot: { id: number | string; version: number } | null
  expectedVersion: number
  enabled: boolean
  schemeId: number | string | null
  evaluators: EvaluatorPerson[]
  hierarchyComplete: boolean
  relationComplete: boolean
  conflictOrgIds: unknown[]
  conflictOrgNames: unknown[]
}

/** markHierarchyConflicts 参与拓扑运算所需的最小行字段 */
export interface HierarchyConflictRow {
  orgId: unknown
  upOrgId: unknown
  orgName?: unknown
  enabled?: unknown
}

/** 冲突预览覆盖项（校验参与草稿时把当前行视作启用） */
export interface HierarchyOverride {
  orgId: unknown
  enabled: unknown
}

/** 部门系数方案列表行（enabledVersionId 是周期内生效内容版本 id 契约） */
export interface DepartmentSchemeRow {
  id?: number | string | null
  schemeId?: number | string | null
  name?: string | null
  status?: string | null
  version?: number | null
  rootVersion?: number | null
  enabledVersionId?: number | null
}

/** 方案下拉选项（value 只允许 enabledVersionId，根 id 仅作 key/展示） */
export interface DepartmentSchemeOption {
  key: string | number
  name: string
  version: number | null | undefined
  label: string
  value: number | string
  selectable: boolean
}

/** 方案列表映射结果：ok:false 表示整份列表为数据异常，绝不静默过滤 */
export type DepartmentSchemeMapping =
  { ok: true; options: DepartmentSchemeOption[] } | { ok: false; options: DepartmentSchemeOption[] }

/** 已交付的部门域视图（旧 :8 原样保留） */
export const DELIVERED_DEPARTMENT_VIEWS = ['participation', 'evaluators']

/** 展平组织树（旧 :37-71）：先序遍历、visited 防环、显式 upOrgId 优先。 */
export function flattenOrganizationTree(
  tree: OrganizationNode[] | OrganizationNode | null | undefined
): FlatOrgRow[] {
  const roots: OrganizationNode[] = Array.isArray(tree) ? tree : tree ? [tree] : []
  const rows: FlatOrgRow[] = []
  const visited: Record<string, boolean> = {}

  function visit(
    node: OrganizationNode | null | undefined,
    depth: number,
    parentId: number | string | null
  ): void {
    if (!node || !isPresentValue(node.orgId)) return
    const nodeKey = keyOf(node.orgId)
    if (!nodeKey || visited[nodeKey]) return
    visited[nodeKey] = true
    const explicitParent = node.upOrgId
    rows.push({
      orgId: node.orgId,
      orgCode: node.orgCode || '',
      orgName: node.shortName || node.fullName || '组织 ' + node.orgId,
      fullName: node.fullName || node.shortName || '',
      orgType: node.orgType,
      upOrgId: !isPresentValue(explicitParent) ? parentId : explicitParent,
      depth: depth,
      treeState: node.state
    })
    const children = Array.isArray(node.subOrgs)
      ? node.subOrgs
      : Array.isArray(node.children)
        ? node.children
        : []
    children.forEach(function (child) {
      visit(child, depth + 1, node.orgId)
    })
  }

  roots.forEach(function (root) {
    visit(root, 0, null)
  })
  return rows
}

/** 目录可用性判定（旧 :73-98）：未知详情禁配；停用/删除、临时或虚拟组织不可参与。 */
export function getDirectoryEligibility(
  detail: DirectoryDetail | null | undefined,
  expectedOrgId: unknown
): {
  known: boolean
  active: boolean
  temporary: boolean
  selectable: boolean
  reason: string
} {
  let reason: string
  if (
    !isPresentValue(expectedOrgId) ||
    !detail ||
    !isPresentValue(detail.orgId) ||
    keyOf(detail.orgId) !== keyOf(expectedOrgId)
  ) {
    return {
      known: false,
      active: false,
      temporary: false,
      selectable: false,
      reason: '组织详情不可用，已禁止配置'
    }
  }
  const active =
    isPresentValue(detail.state) &&
    Number(detail.state) === 1 &&
    isPresentValue(detail.deleteMark) &&
    Number(detail.deleteMark) === 0
  const temporary =
    (isPresentValue(detail.type) && Number(detail.type) === 1) ||
    (isPresentValue(detail.isVirtual) && Number(detail.isVirtual) === 1)
  reason = ''
  if (!active) reason = '组织已停用或删除'
  else if (temporary) reason = '临时或虚拟组织不能参与'
  return {
    known: true,
    active: active,
    temporary: temporary,
    selectable: active && !temporary,
    reason: reason
  }
}

/** 校验配置条目携带权威 configRoot（旧 :116-122），不合法即抛错。 */
function assertConfigItem(item: unknown): void {
  const record = item as DepartmentConfigItem | null
  if (
    !record ||
    !isPresentValue(record.orgId) ||
    !record.configRoot ||
    !isPresentValue(record.configRoot.id) ||
    !Number.isInteger(record.configRoot.version) ||
    (record.configRoot.version as number) < 0
  ) {
    throw new Error('部门配置响应缺少权威 configRoot')
  }
}

/**
 * 解析部门配置响应（旧 :100-114）。收敛后的 Result wire 把企业列表直接
 * 放在 data；所选周期由显式请求查询固定，缺失回显属正常，存在回显则必须
 * 与所选周期一致（fail closed）。
 */
export function parseDepartmentConfigResult(
  result: unknown,
  expectedPeriod: PeriodRef | null | undefined
): DepartmentConfigItem[] {
  const envelope = (result ?? null) as { data?: unknown } | null
  const data = envelope ? envelope.data : undefined
  const echoed = (data ?? null) as { period?: PeriodRef } | null
  const echoedPeriod = echoed && typeof echoed === 'object' ? echoed.period : undefined
  if (
    !envelope ||
    !Array.isArray(data) ||
    (echoedPeriod &&
      (!expectedPeriod ||
        echoedPeriod.periodType !== expectedPeriod.periodType ||
        echoedPeriod.periodKey !== expectedPeriod.periodKey))
  ) {
    throw new Error('部门配置响应与所选考核周期不一致')
  }
  const items: DepartmentConfigItem[] = []
  data.forEach(function (item) {
    assertConfigItem(item)
    items.push(item as DepartmentConfigItem)
  })
  return items
}

/**
 * 把目录身份/拓扑与 v2 自有的绩效状态按 orgId 合并（旧 :125-166）。
 * 配置响应含重复组织即抛错；合并完成后统一做上下级冲突标记。
 */
export function mergeDepartmentDirectory(
  tree: OrganizationNode[] | OrganizationNode | null | undefined,
  detailByOrgId: Record<string, DirectoryDetail | null> | null | undefined,
  configItems: DepartmentConfigItem[] | null | undefined
): DirectoryRow[] {
  const directoryRows = flattenOrganizationTree(tree)
  const configByOrgId: Record<string, DepartmentConfigItem> = {}
  ;(configItems || []).forEach(function (item) {
    assertConfigItem(item)
    const itemKey = keyOf(item.orgId)
    if (configByOrgId[itemKey]) throw new Error('部门配置响应包含重复组织')
    configByOrgId[itemKey] = item
  })

  const rows: DirectoryRow[] = directoryRows.map(function (directory) {
    const rowKey = keyOf(directory.orgId)
    const detail = detailByOrgId && detailByOrgId[rowKey]
    const eligibility = getDirectoryEligibility(detail, directory.orgId)
    const config = configByOrgId[rowKey]
    return {
      orgId: directory.orgId,
      orgCode: directory.orgCode,
      orgName: directory.orgName,
      fullName: directory.fullName,
      orgType: directory.orgType,
      upOrgId: directory.upOrgId,
      depth: directory.depth,
      treeState: directory.treeState,
      directoryDetail: detail || null,
      directoryKnown: eligibility.known,
      active: eligibility.active,
      temporary: eligibility.temporary,
      selectable: eligibility.selectable,
      directoryReason: eligibility.reason,
      persisted: Boolean(config),
      configRoot: config ? { id: config.configRoot.id, version: config.configRoot.version } : null,
      expectedVersion: config ? config.configRoot.version : 0,
      enabled: config ? config.enabled === true : false,
      // 契约字段缺省（undefined）、null 与 Jackson 空串对视图行同义，归一为 null 以匹配行类型
      schemeId: config && isPresentValue(config.schemeId) ? config.schemeId : null,
      evaluators: cloneEvaluators(config && config.evaluators),
      hierarchyComplete: config ? config.hierarchyComplete === true : false,
      relationComplete: config ? config.relationComplete === true : false,
      conflictOrgIds: [],
      conflictOrgNames: []
    }
  })

  return markHierarchyConflicts(rows)
}

/** 当前启用集合（旧 :168-180）：行内启用 + 单行覆盖。 */
function enabledSet(
  rows: HierarchyConflictRow[],
  override: HierarchyOverride | null | undefined
): Record<string, boolean> {
  const result: Record<string, boolean> = {}
  rows.forEach(function (row) {
    if (row.enabled) result[keyOf(row.orgId)] = true
  })
  if (override && isPresentValue(override.orgId)) {
    const overrideKey = keyOf(override.orgId)
    if (override.enabled) result[overrideKey] = true
    else delete result[overrideKey]
  }
  return result
}

/** 标记每一对启用的祖先/后代关系的两端（旧 :183-221，深度上限 50、防环）。 */
export function markHierarchyConflicts<T extends HierarchyConflictRow>(
  rows: T[],
  override?: HierarchyOverride | null
): T[] {
  const byId: Record<string, T> = {}
  const enabled = enabledSet(rows, override)
  const conflicts: Record<string, string[]> = {}
  rows.forEach(function (row) {
    byId[keyOf(row.orgId)] = row
  })

  Object.keys(enabled).forEach(function (orgKey) {
    let current = byId[orgKey]
    const seen: Record<string, boolean> = {}
    let depth = 0
    let parentKey: string
    while (
      current &&
      isPresentValue(current.upOrgId) &&
      Number(current.upOrgId) !== 0 &&
      depth < 50
    ) {
      parentKey = keyOf(current.upOrgId)
      if (!parentKey || seen[parentKey]) break
      seen[parentKey] = true
      if (enabled[parentKey]) {
        conflicts[orgKey] = conflicts[orgKey] || []
        conflicts[parentKey] = conflicts[parentKey] || []
        if (conflicts[orgKey].indexOf(parentKey) === -1) conflicts[orgKey].push(parentKey)
        if (conflicts[parentKey].indexOf(orgKey) === -1) conflicts[parentKey].push(orgKey)
      }
      current = byId[parentKey]
      depth++
    }
  })

  return rows.map(function (row) {
    const rowConflicts = conflicts[keyOf(row.orgId)] || []
    return Object.assign({}, row, {
      conflictOrgIds: rowConflicts.map(function (id) {
        return byId[id] ? byId[id].orgId : id
      }),
      conflictOrgNames: rowConflicts.map(function (id) {
        return byId[id] ? byId[id].orgName : id
      })
    })
  })
}

/** 参与行的乐观锁期望版本：仅持久化行取 configRoot.version，否则 0（旧 :223-225）。 */
export function getExpectedVersion(row: DirectoryRow | null | undefined): number {
  return row && row.persisted && row.configRoot ? row.configRoot.version : 0
}

/** 考评人 id 列表（旧 :227-229，克隆后取 staffId）。 */
export function evaluatorIds(evaluators: unknown): unknown[] {
  return cloneEvaluators(evaluators).map(function (evaluator) {
    return evaluator.staffId
  })
}

/**
 * 把部门方案列表投影为下拉选项（旧 :255-283）。
 * 列表行携带两个身份：schemeId 是方案配置根 id（仅作 key/展示），
 * enabledVersionId 是周期内生效的启用内容版本行 id——提交词汇表只有
 * enabledVersionId，根 id 绝不进入草稿或请求体。字段缺失/非法使整份
 * 列表成为数据异常（ok: false），绝不静默降级为过滤后的选项列表。
 */
export function mapDepartmentSchemeOptions(
  schemes: DepartmentSchemeRow[] | null | undefined
): DepartmentSchemeMapping {
  const rows = Array.isArray(schemes) ? schemes : []
  const options: DepartmentSchemeOption[] = []
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const identity = normalizeEnabledVersionId(row ? row.enabledVersionId : undefined)
    if (identity.kind === 'INVALID') {
      return { ok: false, options: [] }
    }
    const key = row && isPresentValue(row.schemeId) ? row.schemeId : 'row-' + i
    const nameText =
      row && row.name !== null && row.name !== undefined && row.name !== ''
        ? String(row.name)
        : '（名称未返回）'
    options.push({
      key: key,
      name: nameText,
      version: row ? row.version : undefined,
      label: identity.kind === 'OK' ? nameText : nameText + '（本期尚未启用）',
      // kind==='OK' 时 id 必为正整数，收窄以匹配选项 value 类型
      value: identity.kind === 'OK' ? (identity.id as number) : unavailableOptionValue(key),
      selectable: identity.kind === 'OK'
    })
  }
  return { ok: true, options: options }
}

/**
 * 已持久化参与行的方案显示名（旧 :302-309）：行上的 schemeId 是启用版本
 * id，查找按 enabledVersionId 匹配而非根 id；版本已不在列表中时返回
 * null，兜底文案由调用方负责。
 */
export function schemeNameForVersion(
  schemes: DepartmentSchemeRow[] | null | undefined,
  versionId: unknown
): string | null {
  if (!isPresentValue(versionId)) return null
  const rows = Array.isArray(schemes) ? schemes : []
  const match = rows.find(function (row) {
    return (
      row &&
      isPresentValue(row.enabledVersionId) &&
      String(row.enabledVersionId) === String(versionId)
    )
  })
  return match && match.name ? String(match.name) : null
}
