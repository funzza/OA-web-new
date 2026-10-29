import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import {
  configurePermissionAccessor,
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

  describe('46 条白名单与免登路由覆盖', () => {
    it('IGNORE_AUTH_PAGES 应当包含全部 46 条配置', () => {
      expect(IGNORE_AUTH_PAGES.length).toBe(46)
    })

    it('白名单路由与其子路径均能通过 isIgnoreAuthRoute 放行', () => {
      expect(isIgnoreAuthRoute('/dashboard')).toBe(true)
      expect(isIgnoreAuthRoute('/flow/holiday/apply')).toBe(true)
      expect(isIgnoreAuthRoute('/info/detail?id=123')).toBe(true)
      expect(isIgnoreAuthRoute('/bid/detail')).toBe(true)

      // 验证 project/detail（配置中未写前导斜杠的情况）
      expect(isIgnoreAuthRoute('/project/detail')).toBe(true)

      // 未在白名单的路径不应误命中
      expect(isIgnoreAuthRoute('/system/sensitive-settings')).toBe(false)
      expect(isIgnoreAuthRoute('/finance/salary/report')).toBe(false)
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
    })

    it('usePermission composable 接口一致性', () => {
      const { hasPermission: checkPerm, isRouteAuthed: checkRoute } = usePermission()
      expect(checkPerm('sys:user:list')).toBe(true)
      expect(checkPerm('sys:unowned')).toBe(false)
      expect(checkRoute('/system/user')).toBe(true)
    })
  })
})
