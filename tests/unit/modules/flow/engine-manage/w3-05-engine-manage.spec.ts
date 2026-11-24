/**
 * Wave 3 W3-05 分片 A（流程引擎配置）专项单测：
 * 1. P0-1：FlowApplyView 三页签字符串 name 对齐（初始激活「流程模板配置」渲染 ProcAppPanel，
 *    点击页签头与触发 config-schedu / config-rulegroup 均能切换面板并同步 configType）
 * 2. P0-2：routes.ts Carbon 安全护栏（skipMenuAuth + beforeEnter 继承父级引擎管理菜单鉴权，
 *    覆盖管理员放行 / 无菜单普通员工拦截跳 /auth/noauth / wfshow 只读放行双向断言）
 * 3. P1-3：FlowApplyView 左侧 OaTable 固定最大高度独立滚动（:max-height="640"）
 * 4. P1-4：ProcAppPanel / ProcScheduPanel / FlowTacheView / FlowProcModView 按钮澄空化统一
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import ElementPlus from 'element-plus'
import { setupGuards } from '@/app/guards'
import { useAuthStore } from '@/stores/auth'
import flowEngineManageRoutes from '@/modules/flow/engine-manage/routes'
import FlowApplyView from '@/modules/flow/engine-manage/views/FlowApplyView.vue'
import FlowTacheView from '@/modules/flow/engine-manage/views/FlowTacheView.vue'
import FlowProcModView from '@/modules/flow/engine-manage/views/FlowProcModView.vue'
import ProcAppPanel from '@/modules/flow/engine-manage/components/ProcAppPanel.vue'
import ProcScheduPanel from '@/modules/flow/engine-manage/components/ProcScheduPanel.vue'
import * as engineApi from '@/api/flow/engineManage'
import type { ProcAppItem, WfCateItem, WfInfoItem } from '@/api/flow/engineManage'
import type { MenuNode, UserInfo } from '@/api/sys/types'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'

const mockFlowList: WfInfoItem[] = [
  { wfId: 1, wfName: '考勤异常申诉', wfCateId: 10, wfCateName: '人力资源类', state: 1 },
  { wfId: 2, wfName: '办公用品采购', wfCateId: 20, wfCateName: '行政办公类', state: 1 }
]

const mockCateList: WfCateItem[] = [
  { wfCateId: 10, cateName: '人力资源类' },
  { wfCateId: 20, cateName: '行政办公类' }
]

const mockAppList: ProcAppItem[] = [
  {
    seqId: 101,
    wfId: 1,
    wfName: '考勤异常申诉',
    modId: 55,
    modName: '考勤申诉模板A',
    orgId: 0,
    orgName: '',
    flowGroupId: 700,
    flowGroupName: '人事审批组',
    state: 1
  }
]

const RuleGroupWorkspaceStub = {
  name: 'RuleGroupWorkspace',
  props: {
    embedded: Boolean,
    wfId: [String, Number],
    flowGroupId: [String, Number],
    flowGroupName: String,
    targetOrgId: [String, Number]
  },
  template: '<div class="rule-group-workspace-stub">规则组工作台</div>'
}

const WfDiagramPreviewStub = {
  name: 'WfDiagramPreview',
  props: { wfId: [String, Number], wfName: String },
  template: '<div class="wf-diagram-preview-stub">流程图预览</div>'
}

const ProcScheduPanelStub = {
  name: 'ProcScheduPanel',
  props: { selectedFlow: Object, selectedProcApp: Object },
  template: '<div class="proc-schedu-panel-stub">调度规则配置面板</div>'
}

function mountApplyView() {
  return mount(FlowApplyView, {
    global: {
      plugins: [ElementPlus],
      stubs: {
        RuleGroupWorkspace: RuleGroupWorkspaceStub,
        WfDiagramPreview: WfDiagramPreviewStub,
        ProcScheduPanel: ProcScheduPanelStub
      }
    }
  })
}

/** 构造集成全局守卫与引擎管理子路由的内存路由器，用于端到端鉴权测试 */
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
  const normalizedEngineRoutes: RouteRecordRaw[] = flowEngineManageRoutes.map((route) => {
    if ('redirect' in route && route.redirect) {
      return {
        path: route.path,
        name: route.name,
        redirect: route.redirect,
        meta: route.meta,
        beforeEnter: route.beforeEnter
      }
    }
    return {
      path: route.path,
      name: route.name,
      component: DummyPage,
      meta: route.meta,
      beforeEnter: route.beforeEnter
    }
  })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/auth/login', name: 'Login', component: DummyPage, meta: { requiresAuth: false } },
      { path: '/auth/noauth', name: 'NoAuth', component: DummyPage, meta: { requiresAuth: false } },
      {
        path: '/',
        component: { template: '<router-view />' },
        children: normalizedEngineRoutes
      }
    ]
  })
  setupGuards(router)
  return router
}

/** 断言 3 个 el-tab-pane 中仅有目标索引处于激活可见态（规避 jsdom 26 离屏节点 getComputedStyle 缓存） */
function expectActivePane(wrapper: ReturnType<typeof mountApplyView>, activeIdx: number) {
  const panes = wrapper.findAll('.el-tab-pane')
  expect(panes).toHaveLength(3)
  panes.forEach((pane, idx) => {
    const htmlEl = pane.element as HTMLElement
    if (idx === activeIdx) {
      expect(pane.attributes('aria-hidden')).toBe('false')
      expect(htmlEl.style.display).not.toBe('none')
    } else {
      expect(pane.attributes('aria-hidden')).toBe('true')
      expect(htmlEl.style.display).toBe('none')
    }
  })
  return panes
}

describe('W3-05 分片 A：FlowApplyView 三页签渲染与滚动（P0-1 / P1-3）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(engineApi, 'listWfInfoApi').mockResolvedValue(mockFlowList)
    vi.spyOn(engineApi, 'listFlowCateApi').mockResolvedValue(mockCateList)
    vi.spyOn(engineApi, 'pageProcAppApi').mockResolvedValue({
      list: mockAppList,
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(engineApi, 'pageTacheRuleApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(staffApi, 'pageValidStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
  })

  it('P0-1：初始默认激活「流程模板配置」并可见渲染 ProcAppPanel，左侧表格启用 640 最大高度', async () => {
    const wrapper = mountApplyView()
    await flushPromises()

    const activeTab = wrapper.find('.el-tabs__item.is-active')
    expect(activeTab.exists()).toBe(true)
    expect(activeTab.text()).toContain('流程模板配置')

    const panes = expectActivePane(wrapper, 0)
    expect(panes[0].findComponent(ProcAppPanel).exists()).toBe(true)

    // P1-3：左侧流程表格走 OaTable 原生 max-height 独立滚动
    const flowTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    expect(flowTable.props('maxHeight')).toBe(640)

    wrapper.unmount()
  })

  it('P0-1：手工点击页签头可切换面板并同步 configType 提示', async () => {
    const wrapper = mountApplyView()
    await flushPromises()

    const tabItems = wrapper.findAll('.el-tabs__item')
    expect(tabItems).toHaveLength(3)

    // 点击第 2 个页签「调度规则配置」
    await tabItems[1].trigger('click')
    await flushPromises()
    expect(wrapper.find('.el-tabs__item.is-active').text()).toContain('调度规则配置')
    const panes1 = expectActivePane(wrapper, 1)
    expect(panes1[1].find('.pane-empty-tip').exists()).toBe(true)

    // 点击第 3 个页签「规则组配置」
    await wrapper.findAll('.el-tabs__item')[2].trigger('click')
    await flushPromises()
    expect(wrapper.find('.el-tabs__item.is-active').text()).toContain('规则组配置')
    expectActivePane(wrapper, 2)

    wrapper.unmount()
  })

  it('P0-1：触发 config-schedu 与 config-rulegroup 事件可切换激活面板并同步选中应用', async () => {
    const wrapper = mountApplyView()
    await flushPromises()

    const flowTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    flowTable.vm.$emit('row-click', mockFlowList[0])
    await flushPromises()

    const procAppPanel = wrapper.findComponent(ProcAppPanel)
    procAppPanel.vm.$emit('config-schedu', mockAppList[0])
    await flushPromises()

    expect(wrapper.find('.el-tabs__item.is-active').text()).toContain('调度规则配置')
    const panes1 = expectActivePane(wrapper, 1)
    expect(panes1[1].find('.pane-empty-tip').exists()).toBe(false)

    procAppPanel.vm.$emit('config-rulegroup', mockAppList[0])
    await flushPromises()
    expect(wrapper.find('.el-tabs__item.is-active').text()).toContain('规则组配置')
    expectActivePane(wrapper, 2)

    wrapper.unmount()
  })
})

describe('W3-05 分片 A：路由父级菜单继承安全护栏（P0-2 / Carbon #120）', () => {
  it('路由 meta.skipMenuAuth 与顶层菜单守卫边界配置正确', () => {
    const byPath = new Map(flowEngineManageRoutes.map((r) => [r.path, r]))
    expect(byPath.get('flow/tache')?.meta?.skipMenuAuth).toBeUndefined()
    expect(byPath.get('flow/procmod')?.meta?.skipMenuAuth).toBeUndefined()
    expect(byPath.get('flow/apply')?.meta?.skipMenuAuth).toBeUndefined()

    expect(byPath.get('flow/manage/ruleGroup')?.meta?.skipMenuAuth).toBe(true)
    expect(byPath.get('workflow')?.meta?.skipMenuAuth).toBe(true)
    expect(byPath.get('workflow/wfdraw')?.meta?.skipMenuAuth).toBe(true)
    expect(byPath.get('workflow/wfshow')?.meta?.skipMenuAuth).toBe(true)

    expect(typeof byPath.get('flow/manage/ruleGroup')?.beforeEnter).toBe('function')
    expect(typeof byPath.get('workflow')?.beforeEnter).toBe('function')
    expect(typeof byPath.get('workflow/wfdraw')?.beforeEnter).toBe('function')
    expect(typeof byPath.get('workflow/wfshow')?.beforeEnter).toBe('function')
  })

  it('/flow/manage/ruleGroup：持 /flow/apply 父级菜单的管理员放行，无权普通员工拦截跳 /auth/noauth', async () => {
    const adminRouter = createAuthTestRouter([
      { menuId: 1, menuName: '流程应用', menuUrl: '/flow/apply', state: 1 }
    ])
    await adminRouter.push('/flow/manage/ruleGroup')
    expect(adminRouter.currentRoute.value.path).toBe('/flow/manage/ruleGroup')

    const staffRouter = createAuthTestRouter([])
    await staffRouter.push('/flow/manage/ruleGroup')
    expect(staffRouter.currentRoute.value.path).toBe('/auth/noauth')

    // 仅持其他菜单（如 /flow/procmod）或已停用父菜单（state=0）仍应拦截
    const wrongMenuRouter = createAuthTestRouter([
      { menuId: 2, menuName: '流程模板', menuUrl: '/flow/procmod', state: 1 },
      { menuId: 3, menuName: '已停用应用', menuUrl: '/flow/apply', state: 0 }
    ])
    await wrongMenuRouter.push('/flow/manage/ruleGroup')
    expect(wrongMenuRouter.currentRoute.value.path).toBe('/auth/noauth')
  })

  it('/workflow 与 /workflow/wfdraw：持 /flow/procmod 父级菜单的管理员放行，无权普通员工拦截跳 /auth/noauth', async () => {
    const adminRouter = createAuthTestRouter([
      { menuId: 2, menuName: '流程模板', menuUrl: '/flow/procmod', state: 1 }
    ])
    await adminRouter.push('/workflow/wfdraw')
    expect(adminRouter.currentRoute.value.path).toBe('/workflow/wfdraw')

    await adminRouter.push('/workflow')
    expect(adminRouter.currentRoute.value.path).toBe('/workflow/wfdraw')

    const staffRouter = createAuthTestRouter([])
    await staffRouter.push('/workflow/wfdraw')
    expect(staffRouter.currentRoute.value.path).toBe('/auth/noauth')

    await staffRouter.push('/workflow')
    expect(staffRouter.currentRoute.value.path).toBe('/auth/noauth')

    const onlyApplyRouter = createAuthTestRouter([
      { menuId: 1, menuName: '流程应用', menuUrl: '/flow/apply', state: 1 }
    ])
    await onlyApplyRouter.push('/workflow/wfdraw')
    expect(onlyApplyRouter.currentRoute.value.path).toBe('/auth/noauth')
  })

  it('SEC-028：/workflow/wfshow 持 /flow/procmod 或 /flow/apply 父菜单放行，无权普通员工拦截跳 /auth/noauth', async () => {
    const procModAdmin = createAuthTestRouter([
      { menuId: 2, menuName: '流程模板', menuUrl: '/flow/procmod', state: 1 }
    ])
    await procModAdmin.push('/workflow/wfshow?wfId=101')
    expect(procModAdmin.currentRoute.value.path).toBe('/workflow/wfshow')

    const applyAdmin = createAuthTestRouter([
      { menuId: 1, menuName: '流程应用', menuUrl: '/flow/apply', state: 1 }
    ])
    await applyAdmin.push('/workflow/wfshow?modId=55')
    expect(applyAdmin.currentRoute.value.path).toBe('/workflow/wfshow')

    const staffRouter = createAuthTestRouter([])
    await staffRouter.push('/workflow/wfshow')
    expect(staffRouter.currentRoute.value.path).toBe('/auth/noauth')
  })
})

describe('W3-05 分片 A：按钮澄空化统一（P1-4）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(engineApi, 'pageProcAppApi').mockResolvedValue({
      list: mockAppList,
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(engineApi, 'pageTacheRuleApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(engineApi, 'pageTacheApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(engineApi, 'pageProcModApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
  })

  it('ProcAppPanel / ProcScheduPanel 主按钮为 primary，行内「规则组」为 primary 链接', async () => {
    const appWrapper = mount(ProcAppPanel, {
      props: { selectedFlow: mockFlowList[0] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const addBtn = appWrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('添加'))
    const batchDelBtn = appWrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量删除'))
    const ruleGroupBtn = appWrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('规则组'))

    expect(addBtn?.classes()).toContain('el-button--primary')
    expect(addBtn?.classes()).not.toContain('el-button--success')
    expect(batchDelBtn?.classes()).toContain('el-button--danger')
    expect(batchDelBtn?.classes()).toContain('is-plain')
    expect(ruleGroupBtn?.classes()).toContain('el-button--primary')
    expect(ruleGroupBtn?.classes()).not.toContain('el-button--success')
    appWrapper.unmount()

    const scheduWrapper = mount(ProcScheduPanel, {
      props: { selectedFlow: mockFlowList[0], selectedProcApp: mockAppList[0] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const scheduAddBtn = scheduWrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('添加'))
    expect(scheduAddBtn?.classes()).toContain('el-button--primary')
    expect(scheduAddBtn?.classes()).not.toContain('el-button--success')
    scheduWrapper.unmount()
  })

  it('FlowTacheView 与 FlowProcModView 批量操作按钮统一轻量化 plain', async () => {
    for (const ViewComp of [FlowTacheView, FlowProcModView]) {
      const wrapper = mount(ViewComp, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const buttons = wrapper.findAll('.toolbar-actions button')
      const batchDel = buttons.find((b) => b.text().includes('批量删除'))
      const batchEnable = buttons.find((b) => b.text().includes('批量启用'))
      const batchDisable = buttons.find((b) => b.text().includes('批量停用'))

      expect(batchDel?.classes()).toContain('el-button--danger')
      expect(batchDel?.classes()).toContain('is-plain')
      expect(batchEnable?.classes()).toContain('el-button--primary')
      expect(batchEnable?.classes()).toContain('is-plain')
      expect(batchEnable?.classes()).not.toContain('el-button--success')
      expect(batchDisable?.classes()).toContain('el-button--warning')
      expect(batchDisable?.classes()).toContain('is-plain')
      wrapper.unmount()
    }
  })
})
