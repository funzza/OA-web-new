/**
 * 组织机构管理接口
 * 对照旧前端：src/store/modules/system/org/index.js:17-46、src/views/system/org/OrgTree.vue:39-51,165-182
 * 后端对照：SysOrgController.java:128-154
 */

import { http } from '@/core/http'

/** 组织机构节点数据契约 */
export interface OrgTreeNode {
  orgId: number | string
  upOrgId?: number | string | null
  entId?: number | string | null
  orgName?: string
  shortName?: string
  fullName?: string
  title?: string
  displayName?: string
  orgType?: number | string
  state?: number | string
  subOrgs?: OrgTreeNode[]
  children?: OrgTreeNode[]
  [key: string]: unknown
}

/** 组织机构树查询参数 */
export interface GetOrgTreeParams {
  state?: number | string
  excludeVirtual?: boolean
  entId?: number | string
  [key: string]: unknown
}

/**
 * 递归归一化机构节点：
 * 1. 递归把非数组 subOrgs (""、null、undefined) 归一为 [] 并同步至 children
 * 2. 补齐展示名称 shortName || fullName || orgName
 * 3. 保留 orgId、upOrgId、orgType、state 等后端原字段
 */
export function normalizeOrgTreeNode(raw: unknown): OrgTreeNode {
  if (!raw || typeof raw !== 'object') {
    return {
      orgId: '',
      displayName: '',
      title: '',
      subOrgs: [],
      children: []
    }
  }

  const item = raw as Record<string, unknown>
  const shortName = typeof item.shortName === 'string' ? item.shortName : ''
  const fullName = typeof item.fullName === 'string' ? item.fullName : ''
  const orgName = typeof item.orgName === 'string' ? item.orgName : ''
  const displayName = shortName || fullName || orgName || ''

  const rawSubOrgs = item.subOrgs
  const subOrgs: OrgTreeNode[] = Array.isArray(rawSubOrgs)
    ? rawSubOrgs.map((child) => normalizeOrgTreeNode(child))
    : []

  const node: OrgTreeNode = {
    ...item,
    orgId: (item.orgId ?? item.id ?? '') as number | string,
    upOrgId: (item.upOrgId ?? null) as number | string | null,
    entId: (item.entId ?? null) as number | string | null,
    shortName,
    fullName,
    orgName: orgName || displayName,
    displayName,
    title: displayName,
    subOrgs,
    children: subOrgs
  }

  return node
}

/**
 * 获取组织机构树
 * 路径：GET /sm/org/tree
 * 接口层统一将单根对象或数组归一为 OrgTreeNode[]
 */
export async function getOrgTreeApi(params?: GetOrgTreeParams): Promise<OrgTreeNode[]> {
  const res = await http.get<unknown>('/sm/org/tree', params)
  if (!res) return []

  if (Array.isArray(res)) {
    return res.map((item) => normalizeOrgTreeNode(item))
  }

  if (typeof res === 'object') {
    return [normalizeOrgTreeNode(res)]
  }

  return []
}

/**
 * 获取机构详情信息
 * 路径：GET /sm/org/info
 */
export function getOrgInfoApi(orgId: number | string): Promise<Record<string, unknown>> {
  return http.get<Record<string, unknown>>('/sm/org/info', { orgId })
}
