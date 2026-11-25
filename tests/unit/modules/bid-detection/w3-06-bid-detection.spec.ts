/**
 * Wave 3 W3-06 分片 D（招投标与检测管理 bid-detection）专项回归单测：
 * 1. P0-2（Carbon #135）：/detectionServiceManagement/detail 路由父菜单继承 beforeEnter 守卫
 *    （持父菜单 /detectionServiceManagement/index 或本页菜单放行，无权普通员工 / 无关菜单 /
 *     停用菜单拦截跳 /auth/noauth；/bid/log 维持默认顶级菜单守卫不变）
 * 2. P1-4 / P2-3：BidEditView 保存主按钮 primary + 返回项目列表降为默认次按钮；
 *    DetectionListView 导出明细表去实心绿改 primary plain
 * 3. P2-1：BidProjectFormSection 开标时间 placeholder 修正为「请选择开标时间」并撑满列宽；
 *    BidDetailView 只读输入框补充澄空只读表面语义令牌区分
 * 4. P2-2：BidManageView 项目名称改 el-button type="primary" link 蓝链；登记时间列宽调至 130
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import ElementPlus, { ElMessage } from 'element-plus'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { setupGuards } from '@/app/guards'
import { httpClient } from '@/core/http'
import { useAuthStore } from '@/stores/auth'
import type { MenuNode, UserInfo } from '@/api/sys/types'
import { bidDetectionRoutes } from '@/modules/bid-detection/routes'
import BidManageView from '@/modules/bid-detection/views/BidManageView.vue'
import BidEditView from '@/modules/bid-detection/views/BidEditView.vue'
import BidDetailView from '@/modules/bid-detection/views/BidDetailView.vue'
import DetectionListView from '@/modules/bid-detection/views/DetectionListView.vue'
import BidProjectFormSection from '@/modules/bid-detection/components/BidProjectFormSection.vue'
import { createBidFormModel } from '@/modules/bid-detection/types'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../helpers/platformStubs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
function findProjectRoot(start: string): string {
  let current = start
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return start
}
const MODULE_ROOT = path.join(findProjectRoot(HERE), 'src/modules/bid-detection')

const DummyPage = { template: '<div class="dummy-page">ok</div>' }

/** 克隆路由记录树：将懒加载组件替换为轻量占位组件，完整保留 meta / redirect / beforeEnter */
function cloneRoutesWithDummy(routes: RouteRecordRaw[]): RouteRecordRaw[] {
  return routes.map((route) => {
    const children = route.children ? cloneRoutesWithDummy(route.children) : undefined
    if ('redirect' in route && route.redirect) {
      return {
        path: route.path,
        name: route.name,
        redirect: route.redirect,
        meta: route.meta,
        beforeEnter: route.beforeEnter,
        children
      }
    }
    return {
      path: route.path,
      name: route.name,
      component: DummyPage,
      meta: route.meta,
      beforeEnter: route.beforeEnter,
      children
    }
  })
}

/** 构造接入全局守卫 setupGuards 与模块真实路由配置（含 beforeEnter）的内存路由器 */
function createAuthTestRouter(menus: MenuNode[]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const authStore = useAuthStore()

  const user: UserInfo = { userId: 1, userName: '测试用户', loginCode: 'tester' }
  authStore.token = 'mock-token'
  authStore.isLogend = true
  authStore.sessionVerified = true
  authStore.userInfo = user
  authStore.authMenus = menus
  authStore.authMenuList = menus
  vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(user)
  vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue({ menus, permissions: [] })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/auth/login', name: 'Login', component: DummyPage, meta: { requiresAuth: false } },
      { path: '/auth/noauth', name: 'NoAuth', component: DummyPage, meta: { requiresAuth: false } },
      {
        path: '/',
        component: { template: '<router-view />' },
        children: cloneRoutesWithDummy(bidDetectionRoutes)
      }
    ]
  })
  setupGuards(router)
  return router
}

function installDefaultAdapter() {
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? ''
    let data: unknown = {}
    if (url.includes('/busi/bid/page')) {
      data = {
        list: [
          {
            bidId: 100,
            projectCode: 'PJ2026001',
            projectName: '某某大桥投标项目',
            projectCateName: '桥梁',
            tenderee: '某交通局',
            provinceName: '江西省',
            cityName: '南昌市',
            projectCost: '880',
            registrantName: '张三',
            createTime: '2026-01-01 08:00:00'
          }
        ],
        total: 1,
        pageNo: 1,
        pageSize: 10,
        pages: 1
      }
    } else if (url.includes('/busi/bid/getBid')) {
      data = {
        bidId: 100,
        wfInstId: 0,
        projectCode: 'PJ2026001',
        projectName: '某某大桥投标项目',
        tenderee: '某交通局',
        projectCost: '880',
        bidOpenDate: '2026-03-01 09:30:00',
        projectOverview: '概况',
        biddingUrl: 'http://www.example.com/bid',
        attachs: [],
        sealUses: [],
        licUses: []
      }
    } else if (url.includes('/busi/lab/getList')) {
      data = { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 }
    } else if (url.includes('/custom/dict/getDictValByKeyCode')) {
      data = []
    } else if (url.includes('/sys/area/')) {
      data = []
    }
    return {
      data: { code: 0, data },
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    } as AxiosResponse
  }
}

function createViewRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null }, children: bidDetectionRoutes },
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

beforeEach(() => {
  vi.clearAllMocks()
  window.localStorage.clear()
  setActivePinia(createPinia())
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({ close: vi.fn() }))
  installDefaultAdapter()
})

afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
  vi.restoreAllMocks()
})

describe('W3-06 分片 D：P0-2 /detectionServiceManagement/detail 父菜单继承鉴权（Carbon #135）', () => {
  it('路由元信息与顶级菜单守卫边界配置正确（严禁裸放开，/bid/log 保持默认守卫）', () => {
    const bidChildren = bidDetectionRoutes.find((r) => r.name === 'BidRoot')?.children ?? []
    const detChildren = bidDetectionRoutes.find((r) => r.name === 'DetectionRoot')?.children ?? []

    const bidLog = bidChildren.find((r) => r.name === 'BidLog')
    const bidManage = bidChildren.find((r) => r.name === 'BidManage')
    const detIndex = detChildren.find((r) => r.name === 'DetectionIndex')
    const detDetail = detChildren.find((r) => r.name === 'DetectionDetail')

    expect(bidLog?.meta?.skipMenuAuth).toBeUndefined()
    expect(bidLog?.beforeEnter).toBeUndefined()
    expect(bidManage?.meta?.skipMenuAuth).toBeUndefined()
    expect(detIndex?.meta?.skipMenuAuth).toBeUndefined()

    expect(detDetail?.meta?.skipMenuAuth).toBe(true)
    expect(typeof detDetail?.beforeEnter).toBe('function')
  })

  it('双向放行：持父菜单 /detectionServiceManagement/index 或本页菜单权限均放行并保留 query', async () => {
    const parentMenuRouter = createAuthTestRouter([
      {
        menuId: 10,
        menuName: '检测业务管理',
        menuUrl: '/detectionServiceManagement/index',
        state: 1
      }
    ])
    await parentMenuRouter.push('/detectionServiceManagement/detail?wfInstId=777')
    expect(parentMenuRouter.currentRoute.value.path).toBe('/detectionServiceManagement/detail')
    expect(parentMenuRouter.currentRoute.value.query.wfInstId).toBe('777')

    const selfMenuRouter = createAuthTestRouter([
      {
        menuId: 11,
        menuName: '检测业务详情',
        menuUrl: '/detectionServiceManagement/detail',
        state: 1
      }
    ])
    await selfMenuRouter.push('/detectionServiceManagement/detail?wfInstId=888')
    expect(selfMenuRouter.currentRoute.value.path).toBe('/detectionServiceManagement/detail')
    expect(selfMenuRouter.currentRoute.value.query.wfInstId).toBe('888')
  })

  it('双向拦截：无菜单权限普通员工、仅持其他菜单或停用父菜单均拦截跳 /auth/noauth', async () => {
    const staffRouter = createAuthTestRouter([])
    await staffRouter.push('/detectionServiceManagement/detail?wfInstId=777')
    expect(staffRouter.currentRoute.value.path).toBe('/auth/noauth')

    const wrongMenuRouter = createAuthTestRouter([
      { menuId: 1, menuName: '投标项目管理', menuUrl: '/bid/manage', state: 1 },
      {
        menuId: 12,
        menuName: '已停用检测菜单',
        menuUrl: '/detectionServiceManagement/index',
        state: 0
      }
    ])
    await wrongMenuRouter.push('/detectionServiceManagement/detail?wfInstId=777')
    expect(wrongMenuRouter.currentRoute.value.path).toBe('/auth/noauth')
  })

  it('/bid/log 维持默认顶级菜单守卫：无权拦截跳 /auth/noauth，授权后放行', async () => {
    const staffRouter = createAuthTestRouter([
      { menuId: 1, menuName: '投标项目管理', menuUrl: '/bid/manage', state: 1 }
    ])
    await staffRouter.push('/bid/log')
    expect(staffRouter.currentRoute.value.path).toBe('/auth/noauth')

    const authedRouter = createAuthTestRouter([
      { menuId: 2, menuName: '投标修改日志', menuUrl: '/bid/log', state: 1 }
    ])
    await authedRouter.push('/bid/log')
    expect(authedRouter.currentRoute.value.path).toBe('/bid/log')
  })
})

describe('W3-06 分片 D：P1-4 / P2-3 按钮澄空化与主次层级', () => {
  it('BidEditView：保存改 primary 主按钮，返回项目列表降为默认次按钮', async () => {
    const router = createViewRouter()
    await router.push('/bid/edit?bidId=100')
    const wrapper = mount(BidEditView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    const backBtn = findButtonByText(wrapper, '返回项目列表')
    const saveBtn = findButtonByText(wrapper, '保存')
    expect(backBtn).toBeTruthy()
    expect(backBtn?.classes()).not.toContain('el-button--primary')
    expect(backBtn?.classes()).not.toContain('el-button--success')

    expect(saveBtn).toBeTruthy()
    expect(saveBtn?.classes()).toContain('el-button--primary')
    expect(saveBtn?.classes()).not.toContain('el-button--success')
    wrapper.unmount()
  })

  it('DetectionListView：导出明细表改 primary plain，不再使用实心绿 success', async () => {
    const router = createViewRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    const exportBtn = findButtonByText(wrapper, '导出明细表')
    expect(exportBtn).toBeTruthy()
    expect(exportBtn?.classes()).toContain('el-button--primary')
    expect(exportBtn?.classes()).toContain('is-plain')
    expect(exportBtn?.classes()).not.toContain('el-button--success')
    wrapper.unmount()
  })
})

describe('W3-06 分片 D：P2-1 / P2-2 表单占位、只读表面、蓝链与列宽', () => {
  it('P2-1：BidProjectFormSection 开标时间 placeholder 为「请选择开标时间」并覆盖日期框全宽', () => {
    const wrapper = mount(BidProjectFormSection, {
      props: {
        form: createBidFormModel(),
        tenderMethodOptions: [],
        projectCateOptions: [],
        provinceOptions: [],
        cityOptions: [],
        readonly: false,
        isOtherProject: false,
        otherProjectCate: ''
      },
      global: { plugins: [ElementPlus] }
    })

    const datePicker = wrapper.findComponent({ name: 'ElDatePicker' })
    expect(datePicker.exists()).toBe(true)
    expect(datePicker.props('placeholder')).toBe('请选择开标时间')

    const sectionSource = fs.readFileSync(
      path.join(MODULE_ROOT, 'components/BidProjectFormSection.vue'),
      'utf-8'
    )
    expect(sectionSource).toContain('.el-date-editor.el-input')
    expect(sectionSource).toContain('width: 100%')
    wrapper.unmount()
  })

  it('P2-1：BidDetailView 只读态接入澄空只读表面令牌', async () => {
    const router = createViewRouter()
    await router.push('/bid/detail?bidId=100')
    const wrapper = mount(BidDetailView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    expect(wrapper.find('.bid-detail-view').exists()).toBe(true)
    const detailSource = fs.readFileSync(path.join(MODULE_ROOT, 'views/BidDetailView.vue'), 'utf-8')
    expect(detailSource).toContain('var(--input-readonly-bg)')
    expect(detailSource).toContain('var(--input-readonly-border)')
    expect(detailSource).toContain('var(--input-readonly-text)')
    wrapper.unmount()
  })

  it('P2-2：BidManageView 项目名称为 el-button primary link 蓝链，登记时间列宽 130', async () => {
    const router = createViewRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    const nameBtn = findButtonByText(wrapper, '某某大桥投标项目')
    expect(nameBtn).toBeTruthy()
    expect(nameBtn?.classes()).toContain('el-button--primary')
    expect(nameBtn?.classes()).toContain('is-link')

    await nameBtn?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/bid/detail')
    expect(router.currentRoute.value.query.bidId).toBe('100')

    const manageSource = fs.readFileSync(path.join(MODULE_ROOT, 'views/BidManageView.vue'), 'utf-8')
    expect(manageSource).toContain('label="登记时间" width="130"')
    wrapper.unmount()
  })

  it('T-0086 SEC-016：BidProjectFormSection 外链带 target="_blank" rel="noopener noreferrer" 且经 openExternalUrl 打开', async () => {
    const spies = setupPlatformTestSpies()
    const wrapper = mount(BidProjectFormSection, {
      props: {
        form: { ...createBidFormModel(), biddingUrl: 'https://www.example.com/bid' },
        tenderMethodOptions: [],
        projectCateOptions: [],
        provinceOptions: [],
        cityOptions: [],
        readonly: true,
        isOtherProject: false,
        otherProjectCate: ''
      },
      global: { plugins: [ElementPlus] }
    })
    const link = wrapper.find('.bidding-url-link')
    expect(link.exists()).toBe(true)
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener noreferrer')
    await link.trigger('click')
    await flushPromises()
    expect(spies.navigation.openExternalUrl).toHaveBeenCalledWith('https://www.example.com/bid')
    wrapper.unmount()
    resetPlatformAdaptersForTest()
  })
})
