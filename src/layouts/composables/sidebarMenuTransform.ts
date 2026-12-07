/**
 * 侧栏菜单树变换纯函数（T-0123，Owner 2026-12-07 第一/第二批裁定）
 * 七步分组管线的前四步树变换与第六步展示改名都在这里，全部纯函数无副作用：
 * 未被波及的节点保持原对象引用不变，只有被修改的节点沿修改路径浅拷贝；
 * children 为 undefined 与 [] 两种形态都按「无子菜单」处理。
 * 各规则的裁定依据见 sidebarMenuRules.ts。
 */
import type { NavMenuItem } from './useNavTree'
import {
  SIDEBAR_FLOW_CONFIG_NODE_ID,
  SIDEBAR_FLATTEN_DIRECTORY_NAMES,
  SIDEBAR_OPERATION_LOG_TARGET_NAME,
  isSidebarFlowConfigLeaf,
  isSidebarHiddenMenu,
  isSidebarOperationLogLeaf,
  resolveSidebarDisplayName
} from './sidebarMenuRules'

interface SidebarSubtreeExtractResult {
  /** 抽出叶子后本子树的剩余节点；null 表示整个节点被抽空移除 */
  rest: NavMenuItem | null
  /** 本子树内按文档顺序抽出的命中叶子 */
  leaves: NavMenuItem[]
}

/** 通用树变换：递归抽出子树内命中判定函数的叶子（保持文档顺序），变空的目录整个消失 */
function extractMatchingLeaves(
  item: NavMenuItem,
  isTargetLeaf: (node: NavMenuItem) => boolean
): SidebarSubtreeExtractResult {
  if (isTargetLeaf(item)) return { rest: null, leaves: [item] }
  if (!item.children || item.children.length === 0) return { rest: item, leaves: [] }

  const keptChildren: NavMenuItem[] = []
  const leaves: NavMenuItem[] = []
  for (const child of item.children) {
    const childResult = extractMatchingLeaves(child, isTargetLeaf)
    if (childResult.leaves.length > 0) leaves.push(...childResult.leaves)
    if (childResult.rest) keptChildren.push(childResult.rest)
  }
  if (leaves.length === 0) return { rest: item, leaves: [] }
  if (keptChildren.length === 0) return { rest: null, leaves }
  return { rest: { ...item, children: keptChildren }, leaves }
}

/**
 * 第 1 步·停用菜单剪枝（Owner 裁定隐藏名单，任意层级生效）：一级命中连子树整体剔除；
 * 嵌套命中从父目录 children 中剔除，剔除后变空的目录整个消失；未波及节点保持原引用。
 * 必须最先执行：被停用子树内的流程配置叶子与迁移叶子不应再被后续步骤处理。
 */
function pruneHiddenSubtree(item: NavMenuItem): NavMenuItem | null {
  if (isSidebarHiddenMenu(item)) return null
  if (!item.children || item.children.length === 0) return item

  const keptChildren: NavMenuItem[] = []
  let modified = false
  for (const child of item.children) {
    const pruned = pruneHiddenSubtree(child)
    // 子节点被删除（null）或被剪枝浅拷贝替换，都视为发生了修改
    if (pruned !== child) modified = true
    if (pruned) keptChildren.push(pruned)
  }
  if (!modified) return item
  if (keptChildren.length === 0) return null
  return { ...item, children: keptChildren }
}

export function pruneHiddenMenus(items: readonly NavMenuItem[]): NavMenuItem[] {
  const result: NavMenuItem[] = []
  for (const item of items) {
    const pruned = pruneHiddenSubtree(item)
    if (pruned) result.push(pruned)
  }
  return result
}

/**
 * 第 2 步·「系统文件操作记录」叶子迁移（Owner 第二批裁定）：把命中的叶子从原子树抽出，
 * 追加到一级名称精确等于「系统管理」的模块 children 末尾（排在「系统日志」之后）；
 * 目标模块不存在时不迁移、全部保持原位；迁移后变空的目录整个消失。
 */
export function migrateSystemOperationLeaves(items: readonly NavMenuItem[]): NavMenuItem[] {
  const targetIndex = items.findIndex(
    (item) => (item.name ?? '').trim() === SIDEBAR_OPERATION_LOG_TARGET_NAME
  )
  // 当前账号没有「系统管理」一级模块：不迁移，保持原位
  if (targetIndex === -1) return [...items]

  const rests: (NavMenuItem | null)[] = []
  const leaves: NavMenuItem[] = []
  for (const item of items) {
    const { rest, leaves: found } = extractMatchingLeaves(item, isSidebarOperationLogLeaf)
    rests.push(rest)
    leaves.push(...found)
  }
  if (leaves.length === 0) return [...items]

  const result: NavMenuItem[] = []
  for (const [index, rest] of rests.entries()) {
    if (index !== targetIndex) {
      if (rest) result.push(rest)
      continue
    }
    // 目标模块：叶子追加到现有 children 末尾（undefined 与 [] 等价处理）
    const target = items[index]
    const keptChildren = rest?.children ?? []
    result.push({ ...target, children: [...keptChildren, ...leaves] })
  }
  return result
}

/** 构造合成「系统 › 流程配置」目录节点（Owner 裁定的配置叶子归并容器） */
function createSidebarFlowConfigNode(children: NavMenuItem[]): NavMenuItem {
  return {
    id: SIDEBAR_FLOW_CONFIG_NODE_ID,
    name: '流程配置',
    path: '',
    target: '',
    isExternal: false,
    children: [...children]
  }
}

/**
 * 第 3 步·流程配置叶子抽取与归并（Owner 裁定：流程应用归日常办公，流程配置归「系统 › 流程配置」）：
 * 1. 递归抽取每个一级节点的全部流程配置叶子（保持文档顺序），未被波及的节点保持原对象引用；
 * 2. 全部配置叶子按「来源一级节点后端顺序 → 节点内文档顺序」归并进一个合成目录节点，
 *    合成节点固定占「第一个贡献了配置叶子的一级节点」的位置（先放合成节点，再放该节点剩余部分）；
 * 3. 入参没有任何流程配置叶子时不产生合成节点，输出与输入逐项一致。
 */
export function splitFlowConfigMenus(items: readonly NavMenuItem[]): NavMenuItem[] {
  const rests: (NavMenuItem | null)[] = []
  const configLeaves: NavMenuItem[] = []
  let firstContributorIndex = -1

  for (const item of items) {
    const { rest, leaves } = extractMatchingLeaves(item, isSidebarFlowConfigLeaf)
    rests.push(rest)
    if (leaves.length > 0) {
      if (firstContributorIndex === -1) firstContributorIndex = rests.length - 1
      configLeaves.push(...leaves)
    }
  }

  if (configLeaves.length === 0) return [...items]

  const result: NavMenuItem[] = []
  for (const [index, rest] of rests.entries()) {
    if (index === firstContributorIndex) {
      result.push(createSidebarFlowConfigNode(configLeaves))
    }
    if (rest) result.push(rest)
  }
  return result
}

/**
 * 第 4 步·按名单拍平一级目录（Owner 第二批裁定）：名称精确命中名单的一级目录用其子节点原地替换，
 * 子节点按后端原顺序成为一级条目；不是目录（children 缺省或为空）时不做任何事。
 */
export function flattenTopDirectoriesByRule(items: readonly NavMenuItem[]): NavMenuItem[] {
  const result: NavMenuItem[] = []
  for (const item of items) {
    const name = (item.name ?? '').trim()
    if (
      SIDEBAR_FLATTEN_DIRECTORY_NAMES.includes(name) &&
      item.children &&
      item.children.length > 0
    ) {
      result.push(...item.children)
      continue
    }
    result.push(item)
  }
  return result
}

/** 递归改名单个节点：仅一级条目适用 topLevelOnly 规则，嵌套层级只适用任意层级规则 */
function renameSidebarMenuItem(item: NavMenuItem, topLevel: boolean): NavMenuItem {
  const name = resolveSidebarDisplayName(item.name, topLevel)
  const selfRenamed = name !== item.name
  if (!item.children || item.children.length === 0) {
    return selfRenamed ? { ...item, name } : item
  }

  let childrenChanged = false
  const children = item.children.map((child) => {
    const next = renameSidebarMenuItem(child, false)
    if (next !== child) childrenChanged = true
    return next
  })
  if (!selfRenamed && !childrenChanged) return item
  return { ...item, name, children }
}

/**
 * 第 6 步·侧栏菜单树展示改名（Owner 第二批裁定，纯显示层）：展开态菜单、72px 折叠图标栏
 * 的条目名与 aria-label 都来自分组输出，此处统一替换显示名；不改 id/path/target，归类不受影响。
 */
export function applySidebarDisplayName(item: NavMenuItem): NavMenuItem {
  return renameSidebarMenuItem(item, true)
}

/** 「我的常用」条目是叶子页：只适用任意层级改名规则，一级模块目录改名不影响常用条目 */
export function applySidebarFavoriteDisplayNames(items: readonly NavMenuItem[]): NavMenuItem[] {
  return items.map((item) => renameSidebarMenuItem(item, false))
}
