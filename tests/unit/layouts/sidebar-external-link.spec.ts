/**
 * 侧栏整行点击、外链协议、快筛防假高亮、D34 导览与 72px 目录展开回归（T-0082 / T-0123）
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
  ONBOARDING_TOUR_STEPS,
  resolveTourTargetElement
} from '@/layouts/composables/onboardingTourSteps'
import { useOnboardingTour } from '@/layouts/composables/useOnboardingTour'
import { SIDEBAR_DOMAINS } from '@/layouts/composables/sidebarDomains'
import {
  createDefaultSidebarPrefsStore,
  SIDEBAR_PREFS_KEY_PREFIX,
  type SidebarPrefsStore
} from '@/layouts/composables/useSidebarPrefs'
import SidebarMenuNode from '@/layouts/components/SidebarMenuNode.vue'
import type { NavMenuItem } from '@/layouts/composables/useNavTree'
import { useAuthStore } from '@/stores/auth'

const openExternalUrlMock = vi.fn<(url: string) => Promise<boolean>>()
const mountedWrappers: VueWrapper[] = []
let backing: ReturnType<typeof createMemoryStorage>

function navItem(id: string, name: string, path = '', children?: NavMenuItem[]): NavMenuItem {
  return { id, name, path, target: path, isExternal: false, children }
}

function menuNode(id: number, name: string, url: string, subMenus?: MenuNode[]): MenuNode {
  return { menuId: id, menuName: name, menuUrl: url, state: 1, subMenus }
}

const externalItem: NavMenuItem = {
  ...navItem('ext-1', '检测公司业务系统', 'https://oa.example.com/legacy'),
  isExternal: true
}
const internalQueryItem: NavMenuItem = {
  ...navItem('in-query', '通知公告', '/info/index'),
  target: '/info/index?bigCate=2'
}
const flowSubMenu = navItem('flow-root', '流程', '', [
  navItem('f-new', '新建流程', '/flow/new'),
  navItem('f-wait', '待办事项', '/flow/waitdeal')
])
/** 侧栏菜单节点依赖 el-menu 上下文（el-menu-item 通过 inject 读取根菜单） */
function mountNode(item: NavMenuItem, options: { collapsed?: boolean } = {}) {
  const onNavigate = vi.fn<(navItem: NavMenuItem) => void>()
  const wrapper = mount(
    {
      components: { SidebarMenuNode },
      setup() {
        return { item, collapsed: Boolean(options.collapsed), onNavigate }
      },
      template:
        '<el-menu :collapse="collapsed"><sidebar-menu-node :item="item" :collapsed="collapsed" @navigate="onNavigate" /></el-menu>'
    },
    { global: { plugins: [ElementPlus] } }
  )
  mountedWrappers.push(wrapper)
  return { wrapper, onNavigate }
}

function findMenuItem(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('.sidebar-menu-item').find((item) => item.text().includes(text))!
}

function findDomain(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('.sidebar-domain-group').find((group) => group.text().includes(text))!
}

const isVisible = (element: { isVisible(): boolean }) => element.isVisible()
const isDomainClosed = (group: ReturnType<typeof findDomain>) =>
  group.find('.sidebar-domain-head').attributes('aria-expanded') === 'false' &&
  !isVisible(group.find('.sidebar-domain-list'))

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

describe('SidebarMenuNode 整行点击热区与原生修饰键语义（T-0082 / D29 #11）', () => {
  it('外链项保留 href / target / rel，点内层锚点或外层行均单次派发 navigate', async () => {
    const { wrapper, onNavigate } = mountNode(externalItem)
    const link = wrapper.find('a.external-link')

    expect(link.attributes()).toMatchObject({
      href: 'https://oa.example.com/legacy',
      target: '_blank',
      rel: 'noopener noreferrer'
    })
    await link.trigger('click')
    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(onNavigate).toHaveBeenLastCalledWith(externalItem)
    await wrapper.find('.sidebar-menu-item').trigger('click')
    expect(onNavigate).toHaveBeenCalledTimes(2)
    expect(onNavigate).toHaveBeenLastCalledWith(externalItem)
  })

  it('站内查询串整行/图标/折叠态可导航，修饰键保留原生语义且流程锚点齐全', async () => {
    const { wrapper, onNavigate } = mountNode(internalQueryItem)
    const link = wrapper.find('a.menu-link')
    expect(link.attributes('href')).toBe('#/info/index?bigCate=2')

    await wrapper.find('.menu-icon').trigger('click')
    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(onNavigate).toHaveBeenLastCalledWith(internalQueryItem)
    for (const modifier of [{ ctrlKey: true }, { metaKey: true }]) {
      await link.trigger('click', modifier)
      expect(onNavigate).toHaveBeenCalledTimes(1)
    }
    await link.trigger('click')
    expect(onNavigate).toHaveBeenCalledTimes(2)

    const collapsed = mountNode(internalQueryItem, { collapsed: true })
    await collapsed.wrapper.find('.sidebar-menu-item').trigger('click')
    expect(collapsed.onNavigate).toHaveBeenCalledTimes(1)
    expect(collapsed.onNavigate).toHaveBeenLastCalledWith(internalQueryItem)

    const flow = mountNode(flowSubMenu)
    for (const target of ['flow-menu', 'flow-new', 'flow-waitdeal']) {
      expect(flow.wrapper.find(`[data-tour-target="${target}"]`).exists()).toBe(true)
    }
  })
})

describe('AppSidebar 导航、快筛复位、D34 导览与 72px 展开（T-0123）', () => {
  const TEST_MENUS: MenuNode[] = [
    menuNode(1, '工作台', '#/index/mfindex'),
    menuNode(2, '通知公告', '#/info/index?bigCate=2'),
    menuNode(3, '受限模块', '#/admin/blocked'),
    menuNode(4, '外部系统', 'https://oa.example.com/legacy'),
    menuNode(5, '空目标占位', '#'),
    menuNode(6, '行政管理', '#/administrator'),
    menuNode(7, '人事管理', '#/crm/staff'),
    menuNode(8, '项目管理', '#/project'),
    menuNode(9, '财务管理', '#/finance'),
    menuNode(10, '工作流', '#/workflow', [
      menuNode(15, '流程定义', '#/flow/flowInfo'),
      menuNode(16, '任务配置', '#/flow/tache')
    ]),
    menuNode(11, '流程', '#', [
      menuNode(12, '新建流程', '#/flow/new'),
      menuNode(13, '待办事项', '#/flow/waitdeal'),
      menuNode(14, '新建模板流程', '#/flow/newmod')
    ])
  ]
  const ROUTE_PATHS =
    '/index/mfindex /info/index /admin/blocked /personal/curruser /flow/new /flow/newmod /flow/waitdeal /flow/flowInfo /flow/tache /administrator /crm/staff /project /finance /workflow'.split(
      ' '
    )
  interface SidebarMountOptions {
    initialPath?: string
    blockPath?: string
    collapsed?: boolean
    drawerOpen?: boolean
    prefs?: Partial<SidebarPrefsStore>
    menus?: MenuNode[]
  }

  async function prepareSidebar(options: SidebarMountOptions) {
    const pinia = createPinia()
    setActivePinia(pinia)
    const authStore = useAuthStore()
    authStore.authMenus = options.menus ?? TEST_MENUS
    authStore.userInfo = { userId: 901, userName: '测试用户', loginCode: 'tester' }
    backing.setItem(
      `${SIDEBAR_PREFS_KEY_PREFIX}:901`,
      JSON.stringify({ ...createDefaultSidebarPrefsStore(), ...options.prefs })
    )
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ROUTE_PATHS.map((path) => ({ path, component: { template: '<div />' } }))
    })
    router.beforeEach((to) => !options.blockPath || to.path !== options.blockPath)
    await router.push(options.initialPath ?? '/index/mfindex')
    await router.isReady()
    return { pinia, router }
  }

  async function mountSidebar(options: SidebarMountOptions = {}) {
    const { pinia, router } = await prepareSidebar(options)
    const wrapper = mount(AppSidebar, {
      attachTo: document.body,
      props: { drawerOpen: options.drawerOpen ?? true, collapsed: options.collapsed ?? false },
      global: { plugins: [pinia, router, ElementPlus] }
    })
    mountedWrappers.push(wrapper)
    await flushPromises()
    return { wrapper, router }
  }

  async function mountTourHost(options: SidebarMountOptions = {}) {
    const { pinia, router } = await prepareSidebar(options)
    let tour!: ReturnType<typeof useOnboardingTour>
    const Host = {
      components: { AppSidebar },
      setup() {
        tour = useOnboardingTour()
        return { tour }
      },
      template: '<AppSidebar :drawer-open="true" />'
    }
    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [pinia, router, ElementPlus] }
    })
    mountedWrappers.push(wrapper)
    await flushPromises()
    return { wrapper, tour }
  }

  it('点击带查询串菜单保留跳转、关闭抽屉并切换激活项', async () => {
    const { wrapper, router } = await mountSidebar()
    const notice = findMenuItem(wrapper, '通知公告')
    await notice.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/info/index?bigCate=2')
    expect(wrapper.emitted('update:drawerOpen')?.[0]).toEqual([false])
    expect(findMenuItem(wrapper, '通知公告').classes()).toContain('is-active')
  })

  it.each([
    ['外链', '外部系统', '/index/mfindex'],
    ['空目标', '空目标占位', '/index/mfindex'],
    ['守卫拦截', '受限模块', '/index/mfindex'],
    ['路由不在菜单树', '受限模块', '/personal/curruser']
  ])('%s 点击后清除假高亮并保留真实路由', async (_label, name, initialPath) => {
    const { wrapper, router } = await mountSidebar({ initialPath, blockPath: '/admin/blocked' })
    await findMenuItem(wrapper, name).trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe(initialPath)
    expect(findMenuItem(wrapper, name).classes()).not.toContain('is-active')
    if (initialPath === '/index/mfindex') {
      expect(findMenuItem(wrapper, '工作台').classes()).toContain('is-active')
    }
    if (name === '外部系统') {
      expect(openExternalUrlMock).toHaveBeenCalledWith('https://oa.example.com/legacy')
    }
  })

  it.each([
    ['守卫拦截', '受限模块', '受限模块'],
    ['外链', '外部系统', '外部系统'],
    ['空目标', '空目标占位', '空目标']
  ])('快筛%s后无假高亮，清空筛选恢复工作台激活', async (_label, name, keyword) => {
    const { wrapper, router } = await mountSidebar({ blockPath: '/admin/blocked' })
    const input = wrapper.find('.sidebar-filter-input')
    await input.setValue(keyword)
    await flushPromises()
    expect(wrapper.findAll('.sidebar-menu-item')).toHaveLength(1)

    await findMenuItem(wrapper, name).trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/index/mfindex')
    expect(findMenuItem(wrapper, name).classes()).not.toContain('is-active')
    expect(wrapper.findAll('.sidebar-menu-item.is-active')).toHaveLength(0)
    if (name === '外部系统') {
      expect(openExternalUrlMock).toHaveBeenCalledWith('https://oa.example.com/legacy')
    }

    await wrapper.find('.sidebar-filter-clear').trigger('click')
    await flushPromises()
    expect(input.element).toHaveProperty('value', '')
    expect(findMenuItem(wrapper, '工作台').classes()).toContain('is-active')
  })

  it('默认六组折叠，点击分域标题仅展开当前组', async () => {
    const { wrapper } = await mountSidebar()
    const groups = wrapper.findAll('.sidebar-domain-group')
    expect(groups).toHaveLength(6)
    expect(groups.every(isDomainClosed)).toBe(true)

    await groups[0]!.find('.sidebar-domain-head').trigger('click')
    const updated = wrapper.findAll('.sidebar-domain-group')
    expect(updated[0]!.find('.sidebar-domain-head').attributes('aria-expanded')).toBe('true')
    expect(updated[0]!.find('.sidebar-domain-list').isVisible()).toBe(true)
    expect(updated.slice(1).every((group) => !group.find('.sidebar-domain-list').isVisible())).toBe(
      true
    )
  })

  it('快筛自动展开命中分域并高亮，清空后还原持久化折叠态', async () => {
    const { wrapper } = await mountSidebar()
    const input = wrapper.find('.sidebar-filter-input')
    await input.setValue('待办')
    await flushPromises()
    const favorites = wrapper.find('.sidebar-favorites-section')
    expect(favorites.text()).toContain('待办事项')
    expect(favorites.find('mark.menu-highlight').text()).toBe('待办')
    expect(findDomain(wrapper, '日常办公').find('.sidebar-domain-head').classes()).toContain(
      'is-open'
    )
    expect(wrapper.findAll('.sidebar-domain-list').filter(isVisible)).toHaveLength(1)

    await input.setValue('财务')
    await flushPromises()
    expect(wrapper.find('.sidebar-favorites-section').exists()).toBe(false)
    const finance = findDomain(wrapper, '财务管理')
    expect(finance.find('.sidebar-domain-head').classes()).toContain('is-open')
    expect(finance.find('mark.menu-highlight').text()).toBe('财务')
    expect(wrapper.findAll('.sidebar-domain-list').filter(isVisible)).toHaveLength(1)

    await wrapper.find('.sidebar-filter-clear').trigger('click')
    await flushPromises()
    expect(input.element).toHaveProperty('value', '')
    expect(wrapper.find('.sidebar-favorites-section').text()).toContain('待办事项')
    const restored = wrapper.findAll('.sidebar-domain-group')
    expect(restored).toHaveLength(6)
    expect(restored.every(isDomainClosed)).toBe(true)
    expect(restored.some((group) => group.find('.sidebar-domain-list').isVisible())).toBe(false)
  })

  it('星标收藏不跳转，常用区独立高亮并保留 D34 锚点', async () => {
    const { wrapper, router } = await mountSidebar({ initialPath: '/flow/waitdeal' })
    await findDomain(wrapper, '日常办公').find('.sidebar-domain-head').trigger('click')
    await findMenuItem(wrapper, '通知公告').find('.sidebar-favorite-star').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/flow/waitdeal')
    const favorites = wrapper.find('.sidebar-favorites-section')
    expect(favorites.text()).toContain('通知公告')
    expect(favorites.find('.el-menu-item').exists()).toBe(false)
    expect(favorites.find('.sidebar-favorite-item.is-active').text()).toContain('待办事项')
    expect(favorites.find('[data-tour-target="flow-new"]').exists()).toBe(true)
    expect(favorites.find('[data-tour-target="flow-waitdeal"]').exists()).toBe(true)
  })

  const noFavorites: SidebarMountOptions = {
    prefs: { favoritesCustomized: true, favorites: [], collapsedDomainIds: [] }
  }
  const renamedFlowMenus = TEST_MENUS.map((item) =>
    item.menuId === 11 ? { ...item, menuName: '办公入口' } : item
  )
  const configFlowMenus = TEST_MENUS.filter((item) => item.menuId === 10)
  const flowMenuSelector = '.sidebar-domain-head[data-tour-target="flow-menu"]'
  const d34Cases: [string, SidebarMountOptions, (string | null)[]][] = [
    ['默认常用', {}, ['flow-new', 'flow-waitdeal']],
    ['无常用且日常域预展开', noFavorites, ['flow-menu', 'flow-menu']],
    ['72px 折叠', { collapsed: true, drawerOpen: false }, ['flow-menu', 'flow-menu']],
    [
      '72px 办公入口',
      { collapsed: true, drawerOpen: false, menus: renamedFlowMenus },
      ['flow-menu', 'flow-menu']
    ],
    [
      '72px 仅流程配置',
      { collapsed: true, drawerOpen: false, menus: configFlowMenus },
      [null, null]
    ]
  ]
  it.each(d34Cases)('D34 %s 两步均命中可见流程锚点', async (_name, options, targets) => {
    const { wrapper } = await mountSidebar(options)
    const els = ONBOARDING_TOUR_STEPS.slice(1, 3).map((step) => resolveTourTargetElement(step))
    const shown = wrapper.findAll('[data-tour-target]').filter(isVisible)

    expect(els.map((element) => element?.dataset.tourTarget ?? null)).toEqual(targets)
    if (!options.collapsed && targets[0] === 'flow-menu')
      expect(els.every((element) => element?.matches(flowMenuSelector))).toBe(true)
    if (targets[0]) {
      expect(els.every((el) => shown.some((item) => item.element === el))).toBe(true)
      expect(els.every((el) => !options.collapsed || el?.matches('.sidebar-collapsed-item'))).toBe(
        true
      )
    } else {
      expect(wrapper.find('[data-tour-target="flow-menu"]').exists()).toBe(false)
    }
  })

  it('D34 本地 Host 手动开始后连续 nextStep 不跳过流程两步', async () => {
    const { tour } = await mountTourHost(noFavorites)

    expect(tour.startTour({ manual: true })).toBe(true)
    expect(tour.currentStep.value.id).toBe('sidebar-nav')
    tour.nextStep()
    expect(tour.currentStep.value.id).toBe('flow-start')
    tour.nextStep()
    expect(tour.currentStep.value.id).toBe('flow-todo')
  })

  it.each([false, true])('72px 流程图标请求展开并打开日常域（预展开=%s）', async (expanded) => {
    const collapsedDomainIds = SIDEBAR_DOMAINS.filter(({ id }) => !expanded || id !== 'daily').map(
      ({ id }) => id
    )
    const { wrapper } = await mountSidebar({
      collapsed: true,
      drawerOpen: false,
      prefs: { collapsedDomainIds }
    })
    const collapsedItems = wrapper.findAll('.sidebar-collapsed-item')
    expect(wrapper.find('.app-sidebar').classes()).toContain('is-collapsed')
    expect(collapsedItems).toHaveLength(TEST_MENUS.length)
    expect(wrapper.find('.sidebar-domain-head').exists()).toBe(false)

    await collapsedItems.find((item) => item.attributes('aria-label') === '流程')!.trigger('click')
    expect(wrapper.emitted('requestExpand')).toHaveLength(1)
    await wrapper.setProps({ collapsed: false })
    await flushPromises()

    const daily = findDomain(wrapper, '日常办公')
    expect(daily.find('.sidebar-domain-head').attributes('aria-expanded')).toBe('true')
    expect(daily.find('.sidebar-domain-list').isVisible()).toBe(true)
    const flowMenu = daily.find('.sidebar-sub-menu')
    expect(flowMenu.attributes('aria-expanded')).toBe('true')
    expect(flowMenu.find('[data-tour-target="flow-new"]').isVisible()).toBe(true)
    expect(flowMenu.find('[data-tour-target="flow-waitdeal"]').isVisible()).toBe(true)
  })

  it('品牌区支持鼠标、回车与空格返回工作台', async () => {
    const { wrapper, router } = await mountSidebar({ initialPath: '/info/index' })
    const brand = wrapper.find('.sidebar-brand')
    expect(brand.attributes('role')).toBe('button')
    expect(brand.attributes('tabindex')).toBe('0')

    await brand.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/index/mfindex')
    for (const key of ['Enter', ' ']) {
      await router.push('/info/index')
      await brand.trigger('keydown', { key })
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/index/mfindex')
    }
  })
})
