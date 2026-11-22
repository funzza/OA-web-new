/**
 * Wave 3 W3-06 分片 C（项目合同模块）专项单测：
 * 1. P0-2：routes.ts Carbon #135 最小权限父菜单 beforeEnter 继承鉴权
 *    （覆盖有父菜单/自身菜单放行、无菜单/仅有无关菜单 /project/contractRegister/禁用菜单拦截跳 /auth/noauth，
 *    以及顶级菜单 /project/contractIndex 维持默认守卫）
 * 2. P1-1：ContractStandingFilterBar / InvoiceFilterBar 下拉框与 ContractStandingTable 列宽收敛
 * 3. P1-4：本模块按钮澄空统一（新增/保存 primary，导出/导入/模板/高级筛选/重置/返回 default，
 *    行内查看合同/编辑合同/附件 primary link，保留删除 danger，全模块零 success/warning 按钮）
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import ElementPlus from 'element-plus'
import { setupGuards } from '@/app/guards'
import { useAuthStore } from '@/stores/auth'
import type { MenuNode, UserInfo } from '@/api/sys/types'
import * as contractApi from '@/api/project/contract'
import * as buildApi from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import { clearDictCache } from '@/components/dict/useDict'
import projectContractRoutes from '@/modules/project-contract/routes'
import { CONTRACT_STANDING_COLUMNS } from '@/modules/project-contract/types'
import {
  createConbookQueryForm,
  createContractQueryForm,
  createInvoiceQueryForm,
  createProjectIndexForm,
  createTakeQueryForm
} from '@/modules/project-contract/composables/contractQueryPure'
import ContractStandingFilterBar from '@/modules/project-contract/components/ContractStandingFilterBar.vue'
import InvoiceFilterBar from '@/modules/project-contract/components/InvoiceFilterBar.vue'
import ConbookFilterBar from '@/modules/project-contract/components/ConbookFilterBar.vue'
import TakeFilterBar from '@/modules/project-contract/components/TakeFilterBar.vue'
import ProjectIndexFilterBar from '@/modules/project-contract/components/ProjectIndexFilterBar.vue'
import RegisterFilterBar from '@/modules/project-contract/components/RegisterFilterBar.vue'
import RegisterProjectTable from '@/modules/project-contract/components/RegisterProjectTable.vue'
import ContractStandingTable from '@/modules/project-contract/components/ContractStandingTable.vue'
import ExcelImportButton from '@/modules/project-contract/components/ExcelImportButton.vue'
import SimpleFileUploadButton from '@/modules/project-contract/components/SimpleFileUploadButton.vue'
import ConbookSpeciesEditor from '@/modules/project-contract/components/ConbookSpeciesEditor.vue'
import ProjectConbookView from '@/modules/project-contract/views/ProjectConbookView.vue'
import ProjectContractStandingView from '@/modules/project-contract/views/ProjectContractStandingView.vue'
import ProjectInvoiceDetailView from '@/modules/project-contract/views/ProjectInvoiceDetailView.vue'
import ProjectTicketDetailView from '@/modules/project-contract/views/ProjectTicketDetailView.vue'
import ProjectContractIndexView from '@/modules/project-contract/views/ProjectContractIndexView.vue'

function makeMenu(menuId: number, menuUrl: string, state = 1): MenuNode {
  return { menuId, menuName: menuUrl, menuUrl, state }
}

/** 构造集成全局守卫与 project-contract 路由的内存路由器，执行端到端导航鉴权验证 */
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

  const DummyPage = { template: '<div class="dummy-page">ok</div>' }
  const normalizedRoutes: RouteRecordRaw[] = projectContractRoutes.map((route) => ({
    path: route.path,
    name: route.name,
    ...(route.alias ? { alias: route.alias } : {}),
    component: DummyPage,
    meta: route.meta,
    beforeEnter: route.beforeEnter
  }))

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/auth/login', name: 'Login', component: DummyPage, meta: { requiresAuth: false } },
      { path: '/auth/noauth', name: 'NoAuth', component: DummyPage, meta: { requiresAuth: false } },
      {
        path: '/',
        component: { template: '<router-view />' },
        children: normalizedRoutes
      }
    ]
  })
  setupGuards(router)
  return router
}

describe('W3-06 分片 C：project-contract 路由最小权限父菜单继承鉴权（P0-2 / Carbon #135）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('仅 /project/ticket 与 /project/invoice 配置 skipMenuAuth + beforeEnter，顶级菜单维持默认守卫', () => {
    const byPath = new Map(projectContractRoutes.map((r) => [r.path, r]))
    expect(byPath.get('/project/ticket')?.meta?.skipMenuAuth).toBe(true)
    expect(typeof byPath.get('/project/ticket')?.beforeEnter).toBe('function')
    expect(byPath.get('/project/invoice')?.meta?.skipMenuAuth).toBe(true)
    expect(typeof byPath.get('/project/invoice')?.beforeEnter).toBe('function')

    for (const topPath of [
      '/project/contractIndex',
      '/project/contract',
      '/project/contractTest',
      '/project/contractRegister',
      '/project/ContractArchive'
    ]) {
      expect(byPath.get(topPath)?.meta?.skipMenuAuth).toBeUndefined()
      expect(byPath.get(topPath)?.beforeEnter).toBeUndefined()
    }
  })

  it.each([
    ['/project/contract', '/project/ticket'],
    ['/project/contractTest', '/project/ticket'],
    ['/project/ticket', '/project/ticket'],
    ['/project/contract', '/project/invoice'],
    ['/project/contractTest', '/project/invoice'],
    ['/project/invoice', '/project/invoice']
  ])('持合法菜单 %s 时允许穿透访问 %s', async (grantedMenu, targetPath) => {
    const router = createAuthTestRouter([makeMenu(10, grantedMenu)])
    await router.push({ path: targetPath, query: { conbookId: '88' } })
    await router.isReady()
    expect(router.currentRoute.value.path).toBe(targetPath)
  })

  it.each([
    ['无任何菜单权限', []],
    ['仅持无关菜单 /project/contractRegister', [makeMenu(20, '/project/contractRegister')]],
    ['仅持无关菜单 /project/ContractArchive', [makeMenu(21, '/project/ContractArchive')]],
    ['仅持已停用父菜单 /project/contract', [makeMenu(22, '/project/contract', 0)]]
  ])(
    '%s 时访问 /project/ticket 与 /project/invoice 均拦截跳 /auth/noauth',
    async (_label, menus) => {
      const router = createAuthTestRouter(menus)
      await router.push('/project/ticket?conbookId=88')
      await router.isReady()
      expect(router.currentRoute.value.path).toBe('/auth/noauth')

      await router.push('/project/invoice?conbookId=88')
      expect(router.currentRoute.value.path).toBe('/auth/noauth')
    }
  )

  it('顶级菜单 /project/contractIndex 未分配时仍由全局守卫拦截跳 /auth/noauth', async () => {
    const router = createAuthTestRouter([makeMenu(10, '/project/contract')])
    await router.push('/project/contractIndex')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/auth/noauth')
  })
})

describe('W3-06 分片 C：P1-1 列宽与筛选栏 + P1-4 按钮澄空统一', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearDictCache()
    setActivePinia(createPinia())
    vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
    const emptyPage = { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 }
    vi.spyOn(contractApi, 'pageConbookApi').mockResolvedValue(emptyPage)
    vi.spyOn(contractApi, 'pageContractApi').mockResolvedValue({
      pageInfo: emptyPage,
      sunContractData: []
    })
    vi.spyOn(contractApi, 'pageInvoiceApi').mockResolvedValue(emptyPage)
    vi.spyOn(contractApi, 'pageTakeApi').mockResolvedValue(emptyPage)
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: emptyPage,
      sumBidPrice: ''
    })
  })

  it('P1-1：ContractStandingTable 成本费用归集等表头列宽不再窄挤断字', () => {
    const colMap = new Map(CONTRACT_STANDING_COLUMNS.map((c) => [c.prop, c]))
    expect(colMap.get('contractBigCategoryName')?.width).toBeGreaterThanOrEqual(120)
    expect(colMap.get('signatoryPrincipal')?.minWidth).toBeGreaterThanOrEqual(120)
    expect(colMap.get('contractStateName')?.width).toBeGreaterThanOrEqual(120)
    expect(colMap.get('numTentativeName')?.width).toBeGreaterThanOrEqual(180)
  })

  it('P1-4：全部筛选栏/上传导入/明细编辑器组件零实心绿或实心橙按钮', () => {
    const dicts = {
      humanContract: [],
      materialContract: [],
      mechanicalContract: [],
      otherContract: []
    }
    const wrappers = [
      mount(ContractStandingFilterBar, {
        props: { modelValue: createContractQueryForm(), categoryDicts: dicts },
        global: { plugins: [ElementPlus] }
      }),
      mount(InvoiceFilterBar, {
        props: { modelValue: createInvoiceQueryForm(), invoiceCateOptions: [] },
        global: { plugins: [ElementPlus] }
      }),
      mount(ConbookFilterBar, {
        props: { modelValue: createConbookQueryForm() },
        global: { plugins: [ElementPlus] }
      }),
      mount(TakeFilterBar, {
        props: { modelValue: createTakeQueryForm() },
        global: { plugins: [ElementPlus] }
      }),
      mount(ProjectIndexFilterBar, {
        props: { modelValue: createProjectIndexForm(), cateOptions: [], yearOptions: ['2026年'] },
        global: { plugins: [ElementPlus] }
      }),
      mount(RegisterFilterBar, {
        props: { modelValue: createProjectIndexForm(), yearOptions: ['2026年'] },
        global: { plugins: [ElementPlus] }
      }),
      mount(ExcelImportButton, { global: { plugins: [ElementPlus] } }),
      mount(SimpleFileUploadButton, { global: { plugins: [ElementPlus] } }),
      mount(ConbookSpeciesEditor, {
        props: { items: [{ species: '', unitPrice: '', num: '' }] },
        global: { plugins: [ElementPlus] }
      })
    ]

    for (const wrapper of wrappers) {
      expect(wrapper.find('.el-button--success').exists()).toBe(false)
      expect(wrapper.find('.el-button--warning').exists()).toBe(false)
      wrapper.unmount()
    }
  })

  it('P1-4：RegisterProjectTable 行内查看合同/编辑合同与 ContractStandingTable 附件均为 primary link', async () => {
    const regWrapper = mount(RegisterProjectTable, {
      props: {
        list: [
          { projectId: 1, projectName: '测试项目', registrantName: '张三', regDate: '2026-07-01' }
        ],
        total: 1
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const viewBtn = regWrapper.findAll('button').find((b) => b.text().includes('查看合同'))
    const editBtn = regWrapper.findAll('button').find((b) => b.text().includes('编辑合同'))
    expect(viewBtn?.classes()).toContain('is-link')
    expect(viewBtn?.classes()).toContain('el-button--primary')
    expect(editBtn?.classes()).toContain('is-link')
    expect(editBtn?.classes()).toContain('el-button--primary')
    expect(regWrapper.find('.el-button--success').exists()).toBe(false)
    regWrapper.unmount()

    const standWrapper = mount(ContractStandingTable, {
      props: {
        list: [
          {
            contractId: 11,
            projectId: 1,
            projectName: '测试项目',
            contractName: '测试合同',
            attach: [{ fileId: 'f1', fileName: 'a.pdf' }]
          }
        ],
        total: 1
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const attachBtn = standWrapper.findAll('button').find((b) => b.text().includes('附件'))
    expect(attachBtn?.classes()).toContain('is-link')
    expect(attachBtn?.classes()).toContain('el-button--primary')
    expect(standWrapper.find('.el-button--success').exists()).toBe(false)
    standWrapper.unmount()
  })

  it('P1-4：5 张业务主视图工具栏新增为 primary、删除保持 danger、零 success/warning 按钮', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }]
    })
    await router.push('/project/contract')
    await router.isReady()

    const views = [
      ProjectConbookView,
      ProjectContractStandingView,
      ProjectInvoiceDetailView,
      ProjectTicketDetailView,
      ProjectContractIndexView
    ]

    for (const ViewComp of views) {
      const wrapper = mount(ViewComp, {
        global: {
          plugins: [ElementPlus, router],
          stubs: {
            OaTable: true,
            ConbookEditDialog: true,
            ContractStandingEditDialog: true,
            ContractAttachDialog: true,
            InvoiceEditDialog: true,
            TakeEditDialog: true
          }
        }
      })
      await flushPromises()
      expect(wrapper.find('.el-button--success').exists()).toBe(false)
      expect(wrapper.find('.el-button--warning').exists()).toBe(false)

      const addBtn = wrapper.findAll('.toolbar button').find((b) => b.text().trim() === '新增')
      if (addBtn) {
        expect(addBtn.classes()).toContain('el-button--primary')
      }
      const delBtn = wrapper.findAll('.toolbar button').find((b) => b.text().trim() === '批量删除')
      if (delBtn) {
        expect(delBtn.classes()).toContain('el-button--danger')
      }
      wrapper.unmount()
    }
  })
})
