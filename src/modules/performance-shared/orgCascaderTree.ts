/**
 * 旧 /sm/org/tree 投影 → v2 部门级联选择器树形归一（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/v2/shared/orgCascaderTree.js`（只读参照
 * 76d3468 基准，59 行，行为零改动）。
 *
 * 该端点返回 { orgId, shortName, fullName, subOrgs } 节点（与部门管理页
 * 拍平使用同一数据源），而 v2 级联器配置为 { orgId, orgName, children }。
 * 转换为纯函数无副作用：orgId 原样作为 value，label 复用部门页的
 * shortName||fullName 回退，环被剪除，无 orgId 的节点被跳过——绝不从
 * 名称猜测部门。null/缺省输入归一为空树，调用方可渲染诚实的空态。
 */

/** 级联器节点形状 */
export interface OrgCascaderNode {
  orgId: string | number
  orgName: string
  children?: OrgCascaderNode[]
}

interface LegacyOrgNode {
  orgId?: string | number | null
  shortName?: string | null
  fullName?: string | null
  subOrgs?: unknown
  children?: unknown
  [key: string]: unknown
}

export function toOrgCascaderTree(tree: unknown): OrgCascaderNode[] {
  const roots = Array.isArray(tree) ? tree : tree ? [tree] : []
  const result: OrgCascaderNode[] = []
  const visited: Record<string, boolean> = {}
  let index: number
  let root: OrgCascaderNode | null

  function convert(node: unknown): OrgCascaderNode | null {
    const record = node as LegacyOrgNode | null
    let i: number
    let child: OrgCascaderNode | null
    if (!record || record.orgId === null || record.orgId === undefined) return null
    const key = String(record.orgId)
    if (!key || visited[key]) return null
    visited[key] = true
    const converted: OrgCascaderNode = {
      orgId: record.orgId,
      orgName: record.shortName || record.fullName || '组织 ' + record.orgId
    }
    const children = Array.isArray(record.subOrgs)
      ? record.subOrgs
      : Array.isArray(record.children)
        ? record.children
        : []
    for (i = 0; i < children.length; i++) {
      child = convert(children[i])
      if (child) {
        if (!converted.children) converted.children = []
        converted.children.push(child)
      }
    }
    return converted
  }

  for (index = 0; index < roots.length; index++) {
    root = convert(roots[index])
    if (root) result.push(root)
  }
  return result
}

/** 旧 default 汇总导出对象（保形） */
export const orgCascaderTree = {
  toOrgCascaderTree
}
