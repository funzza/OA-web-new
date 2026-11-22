/**
 * Wave 3 W3-08 分片 B（系统管理子包 A：audit-bid / dict / ent-config / menu / org）专项回归单测：
 * 1. Carbon #207 P0：/system/entmenu 路由级 beforeEnter 双向鉴权（跳过白名单直查 authMenuList）
 * 2. P1-1 / Carbon #207：FileAccessReqRecordView 异步在途卸载防僵尸定时器、慢响应乱序丢弃、切 pageSize 归 1
 * 3. P1-2：FileAccessReqRecordView 操作列改行内 primary/danger link 按钮防双行堆叠
 * 4. P1-3 / Carbon #207：SmsStaffSelectDialog 移除冗余 .page-jump、单分页器与 pageSize 归 1
 * 5. P1-4：DictKeyPanel / DictValPanel / OrgSubGrid / OrgTreePanel / SystemCalendarView / EntEditDialog 澄空统一
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import ElementPlus, { ElMessage } from 'element-plus'
import { setupGuards } from '@/app/guards'
import { useAuthStore } from '@/stores/auth'
import type { MenuNode, UserInfo } from '@/api/sys/types'
import * as auditBidApi from '@/api/system/auditBid'
import * as entConfigApi from '@/api/system/entConfig'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import { systemEntConfigRoutes } from '@/modules/system/ent-config/routes'
import { isGoPageOk } from '@/modules/system/ent-config/composables/entConfigPure'
import FileAccessReqRecordView from '@/modules/system/audit-bid/views/FileAccessReqRecordView.vue'
import SmsStaffSelectDialog from '@/modules/system/ent-config/components/SmsStaffSelectDialog.vue'
import SystemCalendarView from '@/modules/system/ent-config/views/SystemCalendarView.vue'
import EntEditDialog from '@/modules/system/ent-config/components/EntEditDialog.vue'
import DictKeyPanel from '@/modules/system/dict/components/DictKeyPanel.vue'
import DictValPanel from '@/modules/system/dict/components/DictValPanel.vue'
import OrgSubGrid from '@/modules/system/org/components/OrgSubGrid.vue'
import OrgTreePanel from '@/modules/system/org/components/OrgTreePanel.vue'

function makeMenu(menuId: number, menuUrl: string, state = 1): MenuNode {
  return { menuId, menuName: menuUrl, menuUrl, state }
}

function toDummyRoutes(records: RouteRecordRaw[]): RouteRecordRaw[] {
  const DummyPage = { template: '<div class="dummy-page">ok</div>' }
  return records.map((route) => ({
    path: route.path,
    name: route.name,
    meta: route.meta,
    beforeEnter: route.beforeEnter,
    component: DummyPage
  }))
}

function createAuthTestRouter(menus: MenuNode[]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const authStore = useAuthStore()

  const user: UserInfo = { userId: 1, userName: '测试员工', loginCode: 'staff' }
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
        children: toDummyRoutes(systemEntConfigRoutes)
      }
    ]
  })
  setupGuards(router)
  return router
}

function createDeferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

function getDialogEl(title: string): HTMLElement {
  const heading = Array.from(document.querySelectorAll<HTMLElement>('h2')).find((node) =>
    node.textContent?.includes(title)
  )
  const dialog = heading?.closest('.el-dialog, .el-overlay') as HTMLElement | null
  if (!dialog) throw new Error(`未找到标题包含「${title}」的弹窗`)
  return dialog
}

afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

/* ------------------------------------------- 1. Carbon #207 P0 /system/entmenu 双向路由鉴权 */

describe('W3-08 Carbon #207 P0：/system/entmenu 路由级双向鉴权', () => {
  it.each([
    ['持父级菜单 /system/open', [makeMenu(1, '/system/open')]],
    ['持自身菜单 /system/entmenu', [makeMenu(2, '/system/entmenu')]],
    ['大小写混合父菜单 /SYSTEM/OPEN', [makeMenu(3, '/SYSTEM/OPEN')]]
  ])('%s 时放行访问 /system/entmenu 并保留 query', async (_label, menus) => {
    const router = createAuthTestRouter(menus)
    await router.push('/system/entmenu?entId=1&entUserId=99')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/system/entmenu')
    expect(router.currentRoute.value.query).toEqual({ entId: '1', entUserId: '99' })
  })

  it.each([
    ['无任何菜单权限（普通员工）', []],
    ['仅持无关菜单 /system/user', [makeMenu(10, '/system/user')]],
    ['持已停用父菜单 /system/open(state=0)', [makeMenu(11, '/system/open', 0)]],
    ['持已停用自身菜单 /system/entmenu(state=0)', [makeMenu(12, '/system/entmenu', 0)]]
  ])(
    '%s 时拦截 /system/entmenu 跳转 /auth/noauth（防跨企业读管理员菜单树）',
    async (_label, menus) => {
      const router = createAuthTestRouter(menus)
      await router.push('/system/entmenu?entId=1&entUserId=1')
      await router.isReady()
      expect(router.currentRoute.value.path).toBe('/auth/noauth')
    }
  )
})

/* --------------------------- 2. P1-1 / P1-2 FileAccessReqRecordView 竞态防泄漏与操作列单行 link */

describe('W3-08 P1-1 / P1-2：FileAccessReqRecordView 定时器竞态、慢响应覆盖与行内按钮', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('首屏请求在途时卸载，响应迟到返回绝不启动僵尸 setInterval', async () => {
    vi.useFakeTimers()
    const deferred = createDeferred<ReturnType<typeof page<auditBidApi.FileAccessReqRecordItem>>>()
    vi.spyOn(auditBidApi, 'listFileAccessReqRecordApi').mockReturnValue(deferred.promise)

    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenCalledTimes(1)

    // 首屏请求尚未返回即离开页面卸载组件
    wrapper.unmount()

    // 迟到响应回来
    deferred.resolve(page([]))
    await vi.advanceTimersByTimeAsync(15000)

    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenCalledTimes(1)
  })

  it('查询请求在途时卸载，响应返回后同样不启动僵尸 setInterval', async () => {
    vi.useFakeTimers()
    const secondDeferred =
      createDeferred<ReturnType<typeof page<auditBidApi.FileAccessReqRecordItem>>>()
    vi.spyOn(auditBidApi, 'listFileAccessReqRecordApi')
      .mockResolvedValueOnce(page([]))
      .mockReturnValueOnce(secondDeferred.promise)

    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await vi.advanceTimersByTimeAsync(0)
    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenCalledTimes(1)

    // 触发查询后请求在途时立即卸载
    await wrapper.find('.search-actions button.el-button--primary').trigger('click')
    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()

    secondDeferred.resolve(page([]))
    await vi.advanceTimersByTimeAsync(15000)
    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenCalledTimes(2)
  })

  it('慢响应乱序返回被 requestSeq 丢弃，不覆盖新查询结果', async () => {
    const slowFirst = createDeferred<ReturnType<typeof page<auditBidApi.FileAccessReqRecordItem>>>()
    const fastSecond =
      createDeferred<ReturnType<typeof page<auditBidApi.FileAccessReqRecordItem>>>()
    vi.spyOn(auditBidApi, 'listFileAccessReqRecordApi')
      .mockReturnValueOnce(slowFirst.promise)
      .mockReturnValueOnce(fastSecond.promise)

    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await wrapper.find('.search-actions button.el-button--primary').trigger('click')

    // 第二次查询先返回
    fastSecond.resolve(
      page([
        {
          requestId: 2,
          requesterName: '最新请求人',
          fileName: 'new.pdf',
          accessType: 0,
          authorized: 0
        }
      ])
    )
    await flushPromises()
    expect(wrapper.text()).toContain('最新请求人')

    // 第一次慢响应随后到达，应被丢弃
    slowFirst.resolve(
      page([
        {
          requestId: 1,
          requesterName: '过期旧请求人',
          fileName: 'old.pdf',
          accessType: 0,
          authorized: 0
        }
      ])
    )
    await flushPromises()
    expect(wrapper.text()).toContain('最新请求人')
    expect(wrapper.text()).not.toContain('过期旧请求人')
    wrapper.unmount()
  })

  it('切 pageSize 归第 1 页且处理列为行内 primary/danger link 按钮', async () => {
    vi.spyOn(auditBidApi, 'listFileAccessReqRecordApi').mockResolvedValue(
      page([
        {
          requestId: 501,
          requesterName: '张三',
          fileName: '测试.pdf',
          accessType: 0,
          authorized: 0
        }
      ])
    )
    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const rowButtons = wrapper.findAll('tbody tr')[0].findAll('button')
    expect(rowButtons.map((b) => b.text())).toEqual(['同意', '拒绝'])
    expect(rowButtons[0].classes()).toContain('is-link')
    expect(rowButtons[0].classes()).toContain('el-button--primary')
    expect(rowButtons[0].classes()).not.toContain('el-button--success')
    expect(rowButtons[1].classes()).toContain('is-link')
    expect(rowButtons[1].classes()).toContain('el-button--danger')

    const table = wrapper.findComponent({ name: 'OaTable' })
    await table.vm.$emit('pagination-change', { pageNo: 3, pageSize: 20 })
    await flushPromises()
    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 }),
      undefined
    )
    wrapper.unmount()
  })
})

/* ------------------------------ 3. P1-3 / Carbon #207 SmsStaffSelectDialog 分页护栏 */

describe('W3-08 P1-3 / Carbon #207：SmsStaffSelectDialog 单标准分页与 pageSize 归 1', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [
        { staffId: 1, staffName: '张三', orgName: '综合部', mobile: '13800000000', userId: 7 }
      ],
      total: 25,
      pageNo: 1,
      pageSize: 5,
      pages: 5
    })
  })

  it('删除冗余 .page-jump、仅渲染 OaTable 内置单一分页器，切 pageSize 归第 1 页且保留 isGoPageOk', async () => {
    expect(isGoPageOk(2, 5)).toBe(true)
    const wrapper = mount(SmsStaffSelectDialog, {
      props: { modelValue: false },
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const dialog = getDialogEl('选择员工')
    expect(dialog.querySelector('.page-jump')).toBeNull()
    expect(dialog.querySelector('input[placeholder="页码"]')).toBeNull()
    expect(dialog.querySelectorAll('.el-pagination').length).toBe(1)

    const table = wrapper.findComponent({ name: 'OaTable' })
    await table.vm.$emit('pagination-change', { pageNo: 2, pageSize: 5 })
    await flushPromises()
    expect(staffApi.pageStaffApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2, pageSize: 5 })
    )

    await table.vm.$emit('pagination-change', { pageNo: 2, pageSize: 20 })
    await flushPromises()
    expect(staffApi.pageStaffApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )
    wrapper.unmount()
  })
})

/* ------------------------------------------- 4. P1-4 按钮澄空统一与合法语义绿保留 */

describe('W3-08 P1-4：子包 A 按钮澄空统一与语义标签保留', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(entConfigApi, 'getThisYearFestivalApi').mockResolvedValue([])
    vi.spyOn(entConfigApi, 'getThisYearWeekendWorkDayApi').mockResolvedValue([])
    vi.spyOn(entConfigApi, 'getWorkScheduleTimesApi').mockResolvedValue({ season: 'summer' })
    vi.spyOn(entConfigApi, 'getEntAreaDictApi').mockResolvedValue([])
    vi.spyOn(entConfigApi, 'listProvinceApi').mockResolvedValue([])
    vi.spyOn(orgApi, 'pageOrgApi').mockResolvedValue(
      page([{ orgId: 2, fullName: '综合部', shortName: '综合', orgType: 3, state: 1, sort: 1 }])
    )
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  })

  it('DictKeyPanel / DictValPanel / OrgSubGrid / OrgTreePanel 刷新改默认次按钮且保留状态绿标签', async () => {
    const keyW = mount(DictKeyPanel, { global: { plugins: [ElementPlus] } })
    const keyRefresh = keyW.findAll('button').find((b) => b.text().trim() === '刷新')!
    expect(keyRefresh.classes()).not.toContain('el-button--success')
    expect(keyRefresh.classes()).not.toContain('el-button--primary')
    keyW.unmount()

    const valW = mount(DictValPanel, {
      props: {
        selectedKeyId: 1,
        list: [{ valueId: 1, keyValue: '1', valueName: '有效项', state: 1, sort: 1 }]
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const valRefresh = valW.findAll('button').find((b) => b.text().trim() === '刷新')!
    expect(valRefresh.classes()).not.toContain('el-button--success')
    expect(valW.find('.el-tag--success').exists()).toBe(true)
    valW.unmount()

    const orgSubW = mount(OrgSubGrid, {
      props: { selectedOrg: { orgId: 1, orgType: 1 }, subType: 3, entMatch: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const subRefresh = orgSubW.findAll('button').find((b) => b.text().trim() === '刷新')!
    expect(subRefresh.classes()).not.toContain('el-button--success')
    expect(orgSubW.find('.el-tag--success').exists()).toBe(true)
    orgSubW.unmount()

    const orgTreeW = mount(OrgTreePanel, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const treeRefresh = orgTreeW.findAll('button').find((b) => b.text().trim() === '刷新')!
    expect(treeRefresh.classes()).not.toContain('el-button--success')
    orgTreeW.unmount()
  })

  it('SystemCalendarView 保存改 primary、工作时间设置降默认；EntEditDialog 上传 LOGO 改 primary plain', async () => {
    const calW = mount(SystemCalendarView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const workBtn = calW.findAll('button').find((b) => b.text().trim() === '工作时间设置')!
    const saveBtn = calW.findAll('button').find((b) => b.text().trim() === '保存设置')!
    expect(workBtn.classes()).not.toContain('el-button--primary')
    expect(saveBtn.classes()).toContain('el-button--primary')
    expect(saveBtn.classes()).not.toContain('el-button--success')
    calW.unmount()

    const editW = mount(EntEditDialog, {
      props: { modelValue: true, entRow: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const dialog = getDialogEl('企业编辑')
    const uploadBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('上传LOGO图')
    )!
    expect(uploadBtn.classList.contains('el-button--primary')).toBe(true)
    expect(uploadBtn.classList.contains('is-plain')).toBe(true)
    expect(uploadBtn.classList.contains('el-button--success')).toBe(false)
    editW.unmount()
  })
})
