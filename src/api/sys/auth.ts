/**
 * 系统认证与基础鉴权接口函数
 * 来源后端：SysLoginController.java, SysUserController.java, SysMenuController.java
 * 来源旧前端：src/store/modules/frame/auth/index.js
 */

import { http, type OaRequestOptions } from '@/core/http'
import type {
  LoginParams,
  LoginResult,
  LoginTokenData,
  MenuNode,
  NavData,
  SelectJobLoginParams,
  StaffPartTimeJob,
  SwitchJobParams,
  UserInfo
} from './types'

/**
 * 用户登录
 * 后端：SysLoginController.java:152-211 (@PostMapping("/login"))
 * 旧前端：src/store/modules/frame/auth/index.js:22
 * LI-049：当账号存在兼职岗位时返回 List<StaffPartTimeDto> 数组
 */
export function loginApi(params: LoginParams): Promise<LoginResult> {
  return http.post<LoginResult>('/sm/login', params)
}

/**
 * 兼职多岗位选岗登录
 * 后端：SysLoginController.java:214-235 (@PostMapping("/selectJobLogin"))
 * LI-049 补齐接通
 */
export function selectJobLoginApi(params: SelectJobLoginParams): Promise<LoginTokenData> {
  return http.post<LoginTokenData>('/sm/selectJobLogin', params)
}

/**
 * 切换兼职岗位
 * 后端：SysLoginController.java:366-391 (@PostMapping("/switchPartTimeJob"))
 * LI-049 补齐接通
 */
export function switchPartTimeJobApi(params: SwitchJobParams): Promise<LoginTokenData | void> {
  return http.post<LoginTokenData | void>('/sm/switchPartTimeJob', params)
}

/**
 * 退出登录
 * 后端：SysLoginController.java:243-251 (@PostMapping("/logout"))
 * 旧前端：src/store/modules/frame/auth/index.js:65
 */
export function logoutApi(showError: boolean = false): Promise<void> {
  return http.post<void>('/sm/logout', null, { showError })
}

/**
 * 服务端会话存活检查
 * 后端：SysLoginController.java:258-271 (@GetMapping("/checkLogin"))
 * 旧前端：src/store/modules/frame/auth/index.js:54
 */
export function checkLoginApi(): Promise<boolean> {
  return http.get<boolean>('/sm/checkLogin', undefined, {
    showError: false
  })
}

/**
 * 获取当前登录用户信息
 * 后端：SysUserController.java:62-69 (@GetMapping("/getCurrUser"))
 * 旧前端：src/store/modules/frame/auth/index.js:75
 */
export function getCurrUserApi(options?: OaRequestOptions): Promise<UserInfo> {
  return options
    ? http.get<UserInfo>('/sm/user/getCurrUser', undefined, options)
    : http.get<UserInfo>('/sm/user/getCurrUser')
}

/**
 * 递归把非数组的 subMenus（真机实测叶子节点为空字符串 ""，也可能为 null）归一为 []
 * 对齐旧前端 src/containers/Full.vue:29 的 `item.subMenus || []`（LI-053）
 * 入参为 unknown：响应可能整体不是数组（旧 store 未做防护），此处统一收敛为 []
 */
export function normalizeMenuNodes(nodes: unknown): MenuNode[] {
  if (!Array.isArray(nodes)) {
    return []
  }
  return nodes.map((node: unknown) => normalizeMenuNode(node))
}

/** 单个菜单节点归一：透传除 subMenus 外的全部字段，subMenus 递归归一为数组 */
function normalizeMenuNode(node: unknown): MenuNode {
  const item = (node ?? {}) as MenuNode
  return {
    ...item,
    subMenus: normalizeMenuNodes(item.subMenus)
  }
}

/**
 * 获取当前用户菜单树与权限码列表
 * 后端：SysMenuController.java:43-69 (@GetMapping("/nav"))
 * 旧前端：src/store/modules/frame/auth/index.js:83
 * LI-053：返回前归一 subMenus，调用方可放心按数组使用
 */
export async function getNavMenuApi(options?: OaRequestOptions): Promise<NavData> {
  const nav = options
    ? await http.get<NavData>('/sm/menu/nav', undefined, options)
    : await http.get<NavData>('/sm/menu/nav')
  if (!nav || typeof nav !== 'object') {
    return nav
  }
  return { ...nav, menus: normalizeMenuNodes(nav.menus) }
}

/**
 * 获取当前登录用户可选兼职岗位列表
 * 后端：SysUserController.java:607-608 (@GetMapping("/availablePartTimeJobs"))
 * 旧前端：src/components/Sidebar/Sidebar.vue:265
 */
export function getAvailablePartTimeJobsApi(): Promise<StaffPartTimeJob[]> {
  return http.get<StaffPartTimeJob[]>('/sm/user/availablePartTimeJobs')
}
