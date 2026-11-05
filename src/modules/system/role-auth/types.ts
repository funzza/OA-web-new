/**
 * 系统角色与权限矩阵管理模块类型定义
 * 线级契约类型统一定义于 src/api/system/roleAuth.ts，此处仅做视图模型别名与初始查询参数收敛
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

export type {
  RoleItem,
  RolePageQueryParams,
  SaveRolePayload,
  MenuTreeNode,
  SaveRoleMenuPayload,
  UserRoleItem,
  UserRolePageQueryParams,
  SaveUserRolePayload,
  OrgOptionItem,
  ListOrgParams,
  AuthUserItem,
  AuthUserPageQueryParams,
  CopyUserMenuPayload,
  SaveUserMenuPayload,
  FlowTreeNode,
  SaveRoleWfPayload,
  RoleWfOrgItem,
  PageRoleMenuOrgParams,
  SaveRoleWfOrgPayload,
  WfAuthType,
  ListUserWfParams,
  SaveUserWfPayload,
  ClearUserWfParams
} from '@/api/system/roleAuth'

/** 菜单权限树面板主体模式：角色 / 用户 */
export type MenuAuthMode = 'role' | 'user'

/** 流程权限树面板主体模式：角色 / 用户 */
export type FlowAuthMode = 'role' | 'user'

/** 用户选择列表面板模式：单选（流程权限页） / 多选（权限管理页赋权目标） */
export type UserSelectMode = 'single' | 'multi'

/** 角色批量操作类型：1 删除 / 2 启用 / 3 停用 */
export type RoleBatchOptionType = 1 | 2 | 3

/** 角色管理查询初始参数（对齐旧 role/RoleGrid.vue:94-100） */
export const DEFAULT_ROLE_QUERY = {
  pageNo: 1,
  pageSize: 10,
  entId: '',
  roleName: '',
  state: ''
}

/** 角色菜单页角色列表查询初始参数（对齐旧 role_menu/RoleGrid.vue:64-70，state 传空串） */
export const DEFAULT_ROLE_MENU_ROLE_QUERY = {
  pageNo: 1,
  pageSize: 10,
  entId: '',
  roleName: '',
  state: ''
}

/** 角色流程权限页角色列表查询初始参数（对齐旧 role_auth/RoleGrid.vue:78-85，只列启用角色） */
export const DEFAULT_ROLE_AUTH_ROLE_QUERY = {
  pageNo: 1,
  pageSize: 10,
  entId: '',
  roleName: '',
  state: 1,
  deleteMark: 0
}

/** 角色用户页用户查询初始参数（对齐旧 role_user/Index.vue 查询字段） */
export const DEFAULT_USER_ROLE_QUERY = {
  pageNo: 1,
  pageSize: 10,
  userName: '',
  orgId: '',
  haveRole: ''
}

/** 角色用户页角色选择弹窗查询初始参数（对齐旧 role_user/Index.vue:156-161） */
export const DEFAULT_ROLE_PICKER_QUERY = {
  pageNo: 1,
  pageSize: 10,
  entId: '',
  roleName: ''
}

/** 权限管理页用户查询初始参数（对齐旧 auth_manage/UserGrid.vue:88-96） */
export const DEFAULT_AUTH_USER_QUERY = {
  pageNo: 1,
  pageSize: 10,
  entId: '',
  loginName: '',
  hasAuth: '',
  state: 1,
  deleteMark: 0
}

/** 用户流程权限页用户查询初始参数（对齐旧 user_auth/RoleGrid.vue:73-80） */
export const DEFAULT_USER_WF_USER_QUERY = {
  pageNo: 1,
  pageSize: 10,
  entId: '',
  loginName: '',
  state: 1,
  deleteMark: 0
}

/** 权限复制源用户查询初始参数（对齐旧 PageUserModal.vue:150-157，只列已赋权用户） */
export const DEFAULT_COPY_SOURCE_QUERY = {
  pageNo: 1,
  pageSize: 5,
  entId: '',
  loginName: '',
  state: 1,
  deleteMark: 0,
  hasAuth: 1
}
