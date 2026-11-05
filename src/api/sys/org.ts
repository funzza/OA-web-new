/**
 * 组织机构管理接口
 * 对照旧前端：src/store/modules/system/org/index.js:17-46、src/views/system/org/OrgTree.vue:39-51,165-182
 * 后端对照：SysOrgController.java:128-154
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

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

/* ------------------------------------------------------------------ */
/* 以下为 T-0014 机构部门管理页（/system/org）新增契约                  */
/* 对照旧前端 src/views/system/org/OrgGrid.vue:75-83,243 与 OrgEdit.vue */
/* 后端对照：SysOrgController.java:143-209,247-276                     */
/* ------------------------------------------------------------------ */

/** 机构类型：1 企业 / 2 分部 / 3 部门 */
export type OrgType = 1 | 2 | 3

/** 机构分页行契约（GET /sm/org/page 列表行） */
export interface OrgPageItem {
  orgId: number | string
  upOrgId?: number | string | null
  entId?: number | string | null
  fullName?: string
  shortName?: string
  orgType?: number | string
  orgMan?: number | string
  orgManName?: string
  orgLeader?: number | string
  orgLeaderName?: string
  jobStaffNum?: number | string
  orgDesc?: string
  sort?: number | string
  state?: number | string
  type?: number | string
  [key: string]: unknown
}

/**
 * 机构分页查询参数
 * 对齐旧 OrgGrid.vue:75-83 的 paramData 初值：deleteMark:0、orgName:''、state:'1'
 */
export interface OrgPageQueryParams {
  pageNo?: number
  pageSize?: number
  upOrgId?: number | string
  deleteMark?: number
  orgName?: string
  orgType?: number | string
  state?: string | number
  [key: string]: unknown
}

/** 机构新增/修改请求体（对齐旧 OrgEdit.vue:106-168 formData 全字段） */
export interface SaveOrgPayload {
  orgId?: number | string
  upOrgId?: number | string
  shortName?: string
  fullName?: string
  orgType?: number | string
  orgDesc?: string
  orgMan?: number | string
  orgManName?: string
  orgLeader?: number | string
  orgLeaderName?: string
  sort?: number
  state?: number
  type?: number | string
  [key: string]: unknown
}

/**
 * 分页查询下属机构
 * 路径：GET /sm/org/page
 */
export function pageOrgApi(params?: OrgPageQueryParams): Promise<PageResult<OrgPageItem>> {
  return http.get<PageResult<OrgPageItem>>('/sm/org/page', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 新增机构
 * 路径：POST /sm/org/add
 */
export function addOrgApi(data: SaveOrgPayload): Promise<unknown> {
  return http.post('/sm/org/add', data)
}

/**
 * 修改机构（机构停用/启用亦经此路径，对齐旧 OrgInfo.vue:326-335）
 * 路径：POST /sm/org/update
 */
export function updateOrgApi(data: SaveOrgPayload): Promise<unknown> {
  return http.post('/sm/org/update', data)
}

/**
 * 删除机构
 * 路径：GET /sm/org/delete
 */
export function deleteOrgApi(orgId: number | string): Promise<unknown> {
  return http.get('/sm/org/delete', { orgId })
}
