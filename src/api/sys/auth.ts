/**
 * 系统认证与基础鉴权接口函数
 * 来源后端：SysLoginController.java, SysUserController.java, SysMenuController.java
 * 来源旧前端：src/store/modules/frame/auth/index.js
 */

import { http } from '@/core/http'
import type {
  LoginParams,
  LoginResult,
  LoginTokenData,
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
export function getCurrUserApi(): Promise<UserInfo> {
  return http.get<UserInfo>('/sm/user/getCurrUser')
}

/**
 * 获取当前用户菜单树与权限码列表
 * 后端：SysMenuController.java:43-69 (@GetMapping("/nav"))
 * 旧前端：src/store/modules/frame/auth/index.js:83
 */
export function getNavMenuApi(): Promise<NavData> {
  return http.get<NavData>('/sm/menu/nav')
}

/**
 * 获取当前登录用户可选兼职岗位列表
 * 后端：SysUserController.java:607-608 (@GetMapping("/availablePartTimeJobs"))
 * 旧前端：src/components/Sidebar/Sidebar.vue:265
 */
export function getAvailablePartTimeJobsApi(): Promise<StaffPartTimeJob[]> {
  return http.get<StaffPartTimeJob[]>('/sm/user/availablePartTimeJobs')
}
