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
}

/** 流程权限树展示节点（el-tree 直接消费） */
export interface FlowTreeNodeView {
  /** 真实 ID：分类节点为 wfCateId、流程叶子为 wfId（保存与机构范围均传此值） */
  id: number | string
  /**
   * el-tree 唯一树节点键（node-key="nodeKey"）
   * 后端 Node.java:15-23 无类型字段，分类与流程仅能以有无子节点区分，且
   * wfCateId 与 wfId 存在数值撞号可能（DataAuthController.java:158-183 createWfNode
   * 分类 id=wfCateId、叶子 id=wfId），故按前缀隔离命名空间：
   * 分类（children 非空）→ 'cate_' + id，流程叶子（children 为空）→ 'wf_' + id；
   * 原 id 字段保持不动
   */
  nodeKey: string
  name: string
  code?: string
  icon?: string
  children: FlowTreeNodeView[]
  checked: boolean
}

/** el-tree 内部 store 节点契约（仅供全部展开/折叠使用） */
export interface AuthTreeNode {
  expand: () => void
  collapse: () => void
}

/**
 * 权限树 el-tree 实例契约
 * 以具名接口收敛面板实际调用的公开方法与内部 store 节点集合，
 * 替代原先对 Element Plus TreeInstance 的强制双重转换
 */
export interface AuthTreeInstance<T> {
  filter: (value: string) => void
  getCheckedNodes: () => T[]
  getHalfCheckedNodes: () => T[]
  getCheckedKeys: () => Array<number | string>
  store?: {
    _getAllNodes?: () => AuthTreeNode[]
  }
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

/**
 * 收集菜单树默认勾选 menuId：**仅取 checked 为真的叶子节点**（children 为空数组）
 * 背景（P0 越权修复）：后端 SysRoleController.java:277-294 / SysUserController.java:588-605
 * 的 checkChose 会把 sm_role_menu / sm_user_menu 中的菜单（含保存时一并入库的半选父节点）
 * 统一置为 checked；而 el-tree 在父子联动（checkStrictly=false）下，把父节点 menuId 放进
 * default-checked-keys 会经 setChecked(true, deep) 强制全选其全部子节点
 * （element-plus tree-store.mjs:90-97、node.mjs:264-298），导致未授权子菜单被误勾。
 * 故只收叶子键，由 el-tree 经 reInitChecked 向上自动计算父节点的全选/半选态
 * （element-plus node.mjs:295-297）；旧前端 v-tree 无 default-checked-keys 覆盖行为
 * （frontend/src/views/system/role_menu/AuthTree.vue:25-38 逐节点直接置 checked）
 */
export function collectMenuDefaultCheckedKeys(tree: MenuTreeNodeView[]): Array<number | string> {
  const keys: Array<number | string> = []
  const walk = (nodes: MenuTreeNodeView[]) => {
    nodes.forEach((node) => {
      const hasChildren = Array.isArray(node.children) && node.children.length > 0
      if (
        !hasChildren &&
        node.checked &&
        node.menuId !== undefined &&
        node.menuId !== null &&
        node.menuId !== ''
      ) {
        keys.push(node.menuId)
      }
      if (hasChildren) walk(node.children)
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
 * 同时生成唯一树节点键 nodeKey（分类/流程前缀隔离，理由见 FlowTreeNodeView.nodeKey）；
 * 后端 Node.java 无类型字段，分类必有非空 childrens、叶子 childrens=null
 * （DataAuthController.java:161-183），以此区分分类/流程
 */
export function formatFlowTree(list: FlowTreeNode[] | undefined | null): FlowTreeNodeView[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => {
    const children = formatFlowTree(Array.isArray(item.childrens) ? item.childrens : [])
    const hasChildren = children.length > 0
    return {
      id: item.id,
      nodeKey: `${hasChildren ? 'cate_' : 'wf_'}${item.id}`,
      name: item.name ?? '',
      code: item.code,
      icon: item.icon,
      children,
      checked: Boolean(item.checked)
    }
  })
}

/**
 * 收集流程树默认勾选 nodeKey：**仅取 checked 为真的叶子节点**（复用 isFlowLeafNode）
 * 同 collectMenuDefaultCheckedKeys 的越权修复：父/分类节点键放入 default-checked-keys
 * 会经 el-tree setChecked(true, deep) 级联强制全选其下未授权流程叶子
 * （element-plus tree-store.mjs:90-97、node.mjs:264-298）；后端
 * checkChoseByRole/checkChoseByUser 对分类节点同样查表置 checked
 * （DataAuthController.java:255-298，分类按 wfId=node.getId() 查 sm_role_wf/sm_user_wf，
 * 历史分类记录或 wfCateId===wfId 撞号时分类 checked=true），分类键绝不进入默认勾选
 */
export function collectFlowDefaultCheckedKeys(tree: FlowTreeNodeView[]): Array<number | string> {
  const keys: Array<number | string> = []
  const walk = (nodes: FlowTreeNodeView[]) => {
    nodes.forEach((node) => {
      const id = node.id
      if (node.checked && isFlowLeafNode(node) && id !== undefined && id !== null && id !== '') {
        keys.push(node.nodeKey)
      }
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

/**
 * 状态标记归一：把后端下发的 state / hasAuth / lockState 等 0/1 标记转为数字
 * 后端 Jackson 全局把 JSON 响应中的 null 序列化为空字符串 ""（AGENTS.md §4 铁律 4），
 * 裸 Number('') 会变 0，导致空值误显停用态/启用按钮、模板 v-else 的 '-' 分支失效。
 * 故空形态（'' / null / undefined）与非有限值一律返回 null，由模板走 v-else '-' 分支，
 * 有限数字（含 '0'/'1' 数字字符串）归一为 number 供 === 0 / === 1 比较
 */
export function toStateFlag(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}
