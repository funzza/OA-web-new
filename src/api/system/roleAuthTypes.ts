/**
 * 系统角色与权限矩阵管理模块接口类型（T-0077 从 roleAuth.ts 拆分）
 * 拆分原因：D18 单文件 400 有效行门禁；由 roleAuth.ts 以 export * 重导出，业务侧导入路径不变。
 * 对照后端（只读）：
 * - SysRoleController.java:48-331、SmRole.java、SmRoleExtend.java、SmRoleMapper.xml:24-59、SmRoleWfOrgMapper.xml:32-52
 * - SysUserController.java:54-57,413-605、UserRoleInfoDto.java、RoleDto.java、SmUserMapper.xml:84-242
 * - SysOrgController.java:49-63、OrgIdAndNameDto.java:11-12
 * - DataAuthController.java:54-298、Node.java:16-23
 */

/** 角色新增写接口返回的雪花主键或后端空串兜底类型（对照 BD-004 Long 主键与 BD-001 空串契约） */
export type SystemRoleSavedId = number | string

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

/** 复制用户菜单权限请求体 */
export interface CopyUserMenuPayload {
  fromUserId: number | string
  toUserId: string
}

/** 保存用户菜单请求体 */
export interface SaveUserMenuPayload {
  userId: number | string
  menuIds: string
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

/** 保存角色流程权限请求体（wfIds 为逗号拼接的叶子流程 id） */
export interface SaveRoleWfPayload {
  roleId: number | string
  wfIds: string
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

/** 保存角色某流程机构范围请求体 */
export interface SaveRoleWfOrgPayload {
  orgIds: string
  roleId: number | string
  wfId: number | string
}

/** 用户流程权限类型：1 发起权限 / 2 查询权限 */
export type WfAuthType = 1 | 2

/** 查询用户流程树参数 */
export interface ListUserWfParams {
  userId: number | string
  wfAuthType: WfAuthType
}

/** 保存用户流程权限请求体 */
export interface SaveUserWfPayload {
  userId: number | string
  wfIds: string
  wfAuthType: WfAuthType
}

/** 清空用户流程权限参数（LI-072：严禁误调 clearRoleWf） */
export interface ClearUserWfParams {
  userId: number | string
  wfAuthType: WfAuthType
}
