/**
 * Wave 3 W3-07B 分片 A（车辆与资质管理 car-qual）专项回归单测：
 * 1. Carbon #180 路由鉴权精准裁定：/car/carusedetail 保持白名单放行，/qualInfo/index 恢复默认菜单守卫
 * 2. Carbon #180 交互增补：CarBasicEnterView 连续两次导入（含失败后重试）不触发 limit=1 死锁
 * 3. Carbon #180 交互增补：7 处 OaTable handlePaginationChange 切 pageSize 时 pageNo 归 1
 * 4. P1-1：CarBasicEnterView 行内「停用=warning / 启用=success」语义色纠偏且事件绑定不变
 * 5. P1-3 / P2-2：全模块按钮澄空统一与 QualInfoView / CarUseDetailView 降噪回归
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import ElementPlus, { ElMessage } from 'element-plus'
import { setupGuards } from '@/app/guards'
import { useAuthStore } from '@/stores/auth'
import type { MenuNode, UserInfo } from '@/api/sys/types'
import * as carQualApi from '@/api/car-qual'
import { carQualRoutes } from '@/modules/car-qual/routes'
import CarBasicEnterView from '@/modules/car-qual/views/CarBasicEnterView.vue'
import CarBasicMaintainView from '@/modules/car-qual/views/CarBasicMaintainView.vue'
import CarTypeView from '@/modules/car-qual/views/CarTypeView.vue'
import CarFuelRegistView from '@/modules/car-qual/views/CarFuelRegistView.vue'
import CarFuelSearchView from '@/modules/car-qual/views/CarFuelSearchView.vue'
import CarUseConditionView from '@/modules/car-qual/views/CarUseConditionView.vue'
import CarUseDetailView from '@/modules/car-qual/views/CarUseDetailView.vue'
import QualInfoView from '@/modules/car-qual/views/QualInfoView.vue'
import CarMaintainRecordDialog from '@/modules/car-qual/components/CarMaintainRecordDialog.vue'
import {
  clearTeleportNodes,
  findButtonByText,
  flushPromises,
  installCarQualApiMocks,
  installSilentMessages,
  mount,
  mountOptions,
  page
} from './carQualSpecUtils'

function makeMenu(menuId: number, menuUrl: string, state = 1): MenuNode {
  return { menuId, menuName: menuUrl, menuUrl, state }
}

/** 将嵌套模块路由映射为轻量化测试路由（保留 path/name/redirect/meta/beforeEnter） */
function toDummyRoutes(records: RouteRecordRaw[]): RouteRecordRaw[] {
  const DummyPage = { template: '<div class="dummy-page">ok</div>' }
  return records.map((route) => {
    const base = {
      path: route.path,
      name: route.name,
      meta: route.meta,
      beforeEnter: route.beforeEnter
    }
    if (route.children && route.children.length > 0) {
      return {
        ...base,
        ...(route.redirect ? { redirect: route.redirect } : {}),
        component: { template: '<router-view />' },
        children: toDummyRoutes(route.children)
      }
    }
    return { ...base, component: DummyPage }
  })
}

/** 构造集成全局守卫与 carQualRoutes 的内存路由器，验证真实导航鉴权结果 */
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
  const router = createRouter({
    history: createMemoryHistory(),
    sensitive: false,
    strict: false,
    routes: [
      { path: '/auth/login', name: 'Login', component: DummyPage, meta: { requiresAuth: false } },
      { path: '/auth/noauth', name: 'NoAuth', component: DummyPage, meta: { requiresAuth: false } },
      {
        path: '/',
        component: { template: '<router-view />' },
        children: toDummyRoutes(carQualRoutes)
      }
    ]
  })
  setupGuards(router)
  return router
}

/** 模拟选择 Excel 文件并触发 el-upload 内部 input change 事件 */
async function triggerImportFile(wrapper: ReturnType<typeof mount>, filename: string) {
  const file = new File(['excel'], filename, { type: 'application/vnd.ms-excel' })
  const input = wrapper.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

beforeEach(() => {
  clearTeleportNodes()
  vi.clearAllMocks()
  installSilentMessages()
  installCarQualApiMocks()
})

/* ----------------------------------------------------- 1. Carbon #180 路由双向鉴权 */

describe('W3-07B Carbon #180：car-qual 路由双向鉴权回归', () => {
  it('持 /qualinfo/index 菜单时允许访问 /qualInfo/index（大小写不敏感对齐 14930 菜单库）', async () => {
    const router = createAuthTestRouter([makeMenu(100, '/qualinfo/index')])
    await router.push('/qualInfo/index')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/qualInfo/index')
  })

  it.each([
    ['无任何菜单权限', []],
    ['仅持无关菜单 /car/caruse', [makeMenu(101, '/car/caruse')]],
    ['持已停用菜单 /qualinfo/index', [makeMenu(102, '/qualinfo/index', 0)]]
  ])('%s 时访问 /qualInfo/index 拦截跳转 /auth/noauth', async (_label, menus) => {
    const router = createAuthTestRouter(menus)
    await router.push('/qualInfo/index')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/auth/noauth')
  })

  it('SEC-026：/car/carusedetail 已移出白名单，持父菜单 /car/caruse 放行并保留 query，无权/停用菜单拦跳 /auth/noauth', async () => {
    const authedRouter = createAuthTestRouter([makeMenu(103, '/car/caruse')])
    await authedRouter.push('/car/carusedetail?wfInstId=1001')
    await authedRouter.isReady()
    expect(authedRouter.currentRoute.value.path).toBe('/car/carusedetail')
    expect(authedRouter.currentRoute.value.query.wfInstId).toBe('1001')

    const noMenuRouter = createAuthTestRouter([])
    await noMenuRouter.push('/car/carusedetail?wfInstId=1001')
    await noMenuRouter.isReady()
    expect(noMenuRouter.currentRoute.value.path).toBe('/auth/noauth')

    const disabledRouter = createAuthTestRouter([makeMenu(103, '/car/caruse', 0)])
    await disabledRouter.push('/car/carusedetail?wfInstId=1001')
    await disabledRouter.isReady()
    expect(disabledRouter.currentRoute.value.path).toBe('/auth/noauth')
  })
})

/* ----------------------------------------------------- 2. 连续两次导入防死锁 */

describe('W3-07B Carbon #180：CarBasicEnterView 连续导入 clearFiles 回归', () => {
  it('连续两次选择 Excel 均触发 importCarInfoApi（修复 limit=1 满额后二次导入静默死锁）', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicEnterView, options)
    await flushPromises()

    await triggerImportFile(wrapper, '车辆导入1.xlsx')
    expect(carQualApi.importCarInfoApi).toHaveBeenCalledTimes(1)
    expect(ElMessage.success).toHaveBeenCalledWith('导入成功 ！')

    await triggerImportFile(wrapper, '车辆导入2.xlsx')
    expect(carQualApi.importCarInfoApi).toHaveBeenCalledTimes(2)
    expect((carQualApi.importCarInfoApi as ReturnType<typeof vi.fn>).mock.calls[1][0].name).toBe(
      '车辆导入2.xlsx'
    )
    wrapper.unmount()
  })

  it('首次导入失败后 finally 仍清空内部队列，第二次选择文件可继续导入', async () => {
    vi.spyOn(carQualApi, 'importCarInfoApi')
      .mockRejectedValueOnce(new Error('格式错误'))
      .mockResolvedValueOnce(undefined)
    const { options } = mountOptions()
    const wrapper = mount(CarBasicEnterView, options)
    await flushPromises()

    await triggerImportFile(wrapper, '坏文件.xls')
    expect(carQualApi.importCarInfoApi).toHaveBeenCalledTimes(1)

    await triggerImportFile(wrapper, '好文件.xls')
    expect(carQualApi.importCarInfoApi).toHaveBeenCalledTimes(2)
    expect(ElMessage.success).toHaveBeenCalledWith('导入成功 ！')
    wrapper.unmount()
  })
})

/* ----------------------------------------------------- 3. 7 处 pageSize 变更归第 1 页 */

describe('W3-07B Carbon #180：7 处 OaTable 页容量切换 pageNo 归 1', () => {
  it.each([
    ['CarBasicEnterView', CarBasicEnterView, 'pageCarInfoApi'],
    ['CarBasicMaintainView', CarBasicMaintainView, 'pageCarInfoApi'],
    ['CarTypeView', CarTypeView, 'pageCarTypeApi'],
    ['CarFuelRegistView', CarFuelRegistView, 'pageOilExpenseApi'],
    ['CarFuelSearchView', CarFuelSearchView, 'pageOilExpenseApi'],
    ['CarUseConditionView', CarUseConditionView, 'pageCarUseApi']
  ] as const)(
    '%s 切 pageSize 时 pageNum 归 1，同 pageSize 正常翻页',
    async (_name, Comp, apiKey) => {
      const { options } = mountOptions()
      const wrapper = mount(Comp, options)
      await flushPromises()

      const table = wrapper.findComponent({ name: 'OaTable' })
      await table.vm.$emit('pagination-change', { pageNo: 3, pageSize: 10 })
      await flushPromises()
      expect(carQualApi[apiKey]).toHaveBeenLastCalledWith(
        expect.objectContaining({ pageNum: 3, pageSize: 10 })
      )

      await table.vm.$emit('pagination-change', { pageNo: 3, pageSize: 20 })
      await flushPromises()
      expect(carQualApi[apiKey]).toHaveBeenLastCalledWith(
        expect.objectContaining({ pageNum: 1, pageSize: 20 })
      )
      wrapper.unmount()
    }
  )

  it('CarMaintainRecordDialog 切 pageSize 时 pageNo 归 1', async () => {
    const wrapper = mount(CarMaintainRecordDialog, {
      props: { modelValue: true, carId: 66, carNo: '闽A12345' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'OaTable' })
    await table.vm.$emit('pagination-change', { pageNo: 2, pageSize: 5 })
    await flushPromises()
    expect(carQualApi.pageCarMaintainApi).toHaveBeenLastCalledWith({
      carId: 66,
      pageNo: 2,
      pageSize: 5
    })

    await table.vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(carQualApi.pageCarMaintainApi).toHaveBeenLastCalledWith({
      carId: 66,
      pageNo: 1,
      pageSize: 10
    })
    wrapper.unmount()
  })
})

/* ----------------------------------------------------- 4. P1-1 语义色纠偏 & P1-3/P2-2 按钮统一 */

describe('W3-07B P1-1 / P1-3 / P2-2：行内启停语义色与全模块按钮澄空统一', () => {
  it('CarBasicEnterView：停用=warning、启用=success，点击仍触发原接口；顶栏导入/模板默认、添加 primary', async () => {
    vi.spyOn(carQualApi, 'pageCarInfoApi').mockResolvedValue(
      page([
        { carId: 1, carNo: '闽A00001', state: 1 },
        { carId: 2, carNo: '闽A00002', state: 0 }
      ])
    )
    const { options } = mountOptions()
    const wrapper = mount(CarBasicEnterView, options)
    await flushPromises()

    const importBtn = findButtonByText(wrapper, '导入')!
    const tplBtn = findButtonByText(wrapper, '下载模板')!
    const addBtn = findButtonByText(wrapper, '添加')!
    expect(importBtn.classes()).not.toContain('el-button--success')
    expect(tplBtn.classes()).not.toContain('el-button--success')
    expect(addBtn.classes()).toContain('el-button--primary')

    const disableBtn = findButtonByText(wrapper, '停用')!
    const enableBtn = findButtonByText(wrapper, '启用')!
    expect(disableBtn.classes()).toContain('el-button--warning')
    expect(disableBtn.classes()).not.toContain('el-button--success')
    expect(enableBtn.classes()).toContain('el-button--success')
    expect(enableBtn.classes()).not.toContain('el-button--warning')

    await disableBtn.trigger('click')
    await flushPromises()
    expect(carQualApi.disableCarApi).toHaveBeenCalledWith({ carId: 1 })

    await enableBtn.trigger('click')
    await flushPromises()
    expect(carQualApi.enableCarApi).toHaveBeenCalledWith({ carId: 2 })
    wrapper.unmount()
  })

  it('CarBasicMaintainView：导出默认、维修/保养/年检 primary plain 去彩虹态、维护记录 primary', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicMaintainView, options)
    await flushPromises()

    expect(findButtonByText(wrapper, '导出')!.classes()).not.toContain('el-button--success')
    for (const label of ['维修', '保养', '年检']) {
      const classes = findButtonByText(wrapper, label)!.classes()
      expect(classes).toContain('is-plain')
      expect(classes).toContain('el-button--primary')
      expect(classes).not.toContain('el-button--success')
      expect(classes).not.toContain('el-button--warning')
    }
    expect(findButtonByText(wrapper, '维护记录')!.classes()).toContain('el-button--primary')
    wrapper.unmount()
  })

  it('QualInfoView / CarUseDetailView / 其余列表按钮层级统一', async () => {
    const { options: qualOpts } = mountOptions()
    const qualWrapper = mount(QualInfoView, qualOpts)
    await flushPromises()
    expect(findButtonByText(qualWrapper, '添加顶级')!.classes()).toContain('el-button--primary')
    expect(findButtonByText(qualWrapper, '删除')!.classes()).toContain('el-button--danger')
    for (const label of ['添加子级', '编辑', '全部展开', '全部折叠', '刷新']) {
      const classes = findButtonByText(qualWrapper, label)!.classes()
      expect(classes).not.toContain('el-button--primary')
      expect(classes).not.toContain('el-button--success')
    }
    qualWrapper.unmount()

    const { router, options: detailOpts } = mountOptions()
    await router.push('/car/carusedetail?wfInstId=1001')
    await router.isReady()
    const detailWrapper = mount(CarUseDetailView, detailOpts)
    await flushPromises()
    expect(findButtonByText(detailWrapper, '返回使用情况汇总')!.classes()).not.toContain(
      'el-button--primary'
    )
    detailWrapper.unmount()

    for (const [Comp, label, expectPrimary] of [
      [CarTypeView, '添加', true],
      [CarFuelRegistView, '添加', true],
      [CarFuelSearchView, '导出', false],
      [CarUseConditionView, '导出', false]
    ] as const) {
      const { options } = mountOptions()
      const w = mount(Comp, options)
      await flushPromises()
      const classes = findButtonByText(w, label)!.classes()
      expect(classes).not.toContain('el-button--success')
      if (expectPrimary) {
        expect(classes).toContain('el-button--primary')
      } else {
        expect(classes).not.toContain('el-button--primary')
      }
      w.unmount()
    }
  })
})
