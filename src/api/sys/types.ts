/**
 * 系统认证与基础接口类型定义
 * 来源后端：SysLoginController.java, SysUserController.java, SysMenuController.java, StaffPartTimeDto.java
 * 来源旧前端：src/views/auth/Login.vue, src/store/modules/frame/auth/index.js
 */

export interface LoginParams {
  loginCode: string
  loginPwd?: string
  clientType?: string
}

export interface LoginTokenData {
  token: string
  jwtToken: string
  isTemporary?: boolean
  days?: number
  expire?: number
}

/** 兼职多岗位信息（LI-049 / StaffPartTimeDto.java） */
export interface StaffPartTimeJob {
  seqId?: number | string
  staffId?: number | string
  orgId?: number | string
  superiorId?: number | string
  postId?: number | string
  stationId?: number | string
  company?: string
  project?: string
  deleteMark?: number
  orgName?: string
  superior?: string
  stationName?: string
}

/** 登录响应：普通账号直接返回 TokenData，兼职多岗位返回岗位数组（LI-049） */
export type LoginResult = LoginTokenData | StaffPartTimeJob[]

export interface SelectJobLoginParams extends LoginParams {
  partTimeJobId: number | string
}

export interface SwitchJobParams {
  loginCode: string
  partTimeJobId: number | string
  clientType?: string
}

/** 角色简要信息（后端 sys/dto/RoleDto.java：仅 roleId/roleName） */
export interface RoleDto {
  roleId: number | string
  roleName: string
}

/**
 * 当前登录用户信息
 * 对齐后端 SmUserExtend.java 与旧前端 Sidebar.vue / 流程状态机
 * 字段来源：SmUser.java（userId/staffId/entId/orgId/userName/loginCode/userType/avatarId/
 * loginTimes/lastTime/chgPwdTime/createTime/lastLoginPartTimeJob）+ SmUserExtend.java
 * （isAdmin/online/staffName/entName/orgName/mobile/stationName/roles/entCode/entShortName/
 * logoId/orgCode/provinceId/webSite/email/hasAuth/roleDtoList）
 * roleId 为兼容既有读取点保留（后端 getCurrUser 不下发该字段，读取恒为 undefined）
 */
export interface UserInfo {
  userId: number | string
  userName: string
  loginCode: string
  staffId?: number | string
  staffName?: string
  isAdmin?: number
  userType?: number | string
  entId?: number | string
  entName?: string
  entCode?: string
  entShortName?: string
  /** 企业 Logo 文件 ID（SmUserExtend.java:67，旧前端 Header.vue:69） */
  logoId?: number | string
  orgId?: number | string
  orgName?: string
  orgCode?: string
  stationName?: string
  roles?: string
  roleDtoList?: RoleDto[]
  /** 企业省份 ID（SmUserExtend.java:77） */
  provinceId?: number | string
  /** 兼容既有读取点（后端未下发，恒为 undefined） */
  roleId?: number | string
  avatarId?: number | string
  avatarPath?: string
  mobile?: string
  email?: string
  online?: number
  hasAuth?: number
  webSite?: string
  lastLoginPartTimeJob?: number | string
  chgPwdTime?: string
  createTime?: string
  lastTime?: string
  loginTimes?: number
}

/**
 * 导航菜单节点
 * 字段来源：后端 sys/dto/MenuNode.java（extends SmMenu + subMenus + checked），
 * 旧前端 src/containers/Full.vue:29 消费 subMenus || []（LI-053）
 */
export interface MenuNode {
  menuId: number | string
  menuCode?: string
  menuName: string
  menuUrl?: string
  menuIcon?: string
  menuType?: number
  upperMenuId?: number | string
  sort?: number
  state?: number
  isLeaf?: number
  perms?: string
  subMenus?: MenuNode[]
  checked?: boolean
}

export interface NavData {
  menus: MenuNode[]
  permissions: string[]
}
