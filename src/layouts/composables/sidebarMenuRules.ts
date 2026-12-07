/**
 * 侧栏菜单 Owner 裁定规则表与判定函数（T-0123，Owner 2026-12-07 第一/第二批裁定）
 * 只承载「规则数据 + 名称/路径纯判定」：树变换纯函数见 sidebarMenuTransform.ts，
 * 分域定义、归类与分组管线见 sidebarDomains.ts。
 * 所有规则一律基于后台下发原名（trim 后）判断，与第 6 步纯展示改名互不影响。
 */
import type { SidebarDomainId } from './sidebarDomains'
import type { NavMenuItem } from './useNavTree'

/** 路径规范化（trim + 小写），段边界前缀匹配的统一口径 */
export function normalizeSidebarPath(path: string | null | undefined): string {
  return (path ?? '').trim().toLowerCase()
}

/** 按段边界匹配路径前缀：路径等于前缀或以「前缀/」开头才命中，严防 /flow/new 误吞 /flow/newmod 形近路径 */
export function matchesSidebarPathPrefix(path: string, prefix: string): boolean {
  const normalizedPrefix = normalizeSidebarPath(prefix)
  return path === normalizedPrefix || path.startsWith(`${normalizedPrefix}/`)
}

/**
 * 停用菜单隐藏名单（Owner 裁定）：按节点自身名称 trim 后「精确匹配」，在菜单树任意层级生效。
 * 第一批（2026-12-07）：技术中心、菜系添加；
 * 第二批（2026-12-07）：「流程」目录下三个停用申请入口——入退宿申请、请款单申请、建造师证照费用审批，
 * 隐藏后「流程」只剩 待办事宜、新建流程、已办事宜、我的请求、查询流程、流程监控、流程委托。
 */
export const SIDEBAR_HIDDEN_MENU_NAMES: readonly string[] = [
  '技术中心',
  '菜系添加',
  '入退宿申请',
  '请款单申请',
  '建造师证照费用审批'
]

/** 判定是否命中停用菜单隐藏名单（入参最小化为仅依赖 name，供分组剪枝与常用收藏共用） */
export function isSidebarHiddenMenu(item: Pick<NavMenuItem, 'name'>): boolean {
  const name = (item.name ?? '').trim()
  return name.length > 0 && SIDEBAR_HIDDEN_MENU_NAMES.includes(name)
}

/**
 * 流程配置叶子路径前缀（小写、按段边界匹配，是 DOMAIN_PATH_PREFIXES.system 与流程配置叶子抽取共用的单一事实源）。
 * Owner 第一批裁定：流程应用部分留在日常办公，流程配置与工作流配置叶子归并到「系统 › 流程配置」。
 * 注意 /flow/flowcatemod、/flow/flowinfomod 不满足 /flow/flowcate、/flow/flowinfo 的段边界匹配，必须单独列出。
 * Owner 第二批裁定：「新建流程【模板】」（/flow/newmod）是配置项，随抽取归入「系统 › 流程配置」，
 * 不再作为「新建流程」应用入口参与导览锚点与默认常用派生。
 */
export const SIDEBAR_FLOW_CONFIG_PATH_PREFIXES: readonly string[] = [
  '/flow/flowcate',
  '/flow/flowcatemod',
  '/flow/flowinfo',
  '/flow/flowinfomod',
  '/flow/newmod',
  '/flow/tache',
  '/flow/procmod',
  '/flow/apply',
  '/flow/manage'
]

/** 合成「系统 › 流程配置」目录节点的固定 ID（sidebar- 前缀字符串，与后端数字 menuId 及路径形态 id 均不会冲突） */
export const SIDEBAR_FLOW_CONFIG_NODE_ID = 'sidebar-flow-config'

/** 判定叶子节点（无子菜单）是否为流程配置叶子：path 小写后按段边界命中流程配置前缀 */
export function isSidebarFlowConfigLeaf(item: NavMenuItem): boolean {
  if (item.children && item.children.length > 0) return false
  const path = normalizeSidebarPath(item.path)
  if (!path) return false
  return SIDEBAR_FLOW_CONFIG_PATH_PREFIXES.some((prefix) => matchesSidebarPathPrefix(path, prefix))
}

/**
 * 「系统文件操作记录」叶子迁移（Owner 第二批裁定）：路径前缀 /system/fileoperationrecord，
 * 从原所在模块迁出，追加到一级名称精确等于「系统管理」的模块 children 末尾（「系统日志」之后）；
 * 当前账号没有「系统管理」一级模块时不迁移、保持原位。
 */
export const SIDEBAR_OPERATION_LOG_PATH_PREFIX = '/system/fileoperationrecord'
export const SIDEBAR_OPERATION_LOG_TARGET_NAME = '系统管理'

/** 判定叶子节点（无子菜单）是否为「系统文件操作记录」迁移目标叶子 */
export function isSidebarOperationLogLeaf(item: NavMenuItem): boolean {
  if (item.children && item.children.length > 0) return false
  const path = normalizeSidebarPath(item.path)
  if (!path) return false
  return matchesSidebarPathPrefix(path, SIDEBAR_OPERATION_LOG_PATH_PREFIX)
}

/**
 * 一级目录拍平名单（Owner 第二批裁定）：一级名称精确等于名单项的目录，用其子节点原地替换，
 * 子节点按后端原顺序成为该分域下的一级模块；不是目录（children 为空或缺省）时不做任何事。
 */
export const SIDEBAR_FLATTEN_DIRECTORY_NAMES: readonly string[] = ['行政管理']

/** 一级节点自身名称优先归类覆盖规则（Owner 裁定，按关键词包含匹配，优先于路径前缀规则） */
export interface SidebarOwnNameOverride {
  keyword: string
  domain: SidebarDomainId
}

export const SIDEBAR_OWN_NAME_OVERRIDES: readonly SidebarOwnNameOverride[] = [
  { keyword: '物资', domain: 'admin' },
  // Owner 第二批裁定：「文件权限申请记录」虽在 /system/ 路径下，按后台原名匹配使其留在行政分域
  { keyword: '文件权限申请', domain: 'admin' }
]

/**
 * 侧栏展示改名规则（Owner 第二批裁定）：只改侧栏显示名，不改后台数据，也绝不影响归类结果
 * （管线中改名排在所有按名称判断的规则之后）。from 按后台原名 trim 后精确匹配。
 */
export interface SidebarDisplayNameRule {
  /** 后台原名（trim 后精确匹配） */
  from: string
  /** 侧栏显示名 */
  to: string
  /** 是否仅一级条目生效 */
  topLevelOnly: boolean
}

export const SIDEBAR_DISPLAY_NAME_RULES: readonly SidebarDisplayNameRule[] = [
  // 一级模块「信息管理」显示为「公文信息」：只对一级生效，其内层同名叶子「信息管理」（/info/manage）
  // 与其余名字含「信息管理」的菜单（如银行账户信息管理、资质信息管理）均不被误改
  { from: '信息管理', to: '公文信息', topLevelOnly: true },
  // 叶子「文件权限申请记录」任意层级显示为「文件下载权限申请」
  { from: '文件权限申请记录', to: '文件下载权限申请', topLevelOnly: false }
]

/** 解析侧栏显示名：未命中任何规则时原样返回后台原名 */
export function resolveSidebarDisplayName(name: string, topLevel: boolean): string {
  const trimmed = (name ?? '').trim()
  if (!trimmed) return name
  for (const rule of SIDEBAR_DISPLAY_NAME_RULES) {
    if (rule.topLevelOnly && !topLevel) continue
    if (trimmed === rule.from) return rule.to
  }
  return name
}
