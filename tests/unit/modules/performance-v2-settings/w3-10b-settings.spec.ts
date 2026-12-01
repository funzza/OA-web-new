/**
 * Wave 3 W3-10B 分片 A（绩效 V2 配置 performance-v2-settings）专项回归单测：
 * 1. P0-1（Carbon #241）：employees/:staffId 父菜单 /performance/settings/employees 继承守卫
 *    （有启用态父菜单放行，无权/无关/停用菜单拦截跳 /auth/noauth，无 Pinia/未登录孤立单测放行）
 * 2. P0-2：真实 usePeriodDiscovery 驱动挂载 PersonalSchemesView.vue，
 *    锁定顶层解包 ComputedRef 后有可用周期绝不死锁「当前无可用考核周期」，无可用周期才显空态
 * 3. P1-2：GroupChecksBand.vue 未分组与重复归组均采用多列网格 .check-rows + max-height: 180px 滚动
 * 4. P1-3 + P2-1：TemplateTable / PersonalSchemesView / PresetPanel / EvaluatorCandidatePicker
 *    空态 total === 0 隐藏分页，及 TemplateTable 前序/操作列宽收紧防 1680 下裁切「创建/更新」
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import {
  createMemoryHistory,
  createRouter,
  type NavigationGuardWithThis,
  type RouteLocationNormalized,
  type RouteRecordRaw
} from 'vue-router'
import ElementPlus from 'element-plus'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { setupGuards } from '@/app/guards'
import { configurePermissionAccessor } from '@/core/permission'
import { useAuthStore } from '@/stores/auth'
import type { MenuNode, UserInfo } from '@/api/sys/types'
import { performanceV2SettingsRoutes } from '@/modules/performance-v2-settings/routes'

const apiMocks = vi.hoisted(() => ({
  discoverPeriods: vi.fn(),
  listPersonalSchemes: vi.fn(),
  getPersonalScheme: vi.fn(),
  createPersonalScheme: vi.fn(),
  updatePersonalScheme: vi.fn(),
  enablePersonalScheme: vi.fn(),
  disablePersonalScheme: vi.fn(),
  deletePersonalScheme: vi.fn(),
  listPersonalSchemeMembers: vi.fn(),
  listStaffCandidates: vi.fn()
}))

vi.mock('@/api/performance-v2-settings', () => ({
  ...apiMocks,
  generateIdempotencyKey: () => 'w3-10b-idem-key'
}))

import PersonalSchemesView from '@/modules/performance-v2-settings/views/PersonalSchemesView.vue'
import GroupChecksBand from '@/modules/performance-v2-settings/components/publication-groups/GroupChecksBand.vue'
import TemplateTable from '@/modules/performance-v2-settings/components/templates/TemplateTable.vue'
import PresetPanel from '@/modules/performance-v2-settings/components/templates/PresetPanel.vue'
import DepartmentSchemesTable from '@/modules/performance-v2-settings/components/schemes/DepartmentSchemesTable.vue'
import EvaluatorCandidatePicker from '@/modules/performance-v2-settings/components/departments/EvaluatorCandidatePicker.vue'

const HERE = path.dirname(fileURLToPath(import.meta.url))
function findProjectRoot(start: string): string {
  let current = start
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return start
}
const MODULE_ROOT = path.join(findProjectRoot(HERE), 'src/modules/performance-v2-settings')

const DummyPage = { template: '<div class="dummy-page">ok</div>' }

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

function createAuthTestRouter(menus: MenuNode[]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const authStore = useAuthStore()

  const user: UserInfo = { userId: 1, userName: '测试管理员', loginCode: 'admin' }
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
        children: cloneRoutesWithDummy(performanceV2SettingsRoutes)
      }
    ]
  })
  setupGuards(router)
  return router
}

function createViewRouter(initialPath = '/performance/settings/personal-schemes') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/performance/settings/personal-schemes',
        name: 'PersonalSchemes',
        component: DummyPage
      }
    ]
  })
  return router.push(initialPath).then(() => router.isReady().then(() => router))
}

beforeEach(() => {
  vi.clearAllMocks()
  configurePermissionAccessor({
    getPermissions: () => ['perf:scheme:read', 'perf:scheme:save'],
    getMenuList: () => []
  })
})

describe('W3-10B P0-1：employees/:staffId 父菜单继承守卫', () => {
  const rootChildren = performanceV2SettingsRoutes[0]?.children ?? []
  const editorRoute = rootChildren.find((r) => r.path === 'employees/:staffId')

  it('仅 employees/:staffId 挂载 skipMenuAuth + beforeEnter，其余 7 条顶级菜单路由保持默认守卫', () => {
    expect(editorRoute?.meta?.skipMenuAuth).toBe(true)
    expect(typeof editorRoute?.beforeEnter).toBe('function')
    const otherChildren = rootChildren.filter((r) => r.path !== 'employees/:staffId')
    expect(otherChildren.length).toBe(7)
    for (const child of otherChildren) {
      expect(child.meta?.skipMenuAuth).toBeUndefined()
      expect(child.beforeEnter).toBeUndefined()
    }
  })

  it('已登录且持有启用态父菜单 /performance/settings/employees 时放行访问详情配置页', async () => {
    const router = createAuthTestRouter([
      { menuUrl: '/performance/settings/employees', state: 1 } as MenuNode
    ])
    await router.push('/performance/settings/employees/10086')
    await router.isReady()
    expect(router.currentRoute.value.name).toBe('EmployeeConfigEditorV2')
    expect(router.currentRoute.value.params.staffId).toBe('10086')
  })

  it('已登录但无父菜单（空菜单/无关菜单/停用菜单）时 100% 拦截至 /auth/noauth', async () => {
    const deniedCases: MenuNode[][] = [
      [],
      [{ menuUrl: '/performance/settings/personal-schemes', state: 1 } as MenuNode],
      [{ menuUrl: '/performance/settings/employees', state: 0 } as MenuNode]
    ]
    for (const menus of deniedCases) {
      const router = createAuthTestRouter(menus)
      await router.push('/performance/settings/employees/10086')
      await router.isReady()
      expect(router.currentRoute.value.path).toBe('/auth/noauth')
    }
  })

  it('孤立单测未置登录态时 beforeEnter 安全放行，避免破坏纯路由结构单测', () => {
    setActivePinia(createPinia())
    const guard = editorRoute?.beforeEnter as NavigationGuardWithThis<undefined>
    const dummy = {} as RouteLocationNormalized
    expect(guard.call(undefined, dummy, dummy, vi.fn())).toBe(true)
  })
})

describe('W3-10B P0-2：PersonalSchemesView 顶层解包真实 usePeriodDiscovery', () => {
  it('存在可用周期时正常渲染主内容与方案表，绝不死锁「当前无可用考核周期」', async () => {
    apiMocks.discoverPeriods.mockResolvedValue({
      code: 0,
      message: 'ok',
      data: {
        items: [{ periodType: 'MONTHLY', periodKey: '2026-10', configWritable: true }],
        serverDefault: { periodType: 'MONTHLY', periodKey: '2026-10' }
      }
    })
    apiMocks.listPersonalSchemes.mockResolvedValue({
      items: [
        {
          schemeId: 11,
          name: '2026年10月个人系数方案',
          status: 'ENABLED',
          version: 2,
          activeVersion: 2,
          associatedCount: 18,
          effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-10' }
        }
      ],
      total: 1
    })

    const router = await createViewRouter()
    const wrapper = mount(PersonalSchemesView, {
      global: {
        plugins: [ElementPlus, router],
        stubs: {
          PersonalSchemeDetailDrawer: true,
          PersonalSchemeEditorDialog: true,
          SchemeLifecycleDialog: true
        }
      }
    })
    await flushPromises()

    expect(wrapper.find('.period-selector').exists()).toBe(true)
    expect(wrapper.find('.main-content').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('当前无可用考核周期')
    expect(wrapper.text()).toContain('2026年10月个人系数方案')
    expect(wrapper.find('.el-pagination').exists()).toBe(true)
    wrapper.unmount()
  })

  it('有可用周期但方案列表 total === 0 时正常渲染主内容且隐藏分页（P1-3）', async () => {
    apiMocks.discoverPeriods.mockResolvedValue({
      code: 0,
      message: 'ok',
      data: {
        items: [{ periodType: 'MONTHLY', periodKey: '2026-10', configWritable: true }],
        serverDefault: { periodType: 'MONTHLY', periodKey: '2026-10' }
      }
    })
    apiMocks.listPersonalSchemes.mockResolvedValue({ items: [], total: 0 })

    const router = await createViewRouter()
    const wrapper = mount(PersonalSchemesView, {
      global: {
        plugins: [ElementPlus, router],
        stubs: {
          PersonalSchemeDetailDrawer: true,
          PersonalSchemeEditorDialog: true,
          SchemeLifecycleDialog: true
        }
      }
    })
    await flushPromises()

    expect(wrapper.find('.main-content').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('当前无可用考核周期')
    expect(wrapper.find('.el-pagination').exists()).toBe(false)
    wrapper.unmount()
  })

  it('确实无可用周期时渲染「当前无可用考核周期」空态', async () => {
    apiMocks.discoverPeriods.mockResolvedValue({
      code: 0,
      message: 'ok',
      data: { items: [], serverDefault: null }
    })

    const router = await createViewRouter()
    const wrapper = mount(PersonalSchemesView, {
      global: {
        plugins: [ElementPlus, router],
        stubs: {
          PersonalSchemeDetailDrawer: true,
          PersonalSchemeEditorDialog: true,
          SchemeLifecycleDialog: true
        }
      }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('当前无可用考核周期')
    expect(wrapper.find('.main-content').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('W3-10B P1-2 / P1-3 / P2-1：GroupChecksBand 网格滚动、空态分页与 TemplateTable 列宽', () => {
  it('GroupChecksBand 未分组与重复归组均采用 .check-rows 多列网格并设置 180px 滚动限高', () => {
    const wrapper = mount(GroupChecksBand, {
      props: {
        checks: {
          unassignedStaffCount: 2,
          unassignedStaff: [
            { staffId: 101, name: '张三' },
            { staffId: 102, name: '李四' }
          ],
          duplicateMemberStaffIds: [201],
          duplicateMemberships: []
        },
        duplicateRows: [
          {
            staffId: 201,
            name: '王五',
            group: { groupId: 9, name: '工程部发布组' },
            row: { id: 9, name: '工程部发布组' }
          }
        ],
        canWrite: true
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.findAll('.check-rows').length).toBe(2)
    expect(wrapper.findAll('.check-row').length).toBe(3)
    const source = fs.readFileSync(
      path.join(MODULE_ROOT, 'components/publication-groups/GroupChecksBand.vue'),
      'utf-8'
    )
    expect(source).toContain('display: grid;')
    expect(source).toContain('max-height: 180px;')
    expect(source).toContain('overflow-y: auto;')
    wrapper.unmount()
  })

  it('TemplateTable / PresetPanel / EvaluatorCandidatePicker 在 total === 0 时隐藏分页，有数据时展示', async () => {
    const tableEmpty = mount(TemplateTable, {
      props: {
        items: [],
        loading: false,
        pagination: { current: 1, pageSize: 20, total: 0 },
        canWrite: true,
        canWriteSelectedPeriod: true,
        rowMoreVisible: () => false,
        rowConfigWriteVisible: () => false,
        rowNewVersionEnableVisible: () => false
      },
      global: { plugins: [ElementPlus] }
    })
    expect(tableEmpty.find('.el-pagination').exists()).toBe(false)
    await tableEmpty.setProps({ pagination: { current: 1, pageSize: 20, total: 12 } })
    expect(tableEmpty.find('.el-pagination').exists()).toBe(true)
    tableEmpty.unmount()

    const presetEmpty = mount(PresetPanel, {
      props: {
        items: [],
        loading: false,
        error: null,
        filters: { name: '', status: '' },
        pagination: { current: 1, pageSize: 20, total: 0 },
        canWrite: true,
        pageFrozen: null,
        presetModalVisible: false,
        statusType: () => 'info',
        statusLabel: (status?: string) => status ?? ''
      },
      global: { plugins: [ElementPlus] }
    })
    expect(presetEmpty.find('.el-pagination').exists()).toBe(false)
    await presetEmpty.setProps({ pagination: { current: 1, pageSize: 20, total: 5 } })
    expect(presetEmpty.find('.el-pagination').exists()).toBe(true)
    presetEmpty.unmount()

    const deptTableSource = fs.readFileSync(
      path.join(MODULE_ROOT, 'components/schemes/DepartmentSchemesTable.vue'),
      'utf-8'
    )
    expect(deptTableSource).toContain('v-if="pagination.total > 0"')
    const deptTable = mount(DepartmentSchemesTable, {
      props: {
        schemes: [],
        loading: false,
        canWriteSelectedPeriod: true,
        pagination: { current: 1, pageSize: 20, total: 0 }
      },
      global: { plugins: [ElementPlus] }
    })
    expect(deptTable.find('.el-pagination').exists()).toBe(false)
    await deptTable.setProps({ pagination: { current: 1, pageSize: 20, total: 8 } })
    expect(deptTable.find('.el-pagination').exists()).toBe(true)
    deptTable.unmount()

    apiMocks.listStaffCandidates.mockResolvedValue({
      list: [{ staffId: 1, staffName: '赵六' }],
      total: 3
    })
    const picker = mount(EvaluatorCandidatePicker, {
      props: { formDisabled: false, evaluators: [] },
      global: { plugins: [ElementPlus] }
    })
    expect(picker.find('.el-pagination').exists()).toBe(false)
    ;(picker.vm as { resetAndLoad: () => void }).resetAndLoad()
    await flushPromises()
    expect(picker.find('.el-pagination').exists()).toBe(true)
    picker.unmount()

    const tableSource = fs.readFileSync(
      path.join(MODULE_ROOT, 'components/templates/TemplateTable.vue'),
      'utf-8'
    )
    expect(tableSource).toContain('label="版本" min-width="156"')
    expect(tableSource).toContain('label="内容类型" width="100"')
    expect(tableSource).toContain('label="评价方式" width="100"')
    expect(tableSource).toContain('label="KPI满分" width="90"')
    expect(tableSource).toContain('label="适用周期" min-width="144"')
    expect(tableSource).toContain('label="操作" width="176"')
  })
})
