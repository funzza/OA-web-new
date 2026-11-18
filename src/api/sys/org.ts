/**
 * 组织机构管理接口
 * 对照旧前端：src/store/modules/system/org/index.js:17-46、src/views/system/org/OrgTree.vue:39-51,165-182
 * 后端对照：SysOrgController.java:128-154（/tree、/page、/info）、SmOrgMapper.xml:38-96（orgInfo 片段）
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/**
 * 组织机构树节点数据契约
 * 字段来源：后端 sys/dto/OrgNode.java（entId/orgId/orgCode/shortName/fullName/orgType/
 * upOrgId/sort/orgTypeName/isLeaf/state/subOrgs/checked），树接口不返回 id/name；
 * displayName/title/orgName/children 为前端归一化派生字段（normalizeOrgTreeNode）
 * 采用 type 别名而非 interface：使卡外以宽对象收口的 el-tree 过滤回调可合法断言
 * （TS 隐式索引签名仅对象类型别名享有），字段契约不变
 */
export type OrgTreeNode = {
  orgId: number | string
  upOrgId?: number | string | null
  entId?: number | string | null
  orgCode?: string
  orgName?: string
  shortName?: string
  fullName?: string
  title?: string
  displayName?: string
  orgType?: number | string
  orgTypeName?: string
  upOrgShortName?: string
  upOrgFullName?: string
  sort?: number | string
  isLeaf?: number | string
  state?: number | string
  checked?: boolean
  subOrgs?: OrgTreeNode[]
  children?: OrgTreeNode[]
}

/**
 * 组织机构树查询参数
 * 字段来源：SmOrgMapper.xml:43-87 querySmOrg 动态条件（entId/upOrgId/orgType/state/
 * deleteMark/excludeVirtual/isVirtual/orgName），旧 OrgTree.vue:165-172 仅传 state 与 excludeVirtual
 */
export interface GetOrgTreeParams {
  state?: number | string
  excludeVirtual?: boolean
  entId?: number | string
  upOrgId?: number | string
  orgType?: number | string
  deleteMark?: number
  isVirtual?: number
  orgName?: string
}

/** 后端机构节点原始形状：仅声明归一化需要读取的字段，其余字段经 OrgTreeNode 逐字段窄化后透传 */
interface RawOrgNode {
  orgId?: unknown
  id?: unknown
  entId?: unknown
  orgCode?: unknown
  shortName?: unknown
  fullName?: unknown
  orgName?: unknown
  orgType?: unknown
  orgTypeName?: unknown
  upOrgId?: unknown
  sort?: unknown
  isLeaf?: unknown
  state?: unknown
  checked?: unknown
  subOrgs?: unknown
}

/** 读取字符串字段，非字符串按空串处理（兼容后端 Jackson null -> ""） */
function readText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** 读取标识/枚举字段（数字或字符串原样保留），其余形态（含 null/undefined）回落 undefined */
function readId(value: unknown): number | string | undefined {
  if (typeof value === 'number' || typeof value === 'string') return value
  return undefined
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

  const item = raw as RawOrgNode
  const shortName = readText(item.shortName)
  const fullName = readText(item.fullName)
  const orgName = readText(item.orgName)
  const displayName = shortName || fullName || orgName || ''

  const rawSubOrgs = item.subOrgs
  const subOrgs: OrgTreeNode[] = Array.isArray(rawSubOrgs)
    ? rawSubOrgs.map((child) => normalizeOrgTreeNode(child))
    : []

  const node: OrgTreeNode = {
    orgId: readId(item.orgId) ?? readId(item.id) ?? '',
    upOrgId: readId(item.upOrgId) ?? null,
    entId: readId(item.entId) ?? null,
    orgCode: readText(item.orgCode),
    shortName,
    fullName,
    orgName: orgName || displayName,
    displayName,
    title: displayName,
    orgType: readId(item.orgType),
    orgTypeName: readText(item.orgTypeName),
    sort: readId(item.sort),
    isLeaf: readId(item.isLeaf),
    state: readId(item.state),
    checked: typeof item.checked === 'boolean' ? item.checked : undefined,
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
 * 后端：SysOrgController.java:151-154 → SmOrgServiceImpl.java:197-207 → SmOrgMapper.xml:89-96（resultType=SmOrgExtend）
 */
export function getOrgInfoApi(orgId: number | string): Promise<OrgInfoItem> {
  return http.get<OrgInfoItem>('/sm/org/info', { orgId })
}

/* ------------------------------------------------------------------ */
/* 以下为 T-0014 机构部门管理页（/system/org）新增契约                  */
/* 对照旧前端 src/views/system/org/OrgGrid.vue:75-83,243 与 OrgEdit.vue */
/* 后端对照：SysOrgController.java:143-209,247-276                     */
/* ------------------------------------------------------------------ */

/** 机构类型：1 企业 / 2 分部 / 3 部门 */
export type OrgType = 1 | 2 | 3

/**
 * 机构详情行契约（GET /sm/org/info）
 * 字段全集 = SmOrg.java（orgId/entId/orgCode/fullName/shortName/pinyin/initial/orgType/
 * upOrgId/sort/orgMan/orgDesc/orgLeader/isLeaf/state/type/createTime/createManId/
 * modifyTime/modifyManId/deleteMark/isVirtual/disableSelfEvaluation/disableMutualEvaluation/
 * disablePerformance）+ SmOrgExtend.java（orgTypeName/upOrgShortName/upOrgFullName/
 * orgManName/orgLeaderName/jobStaffNum/isCheck）
 * 后端 Jackson2Object 全局把 null 序列化为 ""，故全部字段声明为可选
 */
export interface OrgInfoItem {
  orgId: number | string
  entId?: number | string | null
  orgCode?: string
  fullName?: string
  shortName?: string
  pinyin?: string
  initial?: string
  orgType?: number | string
  upOrgId?: number | string | null
  sort?: number | string
  orgMan?: number | string
  orgDesc?: string
  orgLeader?: number | string
  isLeaf?: number | string
  state?: number | string
  type?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
  isVirtual?: number | string
  disableSelfEvaluation?: number | string
  disableMutualEvaluation?: number | string
  disablePerformance?: number | string
  orgTypeName?: string
  upOrgShortName?: string
  upOrgFullName?: string
  orgManName?: string
  orgLeaderName?: string
  jobStaffNum?: number | string
  isCheck?: number | string
}

/**
 * 机构分页行契约（GET /sm/org/page）
 * 后端 pageSmOrg → SmOrgMapper.xml:43 querySmOrg，resultType 同为 SmOrgExtend，字段与详情一致
 */
export type OrgPageItem = OrgInfoItem

/**
 * 机构分页查询参数
 * 对齐旧 OrgGrid.vue:75-83 的 paramData 初值：deleteMark:0、orgName:''、state:'1'
 * 后端 SysOrgController.java:143-146 page → pageSmOrg（pageNo/pageSize/upOrgId/deleteMark/
 * orgName/orgType/state/excludeVirtual/entId）
 */
export interface OrgPageQueryParams {
  pageNo?: number
  pageSize?: number
  upOrgId?: number | string
  deleteMark?: number
  orgName?: string
  orgType?: number | string
  state?: string | number
  excludeVirtual?: boolean
  entId?: number | string
}

/**
 * 机构新增/修改请求体（@RequestBody SmOrg）
 * 对齐旧 OrgEdit.vue:106-168 formData 全字段与旧 store/modules/system/org/index.js:49-56 的提交字段；
 * 停用/启用经同一路径全量提交（旧 OrgInfo.vue:326-335），故补齐 SmOrg 其余可写字段。
 * orgManName/orgLeaderName 为旧前端随表单透传的展示字段（后端 SmOrg 无此属性，Jackson 默认忽略），
 * 按「旧参数看似冗余也原样保留」原则继续随载荷提交；
 * createTime/createManId/modifyTime/modifyManId 为全列更新必需字段——后端 updateOrg 走
 * updateByPrimaryKey（null字段也要更新，SmOrgServiceImpl.java:87-88），缺失会被置空
 */
export interface SaveOrgPayload {
  orgId?: number | string
  upOrgId?: number | string
  entId?: number | string
  orgCode?: string
  shortName?: string
  fullName?: string
  pinyin?: string
  initial?: string
  orgType?: number | string
  sort?: number | string
  orgMan?: number | string
  orgManName?: string
  orgDesc?: string
  orgLeader?: number | string
  orgLeaderName?: string
  isLeaf?: number | string
  state?: number | string
  type?: number | string
  createTime?: string
  createManId?: number | string
  modifyTime?: string
  modifyManId?: number | string
  deleteMark?: number | string
  isVirtual?: number | string
  disableSelfEvaluation?: number | string
  disableMutualEvaluation?: number | string
  disablePerformance?: number | string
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
