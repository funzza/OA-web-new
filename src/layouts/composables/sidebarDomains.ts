import type { NavMenuItem } from './useNavTree'
import {
  SIDEBAR_FLOW_CONFIG_NODE_ID,
  SIDEBAR_FLOW_CONFIG_PATH_PREFIXES,
  SIDEBAR_OWN_NAME_OVERRIDES,
  matchesSidebarPathPrefix,
  normalizeSidebarPath
} from './sidebarMenuRules'
import {
  applySidebarDisplayName,
  flattenTopDirectoriesByRule,
  migrateSystemOperationLeaves,
  pruneHiddenMenus,
  splitFlowConfigMenus
} from './sidebarMenuTransform'

// Owner 裁定规则表与树变换纯函数已按职责拆分至 sidebarMenuRules.ts / sidebarMenuTransform.ts，
// 此处转导出既有导出名，保持 AppSidebar / SidebarMenuNode / useSidebarPrefs 与既有测试的导入路径不变。
export {
  SIDEBAR_HIDDEN_MENU_NAMES,
  isSidebarHiddenMenu,
  SIDEBAR_OWN_NAME_OVERRIDES,
  SIDEBAR_FLOW_CONFIG_PATH_PREFIXES,
  SIDEBAR_FLOW_CONFIG_NODE_ID
} from './sidebarMenuRules'
export type { SidebarOwnNameOverride } from './sidebarMenuRules'
export {
  splitFlowConfigMenus,
  pruneHiddenMenus,
  migrateSystemOperationLeaves,
  flattenTopDirectoriesByRule,
  applySidebarDisplayName,
  applySidebarFavoriteDisplayNames
} from './sidebarMenuTransform'

export type SidebarDomainId = 'daily' | 'admin' | 'hr' | 'engineering' | 'finance' | 'system'

export interface SidebarDomainDefinition {
  id: SidebarDomainId
  label: string
}

export interface SidebarDomainGroup {
  id: SidebarDomainId
  label: string
  items: NavMenuItem[]
  /** 72px 折叠图标栏条目：普通分域等于 items；单模块拍平分域为「原目录节点」单元素数组（Owner 第二批裁定 F） */
  railItems: NavMenuItem[]
  moduleCount: number
}

export const SIDEBAR_DOMAINS: readonly SidebarDomainDefinition[] = [
  { id: 'daily', label: '日常办公' },
  { id: 'admin', label: '行政' },
  { id: 'hr', label: '人资' },
  { id: 'engineering', label: '工程' },
  { id: 'finance', label: '财务' },
  { id: 'system', label: '系统' }
]

const DOMAIN_PRIORITY: readonly SidebarDomainId[] = [
  'system',
  'finance',
  'daily',
  'hr',
  'engineering',
  'admin'
]

const DOMAIN_PATH_PREFIXES: Readonly<Record<SidebarDomainId, readonly string[]>> = {
  system: ['/system', '/workflow', '/wf', ...SIDEBAR_FLOW_CONFIG_PATH_PREFIXES],
  finance: [
    '/financialmanagement',
    '/finance',
    '/invoice',
    '/bank',
    '/tax',
    '/expense',
    '/reimbursement'
  ],
  daily: [
    '/index',
    '/dashboard',
    '/flow',
    '/processentrust',
    '/info/unreadmsg',
    '/info/commpublish',
    '/info/commmanage',
    '/vacation/my',
    '/administrator/myparcel',
    '/administrator/myreceive',
    '/administrator/myexpress',
    '/myprofile',
    '/personal'
  ],
  hr: [
    '/crm/staff',
    '/crm/roster',
    '/crm/post',
    '/crm/attendance',
    '/crm/vacation',
    '/crm/atten',
    '/performance',
    '/hr'
  ],
  engineering: [
    '/project',
    '/bid',
    '/detectionservicemanagement',
    '/contract',
    '/material',
    '/stat'
  ],
  admin: [
    '/signaturemanagement',
    '/licence',
    '/licencemanage',
    '/qualinfo',
    '/car',
    '/drp',
    '/administrator',
    '/info/manage',
    '/info/mod',
    '/info/officialdocument',
    '/filedown'
  ]
}

const DOMAIN_NAME_KEYWORDS: Readonly<Record<SidebarDomainId, readonly string[]>> = {
  system: ['工作流', '流程引擎', '引擎配置', '流程配置', '系统'],
  finance: ['财务', '发票', '税号', '费用', '报销', '付款', '银行', '账户', '资金', '预算'],
  daily: [
    '主页',
    '首页',
    '工作台',
    '流程',
    '信息交流',
    '我的考勤',
    '我的快递',
    '个人中心',
    '日程',
    '共享资料',
    '流程委托'
  ],
  hr: ['人事', '人力', '员工', '通讯录', '考勤管理', '考勤', '假期', '请假', '绩效', '考核'],
  engineering: ['项目', '投标', '招标', '检测', '合同', '材料库', '统计报表', '报表', '统计'],
  admin: [
    '信息管理',
    '行政',
    '办公',
    '签章',
    '证照',
    '证件',
    '资质',
    '车辆',
    '进销存',
    '物资',
    '经营管理'
  ]
}

function collectLeafPaths(items: readonly NavMenuItem[]): string[] {
  const paths: string[] = []
  for (const item of items) {
    if (item.children && item.children.length > 0) {
      paths.push(...collectLeafPaths(item.children))
    } else {
      const path = normalizeSidebarPath(item.path)
      if (path) paths.push(path)
    }
  }
  return paths
}

function classifyByPath(item: NavMenuItem): SidebarDomainId | null {
  const ownPath = normalizeSidebarPath(item.path)
  const paths = ownPath
    ? [ownPath, ...collectLeafPaths(item.children ?? [])]
    : collectLeafPaths(item.children ?? [])

  for (const domainId of DOMAIN_PRIORITY) {
    if (
      DOMAIN_PATH_PREFIXES[domainId].some((prefix) =>
        paths.some((path) => matchesSidebarPathPrefix(path, prefix))
      )
    ) {
      return domainId
    }
  }
  return null
}

function classifyByName(item: NavMenuItem): SidebarDomainId | null {
  const name = (item.name ?? '').trim().toLowerCase()
  if (!name) return null

  for (const domainId of DOMAIN_PRIORITY) {
    if (DOMAIN_NAME_KEYWORDS[domainId].some((keyword) => name.includes(keyword.toLowerCase()))) {
      return domainId
    }
  }
  return null
}

function classifyByOwnNameOverride(item: NavMenuItem): SidebarDomainId | null {
  const name = (item.name ?? '').trim().toLowerCase()
  if (!name) return null

  for (const override of SIDEBAR_OWN_NAME_OVERRIDES) {
    if (name.includes(override.keyword.toLowerCase())) {
      return override.domain
    }
  }
  return null
}

/**
 * 归类顺序：合成「系统 › 流程配置」固定归系统 → 一级节点自身名称覆盖规则 → 路径前缀 → 名称关键词 → daily 兜底。
 * 只能作用于后台原名：分组管线里归类先于展示改名执行，改名绝不影响归类结果。
 */
export function classifySidebarDomain(item: NavMenuItem): SidebarDomainId {
  if (item.id === SIDEBAR_FLOW_CONFIG_NODE_ID) return 'system'
  return classifyByOwnNameOverride(item) ?? classifyByPath(item) ?? classifyByName(item) ?? 'daily'
}

/**
 * 侧栏六域分组管线（T-0123，Owner 2026-12-07 第一/第二批裁定，步骤顺序敏感）：
 * 1. 停用剪枝（A）→ 2. 「系统文件操作记录」叶子迁移（D）→ 3. 流程配置叶子抽取（B）
 *    → 4. 按名单拍平一级目录（E）——四步树变换全部基于后台原名；
 * 5. 逐项归类（基于后台原名：隐藏名单、自身名称覆盖、路径前缀、名称关键词）；
 * 6. 纯展示改名（C，先归类后改名，改名不影响归类结果，展开态菜单 / 折叠图标栏 / 常用条目统一生效）；
 * 7. 分组，并对单模块分域拍平（F）：分域恰好 1 个条目且它是目录时，其子节点直接作为分域条目，
 *    railItems 保留原目录节点供 72px 折叠图标栏仍显示单个图标。
 */
export function groupSidebarMenus(items: readonly NavMenuItem[]): SidebarDomainGroup[] {
  const transformed = flattenTopDirectoriesByRule(
    splitFlowConfigMenus(migrateSystemOperationLeaves(pruneHiddenMenus(items)))
  )

  const grouped = new Map<SidebarDomainId, NavMenuItem[]>()
  for (const original of transformed) {
    const domainId = classifySidebarDomain(original)
    const item = applySidebarDisplayName(original)
    const groupItems = grouped.get(domainId)
    if (groupItems) {
      groupItems.push(item)
    } else {
      grouped.set(domainId, [item])
    }
  }

  const groups: SidebarDomainGroup[] = []
  for (const definition of SIDEBAR_DOMAINS) {
    const groupItems = grouped.get(definition.id)
    if (!groupItems || groupItems.length === 0) continue

    const only = groupItems.length === 1 ? groupItems[0] : undefined
    if (only && only.children && only.children.length > 0) {
      // 单模块分域拍平：条目即目录的子节点，折叠栏保留原目录单个图标
      groups.push({
        id: definition.id,
        label: definition.label,
        items: only.children,
        railItems: [only],
        moduleCount: only.children.length
      })
      continue
    }
    groups.push({
      id: definition.id,
      label: definition.label,
      items: groupItems,
      railItems: groupItems,
      moduleCount: groupItems.length
    })
  }
  return groups
}
