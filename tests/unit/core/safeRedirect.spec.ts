import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { sanitizeInternalRoutePath, sanitizeRedirect } from '@/core/utils/safeRedirect'
import { setupAppHttpHooks } from '@/core/setup'
import { getHttpHooks } from '@/core/http'
import { configureRemoteLogoutHandler } from '@/stores/auth'
import TopbarMessagePopover from '@/layouts/components/TopbarMessagePopover.vue'
import RelaProcDialog from '@/flow/components/RelaProcDialog.vue'
import * as msgApi from '@/api/msg'
import * as flowTaskApi from '@/api/flow/task'
import * as flowInstApi from '@/api/flow/inst'

describe('safeRedirect 与内部路径净化防开放重定向单测 (SEC-020, SEC-021)', () => {
  describe('sanitizeInternalRoutePath 纯函数边界', () => {
    it('合法单斜杠站内路径（含 query 与 hash）原样保留', () => {
      expect(sanitizeInternalRoutePath('/flow/holiday')).toBe('/flow/holiday')
      expect(sanitizeInternalRoutePath(' /info/detail?id=10#top ')).toBe('/info/detail?id=10#top')
      expect(sanitizeInternalRoutePath(['/bid/manage', '/other'])).toBe('/bid/manage')
    })

    it.each([
      '//evil.example/phish',
      '///evil.example',
      '/\\evil.example',
      '/flow\\evil',
      'https://evil.example/phish',
      'http://evil.example',
      'javascript:alert(1)',
      'data:text/html,1',
      '/flow/holiday\nX-Inject:1',
      '/flow/holiday\r\nfoo',
      '/flow/holiday\u0000',
      '/flow/holiday\u007f',
      '',
      '   ',
      null,
      undefined
    ])('阻断非法或恶意路径：%s', (input) => {
      expect(sanitizeInternalRoutePath(input)).toBe('')
      expect(sanitizeInternalRoutePath(input, '/fallback')).toBe('/fallback')
    })
  })

  describe('sanitizeRedirect 登录回跳净化', () => {
    it('阻断大小写混合的 /auth 及 /auth/* 认证路径回跳死循环', () => {
      expect(sanitizeRedirect('/auth')).toBe('/index/mfindex')
      expect(sanitizeRedirect('/AUTH')).toBe('/index/mfindex')
      expect(sanitizeRedirect('/auth/login')).toBe('/index/mfindex')
      expect(sanitizeRedirect('/AUTH/Login?redirect=/dashboard')).toBe('/index/mfindex')
      expect(sanitizeRedirect('/Auth/NoAuth')).toBe('/index/mfindex')
    })

    it('允许非认证的同前缀合法业务路径（如 /authorize/list）', () => {
      expect(sanitizeRedirect('/authorize/list?page=2')).toBe('/authorize/list?page=2')
    })

    it('处理数组 query 与开放重定向载荷不抛异常且安全回落默认首页', () => {
      expect(sanitizeRedirect(['//evil.example', '/dashboard'])).toBe('/index/mfindex')
      expect(sanitizeRedirect(['/personal/index', '/other'])).toBe('/personal/index')
      expect(sanitizeRedirect('/\\evil.example/login')).toBe('/index/mfindex')
    })
  })

  describe('setupAppHttpHooks 401 回调分段边界与大小写兼容（SEC-021）', () => {
    beforeEach(() => {
      setActivePinia(createPinia())
      configureRemoteLogoutHandler(null)
    })

    it('当前路由为 /AUTH/login 时不叠套 ?redirect=；为 /authorize/list 时正常保留 redirect', async () => {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [
          { path: '/auth/login', component: { template: '<div>login</div>' } },
          { path: '/AUTH/login', component: { template: '<div>loginUpper</div>' } },
          { path: '/authorize/list', component: { template: '<div>authorize</div>' } }
        ]
      })
      setupAppHttpHooks(router)
      const pushSpy = vi.spyOn(router, 'push')

      await router.push('/AUTH/login')
      pushSpy.mockClear()
      getHttpHooks().onUnauthorized?.()
      expect(pushSpy).toHaveBeenCalledWith('/auth/login')

      await router.push('/authorize/list?page=1')
      pushSpy.mockClear()
      getHttpHooks().onUnauthorized?.()
      expect(pushSpy).toHaveBeenCalledWith(
        `/auth/login?redirect=${encodeURIComponent('/authorize/list?page=1')}`
      )
    })
  })

  describe('组件调用点阻断恶意 baseUrl（TopbarMessagePopover / RelaProcDialog）', () => {
    it('TopbarMessagePopover 收到恶意 baseUrl 时降级跳转站内消息详情而不执行外跳', async () => {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [
          { path: '/', component: { template: '<div>home</div>' } },
          { path: '/info/detail', component: { template: '<div>detail</div>' } }
        ]
      })
      await router.push('/')
      const pushSpy = vi.spyOn(router, 'push')

      vi.spyOn(msgApi, 'listUnreadMsgApi').mockResolvedValue([
        { msgId: 88, msgType: 2, wfInstId: 99, msgTitle: '异常待办' }
      ])
      vi.spyOn(flowTaskApi, 'getProcByWfInstIdApi').mockResolvedValue({
        baseUrl: '//evil.example/steal',
        wfInstId: 99,
        procInstId: 100
      })

      const wrapper = mount(TopbarMessagePopover, {
        global: {
          plugins: [ElementPlus, router],
          stubs: {
            ElPopover: { template: '<div><slot name="reference" /><slot /></div>' }
          }
        }
      })
      await flushPromises()
      await wrapper.find('.message-item').trigger('click')
      await flushPromises()

      expect(pushSpy).not.toHaveBeenCalledWith(expect.stringContaining('evil.example'))
      expect(pushSpy).toHaveBeenCalledWith('/info/detail?msgId=88')
      wrapper.unmount()
    })

    it('RelaProcDialog 收到恶意 baseUrl 时短路阻断，不触发 router.push', async () => {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/', component: { template: '<div>home</div>' } }]
      })
      await router.push('/')
      const pushSpy = vi.spyOn(router, 'push')

      vi.spyOn(flowInstApi, 'listBidProcApi').mockResolvedValue([])
      const wrapper = mount(RelaProcDialog, {
        props: { modelValue: true, bidId: 1 },
        global: { plugins: [ElementPlus, router] }
      })
      await flushPromises()

      wrapper.findComponent({ name: 'ElTable' }).vm.$emit('row-click', {
        wfInstId: 1,
        baseUrl: '/\\evil.example/hijack'
      })
      await flushPromises()

      expect(pushSpy).not.toHaveBeenCalled()
      wrapper.unmount()
    })
  })
})
