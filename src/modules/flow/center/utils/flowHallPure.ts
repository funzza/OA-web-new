/**
 * 新建流程大厅纯函数与视图模型归一化工具
 * 职责：
 * - 分类色标（--cat-1 ~ --cat-8）与线性图标关键词映射
 * - 兼容普通流程（wfCateId / wfId）与流程模板（cateModId / wfModId）的稳定键值解析
 * - 本机个人常用流程与当前授权分组交集归并及过滤
 * - 暂缓旧版流程标识与 Jackson null -> "" 防御
 * - 中文关键词即时过滤（流程名 / 分类名 / 描述 / 拼音首字母 initial）与零 v-html 安全分段高亮
 */

import type {
  FlowCateWfGroup,
  FlowModCateWfGroup,
  FlowModWfInfoItem,
  FlowWfInfoItem
} from '@/api/flow/center'
import type {
  PersonalCommonFlowRecent,
  PersonalCommonFlowStore
} from '../composables/usePersonalCommonFlows'
import { isDeferredLegacyFlowPath, normalizeFlowBaseUrl } from './flowCenterPure'

export type HallGroupRaw = FlowCateWfGroup | FlowModCateWfGroup
export type HallWorkflowRaw = FlowWfInfoItem | FlowModWfInfoItem

export type CategoryColorIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

export type CategoryIconKey =
  | 'seal'
  | 'calendar'
  | 'users'
  | 'user'
  | 'wallet'
  | 'flag'
  | 'briefcase'
  | 'contract'
  | 'shield'
  | 'trend'
  | 'building'
  | 'file'
  | 'grid'

export interface CategoryVisualMeta {
  colorIndex: CategoryColorIndex
  icon: CategoryIconKey
  toneClass: `cat-tone-${CategoryColorIndex}`
}

export interface HallWorkflowEntry {
  key: string
  flowId: string
  cateKey: string
  cateName: string
  wfName: string
  wfDesc: string
  initial: string
  isCommon: boolean
  isDeferredLegacy: boolean
  visual: CategoryVisualMeta
  wf: HallWorkflowRaw
}

export type PersonalCommonSource = 'favorite' | 'recent'

export interface PersonalCommonWorkflowEntry extends HallWorkflowEntry {
  isFavorite: boolean
  recentCount: number
  lastUsedAt: number
  source: PersonalCommonSource
}

export interface HallCategoryGroup {
  key: string
  cateName: string
  rawCount: number
  visual: CategoryVisualMeta
  items: HallWorkflowEntry[]
  raw: HallGroupRaw
}

export interface HighlightSegment {
  text: string
  match: boolean
}

export const ALL_CATEGORY_KEY = 'ALL'

/** 「★ 我的常用」置顶区默认展示条数（超出后支持展开全部与收起） */
export const DEFAULT_PINNED_LIMIT = 8

interface CategoryRule {
  keywords: readonly string[]
  colorIndex: CategoryColorIndex
  icon: CategoryIconKey
}

/**
 * 业务分类色与图标映射规则（覆盖真实 9 大业务分类及常见模板别名，确保 8 色与图标均匀错开）：
 * - 注意：「投标」规则须排在「项目/工程」之前，保证「工程投标」命中投标锦旗
 */
const CATEGORY_VISUAL_RULES: readonly CategoryRule[] = [
  { keywords: ['公章', '印章', '证照', '用章', '盖章'], colorIndex: 1, icon: 'seal' },
  { keywords: ['合同', '协议', '签约', '法务'], colorIndex: 1, icon: 'contract' },
  {
    keywords: ['请假', '休假', '考勤', '打卡', '出差', '外出', '加班'],
    colorIndex: 2,
    icon: 'calendar'
  },
  { keywords: ['投标', '招标', '保证金', '经营'], colorIndex: 6, icon: 'flag' },
  { keywords: ['项目', '工程', '施工', '分包'], colorIndex: 2, icon: 'briefcase' },
  { keywords: ['销售', '营销', '市场', '客户', '商务'], colorIndex: 2, icon: 'trend' },
  {
    keywords: ['人事', '招聘', '绩效', '薪酬', '培训', '考核', '人力'],
    colorIndex: 3,
    icon: 'users'
  },
  { keywords: ['检测', '试验', '质检', '检验', '质量', '安全'], colorIndex: 4, icon: 'shield' },
  { keywords: ['员工', '入职', '离职', '调动', '转正', '人员'], colorIndex: 4, icon: 'user' },
  {
    keywords: ['报销', '借款', '财务', '付款', '费用', '资金', '结算', '预算', '票据'],
    colorIndex: 5,
    icon: 'wallet'
  },
  {
    keywords: ['行政', '办公', '车辆', '采购', '物资', '资产', '招待', '用车', '后勤'],
    colorIndex: 7,
    icon: 'building'
  },
  {
    keywords: ['信息', '发布', '综合', '档案', '通用', '通知', '发文', '公文'],
    colorIndex: 8,
    icon: 'file'
  }
]

function isNonEmptyId(val: unknown): val is string | number {
  return val !== undefined && val !== null && val !== ''
}

/** 分类主键解析（100% 兼容普通流程 wfCateId 与流程模板 cateModId） */
export function resolveCategoryKey(item: HallGroupRaw, index: number): string {
  const wfCateId = 'wfCateId' in item ? item.wfCateId : undefined
  if (isNonEmptyId(wfCateId)) return String(wfCateId)
  const cateModId = 'cateModId' in item ? item.cateModId : undefined
  if (isNonEmptyId(cateModId)) return String(cateModId)
  if (isNonEmptyId(item.wfCate?.wfCateId)) return String(item.wfCate.wfCateId)
  if (isNonEmptyId(item.wfCate?.cateModId)) return String(item.wfCate.cateModId)
  return String(index)
}

/** 流程项主键解析（100% 兼容普通流程 wfId 与流程模板 wfModId） */
export function resolveWorkflowKey(wf: HallWorkflowRaw, wfIndex: number): string {
  const wfId = 'wfId' in wf ? wf.wfId : undefined
  if (isNonEmptyId(wfId)) return String(wfId)
  if (isNonEmptyId(wf.wfModId)) return String(wf.wfModId)
  return String(wfIndex)
}

function toTrimmedId(val: number | string | null | undefined): string {
  if (val === undefined || val === null) return ''
  const str = String(val).trim()
  return str.length > 0 ? str : ''
}

/**
 * 解析本机个人常用持久化（收藏与最近发起）稳定流程标识：
 * 优先 wfId -> wfModId -> normalizeFlowBaseUrl(baseUrl) -> wfName
 */
export function resolvePersonalFlowId(wf: HallWorkflowRaw): string {
  const wfId = 'wfId' in wf ? toTrimmedId(wf.wfId) : ''
  if (wfId) return wfId
  const wfModId = toTrimmedId(wf.wfModId)
  if (wfModId) return wfModId
  const normalizedBaseUrl = normalizeFlowBaseUrl(wf.baseUrl)
  if (normalizedBaseUrl) return normalizedBaseUrl
  return (wf.wfName || '').trim()
}

/** 防御 Jackson null -> "" 陷阱：仅当 isCommon 为真实有效值且等于 1 时判定为常用流程 */
export function isCommonWorkflow(wf: { isCommon?: number | string | null }): boolean {
  const raw = wf.isCommon
  if (raw === '' || raw === null || raw === undefined) return false
  return Number(raw) === 1
}

/** 按分类名关键词映射 8 组业务分类色与线性图标，未命中时按顺序轮换 1~8 色 */
export function resolveCategoryVisual(
  cateName: string | undefined,
  fallbackIndex: number
): CategoryVisualMeta {
  const normalized = (cateName || '').trim()
  if (normalized) {
    for (const rule of CATEGORY_VISUAL_RULES) {
      if (rule.keywords.some((kw) => normalized.includes(kw))) {
        return {
          colorIndex: rule.colorIndex,
          icon: rule.icon,
          toneClass: `cat-tone-${rule.colorIndex}`
        }
      }
    }
  }
  const safeIndex = Math.max(0, Math.floor(fallbackIndex))
  const colorIndex = ((safeIndex % 8) + 1) as CategoryColorIndex
  return {
    colorIndex,
    icon: 'grid',
    toneClass: `cat-tone-${colorIndex}`
  }
}

/** 将后端分类分组归一化为大厅渲染模型 */
export function normalizeHallGroups(categoryList: HallGroupRaw[] | undefined): HallCategoryGroup[] {
  if (!Array.isArray(categoryList) || categoryList.length === 0) return []

  return categoryList.map((group, groupIndex) => {
    const cateKey = resolveCategoryKey(group, groupIndex)
    const cateName = (group.wfCate?.cateName || '').trim() || '未命名分类'
    const visual = resolveCategoryVisual(cateName, groupIndex)
    const rawInfos = Array.isArray(group.wfInfos) ? group.wfInfos : []

    const items: HallWorkflowEntry[] = rawInfos.map((wf, wfIndex) => ({
      key: `${cateKey}-${resolveWorkflowKey(wf, wfIndex)}`,
      flowId: resolvePersonalFlowId(wf),
      cateKey,
      cateName,
      wfName: (wf.wfName || '').trim() || '未命名流程',
      wfDesc: (wf.wfDesc || '').trim(),
      initial: (wf.initial || '').trim(),
      isCommon: isCommonWorkflow(wf),
      isDeferredLegacy: isDeferredLegacyFlowPath(wf.baseUrl),
      visual,
      wf
    }))

    const rawCountVal = group.wfCount as unknown
    const rawCount =
      rawCountVal !== '' && rawCountVal !== null && rawCountVal !== undefined
        ? Number(rawCountVal)
        : items.length

    return {
      key: cateKey,
      cateName,
      rawCount: Number.isFinite(rawCount) ? rawCount : items.length,
      visual,
      items,
      raw: group
    }
  })
}

/** 统计全部流程条数 */
export function countHallWorkflows(groups: HallCategoryGroup[]): number {
  let total = 0
  for (const group of groups) {
    total += group.items.length
  }
  return total
}

/** 按分类胶囊与中文关键词过滤分组（支持流程名、分类名、说明与后端拼音首字母 initial） */
export function filterHallGroups(
  groups: HallCategoryGroup[],
  selectedCategoryKey: string,
  keyword: string
): HallCategoryGroup[] {
  const trimmed = (keyword || '').trim().toLowerCase()
  const filterByCategory = Boolean(selectedCategoryKey) && selectedCategoryKey !== ALL_CATEGORY_KEY

  const scopedGroups = filterByCategory
    ? groups.filter((group) => group.key === selectedCategoryKey)
    : groups

  if (!trimmed) {
    return scopedGroups
  }

  const matchedGroups: HallCategoryGroup[] = []
  for (const group of scopedGroups) {
    const cateHit = group.cateName.toLowerCase().includes(trimmed)
    const matchedItems = cateHit
      ? group.items
      : group.items.filter(
          (entry) =>
            entry.wfName.toLowerCase().includes(trimmed) ||
            entry.wfDesc.toLowerCase().includes(trimmed) ||
            entry.initial.toLowerCase().includes(trimmed)
        )

    if (matchedItems.length > 0) {
      matchedGroups.push({
        ...group,
        items: matchedItems
      })
    }
  }

  return matchedGroups
}

/** 扁平化过滤后的流程条目列表（用于判断结果唯一时回车直接发起） */
export function flattenHallWorkflows(groups: HallCategoryGroup[]): HallWorkflowEntry[] {
  const list: HallWorkflowEntry[] = []
  for (const group of groups) {
    list.push(...group.items)
  }
  return list
}

/**
 * 结合当前有权限分组与本机个人常用数据，生成个人常用流程视图模型：
 * 1. 仅保留当前分组中存在的有效项（已停用或收回权限自动隐藏）
 * 2. 手动收藏项按 store.favorites 顺序置顶，并附带 recentCount / lastUsedAt
 * 3. 其余最近发起项按 count 降序 -> lastUsedAt 降序追加
 */
export function resolvePersonalCommonWorkflows(
  groups: HallCategoryGroup[],
  store: PersonalCommonFlowStore
): PersonalCommonWorkflowEntry[] {
  const entryMap = new Map<string, HallWorkflowEntry>()
  for (const group of groups) {
    for (const entry of group.items) {
      if (entry.flowId && !entryMap.has(entry.flowId)) {
        entryMap.set(entry.flowId, entry)
      }
    }
  }
  if (entryMap.size === 0) return []

  const recentMap = new Map<string, PersonalCommonFlowRecent>()
  for (const recent of store.recents) {
    if (recent.id && !recentMap.has(recent.id)) {
      recentMap.set(recent.id, recent)
    }
  }

  const result: PersonalCommonWorkflowEntry[] = []
  const includedIds = new Set<string>()

  for (const favId of store.favorites) {
    if (!favId || includedIds.has(favId)) continue
    const entry = entryMap.get(favId)
    if (!entry) continue
    const recent = recentMap.get(favId)
    includedIds.add(favId)
    result.push({
      ...entry,
      isFavorite: true,
      recentCount: recent ? recent.count : 0,
      lastUsedAt: recent ? recent.lastUsedAt : 0,
      source: 'favorite'
    })
  }

  const recentCandidates = store.recents
    .filter((recent) => recent.id && !includedIds.has(recent.id) && entryMap.has(recent.id))
    .slice()
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count
      return b.lastUsedAt - a.lastUsedAt
    })

  for (const recent of recentCandidates) {
    if (includedIds.has(recent.id)) continue
    const entry = entryMap.get(recent.id)
    if (!entry) continue
    includedIds.add(recent.id)
    result.push({
      ...entry,
      isFavorite: false,
      recentCount: recent.count,
      lastUsedAt: recent.lastUsedAt,
      source: 'recent'
    })
  }

  return result
}

/** 按关键词大小写不敏感过滤个人常用流程（匹配流程名、分类名、说明与拼音首字母） */
export function filterPersonalCommonWorkflows(
  entries: PersonalCommonWorkflowEntry[],
  keyword: string
): PersonalCommonWorkflowEntry[] {
  const trimmed = (keyword || '').trim().toLowerCase()
  if (!trimmed) return entries
  return entries.filter(
    (entry) =>
      entry.wfName.toLowerCase().includes(trimmed) ||
      entry.cateName.toLowerCase().includes(trimmed) ||
      entry.wfDesc.toLowerCase().includes(trimmed) ||
      entry.initial.toLowerCase().includes(trimmed)
  )
}

/**
 * 将文本按关键词拆分为安全高亮片段数组（零 v-html 渲染 <mark>）
 * 大小写不敏感匹配，完整保留原始字符大小写
 */
export function splitHighlightSegments(text: string, keyword: string): HighlightSegment[] {
  const safeText = text || ''
  const trimmed = (keyword || '').trim()
  if (!safeText || !trimmed) {
    return safeText ? [{ text: safeText, match: false }] : []
  }

  const lowerText = safeText.toLowerCase()
  const lowerKey = trimmed.toLowerCase()
  const keyLen = lowerKey.length
  const segments: HighlightSegment[] = []

  let cursor = 0
  while (cursor < safeText.length) {
    const foundIndex = lowerText.indexOf(lowerKey, cursor)
    if (foundIndex === -1) {
      segments.push({ text: safeText.slice(cursor), match: false })
      break
    }
    if (foundIndex > cursor) {
      segments.push({ text: safeText.slice(cursor, foundIndex), match: false })
    }
    segments.push({ text: safeText.slice(foundIndex, foundIndex + keyLen), match: true })
    cursor = foundIndex + keyLen
  }

  return segments
}

/** 判断快捷键事件目标是否处于可输入元素中 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable
}
