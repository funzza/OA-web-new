/**
 * 系统角色与权限矩阵管理模块接口
 * 覆盖路由：/system/role、/system/rolemenu、/system/roleuser、/system/authmanage、
 * /system/roleauth、/system/RoleAuthOrg、/system/userauth、/system/usersearchauth
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/system/role/index.js:16-57（角色 CRUD 与启停）
 * - src/views/system/role/RoleGrid.vue:94-100,298-313（角色分页参数与批量接口）
 * - src/store/modules/system/rolemenu/index.js:15-39（角色菜单树/保存/清空）
 * - src/views/system/role_user/Index.vue:302-393（用户角色分配与清空）
 * - src/store/modules/system/authmanage/index.js:15-32、src/views/system/auth_manage/Index.vue:63-67（用户菜单与权限复制）
 * - src/store/modules/system/roleauth/index.js:15-32、src/views/system/role_auth/AuthTree.vue:250,340（角色流程权限与机构范围）
 * - src/store/modules/system/userauth/index.js:15-32（用户流程权限；LI-072：清空必须调 clearUserWf）
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/**
 * 角色项契约（GET /sm/role/page 列表行）
 * 对照后端 SysRoleController.java:48-51 → SmRoleServiceImpl.java:50-74（PageInfo<SmRoleExtend>）
 * 及 SmRoleMapper.xml:24-39（querySmRole 返回 sm_role.* + entName），字段取自 SmRole.java 与 SmRoleExtend.java
 */
export interface RoleItem {
  roleId: number | string
  entId?: number | string
  roleName: string
  roleDesc?: string
  roleType?: number | string
  sort?: number | string
  state?: number | string
  entName?: string
  createManId?: number | string
  createTime?: string
  modifyManId?: number | string
  modifyTime?: string
}

/**
 * 角色分页查询参数（对齐旧 RoleGrid.vue:94-100 的 paramData）
 * 对照后端 SysRoleController.java:48-51（Map params）→ SmRoleServiceImpl.java:50-74（读取 pageNo/pageSize）
 * 及 SmRoleMapper.xml:24-39（querySmRole 仅按 entId/state/roleName 过滤；deleteMark 按旧契约透传、后端忽略）
 */
export interface RolePageQueryParams {
  pageNo?: number
  pageSize?: number
  entId?: string | number
  roleName?: string
  state?: string | number
  deleteMark?: number
}

/** 角色新增/修改请求体（任务卡 §4.1.1：仅此 5 个字段） */
export interface SaveRolePayload {
  roleId?: number | string
  roleName: string
  roleDesc?: string
  sort: number
  state: number
}

/**
 * 分页查询角色
 * 路径：GET /sm/role/page
 */
export function pageRoleApi(params?: RolePageQueryParams): Promise<PageResult<RoleItem>> {
  return http.get<PageResult<RoleItem>>('/sm/role/page', { pageNo: 1, pageSize: 10, ...params })
}

/**
 * 新增角色
 * 路径：POST /sm/role/add
 */
export function addRoleApi(data: SaveRolePayload): Promise<unknown> {
  return http.post('/sm/role/add', data)
}

/**
 * 修改角色
 * 路径：POST /sm/role/update
 */
export function updateRoleApi(data: SaveRolePayload): Promise<unknown> {
  return http.post('/sm/role/update', data)
}

/**
 * 删除角色（单行）
 * 路径：GET /sm/role/delete
 */
export function deleteRoleApi(roleId: number | string): Promise<unknown> {
  return http.get('/sm/role/delete', { roleId })
}

/**
 * 启用角色（单行）
 * 路径：GET /sm/role/enableRole
 */
export function enableRoleApi(roleId: number | string): Promise<unknown> {
  return http.get('/sm/role/enableRole', { roleId })
}

/**
 * 停用角色（单行）
 * 路径：GET /sm/role/disableRole
 */
export function disableRoleApi(roleId: number | string): Promise<unknown> {
  return http.get('/sm/role/disableRole', { roleId })
}

/**
 * 批量删除角色
 * 路径：POST /sm/role/deleteBatch（请求体为 roleId JSON 数组，对齐旧 RoleGrid.vue:298）
 */
export function deleteRoleBatchApi(roleIds: Array<number | string>): Promise<unknown> {
  return http.post('/sm/role/deleteBatch', roleIds)
}

/**
 * 批量启用角色
 * 路径：POST /sm/role/enableRoleBatch
 */
export function enableRoleBatchApi(roleIds: Array<number | string>): Promise<unknown> {
  return http.post('/sm/role/enableRoleBatch', roleIds)
}

/**
 * 批量停用角色
 * 路径：POST /sm/role/disableRoleBatch
 */
export function disableRoleBatchApi(roleIds: Array<number | string>): Promise<unknown> {
  return http.post('/sm/role/disableRoleBatch', roleIds)
}

/**
 * 菜单权限树节点契约（GET /sm/role/listRoleMenu 与 /sm/user/listUserMenu 共用）
 * 对照后端 SysRoleController.java:258-269 与 SysUserController.java:569-580 → List<MenuNode>
 * MenuNode.java:17-35 继承 SmMenu.java 全字段并追加 subMenus、checked
 */
export interface MenuTreeNode {
  menuId: number | string
  menuCode?: string
  menuName: string
  menuIcon?: string
  menuType?: number | string
  menuUrl?: string
  menuDesc?: string
  upperMenuId?: number | string
  perms?: string
  sort?: number | string
  isLeaf?: number | string
  state?: number | string
  /** 后端下发的子菜单（旧前端 formtTreeData 取其为 children） */
  subMenus?: MenuTreeNode[]
  /** 是否已授权（旧前端勾选态唯一来源） */
  checked?: boolean
}

/** 保存角色菜单请求体（menuIds 为逗号拼接字符串） */
export interface SaveRoleMenuPayload {
  roleId: number | string
  menuIds: string
}

/**
 * 查询角色菜单树
 * 路径：GET /sm/role/listRoleMenu
 */
export function listRoleMenuApi(roleId: number | string): Promise<MenuTreeNode[]> {
  return http.get<MenuTreeNode[]>('/sm/role/listRoleMenu', { roleId })
}

/**
 * 保存角色菜单
 * 路径：POST /sm/role/saveRoleMenu
 */
export function saveRoleMenuApi(data: SaveRoleMenuPayload): Promise<unknown> {
  return http.post('/sm/role/saveRoleMenu', data)
}

/**
 * 清空角色菜单
 * 路径：GET /sm/role/clearRelaMenu
 */
export function clearRelaMenuApi(roleId: number | string): Promise<unknown> {
  return http.get('/sm/role/clearRelaMenu', { roleId })
}

/** 用户已配置角色摘要（对齐后端 RoleDto.java:11-12） */
export interface RoleBrief {
  roleId?: number | string
  roleName?: string
}

/**
 * 用户角色关联行契约（GET /sm/user/listAllUserRole 列表行）
 * 对照后端 SysUserController.java:413-419 → SmUserServiceImpl.java:246-291（PageInfo<UserRoleInfoDto>）
 * 及 SmUserMapper.xml:197-242（findUserRole），roles 由 SmUserRoleMapper.listRoleByFilter 回填（RoleDto）
 */
export interface UserRoleItem {
  userId: number | string
  entId?: number | string
  userName: string
  loginCode?: string
  userType?: number | string
  orgName?: string
  stationName?: string
  /** 该用户已配置的角色列表 */
  roles?: RoleBrief[]
}

/**
 * 用户角色分页查询参数（对齐旧 role_user/Index.vue 的查询字段）
 * 对照后端 SysUserController.java:413-419 → SmUserMapper.xml:197-242（findUserRole 按 haveRole/orgId/userName 过滤）
 */
export interface UserRolePageQueryParams {
  pageNo?: number
  pageSize?: number
  userName?: string
  orgId?: string | number
  haveRole?: string | number
}

/** 保存用户角色分配请求体（roleIds/userIds 均为逗号拼接字符串） */
export interface SaveUserRolePayload {
  roleIds: string
  userIds: string
}

/**
 * 分页查询用户及关联角色
 * 路径：GET /sm/user/listAllUserRole
 */
export function listAllUserRoleApi(
  params?: UserRolePageQueryParams
): Promise<PageResult<UserRoleItem>> {
  return http.get<PageResult<UserRoleItem>>('/sm/user/listAllUserRole', {
    pageNo: 1,
    pageSize: 10,
    ...params
  })
}

/**
 * 保存用户角色分配
 * 路径：POST /sm/user/saveUserRole
 */
export function saveUserRoleApi(data: SaveUserRolePayload): Promise<unknown> {
  return http.post('/sm/user/saveUserRole', data)
}

/**
 * 清空用户关联角色
 * 路径：GET /sm/user/clearRelaRole
 */
export function clearRelaRoleApi(userId: number | string): Promise<unknown> {
  return http.get('/sm/user/clearRelaRole', { userId })
}

/**
 * 机构下拉项契约（GET /sm/org/listOrg）
 * 对照后端 SysOrgController.java:49-63 → SmOrgServiceImpl.java:419-457（List<OrgIdAndNameDto>）
 * OrgIdAndNameDto.java:11-12 仅 orgId、orgName（orgName 取 SmOrg.fullName）
 */
export interface OrgOptionItem {
  orgId: number | string
  orgName?: string
}

/**
 * 机构列表查询参数（对齐旧 role_user/Index.vue:322-325）
 * 对照后端 SmOrgServiceImpl.java:419-429（读取 entId/deleteMark/state）
 */
export interface ListOrgParams {
  entId?: number | string
  deleteMark?: number
  state?: number
}

/**
 * 查询机构列表（角色用户页所属部门下拉）
 * 路径：GET /sm/org/listOrg
 */
export function listOrgApi(params?: ListOrgParams): Promise<OrgOptionItem[]> {
  return http.get<OrgOptionItem[]>('/sm/org/listOrg', { entId: 1, deleteMark: 0, ...params })
}

/**
 * 权限管理用户行契约（GET /sm/user/page）
 * 对照后端 SysUserController.java:54-57 → SmUserServiceImpl.java:218-243（PageInfo<SmUserExtend>）
 * 及 SmUserMapper.xml:84-121（userInfo 片段），字段取自 SmUser.java 与 SmUserExtend.java 的 orgName/hasAuth
 */
export interface AuthUserItem {
  userId: number | string
  entId?: number | string
  orgId?: number | string
  userName: string
  loginCode?: string
  userType?: number | string
  lockState?: number | string
  state?: number | string
  orgName?: string
  hasAuth?: number | string
}

/**
 * 权限管理用户分页查询参数（对齐旧 auth_manage/UserGrid.vue:88-96 与 user_auth/RoleGrid.vue:73-80）
 * 对照后端 SysUserController.java:54-57 → SmUserMapper.xml:124-169（findUser 按 loginName/state/deleteMark/hasAuth 过滤）
 */
export interface AuthUserPageQueryParams {
  pageNo?: number
  pageSize?: number
  entId?: string | number
  loginName?: string
  hasAuth?: string | number
  state?: number
  deleteMark?: number
}

/**
 * 分页查询用户（权限管理 / 用户流程权限左侧面板）
 * 路径：GET /sm/user/page
 */
export function pageAuthUserApi(
  params?: AuthUserPageQueryParams
): Promise<PageResult<AuthUserItem>> {
  return http.get<PageResult<AuthUserItem>>('/sm/user/page', { pageNo: 1, pageSize: 10, ...params })
}

/** 复制用户菜单权限请求体 */
export interface CopyUserMenuPayload {
  fromUserId: number | string
  toUserId: string
}

/**
 * 复制用户菜单权限（考照赋权）
 * 路径：POST /sm/user/copyUserMenu
 */
export function copyUserMenuApi(data: CopyUserMenuPayload): Promise<unknown> {
  return http.post('/sm/user/copyUserMenu', data)
}

/**
 * 查询用户菜单树
 * 路径：GET /sm/user/listUserMenu
 */
export function listUserMenuApi(userId: number | string): Promise<MenuTreeNode[]> {
  return http.get<MenuTreeNode[]>('/sm/user/listUserMenu', { userId })
}

/** 保存用户菜单请求体 */
export interface SaveUserMenuPayload {
  userId: number | string
  menuIds: string
}

/**
 * 保存用户菜单
 * 路径：POST /sm/user/saveUserMenu
 */
export function saveUserMenuApi(data: SaveUserMenuPayload): Promise<unknown> {
  return http.post('/sm/user/saveUserMenu', data)
}

/**
 * 清空用户菜单
 * 路径：GET /sm/user/clearUserMenu
 */
export function clearUserMenuApi(userId: number | string): Promise<unknown> {
  return http.get('/sm/user/clearUserMenu', { userId })
}

/**
 * 流程权限树节点契约（GET /sm/auth/listRoleWf 与 /sm/auth/listUserWf 共用）
 * 对照后端 DataAuthController.java:197-247 → List<Node>，Node.java:16-23（id/code/name/parentId/icon/sort/checked/childrens）
 */
export interface FlowTreeNode {
  /** 分类节点为 wfCateId，流程节点为 wfId */
  id: number | string
  code?: string
  name: string
  parentId?: number | string
  icon?: string
  sort?: number | string
  /** 是否已授权 */
  checked?: boolean
  /** 后端下发的子节点（分类下挂流程） */
  childrens?: FlowTreeNode[] | null
}

/**
 * 查询角色流程树
 * 路径：GET /sm/auth/listRoleWf
 */
export function listRoleWfApi(roleId: number | string): Promise<FlowTreeNode[]> {
  return http.get<FlowTreeNode[]>('/sm/auth/listRoleWf', { roleId })
}

/** 保存角色流程权限请求体（wfIds 为逗号拼接的叶子流程 id） */
export interface SaveRoleWfPayload {
  roleId: number | string
  wfIds: string
}

/**
 * 保存角色流程权限
 * 路径：POST /sm/auth/saveRoleWf
 */
export function saveRoleWfApi(data: SaveRoleWfPayload): Promise<unknown> {
  return http.post('/sm/auth/saveRoleWf', data)
}

/**
 * 清空角色流程权限
 * 路径：GET /sm/auth/clearRoleWf
 */
export function clearRoleWfApi(roleId: number | string): Promise<unknown> {
  return http.get('/sm/auth/clearRoleWf', { roleId })
}

/**
 * 角色流程机构范围行契约（GET /sm/role/pageRoleMenuOrg，全量列表）
 * 对照后端 SysRoleController.java:313-331 → SmRoleWfOrgServiceImpl.java:36-38（List<SmOrgExtend>）
 * 及 SmRoleWfOrgMapper.xml:32-52（selectCheckOrgList 返回 sm_org.* + 计算列 isCheck）
 * 字段取自 SmOrg.java 与 SmOrgExtend.java 的 isCheck
 */
export interface RoleWfOrgItem {
  orgId: number | string
  fullName?: string
  shortName?: string
  orgCode?: string
  orgType?: number | string
  upOrgId?: number | string | null
  entId?: number | string
  sort?: number | string
  isLeaf?: number | string
  state?: number | string
  deleteMark?: number
  /** 该机构是否已在该角色+流程授权范围内（selectCheckOrgList 计算列） */
  isCheck?: number | string
}

/** 查询角色某流程机构范围参数 */
export interface PageRoleMenuOrgParams {
  roleId: number | string
  wfId: number | string
}

/**
 * 查询角色某流程的机构范围列表（全量，前端分页）
 * 路径：GET /sm/role/pageRoleMenuOrg
 */
export function pageRoleMenuOrgApi(params: PageRoleMenuOrgParams): Promise<RoleWfOrgItem[]> {
  return http.get<RoleWfOrgItem[]>('/sm/role/pageRoleMenuOrg', params)
}

/** 保存角色某流程机构范围请求体 */
export interface SaveRoleWfOrgPayload {
  orgIds: string
  roleId: number | string
  wfId: number | string
}

/**
 * 保存角色某流程的机构范围
 * 路径：POST /sm/auth/saveRoleWfOrg
 */
export function saveRoleWfOrgApi(data: SaveRoleWfOrgPayload): Promise<unknown> {
  return http.post('/sm/auth/saveRoleWfOrg', data)
}

/** 用户流程权限类型：1 发起权限 / 2 查询权限 */
export type WfAuthType = 1 | 2

/** 查询用户流程树参数 */
export interface ListUserWfParams {
  userId: number | string
  wfAuthType: WfAuthType
}

/**
 * 查询用户流程树
 * 路径：GET /sm/auth/listUserWf
 */
export function listUserWfApi(params: ListUserWfParams): Promise<FlowTreeNode[]> {
  return http.get<FlowTreeNode[]>('/sm/auth/listUserWf', params)
}

/** 保存用户流程权限请求体 */
export interface SaveUserWfPayload {
  userId: number | string
  wfIds: string
  wfAuthType: WfAuthType
}

/**
 * 保存用户流程权限
 * 路径：POST /sm/auth/saveUserWf
 */
export function saveUserWfApi(data: SaveUserWfPayload): Promise<unknown> {
  return http.post('/sm/auth/saveUserWf', data)
}

/** 清空用户流程权限参数（LI-072：严禁误调 clearRoleWf） */
export interface ClearUserWfParams {
  userId: number | string
  wfAuthType: WfAuthType
}

/**
 * 清空用户流程权限（LI-072 修复接口）
 * 路径：GET /sm/auth/clearUserWf
 */
export function clearUserWfApi(params: ClearUserWfParams): Promise<unknown> {
  return http.get('/sm/auth/clearUserWf', params)
}
