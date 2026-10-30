/**
 * 侧栏导航菜单树转换与路径匹配 Composable
 * 对应旧前端：src/containers/Full.vue 与 src/components/Sidebar/
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import type { MenuNode } from '@/api'
import { useAuthStore } from '@/stores/auth'

export interface NavMenuItem {
  id: string | number
  name: string
  path: string
  isExternal: boolean
  icon?: string
  children?: NavMenuItem[]
}

/**
 * 规范化 menuUrl 为 Vue Router 路径
 * 1. 外链（http:// 或 https://）保持原样并标记 isExternal
 * 2. 移除前导 #/ 或 #
 * 3. 剥离 ?query 参数
 * 4. 确保以 / 开头，无多余尾部 /
 */
export function normalizeMenuPath(url?: string | null): { path: string; isExternal: boolean } {
  if (!url || !url.trim() || url.trim() === '#') {
    return { path: '', isExternal: false }
  }

  const trimmed = url.trim()
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return { path: trimmed, isExternal: true }
  }

  let clean = trimmed
  if (clean.startsWith('#/')) {
    clean = clean.slice(1)
  } else if (clean.startsWith('#')) {
    clean = clean.slice(1)
  }

  const queryIdx = clean.indexOf('?')
  if (queryIdx !== -1) {
    clean = clean.slice(0, queryIdx)
  }

  if (!clean.startsWith('/')) {
    clean = `/${clean}`
  }

  if (clean.length > 1 && clean.endsWith('/')) {
    clean = clean.slice(0, -1)
  }

  return { path: clean, isExternal: false }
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

    const { path, isExternal } = normalizeMenuPath(node.menuUrl)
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
      isExternal,
      icon: node.menuIcon,
      children
    })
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

export function useNavTree() {
  const route = useRoute()
  const authStore = useAuthStore()

  const navTree = computed<NavMenuItem[]>(() => {
    return transformMenuTree(authStore.authMenus || [])
  })

  const activeMenuPath = computed<string>(() => {
    return route.path
  })

  const currentAncestors = computed<NavMenuItem[]>(() => {
    return findMenuAncestors(navTree.value, route.path) || []
  })

  return {
    navTree,
    activeMenuPath,
    currentAncestors
  }
}
