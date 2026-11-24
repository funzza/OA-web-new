/**
 * 权限与路由鉴权核心模块
 * 依据：docs/decisions.md (D15) 及旧前端 D:\hf-project\oa\frontend\src\interceptor\index.js
 */

import {
  ref,
  watchEffect,
  type Directive,
  type DirectiveBinding,
  type Ref,
  type WatchStopHandle
} from 'vue'
import { IGNORE_AUTH_PAGES, IGNORE_LOGIN_PAGES } from './whitelist'

export * from './whitelist'
export * from './session'
export * from './parentMenuAuthGuard'

/**
 * 规范化路由路径（纯函数）：
 * 1. 移除开头的 '#'
 * 2. 移除 '?' 及其后的 query 查询串
 * 3. 移除多余首尾空格
 * 4. 确保以 '/' 开头且不以 '/' 结尾（根路径除外）
 * 5. 转换为全小写
 */
export function normalizeRoutePath(rawPath: string | null | undefined): string {
  if (!rawPath) return '/'
  let path = rawPath.trim()
  if (path.startsWith('#')) {
    path = path.slice(1).trim()
  }
  const queryIndex = path.indexOf('?')
  if (queryIndex > -1) {
    path = path.slice(0, queryIndex).trim()
  }
  if (!path.startsWith('/')) {
    path = '/' + path
  }
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1)
  }
  return path.toLowerCase()
}

/**
 * 按 '/' 分段前缀匹配判断（D15 核心判定）：
 * 消除旧 includes 子串泄漏：'/flow/holidayXxx' 不会误判命中 '/flow/holiday'，
 * 仅当全等或后接 '/' 分段（如 '/flow/holiday/123'）时命中。
 */
export function isPathSegmentMatched(routePath: string, pattern: string): boolean {
  const normRoute = normalizeRoutePath(routePath)
  const normPattern = normalizeRoutePath(pattern)

  if (normRoute === normPattern) {
    return true
  }
  return normRoute.startsWith(normPattern + '/')
}

/** 检查路由是否属于免登录页面（支持分段匹配与大小写不敏感） */
export function isIgnoreLoginRoute(
  routePath: string,
  whitelist: readonly string[] = IGNORE_LOGIN_PAGES
): boolean {
  return whitelist.some((item) => isPathSegmentMatched(routePath, item))
}

/**
 * 检查路由是否命中免授权白名单（SEC-028 收紧为默认精确路径匹配，
 * 杜绝未来新增子路径如 /info/detail/audit 自动继承父白名单免鉴权）
 */
export function isIgnoreAuthRoute(
  routePath: string,
  whitelist: readonly string[] = IGNORE_AUTH_PAGES
): boolean {
  const normRoute = normalizeRoutePath(routePath)
  return whitelist.some((pattern) => normalizeRoutePath(pattern) === normRoute)
}

export interface MenuItemLike {
  menuUrl?: string | null
  state?: number | string
  subMenus?: MenuItemLike[]
}

/**
 * 递归扁平化菜单树中所有启用（state == 1）的有效菜单节点
 */
export function flattenEnabledMenus<T extends MenuItemLike>(menus: T[]): T[] {
  const result: T[] = []
  function walk(list: T[]) {
    for (const item of list) {
      if (Number(item.state) === 1) {
        result.push(item)
        if (item.subMenus && Array.isArray(item.subMenus)) {
          walk(item.subMenus as T[])
        }
      }
    }
  }
  walk(menus)
  return result
}

/**
 * 检查当前路由是否在已授权菜单列表中
 * 命中条件：菜单 state === 1 且 menuUrl 规范化后与当前路由全等
 */
export function isMenuRouteAuthed(
  routePath: string,
  menuList: ReadonlyArray<MenuItemLike> | null | undefined
): boolean {
  if (!menuList || menuList.length === 0) return false
  const normRoute = normalizeRoutePath(routePath)

  return menuList.some((item) => {
    if (Number(item.state) !== 1) return false
    if (!item.menuUrl) return false
    return normalizeRoutePath(item.menuUrl) === normRoute
  })
}

/**
 * 综合判定页面是否具备访问权限（D15 软拦截逻辑）：
 * 1. 免登路由直接放行
 * 2. 命中 46 条白名单（分段前缀匹配）放行
 * 3. 命中已授权的有效菜单（menuUrl 全等）放行
 */
export function isRouteAuthed(
  routePath: string,
  menuList?: ReadonlyArray<MenuItemLike> | null
): boolean {
  if (isIgnoreLoginRoute(routePath)) return true
  if (isIgnoreAuthRoute(routePath)) return true
  return isMenuRouteAuthed(routePath, menuList)
}

/**
 * 按钮/操作权限码检查（大小写不敏感全等匹配）
 * @param requiredCode - 所需权限码或权限码列表（满足其一即通过）
 * @param ownedPermissions - 用户持有的权限码集合
 */
export function hasPermission(
  requiredCode: string | string[] | null | undefined,
  ownedPermissions: ReadonlyArray<string> | null | undefined
): boolean {
  if (!requiredCode) return true
  if (!ownedPermissions || ownedPermissions.length === 0) return false

  const ownedSet = new Set(ownedPermissions.map((p) => String(p).toLowerCase().trim()))

  if (Array.isArray(requiredCode)) {
    return requiredCode.some((code) => ownedSet.has(String(code).toLowerCase().trim()))
  }
  return ownedSet.has(String(requiredCode).toLowerCase().trim())
}

/**
 * 全局状态获取注入器（用于在 composable / directive 中获取 store 状态，避免强循环依赖）
 */
export interface PermissionStateAccessor {
  getPermissions: () => string[]
  getMenuList: () => MenuItemLike[]
}

let activeAccessor: PermissionStateAccessor = {
  getPermissions: () => [],
  getMenuList: () => []
}
const accessorVersion = ref<number>(0)

export function configurePermissionAccessor(accessor: PermissionStateAccessor): void {
  activeAccessor = accessor
  accessorVersion.value += 1
}

/**
 * usePermission Composable
 */
export function usePermission() {
  return {
    hasPermission: (code: string | string[]) =>
      hasPermission(code, activeAccessor.getPermissions()),
    isRouteAuthed: (path: string) => isRouteAuthed(path, activeAccessor.getMenuList()),
    isIgnoreAuthRoute,
    isIgnoreLoginRoute,
    normalizeRoutePath
  }
}

interface PermissionDirectiveRecord {
  requiredRef: Ref<string | string[] | undefined>
  anchor: Comment | null
  stop: WatchStopHandle
}

const permissionRecords = new WeakMap<HTMLElement, PermissionDirectiveRecord>()

function syncPermissionElement(
  el: HTMLElement,
  record: PermissionDirectiveRecord,
  permitted: boolean
): void {
  if (!permitted) {
    if (el.parentNode) {
      const anchor = record.anchor ?? document.createComment('v-permission')
      record.anchor = anchor
      el.parentNode.replaceChild(anchor, el)
    } else if (!record.anchor) {
      el.style.display = 'none'
    }
    return
  }

  if (record.anchor && record.anchor.parentNode) {
    record.anchor.parentNode.replaceChild(el, record.anchor)
    record.anchor = null
  } else if (!record.anchor && el.style.display === 'none') {
    el.style.display = ''
  }
}

/**
 * v-permission 自定义指令（SEC-029）：
 * mounted 中通过 watchEffect 主动订阅响应式权限集合（authStore.permissions）与访问器版本，
 * 即便模板采用静态绑定 v-permission="'sys:user:add'" 且父组件未重渲染，撤权/赋权也会即时同步 DOM；
 * unmounted 中停止 effect 并清理注释占位锚点，杜绝监听器泄漏。
 */
export const permissionDirective: Directive<HTMLElement, string | string[]> = {
  mounted(el: HTMLElement, binding: DirectiveBinding<string | string[]>) {
    const requiredRef = ref<string | string[] | undefined>(binding.value)
    const record: PermissionDirectiveRecord = {
      requiredRef,
      anchor: null,
      stop: () => {}
    }
    record.stop = watchEffect(
      () => {
        void accessorVersion.value
        const value = requiredRef.value
        const permitted = !value || hasPermission(value, activeAccessor.getPermissions())
        syncPermissionElement(el, record, permitted)
      },
      { flush: 'sync' }
    )
    permissionRecords.set(el, record)
  },
  updated(el: HTMLElement, binding: DirectiveBinding<string | string[]>) {
    const record = permissionRecords.get(el)
    if (record) {
      record.requiredRef.value = binding.value
    }
  },
  unmounted(el: HTMLElement) {
    const record = permissionRecords.get(el)
    if (!record) return
    record.stop()
    if (record.anchor?.parentNode) {
      record.anchor.parentNode.removeChild(record.anchor)
    }
    record.anchor = null
    permissionRecords.delete(el)
  }
}
