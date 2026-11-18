/**
 * 绩效部分权限角色判定（任务卡 T-0037「地基」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/performance/setting/EmployeeSetting.vue:359-369（checkAuthority：
 *   遍历 userInfo.roleDtoList，命中 roleName === '绩效考核表配置角色' 即
 *   isPartialAuthority = true，后续列表调用 pageListByOrgId 并以本部门
 *   orgId 过滤）。
 * roleName 来源：新仓用户状态 src/stores/auth.ts 的 authStore.userInfo.roleDtoList
 * （类型见 src/api/sys/types.ts:48-53 RoleDto / :80 roleDtoList）。
 */

import { useAuthStore } from '@/stores/auth'

/** 部分权限角色名（与旧系统权限码/角色名严格一致） */
export const PARTIAL_AUTHORITY_ROLE_NAME = '绩效考核表配置角色'

/** 角色最小结构（兼容 RoleDto，便于纯函数测试） */
export interface RoleNameLike {
  roleId?: number | string
  roleName?: string
  roleCode?: string
}

/**
 * 纯函数：角色列表是否命中部分权限角色。
 * 对照旧 for 循环命中即 break 的语义（some 等价）；列表缺失/非数组时返回 false
 * （旧代码此处会因 roleList undefined 抛错，属不可达路径，新实现防御化处理）。
 */
export function hasPartialAuthorityRole(roleList?: RoleNameLike[] | null): boolean {
  return (
    Array.isArray(roleList) &&
    roleList.some((role) => role?.roleName === PARTIAL_AUTHORITY_ROLE_NAME)
  )
}

/** 当前登录用户是否为绩效部分权限角色（页面 setup 内调用） */
export function isPartialAuthority(): boolean {
  const authStore = useAuthStore()
  return hasPartialAuthorityRole(authStore.userInfo?.roleDtoList as RoleNameLike[] | null)
}
