/**
 * 侧栏菜单整行点击（消除 padding/图标死区）、带 ?query 菜单透传、外链协议白名单与防假高亮复位单测（T-0082 / D29 #11）
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import type { MenuNode } from '@/api'
import { configurePlatformAdapters, resetPlatformAdaptersForTest } from '@/core/platform'
import AppSidebar from '@/layouts/components/AppSidebar.vue'
import SidebarMenuNode from '@/layouts/components/SidebarMenuNode.vue'
import type { NavMenuItem } from '@/layouts/composables/useNavTree'
import { useAuthStore } from '@/stores/auth'

const openExternalUrlMock = vi.fn<(url: string) => Promise<boolean>>()

const externalItem: NavMenuItem = {
  id: 'ext-1',
  name: '检测公司业务系统',
  path: 'https://oa.example.com/legacy',
  target: 'https://oa.example.com/legacy',
  isExternal: true
}

const internalQueryItem: NavMenuItem = {
  id: 'in-query',
  name: '通知公告',
  path: '/info/index',
  target: '/info/index?bigCate=2',
  isExternal: false
}

const DummyView = defineComponent({ template: '<div />' })

/** 侧栏菜单节点依赖 el-menu 上下文（el-menu-item 通过 inject 读取根菜单） */
function mountNode(item: NavMenuItem, options: { collapsed?: boolean } = {}) {
  const onNavigate = vi.fn<(navItem: NavMenuItem) => void>()
  const wrapper = mount(
    {
      template:
        '<el-menu :collapse="collapsed"><sidebar-menu-node :item="item" :collapsed="collapsed" @navigate="onNavigate" /></el-menu>',
      setup() {
        return { item, collapsed: Boolean(options.collapsed), onNavigate }
      }
    },
    {
      global: {
        plugins: [ElementPlus],
        components: { SidebarMenuNode }
      }
    }
  )
  return { wrapper, onNavigate }
}

describe('SidebarMenuNode 整行点击热区与原生修饰键语义（T-0082 / D29 #11）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    openExternalUrlMock.mockResolvedValue(true)
  })

  it('外链项保留 href / target / rel 渲染语义，点内层 <a> 或外层 <li> 均单次派发 @navigate', async () => {
    const { wrapper, onNavigate } = mountNode(externalItem)

    const link = wrapper.find('a.external-link')
    expect(link.exists()).toBe(true)
    expect(link.attributes('href')).toBe('https://oa.example.com/legacy')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener noreferrer')

    // 点内层锚点：仅触发一次 navigate（不重复派发）
    await link.trigger('click')
    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(onNavigate).toHaveBeenLastCalledWith(externalItem)

    // 点外层整行容器（模拟上下 9px padding / 左缩进区）：同样触发 navigate
    await wrapper.find('.sidebar-menu-item').trigger('click')
    expect(onNavigate).toHaveBeenCalledTimes(2)
    expect(onNavigate).toHaveBeenLastCalledWith(externalItem)

    wrapper.unmount()
  })

  it('站内带 ?query 菜单项：普通点击整行/图标/折叠态均派发含 target 的 item；Ctrl/Meta+左键保留原生新标签不触发 navigate', async () => {
    const { wrapper, onNavigate } = mountNode(internalQueryItem)

    const link = wrapper.find('a.menu-link')
    expect(link.exists()).toBe(true)
    expect(link.attributes('href')).toBe('#/info/index?bigCate=2')

    // 点击图标区域（非 <a> 内）：由外层 el-menu-item 承接
    await wrapper.find('.menu-icon').trigger('click')
    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(onNavigate).toHaveBeenLastCalledWith(internalQueryItem)

    // Ctrl+Click 内层链接：放行浏览器新标签语义，阻断外层重复导航
    await link.trigger('click', { ctrlKey: true })
    expect(onNavigate).toHaveBeenCalledTimes(1)

    // Meta+Click 同理放行
    await link.trigger('click', { metaKey: true })
    expect(onNavigate).toHaveBeenCalledTimes(1)

    // 普通左键点击内层链接：单次派发 navigate
    await link.trigger('click')
    expect(onNavigate).toHaveBeenCalledTimes(2)

    wrapper.unmount()

    // 桌面折叠态（collapse=true）：点击图标区同样 100% 触发 navigate
    const collapsedMounted = mountNode(internalQueryItem, { collapsed: true })
    await collapsedMounted.wrapper.find('.sidebar-menu-item').trigger('click')
    expect(collapsedMounted.onNavigate).toHaveBeenCalledTimes(1)
    expect(collapsedMounted.onNavigate).toHaveBeenLastCalledWith(internalQueryItem)
    collapsedMounted.wrapper.unmount()

    // 流程导览锚点：一级流程目录与新建流程/待办事宜节点自动挂稳定 data-tour-target
    const flowSubMenu: NavMenuItem = {
      id: 'flow-root',
      name: '流程',
      path: '',
      target: '',
      isExternal: false,
      children: [
        {
          id: 'f-new',
          name: '新建流程',
          path: '/flow/new',
          target: '/flow/new',
          isExternal: false
        },
        {
          id: 'f-wait',
          name: '待办事项',
          path: '/flow/waitdeal',
          target: '/flow/waitdeal',
          isExternal: false
        }
      ]
    }
    const flowMounted = mountNode(flowSubMenu)
    expect(flowMounted.wrapper.find('[data-tour-target="flow-menu"]').exists()).toBe(true)
    expect(flowMounted.wrapper.find('[data-tour-target="flow-new"]').exists()).toBe(true)
    expect(flowMounted.wrapper.find('[data-tour-target="flow-waitdeal"]').exists()).toBe(true)
    flowMounted.wrapper.unmount()
  })
})

describe('AppSidebar 导航分发、带参跳转与防假高亮强复位（D29 #11）', () => {
  const TEST_MENUS: MenuNode[] = [
    { menuId: 1, menuName: '工作台', menuUrl: '#/index/mfindex', state: 1 },
    { menuId: 2, menuName: '通知公告', menuUrl: '#/info/index?bigCate=2', state: 1 },
    { menuId: 3, menuName: '受限模块', menuUrl: '#/admin/blocked', state: 1 },
    { menuId: 4, menuName: '外部系统', menuUrl: 'https://oa.example.com/legacy', state: 1 },
    { menuId: 5, menuName: '空目标占位', menuUrl: '#', state: 1 }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    resetPlatformAdaptersForTest()
    openExternalUrlMock.mockResolvedValue(true)
    configurePlatformAdapters({ navigation: { openExternalUrl: openExternalUrlMock } })
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
    document.body.innerHTML = ''
  })

  async function mountSidebar(initialPath: string = '/index/mfindex', blockPath?: string) {
    const pinia = createPinia()
    setActivePinia(pinia)
    const authStore = useAuthStore()
    authStore.authMenus = TEST_MENUS

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/index/mfindex', component: DummyView },
        { path: '/info/index', component: DummyView },
        { path: '/admin/blocked', component: DummyView },
        { path: '/personal/curruser', component: DummyView }
      ]
    })

    if (blockPath) {
      router.beforeEach((to) => {
        if (to.path === blockPath) return false
        return true
      })
    }

    await router.push(initialPath)
    await router.isReady()

    const wrapper = mount(AppSidebar, {
      props: { drawerOpen: true, collapsed: false },
      global: {
        plugins: [pinia, router, ElementPlus]
      }
    })
    await flushPromises()
    return { wrapper, router }
  }

  it('点击带 ?query 菜单项：保留查询串跳转并关闭移动端抽屉，激活项切换为目标菜单', async () => {
    const { wrapper, router } = await mountSidebar('/index/mfindex')

    const items = wrapper.findAll('.sidebar-menu-item')
    const noticeItem = items.find((el) => el.text().includes('通知公告'))
    expect(noticeItem).toBeDefined()

    await noticeItem!.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/info/index?bigCate=2')
    expect(wrapper.emitted('update:drawerOpen')?.[0]).toEqual([false])
    expect(noticeItem!.classes()).toContain('is-active')

    wrapper.unmount()
  })

  it('点击外链、空目标节点或被守卫拦截菜单：绝不残留假高亮，el-menu 激活态立即复位至真实路由', async () => {
    const { wrapper, router } = await mountSidebar('/index/mfindex', '/admin/blocked')

    const findByText = (text: string) =>
      wrapper.findAll('.sidebar-menu-item').find((el) => el.text().includes(text))!

    const homeItem = findByText('工作台')
    const blockedItem = findByText('受限模块')
    const extItem = findByText('外部系统')
    const emptyItem = findByText('空目标占位')

    expect(homeItem.classes()).toContain('is-active')

    // 1. 外链菜单：调协议白名单 openExternalUrl 且高亮立即回弹至「工作台」
    await extItem.trigger('click')
    await flushPromises()
    expect(openExternalUrlMock).toHaveBeenCalledTimes(1)
    expect(openExternalUrlMock).toHaveBeenCalledWith('https://oa.example.com/legacy')
    expect(homeItem.classes()).toContain('is-active')
    expect(extItem.classes()).not.toContain('is-active')

    // 2. 空目标占位节点：不跳页且高亮立即回弹至「工作台」
    await emptyItem.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/index/mfindex')
    expect(homeItem.classes()).toContain('is-active')
    expect(emptyItem.classes()).not.toContain('is-active')

    // 3. 被路由守卫拦截停留原路由：高亮立即回弹至「工作台」
    await blockedItem.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/index/mfindex')
    expect(homeItem.classes()).toContain('is-active')
    expect(blockedItem.classes()).not.toContain('is-active')

    wrapper.unmount()
  })

  it('当前路由不在菜单树内（如 /personal/curruser）时点击被拦截项，亦彻底清除假高亮', async () => {
    const { wrapper, router } = await mountSidebar('/personal/curruser', '/admin/blocked')

    const blockedItem = wrapper
      .findAll('.sidebar-menu-item')
      .find((el) => el.text().includes('受限模块'))!

    await blockedItem.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/personal/curruser')
    expect(blockedItem.classes()).not.toContain('is-active')

    wrapper.unmount()
  })
})
