import { describe, it, expect, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  configurePermissionAccessor,
  createParentMenuAuthGuard,
  flattenEnabledMenus,
  hasPermission,
  isIgnoreAuthRoute,
  isIgnoreLoginRoute,
  isPathSegmentMatched,
  isRouteAuthed,
  normalizeRoutePath,
  permissionDirective,
  usePermission,
  IGNORE_AUTH_PAGES
} from '@/core/permission'
import { useAuthStore } from '@/stores/auth'

describe('权限与白名单分段无泄漏匹配验证 (permission.spec.ts)', () => {
  beforeEach(() => {
    configurePermissionAccessor({
      getPermissions: () => ['sys:user:list', 'sys:user:add', 'FLOW:APPLY:SUBMIT'],
      getMenuList: () => [
        { menuUrl: '/system/user', state: 1 },
        { menuUrl: '/system/role', state: 0 }, // 停用菜单
        { menuUrl: '/flow/myTodoList', state: 1 }
      ]
    })
  })

  describe('normalizeRoutePath 规范化路径', () => {
    it('去除 hash、query、首尾斜杠并转全小写', () => {
      expect(normalizeRoutePath('#/system/User?page=1&size=10')).toBe('/system/user')
      expect(normalizeRoutePath('/flow/Holiday/Apply/')).toBe('/flow/holiday/apply')
      expect(normalizeRoutePath('project/detail')).toBe('/project/detail')
      expect(normalizeRoutePath(null)).toBe('/')
      expect(normalizeRoutePath('')).toBe('/')
    })
  })

  describe('isPathSegmentMatched 分段前缀匹配（消除 D15 子串泄漏）', () => {
    it('全等路径应精确匹配', () => {
      expect(isPathSegmentMatched('/flow/holiday', '/flow/holiday')).toBe(true)
      expect(isPathSegmentMatched('/FLOW/HOLIDAY', '/flow/holiday')).toBe(true)
    })

    it('合法子路径（以斜杠分段分隔）应命中', () => {
      expect(isPathSegmentMatched('/flow/holiday/1001', '/flow/holiday')).toBe(true)
      expect(isPathSegmentMatched('/flow/holiday/detail/edit', '/flow/holiday')).toBe(true)
    })

    it('消除旧代码 includes 子串误判漏洞：同前缀但非斜杠分段的路径严禁命中', () => {
      // 旧 includes: '/flow/holidayXxx'.includes('/flow/holiday') 为 true（严重漏洞）
      // 新分段匹配必须为 false
      expect(isPathSegmentMatched('/flow/holidayXxx', '/flow/holiday')).toBe(false)
      expect(isPathSegmentMatched('/flow/holiday_batch', '/flow/holiday')).toBe(false)
      expect(isPathSegmentMatched('/dashboard-v2', '/dashboard')).toBe(false)
    })
  })

  describe('40 条安全收口白名单与免登路由覆盖（SEC-023~028）', () => {
    it('IGNORE_AUTH_PAGES 已移出 6 条敏感管理/编辑/下钻路由，保留 40 条合理配置', () => {
      expect(IGNORE_AUTH_PAGES.length).toBe(40)
      for (const removed of [
        '/info/update',
        '/bid/edit',
        '/bid/detail',
        '/car/carusedetail',
        '/project/detail',
        '/filedown/index'
      ]) {
        expect(isIgnoreAuthRoute(removed)).toBe(false)
      }
    })

    it('isIgnoreAuthRoute 默认采用精确路径匹配（SEC-028），子路径不再自动继承白名单', () => {
      expect(isIgnoreAuthRoute('/dashboard')).toBe(true)
      expect(isIgnoreAuthRoute('/info/detail?id=123')).toBe(true)
      expect(isIgnoreAuthRoute('/info/index')).toBe(true)
      expect(isIgnoreAuthRoute('/FLOW/HOLIDAY')).toBe(true)

      // SEC-028：未知子路径严禁继承白名单免鉴权
      expect(isIgnoreAuthRoute('/flow/holiday/apply')).toBe(false)
      expect(isIgnoreAuthRoute('/info/detail/audit')).toBe(false)
      expect(isIgnoreAuthRoute('/dashboard/admin')).toBe(false)

      // 未在白名单的路径不应误命中
      expect(isIgnoreAuthRoute('/system/sensitive-settings')).toBe(false)
      expect(isIgnoreAuthRoute('/finance/salary/report')).toBe(false)
    })

    it('createParentMenuAuthGuard 直查 isMenuRouteAuthed，无视白名单并支持静态/动态父菜单', async () => {
      setActivePinia(createPinia())
      const authStore = useAuthStore()
      authStore.token = 'mock-token'
      authStore.isLogend = true
      authStore.authMenuList = [
        { menuId: 1, menuName: '投标管理', menuUrl: '/bid/manage', state: 1 }
      ]

      const router = createRouter({
        history: createMemoryHistory(),
        routes: [
          { path: '/auth/noauth', component: { template: '<div>noauth</div>' } },
          {
            path: '/bid/edit',
            component: { template: '<div>edit</div>' },
            beforeEnter: createParentMenuAuthGuard(['/bid/manage'])
          },
          {
            path: '/whitelist-bypass-test',
            component: { template: '<div>test</div>' },
            // 即便误传了白名单路径 /dashboard，也必须查 authMenuList 而非走白名单放行
            beforeEnter: createParentMenuAuthGuard(['/dashboard'])
          }
        ]
      })

      await router.push('/bid/edit')
      expect(router.currentRoute.value.path).toBe('/bid/edit')

      await router.push('/whitelist-bypass-test')
      expect(router.currentRoute.value.path).toBe('/auth/noauth')
    })

    it('免登录白名单大小写兼容放行', () => {
      expect(isIgnoreLoginRoute('/auth/login')).toBe(true)
      expect(isIgnoreLoginRoute('/Auth/Login')).toBe(true)
      expect(isIgnoreLoginRoute('/notLoginOnlineFilePreview/Index')).toBe(true)
      expect(isIgnoreLoginRoute('/system/user')).toBe(false)
    })
  })

  describe('菜单与综合鉴权', () => {
    it('flattenEnabledMenus 应当递归筛选仅保留 state === 1 的菜单项', () => {
      const tree = [
        {
          menuUrl: '/m1',
          state: 1,
          subMenus: [
            { menuUrl: '/m1-1', state: 1 },
            { menuUrl: '/m1-2', state: 0 } // 停用项
          ]
        },
        {
          menuUrl: '/m2',
          state: 0,
          subMenus: [{ menuUrl: '/m2-1', state: 1 }]
        }
      ]

      const flattened = flattenEnabledMenus(tree)
      const urls = flattened.map((m) => m.menuUrl)
      expect(urls).toContain('/m1')
      expect(urls).toContain('/m1-1')
      expect(urls).not.toContain('/m1-2')
      expect(urls).not.toContain('/m2')
      expect(urls).not.toContain('/m2-1')
    })

    it('isRouteAuthed 综合判定已启用菜单放行，停用菜单拒绝', () => {
      const menus = [
        { menuUrl: '/system/user', state: 1 },
        { menuUrl: '/system/role', state: 0 }
      ]
      expect(isRouteAuthed('/system/user', menus)).toBe(true)
      expect(isRouteAuthed('/system/role', menus)).toBe(false)
      expect(isRouteAuthed('/unknown/module', menus)).toBe(false)

      // 白名单优先放行
      expect(isRouteAuthed('/flow/holiday', menus)).toBe(true)
    })
  })

  describe('按钮权限与 v-permission 指令', () => {
    it('hasPermission 大小写不敏感全等匹配', () => {
      const permissions = ['sys:user:add', 'SYS:ROLE:EDIT', 'flow:approve']

      expect(hasPermission('sys:user:add', permissions)).toBe(true)
      expect(hasPermission('SYS:USER:ADD', permissions)).toBe(true)
      expect(hasPermission('sys:role:edit', permissions)).toBe(true)

      // 满足列表其一即通过
      expect(hasPermission(['sys:user:delete', 'sys:user:add'], permissions)).toBe(true)
      expect(hasPermission('sys:user:delete', permissions)).toBe(false)
    })

    it('v-permission 指令：有权限保留，无权限从 DOM 中移除', () => {
      const TestComponent = {
        template: `
          <div class="test-container">
            <button id="btn-add" v-permission="'sys:user:add'">新增用户</button>
            <button id="btn-delete" v-permission="'sys:user:delete'">删除用户</button>
          </div>
        `
      }

      const wrapper = mount(TestComponent, {
        global: {
          directives: {
            permission: permissionDirective
          }
        }
      })

      // 持有 sys:user:add 权限，节点保留
      expect(wrapper.find('#btn-add').exists()).toBe(true)
      // 未持有 sys:user:delete 权限，节点被移出 DOM
      expect(wrapper.find('#btn-delete').exists()).toBe(false)
      wrapper.unmount()
    })

    it('v-permission 指令（SEC-029）：updated 钩子在权限动态变化时支持移除与恢复', async () => {
      let currentPerms = ['sys:user:add']
      configurePermissionAccessor({
        getPermissions: () => currentPerms,
        getMenuList: () => []
      })

      const permCode = ref('sys:user:delete')
      const TestComponent = {
        setup() {
          return { permCode }
        },
        template: `<div><button id="btn-dynamic" v-permission="permCode">动态按钮</button></div>`
      }

      const wrapper = mount(TestComponent, {
        global: { directives: { permission: permissionDirective } }
      })
      expect(wrapper.find('#btn-dynamic').exists()).toBe(false)

      // 切岗后授予删除权限并触发更新：节点恢复渲染
      currentPerms = ['sys:user:add', 'sys:user:delete']
      permCode.value = 'sys:user:add'
      await wrapper.vm.$nextTick()
      expect(wrapper.find('#btn-dynamic').exists()).toBe(true)

      // 切回无权岗位并触发更新：节点再次移除
      currentPerms = []
      permCode.value = 'sys:user:delete'
      await wrapper.vm.$nextTick()
      expect(wrapper.find('#btn-dynamic').exists()).toBe(false)
      wrapper.unmount()
    })

    it('v-permission 指令（SEC-029）：静态绑定不触发父组件重渲染时，响应式权限集撤权立即移除、赋权自动恢复且卸载零泄漏', () => {
      const reactivePerms = ref<string[]>(['sys:user:add'])
      let getterCalls = 0
      configurePermissionAccessor({
        getPermissions: () => {
          getterCalls += 1
          return reactivePerms.value
        },
        getMenuList: () => []
      })

      const StaticBindingComponent = {
        template: `<div><button id="btn-static-add" v-permission="'sys:user:add'">新增用户</button></div>`
      }

      const wrapper = mount(StaticBindingComponent, {
        global: { directives: { permission: permissionDirective } }
      })

      // 初始持权：渲染在 DOM 中
      expect(wrapper.find('#btn-static-add').exists()).toBe(true)

      // 切岗撤权（静态绑定值不变、父组件零重渲染）：按钮立即从 DOM 移除
      reactivePerms.value = ['sys:user:list']
      expect(wrapper.find('#btn-static-add').exists()).toBe(false)

      // 重新赋权：按钮原位恢复至 DOM
      reactivePerms.value = ['sys:user:list', 'sys:user:add']
      expect(wrapper.find('#btn-static-add').exists()).toBe(true)

      // 卸载后清理 watchEffect 句柄：后续权限变动不再触发 getter，零泄漏
      wrapper.unmount()
      const callsAfterUnmount = getterCalls
      reactivePerms.value = []
      reactivePerms.value = ['sys:user:add']
      expect(getterCalls).toBe(callsAfterUnmount)
    })

    it('usePermission composable 接口一致性', () => {
      const { hasPermission: checkPerm, isRouteAuthed: checkRoute } = usePermission()
      expect(checkPerm('sys:user:list')).toBe(true)
      expect(checkPerm('sys:unowned')).toBe(false)
      expect(checkRoute('/system/user')).toBe(true)
    })
  })
})
