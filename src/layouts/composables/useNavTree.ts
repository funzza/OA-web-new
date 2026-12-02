/**
 * 侧栏导航菜单树转换与路径匹配 Composable
 * 对应旧前端：src/containers/Full.vue 与 src/components/Sidebar/
 * T-0103：补齐未直挂菜单树的流程单/详情子路由回退父菜单推导与全量授权菜单扁平化（供 Ctrl+K 命令面板检索）。
 */

import { computed } from 'vue'
import { useRoute, type LocationQueryValue } from 'vue-router'
import type { MenuNode } from '@/api'
import { useAuthStore } from '@/stores/auth'

export interface NavMenuItem {
  id: string | number
  name: string
  /** 剥离 ?query 后的规范化路径（供鉴权与祖先链匹配） */
  path: string
  /** 保留原始 ?query 查询串的完整跳转目标（如 /info/index?bigCate=2） */
  target: string
  isExternal: boolean
  icon?: string
  children?: NavMenuItem[]
}

export interface FlattenedNavMenuItem {
  id: string | number
  name: string
  path: string
  target: string
  isExternal: boolean
  /** 父级目录链路，例如 ['流程', '新建流程'] */
  groupPath: string[]
}

export interface NormalizedMenuPath {
  path: string
  target: string
  isExternal: boolean
}

export type NavQueryValue =
  LocationQueryValue | LocationQueryValue[] | number | string | null | undefined

export type NavRouteQuery = Readonly<Record<string, NavQueryValue>>

export interface NavMatchResult {
  activeMenuPath: string
  ancestors: NavMenuItem[]
}

/**
 * 规范化 menuUrl 为 Vue Router 路径与完整跳转目标
 * 1. 外链（http:// 或 https://）保持原样并标记 isExternal
 * 2. 移除前导 #/ 或 #
 * 3. path 剥离 ?query 供鉴权与祖先链匹配；target 保留规范化路径 + 原始 ?query 供导航不丢参
 * 4. 确保路径以 / 开头，无多余尾部 /
 */
export function normalizeMenuPath(url?: string | null): NormalizedMenuPath {
  if (!url || !url.trim() || url.trim() === '#') {
    return { path: '', target: '', isExternal: false }
  }

  const trimmed = url.trim()
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return { path: trimmed, target: trimmed, isExternal: true }
  }

  let clean = trimmed
  if (clean.startsWith('#/')) {
    clean = clean.slice(1)
  } else if (clean.startsWith('#')) {
    clean = clean.slice(1)
  }

  const queryIdx = clean.indexOf('?')
  let rawPath = clean
  let rawQuery = ''
  if (queryIdx !== -1) {
    rawPath = clean.slice(0, queryIdx)
    const suffix = clean.slice(queryIdx)
    rawQuery = suffix.length > 1 ? suffix : ''
  }

  if (!rawPath) {
    return { path: '', target: '', isExternal: false }
  }

  if (!rawPath.startsWith('/')) {
    rawPath = `/${rawPath}`
  }

  if (rawPath.length > 1 && rawPath.endsWith('/')) {
    rawPath = rawPath.slice(0, -1)
  }

  return {
    path: rawPath,
    target: rawQuery ? `${rawPath}${rawQuery}` : rawPath,
    isExternal: false
  }
}

/**
 * 递归转换并过滤只保留 state === 1 的菜单节点
 */
export function transformMenuTree(nodes: MenuNode[]): NavMenuItem[] {
  const result: NavMenuItem[] = []

  for (const node of nodes) {
    if (Number(node.state) !== 1) {
      continue
    }

    const { path, target, isExternal } = normalizeMenuPath(node.menuUrl)
    let children: NavMenuItem[] | undefined

    if (node.subMenus && node.subMenus.length > 0) {
      const childItems = transformMenuTree(node.subMenus)
      if (childItems.length > 0) {
        children = childItems
      }
    }

    result.push({
      id: node.menuId ?? path,
      name: node.menuName ?? '',
      path,
      target,
      isExternal,
      icon: node.menuIcon,
      children
    })
  }

  return result
}

/**
 * 扁平化导出当前用户所有可导航的已授权叶子菜单项（供 Ctrl+K 命令面板模糊检索）
 */
export function flattenNavMenuItems(
  items: NavMenuItem[],
  parentNames: string[] = []
): FlattenedNavMenuItem[] {
  const result: FlattenedNavMenuItem[] = []

  for (const item of items) {
    if (item.children && item.children.length > 0) {
      const nextParents = item.name ? [...parentNames, item.name] : parentNames
      result.push(...flattenNavMenuItems(item.children, nextParents))
    } else if (item.path) {
      result.push({
        id: item.id,
        name: item.name,
        path: item.path,
        target: item.target || item.path,
        isExternal: item.isExternal,
        groupPath: [...parentNames]
      })
    }
  }

  return result
}

/**
 * 根据当前路径在菜单树中查找祖先链条（用于面包屑）
 */
export function findMenuAncestors(items: NavMenuItem[], targetPath: string): NavMenuItem[] | null {
  const normalizedTarget = targetPath.toLowerCase()

  for (const item of items) {
    if (!item.isExternal && item.path && item.path.toLowerCase() === normalizedTarget) {
      return [item]
    }

    if (item.children && item.children.length > 0) {
      const subAncestors = findMenuAncestors(item.children, targetPath)
      if (subAncestors) {
        return [item, ...subAncestors]
      }
    }
  }

  return null
}

function readFirstQueryScalar(value: NavQueryValue): string {
  if (Array.isArray(value)) {
    const first = value[0]
    return first == null ? '' : String(first).trim()
  }
  if (value == null) return ''
  return String(value).trim()
}

/** 判断流程路由 query 标识是否有效（严防后端空串 ""、'0'、'null' 误判） */
function hasValidPositiveId(value: NavQueryValue): boolean {
  const scalar = readFirstQueryScalar(value)
  if (!scalar) return false
  const lower = scalar.toLowerCase()
  return lower !== '0' && lower !== 'null' && lower !== 'undefined'
}

/** 详情/编辑子路由到父级菜单候选链的静态映射 */
const SUB_ROUTE_FALLBACK_MAP: Readonly<Record<string, readonly string[]>> = {
  '/project/detail': ['/project/index', '/project/maintain'],
  '/project/detailindex': ['/project/index', '/project/maintain'],
  '/project/detailprojectedit': ['/project/index', '/project/maintain'],
  '/project/edit': ['/project/index', '/project/maintain'],
  '/bid/detail': ['/bid/index', '/bid/manage'],
  '/bid/edit': ['/bid/index', '/bid/manage'],
  '/info/detail': ['/info/index', '/info/manage', '/info/unreadmsg'],
  '/info/edit': ['/info/index', '/info/manage'],
  '/info/update': ['/info/index', '/info/manage'],
  '/detectionservicemanagement/detail': ['/detectionServiceManagement/index'],
  '/car/carusedetail': ['/car/caruse']
}

/**
 * 为未直接挂在菜单树中的流程单与详情子路由推导回退父菜单候选链（按优先级排列）
 */
export function getFallbackParentPaths(
  routePath: string,
  query: NavRouteQuery = {},
  metaParentMenu?: string | readonly string[]
): string[] {
  const candidates: string[] = []
  const pushUnique = (path: string): void => {
    const clean = normalizeMenuPath(path).path
    if (clean && !candidates.includes(clean)) {
      candidates.push(clean)
    }
  }

  if (typeof metaParentMenu === 'string' && metaParentMenu.trim()) {
    pushUnique(metaParentMenu)
  } else if (Array.isArray(metaParentMenu)) {
    for (const p of metaParentMenu) {
      if (typeof p === 'string' && p.trim()) {
        pushUnique(p)
      }
    }
  }

  const normalized = normalizeMenuPath(routePath).path
  const lower = normalized.toLowerCase()

  const staticParents = SUB_ROUTE_FALLBACK_MAP[lower]
  if (staticParents) {
    for (const parentPath of staticParents) {
      pushUnique(parentPath)
    }
    return candidates
  }

  // 流程表单子路由（/flow/<form>）：按 query 参数自动推导归属父菜单
  if (lower.startsWith('/flow/') && lower !== '/flow') {
    const hasWfInstId = hasValidPositiveId(query.wfInstId)
    const hasTaskId = hasValidPositiveId(query.taskId)

    if (!hasWfInstId && !hasTaskId) {
      pushUnique('/flow/new')
      pushUnique('/flow/newmod')
      pushUnique('/flow/index')
    } else if (hasTaskId) {
      pushUnique('/flow/waitdeal')
      pushUnique('/flow/index')
    } else {
      pushUnique('/flow/dealed')
      pushUnique('/flow/index')
    }
  }

  return candidates
}

/**
 * 综合精确匹配与子路由回退推导，解析侧栏激活路径与完整面包屑链路
 */
export function resolveNavMatch(
  items: NavMenuItem[],
  routePath: string,
  query: NavRouteQuery = {},
  routeTitle: string = '',
  metaParentMenu?: string | readonly string[]
): NavMatchResult {
  const exact = findMenuAncestors(items, routePath)
  if (exact && exact.length > 0) {
    const leaf = exact[exact.length - 1]
    return {
      activeMenuPath: leaf.path || routePath,
      ancestors: exact
    }
  }

  const candidates = getFallbackParentPaths(routePath, query, metaParentMenu)
  for (const candidate of candidates) {
    const parentAncestors = findMenuAncestors(items, candidate)
    if (parentAncestors && parentAncestors.length > 0) {
      const parentLeaf = parentAncestors[parentAncestors.length - 1]
      const ancestors: NavMenuItem[] = [...parentAncestors]
      const cleanTitle = routeTitle.trim()
      if (cleanTitle && cleanTitle !== parentLeaf.name) {
        ancestors.push({
          id: routePath,
          name: cleanTitle,
          path: '',
          target: '',
          isExternal: false
        })
      }
      return {
        activeMenuPath: parentLeaf.path || candidate,
        ancestors
      }
    }
  }

  return {
    activeMenuPath: routePath,
    ancestors: []
  }
}

function extractMetaParentMenu(meta: unknown): string | readonly string[] | undefined {
  if (!meta || typeof meta !== 'object' || !('parentMenu' in meta)) {
    return undefined
  }
  const raw = (meta as { parentMenu?: unknown }).parentMenu
  if (typeof raw === 'string') return raw
  if (Array.isArray(raw) && raw.every((item) => typeof item === 'string')) {
    return raw
  }
  return undefined
}

export function useNavTree() {
  const route = useRoute()
  const authStore = useAuthStore()

  const navTree = computed<NavMenuItem[]>(() => {
    return transformMenuTree(authStore.authMenus || [])
  })

  const flattenedMenus = computed<FlattenedNavMenuItem[]>(() => {
    return flattenNavMenuItems(navTree.value)
  })

  const navMatch = computed<NavMatchResult>(() => {
    const query = (route.query ?? {}) as NavRouteQuery
    const meta = route.meta ?? {}
    const routeTitle = typeof meta.title === 'string' ? meta.title : ''
    const metaParentMenu = extractMetaParentMenu(meta)
    return resolveNavMatch(navTree.value, route.path, query, routeTitle, metaParentMenu)
  })

  const activeMenuPath = computed<string>(() => navMatch.value.activeMenuPath)

  const currentAncestors = computed<NavMenuItem[]>(() => navMatch.value.ancestors)

  return {
    navTree,
    flattenedMenus,
    activeMenuPath,
    currentAncestors
  }
}
