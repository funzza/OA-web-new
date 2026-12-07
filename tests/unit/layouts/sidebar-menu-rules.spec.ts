/**
 * 侧栏菜单 Owner 第二批裁定规则回归（T-0123，2026-12-07）：
 * 停用新名单（A）、「系统文件操作记录」叶子迁移（D）、「行政管理」一级目录拍平（E）、
 * 侧栏展示改名（C）、单模块分域拍平与 railItems（F）、「新建流程【模板】」配置项化（B），
 * 并用 Owner 账号真实导航数据断言六域最终全结构。
 */
import { describe, expect, it } from 'vitest'
import { createMemoryStorage } from '@/core/storage'
import {
  SIDEBAR_FLOW_CONFIG_NODE_ID,
  SIDEBAR_FLOW_CONFIG_PATH_PREFIXES,
  SIDEBAR_HIDDEN_MENU_NAMES,
  SIDEBAR_OWN_NAME_OVERRIDES,
  applySidebarDisplayName,
  classifySidebarDomain,
  groupSidebarMenus,
  isSidebarHiddenMenu
} from '@/layouts/composables/sidebarDomains'
import { useSidebarPrefs } from '@/layouts/composables/useSidebarPrefs'
import type { FlattenedNavMenuItem, NavMenuItem } from '@/layouts/composables/useNavTree'

function menu(id: string, name: string, path = '', children?: NavMenuItem[]): NavMenuItem {
  return { id, name, path, target: path, isExternal: false, children }
}

function flatItem(id: string, name: string, path: string): FlattenedNavMenuItem {
  return { id, name, path, target: path, isExternal: false, groupPath: [] }
}

function collectNames(items: readonly NavMenuItem[]): string[] {
  return items.flatMap((item) => [item.name, ...collectNames(item.children ?? [])])
}

/** 系统管理模块真实 16 个叶子（名称与路径按旧系统导航与系统模块可见页面建模，精确清单在运行库；断言只锁总数、顺序与末尾迁移） */
const SYSTEM_MANAGE_LEAVES: ReadonlyArray<readonly [string, string]> = [
  ['用户字典', '/system/userdict'],
  ['系统字典', '/system/smdict'],
  ['系统菜单', '/system/menu'],
  ['系统用户', '/system/user'],
  ['系统角色', '/system/role'],
  ['角色菜单', '/system/rolemenu'],
  ['角色机构', '/system/roleorg'],
  ['角色用户', '/system/roleuser'],
  ['企业开通', '/system/open'],
  ['地域管理', '/system/area'],
  ['企业配置', '/system/entconfig'],
  ['数据备份', '/system/backup'],
  ['登录日志', '/system/loginlog'],
  ['操作日志', '/system/operlog'],
  ['审批统计', '/system/auditstat'],
  ['系统日志', '/system/log']
]

/** 与 Owner 账号后端 /sm/menu/nav 下发结构一致的 24 个一级菜单（含两个批次的备查数据） */
function buildOwnerNavTree(): NavMenuItem[] {
  return [
    menu('home', '主页', '/index/mfindex'),
    menu('flow', '流程', '', [
      menu('flow-waitdeal', '待办事宜', '/flow/waitdeal'),
      menu('flow-new', '新建流程', '/flow/new'),
      menu('flow-dealed', '已办事宜', '/flow/dealed'),
      menu('flow-index', '我的请求', '/flow/index'),
      menu('flow-search', '查询流程', '/flow/search'),
      menu('flow-flowcate', '流程类型', '/flow/flowCate'),
      menu('flow-flowinfo', '流程信息', '/flow/flowInfo'),
      menu('flow-control', '流程监控', '/flow/control'),
      menu('flow-entrust', '流程委托', '/processEntrust/index'),
      menu('flow-catemod', '流程类型【模板】', '/flow/flowCateMod'),
      menu('flow-flowinfomod', '流程信息【模板】', '/flow/flowInfoMod'),
      menu('flow-newmod', '新建流程【模板】', '/flow/newmod'),
      menu('flow-stateout', '入退宿申请', '/flow/stateOutApply'),
      menu('flow-financial', '请款单申请', '/flow/financialInvitationApply'),
      menu('flow-licence', '建造师证照费用审批', '/flow/ConstructorLicenceExpense')
    ]),
    menu('workflow', '工作流', '', [
      menu('wf-tache', '环节定义', '/flow/tache'),
      menu('wf-procmod', '流程模板配置', '/flow/procmod'),
      menu('wf-apply', '流程应用配置', '/flow/apply')
    ]),
    menu('signature', '签章管理', '/signatureManagement/index'),
    menu('info-exchange', '信息交流', '', [
      menu('info-unread', '未读消息', '/info/unreadMsg'),
      menu('info-publish', '内部交流', '/info/commPublish'),
      menu('info-manage', '交流管理', '/info/commManage')
    ]),
    menu('my-atten', '我的考勤', '/attendance/my'),
    menu('my-express', '我的快递', '/administrator/myExpress'),
    menu('info-manage-top', '信息管理', '', [
      menu('info-manage-page', '信息管理', '/info/manage'),
      menu('info-mod', '信息模板', '/info/mod'),
      menu('doc-number', '发文字号管理', '/info/officialDocument')
    ]),
    menu('admin', '行政管理', '', [
      menu('vege', '菜系添加', '/administrator/vegeTables'),
      menu('parcel', '快递包裹管理', '', [
        menu('parcel-receive', '收件', '/administrator/Receive'),
        menu('parcel-express', '寄件', '/administrator/Express')
      ]),
      menu('sys-file-log', '系统文件操作记录', '/system/FileOperationRecord'),
      menu('sys-file-req', '文件权限申请记录', '/system/FileAccessReqRecord')
    ]),
    menu('perf', '绩效考核', '/performance/index'),
    menu('licence', '证照管理', '/licenceManage/index'),
    menu('hr', '人事管理', '', [menu('hr-staff', '员工档案', '/crm/staff')]),
    menu('car', '车辆管理', '/car/carUse'),
    menu('project', '项目管理', '/project/index'),
    menu('finance', '财务管理', '/finance/account', [
      menu('fin-tax', '公司税号管理', '/financialManagement/EnterpriseTaxNumber'),
      menu('fin-expense', '费用类别管理', '/financialManagement/ExpenseCategories'),
      menu('fin-bank', '银行账户信息管理', '/financialManagement/BankAccounts'),
      menu('fin-invoice', '发票核验', '/financialManagement/InvoiceVerification'),
      menu('fin-reim', '费用报销付款', '/financialManagement/ReimbursementPayment')
    ]),
    menu('org', '机构管理', '', [menu('org-structure', '组织机构', '/system/organization')]),
    menu('tech', '技术中心', '/##'),
    menu('detection', '检测公司业务管理系统', '/detectionServiceManagement/index'),
    menu('my-profile', '我的资料', '/myProfile/index'),
    menu('material', '物资管理', '', [
      menu('goods-type', '物资类别', '/drp/goodsTypeSettings'),
      menu('suppliers', '供应商目录', '/material/suppliers')
    ]),
    menu('qualinfo', '资质信息管理', '/qualinfo/index'),
    menu('stat', '报表统计', '/stat/index'),
    menu('bid', '投标项目管理', '/bid/index'),
    menu(
      'system',
      '系统管理',
      '',
      SYSTEM_MANAGE_LEAVES.map(([name, path], index) => menu(`sys-leaf-${index + 1}`, name, path))
    )
  ]
}

describe('A. 停用菜单隐藏名单（第二批新增三项）', () => {
  it('名单新增三个流程申请入口且名称精确匹配', () => {
    expect(SIDEBAR_HIDDEN_MENU_NAMES).toEqual([
      '技术中心',
      '菜系添加',
      '入退宿申请',
      '请款单申请',
      '建造师证照费用审批'
    ])
    for (const name of ['入退宿申请', '请款单申请', '建造师证照费用审批']) {
      expect(isSidebarHiddenMenu({ name })).toBe(true)
    }
    expect(isSidebarHiddenMenu({ name: '请款单申请单' })).toBe(false)
    expect(isSidebarHiddenMenu({ name: '入退宿' })).toBe(false)
  })

  it('流程目录隐藏三项后只剩应用叶子', () => {
    // 附带主页避免日常办公分域只剩流程目录而被 F 拍平，聚焦验证 A 停用剪枝
    const groups = groupSidebarMenus([
      menu('home', '主页', '/index/mfindex'),
      menu('flow', '流程', '', [
        menu('flow-new', '新建流程', '/flow/new'),
        menu('flow-stateout', '入退宿申请', '/flow/stateOutApply'),
        menu('flow-financial', '请款单申请', '/flow/financialInvitationApply'),
        menu('flow-licence', '建造师证照费用审批', '/flow/ConstructorLicenceExpense')
      ])
    ])
    const flowApp = groups[0]?.items[1]
    expect(flowApp?.children?.map(({ name }) => name)).toEqual(['新建流程'])
  })
})

describe('Owner 真实导航数据的最终六域结构', () => {
  const groups = groupSidebarMenus(buildOwnerNavTree())

  it('六个分域顺序、标签与 moduleCount 与 Owner 最终结果一致', () => {
    expect(groups.map(({ id, label, moduleCount }) => [id, label, moduleCount])).toEqual([
      ['daily', '日常办公', 6],
      ['admin', '行政', 8],
      ['hr', '人资', 2],
      ['engineering', '工程', 4],
      ['finance', '财务', 5],
      ['system', '系统', 3]
    ])
  })

  it('日常办公：流程只剩 7 个应用叶子且未波及叶子保持原引用', () => {
    const daily = groups.find(({ id }) => id === 'daily')!
    expect(daily.items.map(({ name }) => name)).toEqual([
      '主页',
      '流程',
      '信息交流',
      '我的考勤',
      '我的快递',
      '我的资料'
    ])
    const flowApp = daily.items[1]!
    expect(flowApp.children?.map(({ name }) => name)).toEqual([
      '待办事宜',
      '新建流程',
      '已办事宜',
      '我的请求',
      '查询流程',
      '流程监控',
      '流程委托'
    ])
    // 流程目录因抽取被浅拷贝，但保留下来的叶子引用不变
    expect(daily.items[0]?.name).toBe('主页')
    expect(flowApp).not.toBe(buildOwnerNavTree()[1])
    expect(flowApp.children?.[0]?.path).toBe('/flow/waitdeal')
  })

  it('行政：公文信息改名、行政管理拍平、文件下载权限申请改名且归行政', () => {
    const admin = groups.find(({ id }) => id === 'admin')!
    expect(admin.items.map(({ name }) => name)).toEqual([
      '签章管理',
      '公文信息',
      '快递包裹管理',
      '文件下载权限申请',
      '证照管理',
      '车辆管理',
      '物资管理',
      '资质信息管理'
    ])
    // 未拍平分域 railItems 即 items（同一数组引用）
    expect(admin.railItems).toBe(admin.items)

    const infoModule = admin.items[1]!
    expect(infoModule.name).toBe('公文信息')
    expect(infoModule.children?.map(({ name, path }) => [name, path])).toEqual([
      ['信息管理', '/info/manage'],
      ['信息模板', '/info/mod'],
      ['发文字号管理', '/info/officialDocument']
    ])

    const parcel = admin.items[2]!
    expect(parcel.children?.map(({ name }) => name)).toEqual(['收件', '寄件'])

    const fileReq = admin.items[3]!
    expect(fileReq.name).toBe('文件下载权限申请')
    expect(fileReq.path).toBe('/system/FileAccessReqRecord')
  })

  it('财务：单模块分域拍平为 5 个页面条目，railItems 保留原「财务管理」目录', () => {
    const finance = groups.find(({ id }) => id === 'finance')!
    expect(finance.items.map(({ name }) => name)).toEqual([
      '公司税号管理',
      '费用类别管理',
      '银行账户信息管理',
      '发票核验',
      '费用报销付款'
    ])
    expect(finance.railItems.map(({ name }) => name)).toEqual(['财务管理'])
    // 拍平分域的条目就是原目录的 children（同一数组），叶子名字含「信息管理」不被误改
    expect(finance.items).toBe(finance.railItems[0]?.children)
    expect(finance.items[2]?.path.toLowerCase()).toBe('/financialmanagement/bankaccounts')
    expect(finance.items[2]?.name).toBe('银行账户信息管理')
  })

  it('系统：流程配置 8 个叶子按来源顺序归并，系统管理 17 个叶子末尾为迁移叶子', () => {
    const system = groups.find(({ id }) => id === 'system')!
    expect(system.items.map(({ name }) => name)).toEqual(['流程配置', '机构管理', '系统管理'])

    const flowConfig = system.items[0]!
    expect(String(flowConfig.id)).toBe(SIDEBAR_FLOW_CONFIG_NODE_ID)
    expect(flowConfig.children?.map(({ name }) => name)).toEqual([
      '流程类型',
      '流程信息',
      '流程类型【模板】',
      '流程信息【模板】',
      '新建流程【模板】',
      '环节定义',
      '流程模板配置',
      '流程应用配置'
    ])

    const sysModule = system.items[2]!
    expect(sysModule.children).toHaveLength(17)
    expect(sysModule.children?.slice(-2).map(({ name }) => name)).toEqual([
      '系统日志',
      '系统文件操作记录'
    ])
    // 原 16 个叶子保持原顺序，迁移叶子引用不变
    expect(sysModule.children?.slice(0, 16).map(({ name }) => name)).toEqual(
      SYSTEM_MANAGE_LEAVES.map(([name]) => name)
    )
    expect(sysModule.children?.[16]?.path).toBe('/system/FileOperationRecord')
  })

  it('任何位置都不出现停用项、被抽空的「工作流」与被拍平的「行政管理」', () => {
    const allNames = collectNames(groups.flatMap(({ items }) => items))
    for (const banned of [
      '技术中心',
      '菜系添加',
      '工作流',
      '入退宿申请',
      '请款单申请',
      '建造师证照费用审批',
      '行政管理'
    ]) {
      expect(allNames).not.toContain(banned)
    }
    expect(groups.reduce((total, { moduleCount }) => total + moduleCount, 0)).toBe(28)
  })

  it('未被波及的节点保持原对象引用', () => {
    const tree = buildOwnerNavTree()
    const home = tree[0]!
    // tree[16] 是停用项「技术中心」（剪枝不触碰原对象），机构管理在其前一项
    const org = tree[15]!
    const groups = groupSidebarMenus(tree)
    const daily = groups.find(({ id }) => id === 'daily')!
    const system = groups.find(({ id }) => id === 'system')!
    expect(daily.items[0]).toBe(home)
    expect(system.items[1]).toBe(org)
    expect(system.items[1]?.children?.[0]?.path).toBe('/system/organization')
  })
})

describe('D. 「系统文件操作记录」叶子迁移', () => {
  it('目标「系统管理」存在时叶子迁到末尾，原目录变空后消失', () => {
    const leaf = menu('file-op', '系统文件操作记录', '/system/FileOperationRecord')
    const source = menu('src-dir', '行政目录', '', [
      menu('parcel', '快递', '/administrator/Receive'),
      leaf
    ])
    const sysTarget = menu('sys', '系统管理', '', [
      menu('sys-role', '系统角色', '/system/role'),
      menu('sys-log', '系统日志', '/system/log')
    ])
    const other = menu('home', '主页', '/index/mfindex')
    const groups = groupSidebarMenus([source, sysTarget, other])

    // 源目录抽出叶子后只剩快递叶子；系统分域只剩系统管理目录，被单模块拍平（F）
    const system = groups.find(({ id }) => id === 'system')!
    expect(system.items.map(({ name }) => name)).toEqual([
      '系统角色',
      '系统日志',
      '系统文件操作记录'
    ])
    expect(system.railItems.map(({ name }) => name)).toEqual(['系统管理'])
    // 迁移叶子保持原引用，追加在「系统日志」之后
    expect(system.items[2]).toBe(leaf)
    expect(system.railItems[0]?.children?.[2]).toBe(leaf)
    // 主页等未波及节点引用不变
    expect(groups.find(({ id }) => id === 'daily')?.items[0]).toBe(other)
  })

  it('目标「系统管理」不存在时叶子保持原位', () => {
    const leaf = menu('file-op', '系统文件操作记录', '/system/FileOperationRecord')
    const source = menu('src-dir', '行政目录', '', [
      menu('parcel', '快递', '/administrator/Receive'),
      leaf
    ])
    const groups = groupSidebarMenus([source])

    const railSource = groups[0]?.railItems[0]
    expect(groups[0]?.id).toBe('system')
    expect(railSource?.children?.map(({ name }) => name)).toEqual(['快递', '系统文件操作记录'])
    expect(railSource?.children?.[1]).toBe(leaf)
  })
})

describe('E. 「行政管理」一级目录拍平', () => {
  it('目录被子节点原地替换、顺序保持，文件权限申请记录按后台原名归行政', () => {
    const signature = menu('sig', '签章管理', '/signatureManagement/index')
    const parcel = menu('parcel', '快递包裹管理', '', [
      menu('receive', '收件', '/administrator/Receive')
    ])
    const fileReq = menu('file-req', '文件权限申请记录', '/system/FileAccessReqRecord')
    const admin = menu('admin-dir', '行政管理', '', [parcel, fileReq])

    expect(classifySidebarDomain(fileReq)).toBe('admin')
    const groups = groupSidebarMenus([signature, admin])

    expect(groups.map(({ id }) => id)).toEqual(['admin'])
    expect(groups[0]?.items.map(({ name }) => name)).toEqual([
      '签章管理',
      '快递包裹管理',
      '文件下载权限申请'
    ])
    // 未改名节点保持引用；改名节点保留原 path/target
    expect(groups[0]?.items[0]).toBe(signature)
    expect(groups[0]?.items[1]).toBe(parcel)
    expect(groups[0]?.items[2]?.path).toBe('/system/FileAccessReqRecord')
    expect(groups[0]?.railItems).toBe(groups[0]?.items)
  })

  it('「行政管理」不是目录时不做任何事', () => {
    const leaf = menu('admin-leaf', '行政管理', '/administrator')
    const groups = groupSidebarMenus([leaf])

    expect(groups.map(({ id }) => id)).toEqual(['admin'])
    expect(groups[0]?.items[0]).toBe(leaf)
    expect(groups[0]?.railItems[0]).toBe(leaf)
  })

  it('自身名称覆盖名单已无「行政管理」，按路径规则归行政', () => {
    expect(SIDEBAR_OWN_NAME_OVERRIDES).toEqual([
      { keyword: '物资', domain: 'admin' },
      { keyword: '文件权限申请', domain: 'admin' }
    ])
    expect(classifySidebarDomain(menu('bare', '行政管理', '/administrator'))).toBe('admin')
  })
})

describe('C. 侧栏展示改名（纯显示层）', () => {
  it('一级「信息管理」改名公文信息，内层同名叶子与银行账户信息管理不被误改', () => {
    const infoManageLeaf = menu('info-manage-page', '信息管理', '/info/manage')
    const infoTop = menu('info-top', '信息管理', '', [
      infoManageLeaf,
      menu('info-mod', '信息模板', '/info/mod'),
      menu('doc-number', '发文字号管理', '/info/officialDocument')
    ])
    const bank = menu('bank', '银行账户信息管理', '/financialManagement/BankAccounts')
    const signature = menu('sig', '签章管理', '/signatureManagement/index')
    const groups = groupSidebarMenus([signature, infoTop, bank])

    const admin = groups.find(({ id }) => id === 'admin')!
    expect(admin.items[1]?.name).toBe('公文信息')
    // 改名沿路径浅拷贝：目录是新节点，子节点引用不变且名字原样
    expect(admin.items[1]).not.toBe(infoTop)
    expect(admin.items[1]?.children?.[0]).toBe(infoManageLeaf)
    expect(admin.items[1]?.children?.map(({ name }) => name)).toEqual([
      '信息管理',
      '信息模板',
      '发文字号管理'
    ])

    const finance = groups.find(({ id }) => id === 'finance')!
    expect(finance.items[0]?.name).toBe('银行账户信息管理')
    expect(finance.items[0]).toBe(bank)
  })

  it('改名不改变归类结果：管线按后台原名归类', () => {
    const fileReq = menu('file-req', '文件权限申请记录', '/system/FileAccessReqRecord')
    // 若按改名后名字归类，「文件权限申请」覆盖规则不再命中，/system 路径会把它送进系统分域
    const renamed = applySidebarDisplayName(fileReq)
    expect(renamed.name).toBe('文件下载权限申请')
    expect(classifySidebarDomain(fileReq)).toBe('admin')

    const groups = groupSidebarMenus([
      menu('sig', '签章管理', '/signatureManagement/index'),
      fileReq
    ])
    expect(groups.map(({ id }) => id)).toEqual(['admin'])
  })
})

describe('F. 单模块分域拍平与 railItems', () => {
  it('分域只有一个目录时条目为其子节点，railItems 为原目录单元素', () => {
    const dir = menu('f-dir', '财务管理', '/finance/account', [
      menu('fin-tax', '公司税号管理', '/financialManagement/EnterpriseTaxNumber'),
      menu('fin-invoice', '发票核验', '/financialManagement/InvoiceVerification')
    ])
    const groups = groupSidebarMenus([dir])

    expect(groups.map(({ id }) => id)).toEqual(['finance'])
    expect(groups[0]?.items.map(({ name }) => name)).toEqual(['公司税号管理', '发票核验'])
    expect(groups[0]?.items).toBe(dir.children)
    expect(groups[0]?.railItems).toEqual([dir])
    expect(groups[0]?.railItems[0]).toBe(dir)
    expect(groups[0]?.moduleCount).toBe(2)
  })

  it('分域有两个条目时不拍平', () => {
    const leaf = menu('bank', '银行账户信息管理', '/financialManagement/BankAccounts')
    const dir = menu('f-dir', '财务管理', '/finance/account', [
      menu('fin-tax', '公司税号管理', '/financialManagement/EnterpriseTaxNumber')
    ])
    const groups = groupSidebarMenus([leaf, dir])

    expect(groups[0]?.items).toEqual([leaf, dir])
    expect(groups[0]?.railItems).toBe(groups[0]?.items)
    expect(groups[0]?.moduleCount).toBe(2)
  })

  it('唯一条目是叶子时不拍平', () => {
    const leaf = menu('finance-leaf', '财务管理', '/finance/account')
    const groups = groupSidebarMenus([leaf])

    expect(groups[0]?.items).toEqual([leaf])
    expect(groups[0]?.railItems[0]).toBe(leaf)
    expect(groups[0]?.moduleCount).toBe(1)
  })
})

describe('B. 「新建流程【模板】」配置项化', () => {
  it('/flow/newmod 进入流程配置叶子前缀并随抽取归入合成节点', () => {
    expect(SIDEBAR_FLOW_CONFIG_PATH_PREFIXES).toContain('/flow/newmod')

    const newFlow = menu('flow-new', '新建流程', '/flow/new')
    const newmod = menu('flow-newmod', '新建流程【模板】', '/flow/newmod')
    const groups = groupSidebarMenus([menu('flow', '流程', '', [newFlow, newmod])])

    const system = groups.find(({ id }) => id === 'system')!
    // 系统分域只剩合成「流程配置」目录一项，按 F 单模块拍平：items 即其子节点，railItems 保留合成目录
    const flowConfig = system.railItems[0]!
    expect(String(flowConfig.id)).toBe(SIDEBAR_FLOW_CONFIG_NODE_ID)
    expect(system.items).toBe(flowConfig.children)
    expect(system.items.map(({ name }) => name)).toEqual(['新建流程【模板】'])
    expect(system.items[0]).toBe(newmod)

    const daily = groups.find(({ id }) => id === 'daily')!
    // 日常办公同样只剩流程目录一项而被拍平：items 即 [新建流程]
    expect(daily.railItems[0]?.children?.map(({ name }) => name)).toEqual(['新建流程'])
    expect(daily.items[0]).toBe(newFlow)
  })

  it('默认「我的常用」在只有 /flow/newmod 时不预置「新建流程」', () => {
    const backing = createMemoryStorage()
    const prefs = useSidebarPrefs({
      getUserId: () => 1,
      getFlattenedMenus: () => [flatItem('newmod', '新建模板流程', '/flow/newmod')],
      getBacking: () => backing
    })
    expect(prefs.favoriteItems.value).toEqual([])
    expect(prefs.prefs.value.favoritesCustomized).toBe(false)
  })
})
