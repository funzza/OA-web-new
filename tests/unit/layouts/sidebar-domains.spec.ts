import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  SIDEBAR_DOMAINS,
  classifySidebarDomain,
  groupSidebarMenus,
  isSidebarHiddenMenu
} from '@/layouts/composables/sidebarDomains'
import {
  collectSidebarDirectoryIndexes,
  containsSidebarPath,
  filterSidebarDomainGroups,
  filterSidebarMenuTree,
  hasSidebarLeafMenuIndex,
  splitHighlightSegments
} from '@/layouts/composables/sidebarFilter'
import type { NavMenuItem } from '@/layouts/composables/useNavTree'

function menu(id: string, name: string, path = '', children?: NavMenuItem[]): NavMenuItem {
  return { id, name, path, target: path, isExternal: false, children }
}

describe('侧栏六域归类', () => {
  it('六域定义顺序固定且空组隐藏', () => {
    expect(SIDEBAR_DOMAINS.map(({ id, label }) => [id, label])).toEqual([
      ['daily', '日常办公'],
      ['admin', '行政'],
      ['hr', '人资'],
      ['engineering', '工程'],
      ['finance', '财务'],
      ['system', '系统']
    ])

    const groups = groupSidebarMenus([
      menu('system-1', '系统管理', '/system/menu'),
      menu('finance-1', '财务管理', '/finance/account'),
      menu('daily-1', '工作台', '/index/mfindex')
    ])
    expect(groups.map(({ id }) => id)).toEqual(['daily', 'finance', 'system'])
    expect(groups.map(({ moduleCount }) => moduleCount)).toEqual([1, 1, 1])
  })

  it('同一分域内保持后端原顺序，模块数按一级节点计', () => {
    const dailyFirst = menu('daily-1', '工作台', '/index/mfindex')
    const dailySecond = menu('daily-2', '流程', '/flow')
    const groups = groupSidebarMenus([
      menu('system-1', '工作流', '/workflow'),
      dailyFirst,
      menu('admin-1', '行政管理', '/administrator'),
      dailySecond
    ])

    expect(groups.map(({ id }) => id)).toEqual(['daily', 'admin', 'system'])
    expect(groups[0]?.items).toEqual([dailyFirst, dailySecond])
    expect(groups[0]?.moduleCount).toBe(2)
  })

  it.each([
    ['流程与工作流', '/flow/new', '/workflow/manage', 'daily', 'system'],
    ['信息交流与信息管理', '/info/unreadmsg', '/info/manage', 'daily', 'admin'],
    ['我的快递与行政管理', '/administrator/myparcel', '/administrator/list', 'daily', 'admin'],
    ['我的考勤与考勤管理', '/vacation/my', '/crm/attendance', 'daily', 'hr'],
    ['进销存与材料库', '/drp/index', '/material/index', 'admin', 'engineering']
  ])('严格区分%s', (_label, leftPath, rightPath, leftDomain, rightDomain) => {
    expect(classifySidebarDomain(menu('left', '易混淆菜单', leftPath))).toBe(leftDomain)
    expect(classifySidebarDomain(menu('right', '易混淆菜单', rightPath))).toBe(rightDomain)
  })

  it('路径优先于名称，并扫描全部后代叶子路径', () => {
    expect(classifySidebarDomain(menu('a', '系统管理', '/flow/new'))).toBe('daily')
    expect(classifySidebarDomain(menu('b', '流程', '/system/menu'))).toBe('system')
    expect(
      classifySidebarDomain(
        menu('mixed', '混合目录', '', [
          menu('daily-leaf', '新建流程', '/flow/new'),
          menu('system-leaf', '流程配置', '/workflow/manage')
        ])
      )
    ).toBe('system')
  })

  it('路径按段边界且大小写不敏感，名称兜底与未知 daily 均安全', () => {
    expect(classifySidebarDomain(menu('a', '未知菜单', '/FLOW/NEW'))).toBe('daily')
    expect(classifySidebarDomain(menu('b', '未知菜单', '/workflowish/page'))).toBe('daily')
    expect(classifySidebarDomain(menu('c', '我的考勤', '/unknown'))).toBe('daily')
    expect(classifySidebarDomain(menu('d', '材料库', '/unknown'))).toBe('engineering')
    expect(classifySidebarDomain(menu('e', '完全陌生', '/unknown'))).toBe('daily')
  })
})

describe('侧栏一级隐藏名单与物资归行政（Owner 裁定）', () => {
  it('物资管理目录按自身名称覆盖规则归行政，不再因 /material 叶子误入工程', () => {
    const material = menu('material', '物资管理', '', [
      menu('goods-type', '物资类别', '/drp/goodsTypeSettings'),
      menu('goods-add', '新物资添加及入库', '/drp/goodsbaseadd'),
      menu('suppliers', '供应商目录', '/material/suppliers'),
      menu('out-store', '物资出库', '/drp/outStore'),
      menu('store-record', '物资出入库记录', '/drp/storeRecord'),
      menu('good-maintain', '物资总台账', '/drp/goodMaintain')
    ])
    const groups = groupSidebarMenus([material])

    expect(groups.map(({ id }) => id)).toEqual(['admin'])
    // 单模块分域拍平（Owner 第二批裁定 F）：行政分域只剩物资管理目录，子节点直接成为分域条目
    expect(groups[0]?.items).toEqual(material.children)
    expect(groups[0]?.railItems).toEqual([material])
    expect(groups[0]?.moduleCount).toBe(6)
  })

  it('覆盖规则先于路径归类且仅匹配一级节点自身名称', () => {
    expect(classifySidebarDomain(menu('ledger', '物资总台账', '/material/index'))).toBe('admin')
    expect(classifySidebarDomain(menu('lib', '材料库', '/material/index'))).toBe('engineering')

    // 子菜单名称含「物资」不影响一级目录归类：自身名称不含「物资」时仍按既有路径规则
    const warehouse = menu('warehouse', '仓储目录', '', [
      menu('wh-out', '物资出库', '/material/index')
    ])
    const groups = groupSidebarMenus([warehouse])
    expect(groups.map(({ id }) => id)).toEqual(['engineering'])
    // 单模块拍平后条目即目录子节点，折叠栏保留原目录图标（F）
    expect(groups[0]?.items[0]?.name).toBe('物资出库')
    expect(groups[0]?.railItems[0]?.name).toBe('仓储目录')
  })

  it('自身名称不含物资的 /drp 目录仍按既有路径规则归行政', () => {
    const store = menu('store', '仓储流水', '', [menu('out', '出库记录', '/drp/outStore')])
    expect(classifySidebarDomain(store)).toBe('admin')

    const groups = groupSidebarMenus([store])
    expect(groups.map(({ id }) => id)).toEqual(['admin'])
    expect(groups[0]?.moduleCount).toBe(1)
  })

  it('技术中心空壳一级菜单被整体隐藏，分组数量与 moduleCount 不再包含它', () => {
    const tech = menu('tech', '技术中心', '/##')
    const workbench = menu('wb', '工作台', '/index/mfindex')
    const groups = groupSidebarMenus([tech, workbench])

    expect(groups).toHaveLength(1)
    expect(groups[0]?.id).toBe('daily')
    expect(groups[0]?.items).toEqual([workbench])
    expect(groups[0]?.moduleCount).toBe(1)
  })

  it('停用名单按名称精确匹配且在任意层级生效（Owner 两批裁定的停用项）', () => {
    expect(isSidebarHiddenMenu({ name: '  技术中心  ' })).toBe(true)
    expect(isSidebarHiddenMenu({ name: '菜系添加' })).toBe(true)
    // Owner 第二批裁定：「流程」目录下三个停用申请入口
    expect(isSidebarHiddenMenu({ name: '入退宿申请' })).toBe(true)
    expect(isSidebarHiddenMenu({ name: '请款单申请' })).toBe(true)
    expect(isSidebarHiddenMenu({ name: '建造师证照费用审批' })).toBe(true)
    expect(isSidebarHiddenMenu({ name: '技术中心管理' })).toBe(false)
    expect(isSidebarHiddenMenu({ name: '物资管理' })).toBe(false)

    const manager = menu('tech-mgr', '技术中心管理', '/##')
    const managerGroups = groupSidebarMenus([manager])
    expect(managerGroups.map(({ id }) => id)).toEqual(['daily'])
    expect(managerGroups[0]?.items).toEqual([manager])
    expect(managerGroups[0]?.moduleCount).toBe(1)
  })

  it('嵌套停用项从父目录剔除，变空目录消失且未波及节点保持引用', () => {
    const keepLeaf = menu('receive', '收件', '/administrator/Receive')
    const parcel = menu('parcel', '快递包裹管理', '', [
      menu('vege', '菜系添加', '/administrator/vegeTables'),
      keepLeaf
    ])
    const fileLog = menu('sys-log', '系统文件操作记录', '/system/FileOperationRecord')
    const admin = menu('admin', '行政管理', '', [parcel, fileLog])
    const groups = groupSidebarMenus([admin])

    // 「行政管理」一级目录按名单原地拍平（E）：剔除菜系添加后剩 快递包裹管理、系统文件操作记录；
    // 无「系统管理」一级模块时不迁移（D），系统文件操作记录留在原位并按 /system 路径归系统
    expect(groups.map(({ id }) => id)).toEqual(['admin', 'system'])
    expect(groups[1]?.items[0]).toBe(fileLog)

    // admin 分域只剩快递包裹管理目录：单模块拍平（F）后条目为其子节点，折叠栏保留原目录图标
    const adminGroup = groups[0]
    expect(adminGroup?.items).toEqual([keepLeaf])
    expect(adminGroup?.railItems.map(({ name }) => name)).toEqual(['快递包裹管理'])
    expect(adminGroup?.railItems[0]?.children?.[0]).toBe(keepLeaf)
    expect(adminGroup?.moduleCount).toBe(1)

    // 子菜单全部命中停用名单时，目录本身整个消失
    const emptied = groupSidebarMenus([
      menu('dir', '综合目录', '', [menu('tech-sub', '技术中心', '/system/tech')])
    ])
    expect(emptied).toEqual([])
  })
})

describe('侧栏菜单过滤与安全高亮', () => {
  it('目录自身命中时保留整棵子树并统计可导航叶子', () => {
    const directory = menu('info', '信息交流', '', [
      menu('unread', '未读消息', '/info/unreadmsg'),
      menu('publish', '信息发布', '/info/commpublish'),
      menu('empty', '空目录')
    ])
    const result = filterSidebarMenuTree([directory], '信息交流')

    expect(result.tree).toEqual([directory])
    expect(result.tree[0]).toBe(directory)
    expect(result.matchedLeafCount).toBe(2)
  })

  it('叶子命中时保留完整祖先链并剔除无关兄弟', () => {
    const tree = [
      menu('root', '流程', '', [
        menu('parent', '流程管理', '', [
          menu('hit', '待办事项', '/flow/waitdeal'),
          menu('miss', '已办事项', '/flow/dealed')
        ]),
        menu('sibling', '流程配置', '/flow/procmod')
      ]),
      menu('other', '系统管理', '/system/menu')
    ]
    const result = filterSidebarMenuTree(tree, '待办')

    expect(result.tree.map(({ id }) => id)).toEqual(['root'])
    expect(result.tree[0]?.children?.map(({ id }) => id)).toEqual(['parent'])
    expect(result.tree[0]?.children?.[0]?.children?.map(({ id }) => id)).toEqual(['hit'])
    expect(result.matchedLeafCount).toBe(1)
  })

  it('无匹配返回空树与 0，空关键词返回完整树和叶子数', () => {
    const tree = [menu('root', '目录', '', [menu('leaf', '页面', '/page')])]
    expect(filterSidebarMenuTree(tree, '不存在')).toEqual({ tree: [], matchedLeafCount: 0 })
    expect(filterSidebarMenuTree(tree, '   ')).toEqual({ tree, matchedLeafCount: 1 })

    const alphaTree = [menu('alpha', 'Alpha [A]+ Page', '/alpha')]
    expect(filterSidebarMenuTree(alphaTree, 'alpha').matchedLeafCount).toBe(1)
    expect(filterSidebarMenuTree(alphaTree, '[a]+').matchedLeafCount).toBe(1)
  })

  it('高亮大小写不敏感、特殊字符按字面量且覆盖多次命中', () => {
    expect(splitHighlightSegments('Alpha alpha ALPHA', 'alpha')).toEqual([
      { text: 'Alpha', highlighted: true },
      { text: ' ', highlighted: false },
      { text: 'alpha', highlighted: true },
      { text: ' ', highlighted: false },
      { text: 'ALPHA', highlighted: true }
    ])
    expect(splitHighlightSegments('前[A]+后[A]+尾', '[a]+')).toEqual([
      { text: '前', highlighted: false },
      { text: '[A]+', highlighted: true },
      { text: '后', highlighted: false },
      { text: '[A]+', highlighted: true },
      { text: '尾', highlighted: false }
    ])
    expect(splitHighlightSegments('普通文本', '')).toEqual([
      { text: '普通文本', highlighted: false }
    ])
    expect(splitHighlightSegments('', 'a')).toEqual([])
  })

  it('Unicode 正则语义统一过滤与高亮，İ 不匹配 i', () => {
    const tree = [menu('unicode', 'İX', '/unicode')]
    const groups = groupSidebarMenus(tree)

    expect(filterSidebarMenuTree(tree, 'i')).toEqual({ tree: [], matchedLeafCount: 0 })
    expect(splitHighlightSegments('İX', 'i')).toEqual([{ text: 'İX', highlighted: false }])
    expect(filterSidebarMenuTree(tree, 'x')).toEqual({ tree, matchedLeafCount: 1 })

    const segments = splitHighlightSegments('İX', 'x')
    expect(segments).toEqual([
      { text: 'İ', highlighted: false },
      { text: 'X', highlighted: true }
    ])
    expect(segments.map(({ text }) => text).join('')).toBe('İX')
    expect(segments.every(({ text }) => text.length > 0)).toBe(true)

    expect(filterSidebarDomainGroups(groups, 'i')).toEqual([])
    expect(filterSidebarDomainGroups(groups, 'x')).toMatchObject([
      { matchedLeafCount: 1, items: tree }
    ])
  })

  it('分域过滤保留组元数据并逐组累计命中叶子数', () => {
    const groups = groupSidebarMenus([
      menu('daily', '流程', '/flow', [
        menu('notice-a', '通知一', '/info/a'),
        menu('notice-b', '通知二', '/info/b')
      ]),
      menu('system', '系统管理', '/system/menu')
    ])
    const filtered = filterSidebarDomainGroups(groups, '通知')

    expect(filtered).toHaveLength(1)
    // 日常办公分域只剩流程目录：单模块拍平（F）后 items 为其子节点，railItems 经 spread 保留原目录
    expect(filtered[0]).toMatchObject({ id: 'daily', moduleCount: 2, matchedLeafCount: 2 })
    expect(filtered[0]?.items.map(({ name }) => name)).toEqual(['通知一', '通知二'])
    expect(filtered[0]?.railItems[0]?.name).toBe('流程')
  })

  it('递归收集目录索引并优先使用 path', () => {
    const tree = [
      menu('root-id', '根目录', '/root', [
        menu('child-id', '子目录', '', [menu('leaf', '页面', '/leaf')]),
        menu('leaf-b', '页面二', '/leaf-b')
      ])
    ]
    expect(collectSidebarDirectoryIndexes(tree)).toEqual(['/root', 'child-id'])
  })

  it('可见树路径与叶子菜单索引只匹配真实叶子', () => {
    const tree = [
      menu('root-id', '根目录', '/root', [
        menu('child-id', '子目录', '', [menu('leaf', '页面', '/leaf')]),
        menu('leaf-b', '页面二', '/leaf-b'),
        menu('id-only', '仅 ID', '')
      ])
    ]

    expect(containsSidebarPath(tree, '/leaf')).toBe(true)
    expect(containsSidebarPath(tree, '/missing')).toBe(false)
    expect(containsSidebarPath(tree, '')).toBe(false)
    expect(hasSidebarLeafMenuIndex(tree, '/leaf')).toBe(true)
    expect(hasSidebarLeafMenuIndex(tree, '/leaf-b')).toBe(true)
    expect(hasSidebarLeafMenuIndex(tree, 'id-only')).toBe(true)
    expect(hasSidebarLeafMenuIndex(tree, '/root')).toBe(false)
    expect(hasSidebarLeafMenuIndex(tree, '')).toBe(false)
  })
})

function styleRule(source: string, selector: string): string {
  const start = source.indexOf(`${selector} {`)
  if (start < 0) return ''
  const bodyStart = source.indexOf('{', start)
  const bodyEnd = source.indexOf('}', bodyStart)
  return source.slice(bodyStart + 1, bodyEnd)
}

describe('侧栏低视口源码契约（T-0123）', () => {
  it('常用区可收缩滚动且锚点随可见性收敛，分域与底部保留 flex 约束', () => {
    const favorites = readFileSync(
      resolve(process.cwd(), 'src/layouts/components/SidebarFavoritesSection.vue'),
      'utf-8'
    )
    const extras = readFileSync(
      resolve(process.cwd(), 'src/layouts/components/sidebar-extras.scss'),
      'utf-8'
    )
    const section = styleRule(favorites, '.sidebar-favorites-section')
    const title = styleRule(favorites, '.sidebar-favorites-title')
    const list = styleRule(favorites, '.sidebar-favorites-list')
    const domainScroll = styleRule(extras, '.sidebar-domain-scroll')
    const footer = styleRule(extras, '.sidebar-footer')

    expect(section).toMatch(/display:\s*flex/)
    expect(section).toMatch(/flex-direction:\s*column/)
    expect(section).toMatch(/flex-shrink:\s*1/)
    expect(section).toMatch(/min-height:\s*0/)
    expect(section).toMatch(/max-height:\s*40vh/)
    expect(title).toMatch(/flex-shrink:\s*0/)
    expect(list).toMatch(/min-height:\s*0/)
    expect(list).toMatch(/overflow-y:\s*auto/)
    expect(favorites).toMatch(/new IntersectionObserver\(/)
    expect(favorites).toMatch(/threshold:\s*1/)
    expect(favorites).toContain(':data-favorite-id="favoriteId(item)"')
    expect(favorites).toContain(':data-tour-target="visibleTourTarget(item)"')
    expect(favorites).toMatch(/return isFavoriteVisible\(item\) \? tourTarget\(item\) : undefined/)
    expect(domainScroll).toMatch(/flex:\s*1/)
    expect(domainScroll).toMatch(
      /min-height:\s*calc\(var\(--ui-comp-size\) \+ var\(--nav-item-pad-x\)\)/
    )
    expect(footer).toMatch(/flex-shrink:\s*0/)
  })
})
