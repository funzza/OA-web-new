import type { SidebarDomainGroup } from './sidebarDomains'
import type { NavMenuItem } from './useNavTree'

export interface SidebarHighlightSegment {
  text: string
  highlighted: boolean
}

export interface SidebarFilterResult {
  tree: NavMenuItem[]
  matchedLeafCount: number
}

export interface FilteredSidebarDomainGroup extends SidebarDomainGroup {
  matchedLeafCount: number
}

function createKeywordRegex(keyword: string, flags: 'iu' | 'giu'): RegExp | undefined {
  const trimmedKeyword = keyword.trim()
  if (!trimmedKeyword) return undefined

  const escapedKeyword = trimmedKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(escapedKeyword, flags)
}

function isNavigableLeaf(item: NavMenuItem): boolean {
  return (!item.children || item.children.length === 0) && Boolean(item.path?.trim())
}

function countNavigableLeaves(items: readonly NavMenuItem[]): number {
  let count = 0
  for (const item of items) {
    if (item.children && item.children.length > 0) {
      count += countNavigableLeaves(item.children)
    } else if (isNavigableLeaf(item)) {
      count += 1
    }
  }
  return count
}

function filterItems(items: readonly NavMenuItem[], keywordRegex: RegExp): SidebarFilterResult {
  const tree: NavMenuItem[] = []
  let matchedLeafCount = 0

  for (const item of items) {
    const selfMatched = keywordRegex.test(item.name)
    if (selfMatched) {
      tree.push(item)
      matchedLeafCount += countNavigableLeaves([item])
      continue
    }

    if (item.children && item.children.length > 0) {
      const filteredChildren = filterItems(item.children, keywordRegex)
      if (filteredChildren.tree.length === 0) continue
      tree.push({ ...item, children: filteredChildren.tree })
      matchedLeafCount += filteredChildren.matchedLeafCount
    }
  }

  return { tree, matchedLeafCount }
}

export function filterSidebarMenuTree(
  items: readonly NavMenuItem[],
  keyword: string
): SidebarFilterResult {
  const keywordRegex = createKeywordRegex(keyword, 'iu')
  if (!keywordRegex) {
    return {
      tree: [...items],
      matchedLeafCount: countNavigableLeaves(items)
    }
  }
  return filterItems(items, keywordRegex)
}

export function filterSidebarDomainGroups(
  groups: readonly SidebarDomainGroup[],
  keyword: string
): FilteredSidebarDomainGroup[] {
  const filteredGroups: FilteredSidebarDomainGroup[] = []

  for (const group of groups) {
    const result = filterSidebarMenuTree(group.items, keyword)
    if (result.tree.length === 0) continue
    filteredGroups.push({
      ...group,
      items: result.tree,
      matchedLeafCount: result.matchedLeafCount
    })
  }

  return filteredGroups
}

export function splitHighlightSegments(text: string, keyword: string): SidebarHighlightSegment[] {
  const regex = createKeywordRegex(keyword, 'giu')
  if (!regex) return text ? [{ text, highlighted: false }] : []

  const segments: SidebarHighlightSegment[] = []
  const appendSegment = (segment: SidebarHighlightSegment) => {
    const previous = segments.at(-1)
    if (previous && !previous.highlighted && !segment.highlighted) {
      previous.text += segment.text
    } else {
      segments.push(segment)
    }
  }

  let cursor = 0
  let match = regex.exec(text)
  while (match) {
    const matchIndex = match.index
    const matchEnd = matchIndex + match[0].length
    if (matchIndex > cursor) {
      appendSegment({ text: text.slice(cursor, matchIndex), highlighted: false })
    }
    appendSegment({ text: text.slice(matchIndex, matchEnd), highlighted: true })
    cursor = matchEnd
    match = regex.exec(text)
  }

  if (cursor < text.length) {
    appendSegment({ text: text.slice(cursor), highlighted: false })
  }
  return segments
}

export function containsSidebarPath(items: readonly NavMenuItem[], target: string): boolean {
  if (!target) return false

  for (const item of items) {
    if (item.path === target) return true
    if (item.children?.length && containsSidebarPath(item.children, target)) return true
  }
  return false
}

export function hasSidebarLeafMenuIndex(
  items: readonly NavMenuItem[],
  targetIndex: string
): boolean {
  if (!targetIndex) return false

  for (const item of items) {
    if (!item.children || item.children.length === 0) {
      if ((item.path || String(item.id)) === targetIndex) return true
    } else if (hasSidebarLeafMenuIndex(item.children, targetIndex)) {
      return true
    }
  }
  return false
}

export function collectSidebarDirectoryIndexes(items: readonly NavMenuItem[]): string[] {
  const indexes: string[] = []
  for (const item of items) {
    if (!item.children || item.children.length === 0) continue
    indexes.push(item.path || String(item.id))
    indexes.push(...collectSidebarDirectoryIndexes(item.children))
  }
  return indexes
}
