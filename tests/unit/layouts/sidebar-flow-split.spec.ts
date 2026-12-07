/**
 * 侧栏「流程」一级菜单拆分回归（T-0123，Owner 2026-12-07 裁定）：
 * 流程应用叶子留在日常办公，流程配置与工作流配置叶子归并进合成「系统 › 流程配置」目录；
 * 停用菜单剪枝（技术中心 / 菜系添加）先于抽取执行；合成目录不挂 D34 flow-menu 导览锚点。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import type { MenuNode } from '@/api'
import { createMemoryStorage } from '@/core/storage'
import { configurePlatformAdapters, resetPlatformAdaptersForTest } from '@/core/platform'
import AppSidebar from '@/layouts/components/AppSidebar.vue'
import {
  SIDEBAR_FLOW_CONFIG_NODE_ID,
  SIDEBAR_FLOW_CONFIG_PATH_PREFIXES,
  classifySidebarDomain,
  groupSidebarMenus,
  splitFlowConfigMenus
} from '@/layouts/composables/sidebarDomains'
import {
  createDefaultSidebarPrefsStore,
  SIDEBAR_PREFS_KEY_PREFIX
} from '@/layouts/composables/useSidebarPrefs'
import type { NavMenuItem } from '@/layouts/composables/useNavTree'
import { useAuthStore } from '@/stores/auth'

const openExternalUrlMock = vi.fn<(url: string) => Promise<boolean>>()
const mountedWrappers: VueWrapper[] = []
let backing: ReturnType<typeof createMemoryStorage>

function menu(id: string, name: string, path = '', children?: NavMenuItem[]): NavMenuItem {
  return { id, name, path, target: path, isExternal: false, children }
}

function menuNode(id: number, name: string, url: string, subMenus?: MenuNode[]): MenuNode {
  return { menuId: id, menuName: name, menuUrl: url, state: 1, subMenus }
}

function collectNames(items: readonly NavMenuItem[]): string[] {
  return items.flatMap((item) => [item.name, ...collectNames(item.children ?? [])])
}

function findDomain(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('.sidebar-domain-group').find((group) => group.text().includes(text))!
}

function flowConfigNodeOf(groups: ReturnType<typeof groupSidebarMenus>): NavMenuItem {
  const system = groups.find(({ id }) => id === 'system')!
  return system.items.find((item) => String(item.id) === SIDEBAR_FLOW_CONFIG_NODE_ID)!
}

beforeEach(() => {
  vi.clearAllMocks()
  resetPlatformAdaptersForTest()
  backing = createMemoryStorage()
  openExternalUrlMock.mockResolvedValue(true)
  configurePlatformAdapters({
    navigation: { openExternalUrl: openExternalUrlMock },
    storage: { localBacking: backing }
  })
})

afterEach(() => {
  for (const wrapper of mountedWrappers.splice(0)) wrapper.unmount()
  backing.removeItem(`${SIDEBAR_PREFS_KEY_PREFIX}:901`)
  resetPlatformAdaptersForTest()
  document.body.innerHTML = ''
})

/** 与 Owner 账号后端 /sm/menu/nav 下发结构一致的 24 个一级菜单（「技术中心」在列，供验证停用隐藏） */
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
    menu('info-manage-top', '信息管理', '/info/manage'),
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
    menu('finance', '财务管理', '/finance/account'),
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
    menu('system', '系统管理', '/system/menu')
  ]
}

describe('Owner 真实导航数据的六域拆分结果', () => {
  const groups = groupSidebarMenus(buildOwnerNavTree())

  it('日常办公只留 7 个流程应用叶子，moduleCount 为 6', () => {
    const daily = groups.find(({ id }) => id === 'daily')!
    expect(daily.items.map(({ name }) => name)).toEqual([
      '主页',
      '流程',
      '信息交流',
      '我的考勤',
      '我的快递',
      '我的资料'
    ])
    expect(daily.moduleCount).toBe(6)

    // 第二批裁定：新建流程【模板】被抽进流程配置，入退宿申请、请款单申请、建造师证照费用审批停用隐藏
    const flowApp = daily.items.find(({ name }) => name === '流程')!
    expect(flowApp.children?.map(({ name }) => name)).toEqual([
      '待办事宜',
      '新建流程',
      '已办事宜',
      '我的请求',
      '查询流程',
      '流程监控',
      '流程委托'
    ])
  })

  it('系统分域只剩合成「流程配置」（8 个配置叶子按来源顺序）、机构管理与系统管理', () => {
    const system = groups.find(({ id }) => id === 'system')!
    expect(system.items.map(({ name }) => name)).toEqual(['流程配置', '机构管理', '系统管理'])
    expect(system.moduleCount).toBe(3)

    const flowConfig = flowConfigNodeOf(groups)
    expect(flowConfig.name).toBe('流程配置')
    expect(flowConfig.path).toBe('')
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
  })

  it('行政分域经一级目录拍平与展示改名后为 8 项，一级总数变为 24', () => {
    expect(groups.map(({ id }) => id)).toEqual([
      'daily',
      'admin',
      'hr',
      'engineering',
      'finance',
      'system'
    ])
    const admin = groups.find(({ id }) => id === 'admin')!
    // 第二批裁定：「行政管理」目录被原地拍平；一级「信息管理」改名「公文信息」；
    // 「文件权限申请记录」改名「文件下载权限申请」并按后台原名留在行政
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
    expect(admin.moduleCount).toBe(8)

    const parcel = admin.items.find(({ name }) => name === '快递包裹管理')!
    expect(parcel.children?.map(({ name }) => name)).toEqual(['收件', '寄件'])

    // 系统文件操作记录迁移至一级「系统管理」children 末尾
    const system = groups.find(({ id }) => id === 'system')!
    const sysModule = system.items.find(({ name }) => name === '系统管理')!
    expect(sysModule.children?.at(-1)?.name).toBe('系统文件操作记录')

    // 技术中心被停用隐藏、工作流被抽空消失由合成节点补位、行政管理目录拍平后 1 变 2，
    // 一级总数由 23 变为 24（财务管理子节点不在本夹具中，保持单叶子计 1）
    expect(groups.reduce((total, { moduleCount }) => total + moduleCount, 0)).toBe(24)
    const allNames = collectNames(groups.flatMap(({ items }) => items))
    for (const banned of [
      '工作流',
      '技术中心',
      '菜系添加',
      '行政管理',
      '入退宿申请',
      '请款单申请',
      '建造师证照费用审批'
    ]) {
      expect(allNames).not.toContain(banned)
    }
  })
})

describe('合成节点与抽取后节点的归类', () => {
  it('合成「流程配置」固定归 system，抽取后的「流程」应用目录归 daily', () => {
    const result = splitFlowConfigMenus([
      menu('flow', '流程', '', [
        menu('flow-new', '新建流程', '/flow/new'),
        menu('flow-cate', '流程类型', '/flow/flowCate')
      ])
    ])
    const flowConfig = result.find((item) => String(item.id) === SIDEBAR_FLOW_CONFIG_NODE_ID)!
    const flowApp = result.find((item) => item.id === 'flow')!

    expect(classifySidebarDomain(flowConfig)).toBe('system')
    expect(classifySidebarDomain(flowApp)).toBe('daily')
  })
})

describe('流程配置叶子抽取的引用与结构语义', () => {
  it('未波及节点保持原引用，仅被修改的节点沿路径浅拷贝', () => {
    const untouched = menu('home', '主页', '/index/mfindex')
    const appLeaf = menu('flow-new', '新建流程', '/flow/new')
    const configLeaf = menu('flow-cate', '流程类型', '/flow/flowCate')
    const flowDir = menu('flow', '流程', '', [appLeaf, configLeaf])

    const result = splitFlowConfigMenus([untouched, flowDir])

    expect(result[0]).toBe(untouched)
    expect(String(result[1]?.id)).toBe(SIDEBAR_FLOW_CONFIG_NODE_ID)
    expect(result[1]?.children?.[0]).toBe(configLeaf)
    const flowRest = result[2]
    expect(flowRest).not.toBe(flowDir)
    expect(flowRest?.children).toHaveLength(1)
    expect(flowRest?.children?.[0]).toBe(appLeaf)
  })

  it('没有任何流程配置叶子时输出与输入一致且不产生合成节点', () => {
    const leaf = menu('home', '主页', '/index/mfindex')
    const dir = menu('info', '信息交流', '', [menu('unread', '未读消息', '/info/unreadMsg')])
    const input = [leaf, dir]

    const result = splitFlowConfigMenus(input)

    expect(result).toEqual(input)
    expect(result[0]).toBe(input[0])
    expect(result[1]).toBe(input[1])
    expect(result.some((item) => String(item.id) === SIDEBAR_FLOW_CONFIG_NODE_ID)).toBe(false)
  })

  it('一级叶子自身是流程配置路径时被整体抽取', () => {
    const workbench = menu('wb', '工作台', '/index/mfindex')
    const tache = menu('tache', '环节定义', '/flow/tache')

    const result = splitFlowConfigMenus([workbench, tache])

    expect(result.map((item) => String(item.id))).toEqual(['wb', SIDEBAR_FLOW_CONFIG_NODE_ID])
    expect(result[0]).toBe(workbench)
    expect(result[1]?.name).toBe('流程配置')
    expect(result[1]?.children?.[0]).toBe(tache)
  })

  it('嵌套在子目录里的配置叶子被抽取，变空的子目录整个消失', () => {
    const keepLeaf = menu('flow-new', '新建流程', '/flow/new')
    const waitLeaf = menu('flow-waitdeal', '待办事宜', '/flow/waitdeal')
    const configLeaf = menu('flow-cate', '流程类型', '/flow/flowCate')
    const top = menu('big', '综合目录', '', [
      keepLeaf,
      menu('cfg-dir', '配置子目录', '', [configLeaf]),
      menu('mixed-dir', '混合子目录', '', [
        waitLeaf,
        menu('flow-info', '流程信息', '/flow/flowInfo')
      ])
    ])

    const result = splitFlowConfigMenus([top])

    expect(result).toHaveLength(2)
    expect(String(result[0]?.id)).toBe(SIDEBAR_FLOW_CONFIG_NODE_ID)
    expect(result[0]?.children?.map(({ name }) => name)).toEqual(['流程类型', '流程信息'])
    const topRest = result[1]!
    expect(topRest).not.toBe(top)
    expect(topRest.children?.map(({ id }) => id)).toEqual(['flow-new', 'mixed-dir'])
    const mixed = topRest.children?.[1]
    expect(mixed).not.toBe(top.children?.[2])
    expect(mixed?.children?.[0]).toBe(waitLeaf)
    expect(mixed?.children).toHaveLength(1)
  })

  it('合成节点占第一个贡献者的位置：纯配置目录在前时整目录消失并由合成节点补位', () => {
    const appDir = menu('flow', '流程', '', [menu('flow-new', '新建流程', '/flow/new')])
    const configOnly = menu('workflow', '工作流', '', [
      menu('wf-tache', '环节定义', '/flow/tache'),
      menu('wf-procmod', '流程模板配置', '/flow/procmod'),
      menu('wf-apply', '流程应用配置', '/flow/apply')
    ])

    const result = splitFlowConfigMenus([appDir, configOnly])

    expect(result.map((item) => String(item.id))).toEqual(['flow', SIDEBAR_FLOW_CONFIG_NODE_ID])
    expect(result[0]).toBe(appDir)
    expect(result[1]?.children?.map(({ name }) => name)).toEqual([
      '环节定义',
      '流程模板配置',
      '流程应用配置'
    ])
  })

  it('流程配置前缀按段边界匹配，形近路径不误抽取且模板路径靠独立前缀命中', () => {
    expect(SIDEBAR_FLOW_CONFIG_PATH_PREFIXES).toEqual([
      '/flow/flowcate',
      '/flow/flowcatemod',
      '/flow/flowinfo',
      '/flow/flowinfomod',
      '/flow/newmod',
      '/flow/tache',
      '/flow/procmod',
      '/flow/apply',
      '/flow/manage'
    ])

    const cateMod = menu('catemod', '流程类型【模板】', '/flow/flowCateMod')
    const lookalike = menu('lookalike', '流程类别扩展页', '/flow/flowcateExtra')
    const manageLike = menu('manage-like', '流程管理评审页', '/flow/manageReview')

    const result = splitFlowConfigMenus([cateMod, lookalike, manageLike])

    expect(result.map((item) => String(item.id))).toEqual([
      SIDEBAR_FLOW_CONFIG_NODE_ID,
      'lookalike',
      'manage-like'
    ])
    expect(result[0]?.children?.map(({ id }) => id)).toEqual(['catemod'])
    expect(result[1]).toBe(lookalike)
    expect(result[2]).toBe(manageLike)
  })
})

describe('停用剪枝与流程配置抽取的先后协同', () => {
  it('停用子树先整体剔除，其内部的流程配置叶子不再被抽取', () => {
    const tech = menu('tech', '技术中心', '', [
      menu('tech-tache', '环节定义', '/flow/tache'),
      menu('tech-apply', '流程应用配置', '/flow/apply')
    ])

    expect(groupSidebarMenus([tech])).toEqual([])
  })

  it('嵌套停用叶子剔除后，剩余流程配置叶子照常抽取归并', () => {
    const dir = menu('mixed-top', '综合目录', '', [
      menu('vege', '菜系添加', '/administrator/vegeTables'),
      menu('flow-cate', '流程类型', '/flow/flowCate')
    ])
    const groups = groupSidebarMenus([dir])

    expect(groups.map(({ id }) => id)).toEqual(['system'])
    // 系统分域只剩合成目录：单模块拍平（F）后条目为其子节点，railItems 保留合成「流程配置」
    expect(groups[0]?.moduleCount).toBe(1)
    expect(groups[0]?.items[0]?.name).toBe('流程类型')
    const flowConfig = groups[0]?.railItems[0]
    expect(String(flowConfig?.id)).toBe(SIDEBAR_FLOW_CONFIG_NODE_ID)
    expect(flowConfig?.children?.map(({ name }) => name)).toEqual(['流程类型'])
  })
})

describe('AppSidebar 组件级拆分结果', () => {
  const APP_MENUS: MenuNode[] = [
    menuNode(1, '工作台', '#/index/mfindex'),
    menuNode(2, '通知公告', '#/info/index?bigCate=2'),
    menuNode(3, '行政管理', '#', [
      menuNode(31, '菜系添加', '#/administrator/vegeTables'),
      menuNode(32, '收件', '#/administrator/Receive')
    ]),
    menuNode(4, '工作流', '#/workflow', [
      menuNode(41, '流程定义', '#/flow/flowInfo'),
      menuNode(42, '任务配置', '#/flow/tache')
    ]),
    menuNode(5, '流程', '#', [
      menuNode(51, '新建流程', '#/flow/new'),
      menuNode(52, '待办事项', '#/flow/waitdeal')
    ]),
    // 补充一级「系统管理」：与真实数据一致让系统分域不止合成目录一项，不被单模块拍平（F）
    menuNode(17, '系统管理', '#/system/menu')
  ]
  const ROUTE_PATHS =
    '/index/mfindex /info/index /administrator/vegeTables /administrator/Receive /flow/new /flow/waitdeal /flow/flowInfo /flow/tache /system/menu'.split(
      ' '
    )

  async function mountSidebar() {
    const pinia = createPinia()
    setActivePinia(pinia)
    const authStore = useAuthStore()
    authStore.authMenus = APP_MENUS
    authStore.userInfo = { userId: 901, userName: '测试用户', loginCode: 'tester' }
    backing.setItem(
      `${SIDEBAR_PREFS_KEY_PREFIX}:901`,
      JSON.stringify({
        ...createDefaultSidebarPrefsStore(),
        favoritesCustomized: true,
        favorites: [],
        collapsedDomainIds: []
      })
    )
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ROUTE_PATHS.map((path) => ({ path, component: { template: '<div />' } }))
    })
    await router.push('/index/mfindex')
    await router.isReady()
    const wrapper = mount(AppSidebar, {
      attachTo: document.body,
      props: { drawerOpen: true, collapsed: false },
      global: { plugins: [pinia, router, ElementPlus] }
    })
    mountedWrappers.push(wrapper)
    await flushPromises()
    return wrapper
  }

  it('系统分域呈现合成「流程配置」且不挂 flow-menu 锚点，日常办公「流程」锚点照旧', async () => {
    const wrapper = await mountSidebar()
    const daily = findDomain(wrapper, '日常办公')
    const system = findDomain(wrapper, '系统')

    expect(daily.find('.sidebar-domain-head').attributes('data-tour-target')).toBe('flow-menu')
    expect(daily.find('.submenu-title-trigger').attributes('data-tour-target')).toBe('flow-menu')
    expect(daily.text()).toContain('新建流程')
    expect(daily.text()).toContain('待办事项')

    expect(system.find('.sidebar-domain-head').attributes('data-tour-target')).toBeUndefined()
    expect(system.find('.submenu-title-trigger').attributes('data-tour-target')).toBeUndefined()
    expect(system.text()).toContain('流程配置')
    expect(system.text()).toContain('流程定义')
    expect(system.text()).toContain('任务配置')

    const allText = wrapper.text()
    expect(allText).not.toContain('工作流')
    expect(allText).not.toContain('菜系添加')
  })
})
