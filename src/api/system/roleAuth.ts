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
 * T-0077：接口类型拆至 roleAuthTypes.ts（D18 单文件 400 有效行门禁），此处以 export * 重导出保持兼容。
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import type {
  AuthUserItem,
  AuthUserPageQueryParams,
  ClearUserWfParams,
  CopyUserMenuPayload,
  FlowTreeNode,
  ListOrgParams,
  ListUserWfParams,
  MenuTreeNode,
  OrgOptionItem,
  PageRoleMenuOrgParams,
  RoleItem,
  RolePageQueryParams,
  RoleWfOrgItem,
  SaveRoleMenuPayload,
  SaveRolePayload,
  SaveRoleWfOrgPayload,
  SaveRoleWfPayload,
  SaveUserMenuPayload,
  SaveUserRolePayload,
  SaveUserWfPayload,
  SystemRoleSavedId,
  UserRoleItem,
  UserRolePageQueryParams
} from './roleAuthTypes'

export * from './roleAuthTypes'

/**
 * 分页查询角色
 * 路径：GET /sm/role/page
 * 对照后端 SysRoleController.java:48-51 与 SmRoleMapper.xml:24-39
 * @backend-debt(BD-004) 64 位雪花主键 roleId/entId 以 JSON number 下发
 * @backend-debt(BD-005) Map<String, Object> 分页入参且忽略旧契约透传的 deleteMark
 * @security-debt(SEC-125) SysRoleController.java:48 缺失权限注解
 */
export function pageRoleApi(params?: RolePageQueryParams): Promise<PageResult<RoleItem>> {
  return http.get<PageResult<RoleItem>>('/sm/role/page', { pageNo: 1, pageSize: 10, ...params })
}

/**
 * 新增角色
 * 路径：POST /sm/role/add
 * 对照后端 SysRoleController.java:67-89（返回 Result.success(seqId)）
 * @backend-debt(BD-004) 返回新建角色 64 位雪花主键 seqId
 * @security-debt(SEC-126) SysRoleController.java:67 直绑持久化实体 SmRole（前端以白名单 SaveRolePayload 收敛）
 */
export function addRoleApi(data: SaveRolePayload): Promise<SystemRoleSavedId> {
  return http.post<SystemRoleSavedId>('/sm/role/add', data)
}

/**
 * 修改角色
 * 路径：POST /sm/role/update
 * 对照后端 SysRoleController.java:95-111（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-009) 直绑 SmRole 实体更新，未校验原记录 entId 归属
 * @security-debt(SEC-126) SysRoleController.java:95 直绑持久化实体 SmRole
 */
export function updateRoleApi(data: SaveRolePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/role/update', data)
}

/**
 * 删除角色（单行）
 * 路径：GET /sm/role/delete
 * 对照后端 SysRoleController.java:117-130（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 物理删除角色误用幂等 GET 动词
 * @security-debt(SEC-125) SmRoleMapper.xml:46 按单主键物理删除 sm_role 未附加 ent_id 条件
 */
export function deleteRoleApi(roleId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/role/delete', { roleId })
}

/**
 * 启用角色（单行）
 * 路径：GET /sm/role/enableRole
 * 对照后端 SysRoleController.java:152-160（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 状态修改写操作误用幂等 GET 动词
 * @security-debt(SEC-125) SmRoleMapper.xml:51 更新 sm_role 状态未附加 ent_id 边界条件
 */
export function enableRoleApi(roleId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/role/enableRole', { roleId })
}

/**
 * 停用角色（单行）
 * 路径：GET /sm/role/disableRole
 * 对照后端 SysRoleController.java:182-195（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 状态修改写操作误用幂等 GET 动词
 * @security-debt(SEC-125) SmRoleMapper.xml:56 更新 sm_role 状态未附加 ent_id 边界条件
 */
export function disableRoleApi(roleId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/role/disableRole', { roleId })
}

/**
 * 批量删除角色
 * 路径：POST /sm/role/deleteBatch（请求体为 roleId JSON 数组，对齐旧 RoleGrid.vue:298）
 * 对照后端 SysRoleController.java:136-146（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 批量删除采用 POST 裸传 roleId 数组
 * @security-debt(SEC-125) 循环调用无 ent_id 约束的物理删除 SQL
 */
export function deleteRoleBatchApi(roleIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/role/deleteBatch', roleIds)
}

/**
 * 批量启用角色
 * 路径：POST /sm/role/enableRoleBatch
 * 对照后端 SysRoleController.java:166-176（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @security-debt(SEC-125) 循环更新 sm_role 状态未附加 ent_id 边界条件
 */
export function enableRoleBatchApi(roleIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/role/enableRoleBatch', roleIds)
}

/**
 * 批量停用角色
 * 路径：POST /sm/role/disableRoleBatch
 * 对照后端 SysRoleController.java:200-211（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @security-debt(SEC-125) 循环更新 sm_role 状态未附加 ent_id 边界条件
 */
export function disableRoleBatchApi(roleIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/role/disableRoleBatch', roleIds)
}

/**
 * 查询角色菜单树
 * 路径：GET /sm/role/listRoleMenu
 * 对照后端 SysRoleController.java:258-294
 * @backend-debt(BD-121) checkChose 递归逐节点查库 N+1，且半选父级菜单被置为 checked=true（前端仅提取叶子 checked 规避）
 * @security-debt(SEC-125) SysRoleController.java:258 缺失权限注解
 */
export function listRoleMenuApi(roleId: number | string): Promise<MenuTreeNode[]> {
  return http.get<MenuTreeNode[]>('/sm/role/listRoleMenu', { roleId })
}

/**
 * 保存角色菜单
 * 路径：POST /sm/role/saveRoleMenu
 * 对照后端 SysRoleController.java:217-233（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-120) 以 Map<String, String> 接收逗号拼接 menuIds 并裸调 Long.valueOf（空串将抛异常）
 */
export function saveRoleMenuApi(data: SaveRoleMenuPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/role/saveRoleMenu', data)
}

/**
 * 清空角色菜单
 * 路径：GET /sm/role/clearRelaMenu
 * 对照后端 SysRoleController.java:239-250（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 清空权限关联写操作误用幂等 GET 动词
 * @security-debt(SEC-125) 未校验目标 roleId 所属 entId 即清空角色菜单关系
 */
export function clearRelaMenuApi(roleId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/role/clearRelaMenu', { roleId })
}

/**
 * 分页查询用户及关联角色
 * 路径：GET /sm/user/listAllUserRole
 * 对照后端 SysUserController.java:413-419 与 SmUserMapper.xml:197-242
 * @backend-debt(BD-004) userId/roleId 以 JSON number 下发
 * @backend-debt(BD-123) SmUserMapper.xml:211 在 WHERE 子句写 dsb.state = 1 导致 LEFT JOIN def_staff_base 隐式退化吞行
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
 * 对照后端 SysUserController.java:440-481（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-120) roleIds/userIds 逗号拼接字符串传参且循环单条更新用户冗余角色列
 * @security-debt(SEC-121) SysUserController.java:463 允许请求体传入 entId 覆盖会话租户
 */
export function saveUserRoleApi(data: SaveUserRolePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/saveUserRole', data)
}

/**
 * 清空用户关联角色
 * 路径：GET /sm/user/clearRelaRole
 * 对照后端 SysUserController.java:488-497 与 SmUserRoleServiceImpl.java:71-83（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 清空角色关联写操作误用幂等 GET 动词
 * @backend-debt(BD-123) SmUserRoleServiceImpl.java:71-83 虽带 (entId, userId) 过滤后循环 deleteById 但未加 @Transactional，且 SysUserController.java:492-494 对 getUserInfo(userId) 未判空即调 setHaveRole(0)
 * @security-debt(SEC-121) SysUserController.java:492-494 smUserService.getUserInfo(userId) 未校验目标用户 entId 归属即覆写其 haveRole 状态列
 */
export function clearRelaRoleApi(userId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/user/clearRelaRole', { userId })
}

/**
 * 查询机构列表（角色用户页所属部门下拉）
 * 路径：GET /sm/org/listOrg
 * 对照后端 SysOrgController.java:49-63（无机构时返回无参 Result.success() 即 ""，防腐层归一为空数组）
 * @backend-debt(BD-001) 空结果集返回无参 Result.success() 经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-007) 同一查询接口在 OrgOptionItem[] 与 "" 间多态漂移，此处 Array.isArray 归一化兜底
 * @backend-debt(BD-123) 后端未默认回退会话 getEntId()，旧前端 role_user/Index.vue:323 固定透传 entId: 1
 */
export async function listOrgApi(params?: ListOrgParams): Promise<OrgOptionItem[]> {
  const res = await http.get<OrgOptionItem[] | ''>('/sm/org/listOrg', {
    entId: 1,
    deleteMark: 0,
    ...params
  })
  return Array.isArray(res) ? res : []
}

/**
 * 分页查询用户（权限管理 / 用户流程权限左侧面板）
 * 路径：GET /sm/user/page
 * 对照后端 SysUserController.java:54-57 与 SmUserMapper.xml:124-169
 * @backend-debt(BD-004) userId/entId/orgId 以 JSON number 下发
 * @backend-debt(BD-005) SmUserServiceImpl.java:221-227 对 Map 分页参数裸调 Integer.parseInt
 */
export function pageAuthUserApi(
  params?: AuthUserPageQueryParams
): Promise<PageResult<AuthUserItem>> {
  return http.get<PageResult<AuthUserItem>>('/sm/user/page', { pageNo: 1, pageSize: 10, ...params })
}

/**
 * 复制用户菜单权限（参照赋权）
 * 路径：POST /sm/user/copyUserMenu
 * 对照后端 SysUserController.java:526-544（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-123) 物理全删目标用户既有菜单再拷贝且未核验源/目标用户是否同属当前 entId
 */
export function copyUserMenuApi(data: CopyUserMenuPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/copyUserMenu', data)
}

/**
 * 查询用户菜单树
 * 路径：GET /sm/user/listUserMenu
 * 对照后端 SysUserController.java:569-605
 * @backend-debt(BD-121) SysUserController.java:588-605 checkChose 递归逐节点查库 N+1 且半选父节点标为 checked=true
 */
export function listUserMenuApi(userId: number | string): Promise<MenuTreeNode[]> {
  return http.get<MenuTreeNode[]>('/sm/user/listUserMenu', { userId })
}

/**
 * 保存用户菜单
 * 路径：POST /sm/user/saveUserMenu
 * 对照后端 SysUserController.java:504-520（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-120) 以 Map<String, String> 接收逗号拼接 menuIds 并裸调 Long.valueOf
 */
export function saveUserMenuApi(data: SaveUserMenuPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/saveUserMenu', data)
}

/**
 * 清空用户菜单
 * 路径：GET /sm/user/clearUserMenu
 * 对照后端 SysUserController.java:550-561（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 清空菜单关联写操作误用幂等 GET 动词
 */
export function clearUserMenuApi(userId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/user/clearUserMenu', { userId })
}

/**
 * 查询角色流程树
 * 路径：GET /sm/auth/listRoleWf
 * 对照后端 DataAuthController.java:197-214,255-275
 * @backend-debt(BD-121) DataAuthController.java:176,255-275 将分类 wfCateId 当作 wf_id 查询引发碰撞误勾（LI-070）且覆写分类 sort
 * @security-debt(SEC-120) DataAuthController.java:197 缺失权限注解
 */
export function listRoleWfApi(roleId: number | string): Promise<FlowTreeNode[]> {
  return http.get<FlowTreeNode[]>('/sm/auth/listRoleWf', { roleId })
}

/**
 * 保存角色流程权限
 * 路径：POST /sm/auth/saveRoleWf
 * 对照后端 DataAuthController.java:54-70（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-120) DataAuthController.java:60-65 对 wfIdsStr 重复解析两次（for 循环 + Stream）导致重复写入 wfId
 * @security-debt(SEC-120) DataAuthController.java:67 允许请求体显式传入 entId 覆盖当前会话租户
 */
export function saveRoleWfApi(data: SaveRoleWfPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/auth/saveRoleWf', data)
}

/**
 * 清空角色流程权限
 * 路径：GET /sm/auth/clearRoleWf
 * 对照后端 DataAuthController.java:122-128（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 清空角色流程权限误用幂等 GET 动词
 */
export function clearRoleWfApi(roleId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/auth/clearRoleWf', { roleId })
}

/**
 * 查询角色某流程的机构范围列表（全量，前端分页）
 * 路径：GET /sm/role/pageRoleMenuOrg
 * 对照后端 SysRoleController.java:313-331 与 SmRoleWfOrgMapper.xml:32-52
 * @backend-debt(BD-005) 接口命名 page* 却在 SysRoleController.java:324 注释分页，直接返回全量数组
 * @backend-debt(BD-122) SmRoleWfOrgMapper.xml:32-52 漏写 sm_org.ent_id 隔离且使用 NOT IN (SELECT up_org_id) 存在 NULL 三值陷阱
 * @security-debt(SEC-125) SysRoleController.java:313 缺失权限注解
 */
export function pageRoleMenuOrgApi(params: PageRoleMenuOrgParams): Promise<RoleWfOrgItem[]> {
  return http.get<RoleWfOrgItem[]>('/sm/role/pageRoleMenuOrg', params)
}

/**
 * 保存角色某流程的机构范围
 * 路径：POST /sm/auth/saveRoleWfOrg
 * 对照后端 DataAuthController.java:72-91（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-120) 以逗号拼接 orgIds 字符串传参并裸调 Long.valueOf
 * @security-debt(SEC-120) DataAuthController.java:72 完全缺失权限注解且 :80 允许请求体传入 entId 跨企篡改数据权限
 */
export function saveRoleWfOrgApi(data: SaveRoleWfOrgPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/auth/saveRoleWfOrg', data)
}

/**
 * 查询用户流程树
 * 路径：GET /sm/auth/listUserWf
 * 对照后端 DataAuthController.java:216-247,277-298
 * @backend-debt(BD-121) DataAuthController.java:277-298 分类节点与叶子流程节点 ID 混查引发跨层误勾（LI-073）
 * @security-debt(SEC-120) DataAuthController.java:216 缺失权限注解
 */
export function listUserWfApi(params: ListUserWfParams): Promise<FlowTreeNode[]> {
  return http.get<FlowTreeNode[]>('/sm/auth/listUserWf', params)
}

/**
 * 保存用户流程权限
 * 路径：POST /sm/auth/saveUserWf
 * 对照后端 DataAuthController.java:97-116（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-120) 以逗号拼接 wfIds 字符串传参并裸调 Long.valueOf
 * @security-debt(SEC-120) DataAuthController.java:111 允许请求体显式传入 entId 覆盖当前会话租户
 */
export function saveUserWfApi(data: SaveUserWfPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/auth/saveUserWf', data)
}

/**
 * 清空用户流程权限（LI-072 修复接口）
 * 路径：GET /sm/auth/clearUserWf
 * 对照后端 DataAuthController.java:134-140（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 清空用户流程权限写操作误用幂等 GET 动词（旧前端曾误调 clearRoleWf，见 LI-072）
 */
export function clearUserWfApi(params: ClearUserWfParams): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/auth/clearUserWf', params)
}
