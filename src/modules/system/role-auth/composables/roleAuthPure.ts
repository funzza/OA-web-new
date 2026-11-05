/**
 * 系统角色与权限矩阵管理纯函数
 * 全部为无副作用纯函数，供视图与组件复用，便于单测（任务卡 T-0015 §3.2）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

import type { MenuTreeNode, FlowTreeNode, RoleItem, SaveRolePayload } from '@/api/system/roleAuth'
import type { RoleBatchOptionType } from '../types'

/** 菜单权限树展示节点（el-tree 直接消费） */
export interface MenuTreeNodeView {
  menuId: number | string
  menuName: string
  menuType?: number | string
  menuIcon?: string
  children: MenuTreeNodeView[]
  checked: boolean
  [key: string]: unknown
}

/** 流程权限树展示节点（el-tree 直接消费） */
export interface FlowTreeNodeView {
  id: number | string
  name: string
  code?: string
  icon?: string
  children: FlowTreeNodeView[]
  checked: boolean
  [key: string]: unknown
}

/** 角色表单模型（RoleEditDialog 使用） */
export interface RoleFormModel {
  roleId?: number | string
  roleName: string
  roleDesc: string
  sort: number | string
  state: boolean
}

/** 批量操作前置校验结果 */
export interface RoleBatchCheckResult {
  isOk: boolean
  ids: Array<number | string>
  error: string
}

/** 机构范围前端分页每页条数（对齐旧 role_auth/AuthTree.vue:65-68 的 orgParam.pageSize） */
export const ORG_PAGE_SIZE = 10

/**
 * 角色表单校验：roleName 必填、sort 必填且为大于等于 0 的数字
 * 对照旧前端 RoleEdit.vue:150-158 的 required / is_positive 规则语义
 */
export function validateRoleForm(form: RoleFormModel): { isOk: boolean; error: string } {
  if (!form || !String(form.roleName ?? '').trim()) {
    return { isOk: false, error: '角色名称不能为空' }
  }
  if (form.sort === '' || form.sort === null || form.sort === undefined) {
    return { isOk: false, error: '排序不能为空' }
  }
  const sortNum = Number(form.sort)
  if (!Number.isFinite(sortNum) || sortNum < 0) {
    return { isOk: false, error: '请输入大于等于0的数字' }
  }
  return { isOk: true, error: '' }
}

/**
 * 构造角色新增/修改请求体
 * 任务卡 §4.1.1：仅提交 { roleId, roleName, roleDesc, sort, state }，state 提交前转 0/1
 * 新增态（无 roleId）不回传 roleId，避免旧代码空串主键的隐患
 */
export function buildRolePayload(form: RoleFormModel): SaveRolePayload {
  const payload: SaveRolePayload = {
    roleName: String(form.roleName ?? '').trim(),
    roleDesc: form.roleDesc ?? '',
    sort: Number(form.sort),
    state: form.state ? 1 : 0
  }
  if (form.roleId !== undefined && form.roleId !== null && form.roleId !== '') {
    payload.roleId = form.roleId
  }
  return payload
}

/**
 * 把后端菜单树归一为 el-tree 数据
 * children 取 subMenus、checked 归一为布尔（对齐旧 formtTreeData）
 */
export function formatMenuTree(list: MenuTreeNode[] | undefined | null): MenuTreeNodeView[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => ({
    menuId: item.menuId,
    menuName: item.menuName ?? '',
    menuType: item.menuType,
    menuIcon: item.menuIcon,
    children: formatMenuTree(item.subMenus),
    checked: Boolean(item.checked)
  }))
}

/** 收集菜单树默认勾选 menuId（checked 为真的节点） */
export function collectMenuDefaultCheckedKeys(tree: MenuTreeNodeView[]): Array<number | string> {
  const keys: Array<number | string> = []
  const walk = (nodes: MenuTreeNodeView[]) => {
    nodes.forEach((node) => {
      if (node.checked) keys.push(node.menuId)
      walk(node.children)
    })
  }
  walk(tree)
  return keys
}

/**
 * 收集菜单授权 ID：全选 + 半选（祖先）节点（LI-073）
 * el-tree 的 getCheckedNodes()/getHalfCheckedNodes() 返回节点数据对象
 */
export function collectMenuAuthIds(
  checkedNodes: Array<{ menuId?: number | string }>,
  halfCheckedNodes: Array<{ menuId?: number | string }> = []
): Array<number | string> {
  const ids: Array<number | string> = []
  const push = (node?: { menuId?: number | string }) => {
    const id = node?.menuId
    if (id !== undefined && id !== null && id !== '') ids.push(id)
  }
  checkedNodes.forEach(push)
  halfCheckedNodes.forEach(push)
  return dedupeIds(ids)
}

/**
 * 把后端流程树归一为 el-tree 数据
 * children 取 childrens、checked 归一为布尔（对齐旧 formtTreeData）
 */
export function formatFlowTree(list: FlowTreeNode[] | undefined | null): FlowTreeNodeView[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => ({
    id: item.id,
    name: item.name ?? '',
    code: item.code,
    icon: item.icon,
    children: formatFlowTree(Array.isArray(item.childrens) ? item.childrens : []),
    checked: Boolean(item.checked)
  }))
}

/** 收集流程树默认勾选 id（checked 为真的节点） */
export function collectFlowDefaultCheckedKeys(tree: FlowTreeNodeView[]): Array<number | string> {
  const keys: Array<number | string> = []
  const walk = (nodes: FlowTreeNodeView[]) => {
    nodes.forEach((node) => {
      if (node.checked) keys.push(node.id)
      walk(node.children)
    })
  }
  walk(tree)
  return keys
}

/** 判断流程树节点是否为叶子（无子节点） */
export function isFlowLeafNode(node: { children?: unknown[] } | null | undefined): boolean {
  return !node || !Array.isArray(node.children) || node.children.length === 0
}

/**
 * 收集流程授权 ID：仅取叶子流程节点（任务卡 §4.1.5）
 * 旧实现把分类（wfCateId）也当作 wfId 提交，新实现修正为仅叶子
 */
export function collectFlowLeafIds(
  checkedNodes: Array<{ id?: number | string; children?: unknown[] }>
): Array<number | string> {
  const ids: Array<number | string> = []
  checkedNodes.forEach((node) => {
    if (isFlowLeafNode(node)) {
      const id = node?.id
      if (id !== undefined && id !== null && id !== '') ids.push(id)
    }
  })
  return dedupeIds(ids)
}

/** 基础类型 ID 列表去重（保持首次出现顺序） */
export function dedupeIds(ids: Array<number | string>): Array<number | string> {
  const seen = new Set<string>()
  const result: Array<number | string> = []
  ids.forEach((id) => {
    const key = String(id)
    if (!seen.has(key)) {
      seen.add(key)
      result.push(id)
    }
  })
  return result
}

/**
 * 按主键提取函数去重（LI-074：角色用户全选去重）
 */
export function dedupeByIds<T>(list: T[], getId: (item: T) => number | string): T[] {
  const seen = new Set<string>()
  const result: T[] = []
  ;(Array.isArray(list) ? list : []).forEach((item) => {
    const key = String(getId(item))
    if (!seen.has(key)) {
      seen.add(key)
      result.push(item)
    }
  })
  return result
}

/** ID 列表转逗号拼接字符串（过滤空值） */
export function joinIds(ids: Array<number | string>): string {
  return ids
    .filter((id) => id !== undefined && id !== null && id !== '')
    .map((id) => String(id))
    .join(',')
}

/** 计算前端分页总页数 */
export function getTotalPages(total: number, pageSize: number = ORG_PAGE_SIZE): number {
  if (!Number.isFinite(total) || total <= 0) return 0
  const size = pageSize > 0 ? pageSize : ORG_PAGE_SIZE
  return Math.ceil(total / size)
}

/**
 * 机构范围前端分页切页（LI-074：currPage 初值必须为 1，越界钳位到首页）
 * 修复旧代码 currPage 初值 "" 导致 slice(-10, 0) 空白的问题
 */
export function sliceOrgPage<T>(
  list: T[],
  currPage: number,
  pageSize: number = ORG_PAGE_SIZE
): T[] {
  const safeList = Array.isArray(list) ? list : []
  const size = pageSize > 0 ? pageSize : ORG_PAGE_SIZE
  const safePage = Number.isFinite(currPage) && Math.floor(currPage) >= 1 ? Math.floor(currPage) : 1
  const startIndex = (safePage - 1) * size
  return safeList.slice(startIndex, startIndex + size)
}

/** 角色批量操作文案元数据（对齐旧 role/RoleGrid.vue:295-314） */
export const ROLE_BATCH_OPTION_META: Record<
  RoleBatchOptionType,
  { confirmMsg: string; successMsg: string }
> = {
  1: { confirmMsg: '您确认删除选中的信息吗？', successMsg: '删除成功！' },
  2: { confirmMsg: '您确认启用选中的信息吗？', successMsg: '启用成功！' },
  3: { confirmMsg: '您确认停用选中的信息吗？', successMsg: '停用成功！' }
}

/**
 * 角色批量操作前置校验（对照旧前端 util.js:594-627 的 checkBatchOption）
 * type 1 删除无状态限制；2 启用要求全部已停用；3 停用要求全部已启用
 */
export function checkRoleBatchOption(
  rows: RoleItem[],
  type: RoleBatchOptionType
): RoleBatchCheckResult {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { isOk: false, ids: [], error: '请选择需要操作的信息！' }
  }
  const ids = rows
    .map((row) => row.roleId)
    .filter((id) => id !== undefined && id !== null && id !== '')
  if (type === 2 && rows.some((row) => Number(row.state) !== 0)) {
    return { isOk: false, ids, error: '不能启用已经启用的信息！' }
  }
  if (type === 3 && rows.some((row) => Number(row.state) !== 1)) {
    return { isOk: false, ids, error: '不能停用已经停用的信息！' }
  }
  return { isOk: true, ids, error: '' }
}

/**
 * 角色配置情况列文本：' 【角色A】 【角色B】'（对齐旧 role_user/Index.vue:307-315）
 */
export function buildRoleNamesText(roles: Array<{ roleName?: string }> | undefined | null): string {
  if (!Array.isArray(roles) || roles.length === 0) return ''
  return roles.map((role) => ` 【${role?.roleName ?? ''}】`).join('')
}

/** 账号类型展示文案（1 系统管理员 / 2 管理员 / 3 普通用户） */
export function formatUserTypeText(userType: number | string | undefined): string {
  const value = Number(userType)
  if (value === 1) return '系统管理员'
  if (value === 2) return '管理员'
  if (value === 3) return '普通用户'
  return '-'
}

/** 机构范围弹窗全选标记：判断当前页是否全部选中 */
export function isOrgPageAllChecked(
  pageList: Array<{ orgId: number | string }>,
  checkedIds: Array<number | string>
): boolean {
  if (!Array.isArray(pageList) || pageList.length === 0) return false
  const checkedSet = new Set(checkedIds.map((id) => String(id)))
  return pageList.every((item) => checkedSet.has(String(item.orgId)))
}
