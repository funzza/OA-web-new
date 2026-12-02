/**
 * 平台导航适配器单测（T-0082）
 * 覆盖：协议白名单、单窗口壳降级、安全回退、路径快照与标题同步
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { defineComponent } from 'vue'
import { createMemoryHistory, createRouter, type RouteRecordRaw, type Router } from 'vue-router'
import {
  createWebNavigationAdapter,
  getCurrentPathname,
  normalizeAllowedExternalUrl,
  navigateBack,
  openExternalUrl,
  replaceExternalUrl,
  setPageTitle,
  resetPlatformAdaptersForTest,
  configurePlatformAdapters
} from '@/core/platform'
import { setupPlatformTestSpies } from '../../../helpers/platformStubs'

const DummyRouteComponent = defineComponent({ name: 'NavTestDummy', render: () => null })

async function createMemoryRouter(initialPath: string = '/'): Promise<Router> {
  const routes: RouteRecordRaw[] = [
    { path: '/', component: DummyRouteComponent },
    { path: '/list', component: DummyRouteComponent },
    { path: '/detail/:id', component: DummyRouteComponent },
    { path: '/:pathMatch(.*)*', component: DummyRouteComponent }
  ]
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(initialPath)
  await router.isReady()
  return router
}

describe('平台导航适配器 (platform/navigation.spec.ts)', () => {
  beforeEach(() => {
    resetPlatformAdaptersForTest()
    document.title = ''
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  describe('normalizeAllowedExternalUrl 协议白名单', () => {
    it('放行 http/https/mailto/tel 与 http 环境下的相对地址', () => {
      expect(normalizeAllowedExternalUrl('https://oa.example.com/a?b=1')).toBe(
        'https://oa.example.com/a?b=1'
      )
      expect(normalizeAllowedExternalUrl('http://10.0.0.8:8080/oa/onlinePreview')).toBe(
        'http://10.0.0.8:8080/oa/onlinePreview'
      )
      expect(normalizeAllowedExternalUrl('mailto:someone@example.com')).toBe(
        'mailto:someone@example.com'
      )
      expect(normalizeAllowedExternalUrl('tel:10086')).toBe('tel:10086')
      expect(normalizeAllowedExternalUrl('oa/preview/index.html')).toBe(
        'http://localhost:3000/oa/preview/index.html'
      )
    })

    it('拒绝 javascript:/data:/file:/vbscript: 与空值', () => {
      expect(normalizeAllowedExternalUrl('javascript:alert(1)')).toBeNull()
      expect(normalizeAllowedExternalUrl('data:text/html;base64,PHNjcmlwdD4=')).toBeNull()
      expect(normalizeAllowedExternalUrl('file:///C:/Windows/System32')).toBeNull()
      expect(normalizeAllowedExternalUrl('vbscript:msgbox')).toBeNull()
      expect(normalizeAllowedExternalUrl('')).toBeNull()
      expect(normalizeAllowedExternalUrl('   ')).toBeNull()
    })
  })

  describe('openExternalUrl 统一出口', () => {
    it('危险协议直接拒绝且不触达适配器', async () => {
      const spies = setupPlatformTestSpies()
      const allowed = await openExternalUrl('javascript:alert(1)')
      expect(allowed).toBe(false)
      expect(spies.navigation.openExternalUrl).not.toHaveBeenCalled()
    })

    it('合法地址经规范化后派发至适配器', async () => {
      const spies = setupPlatformTestSpies()
      const allowed = await openExternalUrl('https://ok.example.com/path')
      expect(allowed).toBe(true)
      expect(spies.navigation.openExternalUrl).toHaveBeenCalledWith('https://ok.example.com/path')
    })

    it('replaceExternalUrl 与 target="_self" 同窗口外跳：Web 走 window.location.assign，原生壳与危险协议安全拦截', async () => {
      // 1. 危险协议在进入适配器前即被拒绝
      const spies = setupPlatformTestSpies()
      expect(await replaceExternalUrl('javascript:alert(1)')).toBe(false)
      expect(await openExternalUrl('file:///C:/Windows/System32', { target: '_self' })).toBe(false)
      expect(spies.navigation.openExternalUrl).not.toHaveBeenCalled()

      // 2. 原生壳运行时严禁当前窗口外跳，直接拦截返回 false
      configurePlatformAdapters({ runtime: { shell: 'tauri' } })
      expect(await replaceExternalUrl('http://127.0.0.1:18096/')).toBe(false)
      expect(spies.navigation.openExternalUrl).not.toHaveBeenCalled()

      // 3. Web 环境下默认适配器调用 window.location.assign（不新开标签页）
      resetPlatformAdaptersForTest()
      const assignMock = vi.fn<(url: string | URL) => void>()
      const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
      const originalLocation = window.location
      const fakeWindow = Object.create(window, {
        location: {
          value: {
            protocol: 'http:',
            origin: 'http://localhost:5174',
            pathname: '/next/',
            assign: assignMock
          },
          configurable: true
        }
      })
      vi.stubGlobal('window', fakeWindow)

      try {
        const ok = await createWebNavigationAdapter().openExternalUrl('http://127.0.0.1:18096/', {
          target: '_self'
        })
        expect(ok).toBe(true)
        expect(assignMock).toHaveBeenCalledTimes(1)
        expect(assignMock).toHaveBeenCalledWith('http://127.0.0.1:18096/')
        expect(openSpy).not.toHaveBeenCalled()
      } finally {
        vi.unstubAllGlobals()
        expect(window.location).toBe(originalLocation)
      }
    })
  })

  describe('openAppRoute 单窗口壳降级', () => {
    it('preferCurrentWindow 时走当前窗口 router.push', async () => {
      const router = await createMemoryRouter()
      const pushSpy = vi.spyOn(router, 'push')
      const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)

      await createWebNavigationAdapter().openAppRoute(
        { path: '/list' },
        { router, preferCurrentWindow: true }
      )

      expect(pushSpy).toHaveBeenCalledWith({ path: '/list' })
      expect(openSpy).not.toHaveBeenCalled()
    })

    it('preferCurrentWindow + replace 选项走 router.replace', async () => {
      const router = await createMemoryRouter()
      const replaceSpy = vi.spyOn(router, 'replace')
      await createWebNavigationAdapter().openAppRoute(
        { path: '/list' },
        { router, preferCurrentWindow: true, replace: true }
      )
      expect(replaceSpy).toHaveBeenCalledWith({ path: '/list' })
    })

    it('原生壳运行时降级为当前窗口跳转（不新开窗口）', async () => {
      const router = await createMemoryRouter()
      const pushSpy = vi.spyOn(router, 'push')
      const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
      configurePlatformAdapters({ runtime: { shell: 'electron' } })

      await createWebNavigationAdapter().openAppRoute({ path: '/list' }, { router })

      expect(pushSpy).toHaveBeenCalledTimes(1)
      expect(openSpy).not.toHaveBeenCalled()
    })

    it('Web 环境默认新开窗口并透传窗口名与 noopener 特性', async () => {
      const router = await createMemoryRouter('/')
      const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
      const resolvedHref = router.resolve({ path: '/detail/9' }).href

      await createWebNavigationAdapter().openAppRoute(
        { path: '/detail/9' },
        { router, windowName: 'oa-preview-window' }
      )

      expect(openSpy).toHaveBeenCalledWith(resolvedHref, 'oa-preview-window', 'noopener,noreferrer')
    })
  })

  describe('navigateBack 安全回退', () => {
    it('应用内历史存在上一跳时执行 router.back()', async () => {
      const router = await createMemoryRouter()
      // vue-router 的 memory history 写入的 state 不含 back 字段（仅 web history 有），
      // 此处直接向历史栈播种带 back 的 state 模拟「应用内已有上一跳」
      router.options.history.push('/detail/9', { back: '/list' })
      const backSpy = vi.spyOn(router, 'back')
      const replaceSpy = vi.spyOn(router, 'replace')

      await navigateBack(router, { path: '/' })

      expect(backSpy).toHaveBeenCalledTimes(1)
      expect(replaceSpy).not.toHaveBeenCalled()
    })

    it('无应用内上一跳时回退至 fallback 路由（replace）', async () => {
      const router = await createMemoryRouter('/list')
      const backSpy = vi.spyOn(router, 'back')
      const replaceSpy = vi.spyOn(router, 'replace')

      await navigateBack(router, { path: '/' })

      expect(backSpy).not.toHaveBeenCalled()
      expect(replaceSpy).toHaveBeenCalledWith({ path: '/' })
    })
  })

  describe('getCurrentPathname 路径快照', () => {
    it('有 router 时优先取当前路由 path', async () => {
      const router = await createMemoryRouter('/list')
      expect(getCurrentPathname(router)).toBe('/list')
    })

    it('无 router 且 http 环境时取浏览器 pathname', () => {
      expect(getCurrentPathname()).toBe('/')
    })

    it('非 http(s) 环境（file: 协议）返回 / 严防物理路径泄露', () => {
      const fileDom = new JSDOM('<html></html>', { url: 'file:///D:/secret/dist/index.html' })
      vi.stubGlobal('window', fileDom.window)
      expect(getCurrentPathname()).toBe('/')
    })
  })

  it('setPageTitle 同步 document.title', () => {
    setPageTitle('宏发 OA 工作台')
    expect(document.title).toBe('宏发 OA 工作台')
  })
})
