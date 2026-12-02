import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { ElMessage } from 'element-plus'
import { createMemoryHistory, createRouter, type RouteLocationNormalized } from 'vue-router'
import {
  createRouterScrollHandlers,
  resetScrollContainers,
  resetViewportScroll,
  resolveRouterHistory,
  router as appRouter
} from '@/app/router'
import { configurePlatformAdapters, resetPlatformAdaptersForTest } from '@/core/platform'
import TopbarRouteProgress from '@/layouts/components/TopbarRouteProgress.vue'
import {
  attachRouterProgressHooks,
  createRouteProgressController,
  isRouteChunkLoadError,
  ROUTE_PROGRESS_DELAY_MS,
  ROUTE_PROGRESS_HIDE_MS,
  routeProgress
} from '@/layouts/composables/useRouteProgress'

function createMockRoute(
  path: string,
  options: { hash?: string; query?: Record<string, string> } = {}
): RouteLocationNormalized {
  const hash = options.hash ?? ''
  const query = options.query ?? {}
  const search = new URLSearchParams(query).toString()
  const fullPath = `${path}${search ? `?${search}` : ''}${hash}`
  return {
    path,
    fullPath,
    hash,
    query,
    params: {},
    name: undefined,
    meta: {},
    matched: [],
    redirectedFrom: undefined
  }
}

describe('路由滚动归顶与容器复位 (router.spec.ts · W3-02 P1-1)', () => {
  let scrollToSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    scrollToSpy = vi.fn()
    Object.defineProperty(window, 'scrollTo', {
      value: scrollToSpy,
      writable: true,
      configurable: true
    })
    document.documentElement.scrollTop = 0
    document.documentElement.scrollLeft = 0
    document.body.scrollTop = 0
    document.body.scrollLeft = 0
    document.body.innerHTML = ''
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('1. 全局 appRouter 实例已正确挂载 scrollBehavior', () => {
    expect(typeof appRouter.options.scrollBehavior).toBe('function')
  })

  it('2. scrollBehavior：优先保留 savedPosition，同路径按 hash 定位，同路径仅 query 变更不重置，跨路径返回归顶坐标', () => {
    const { scrollBehavior } = createRouterScrollHandlers()
    const fromRoute = createMockRoute('/flow/useCarApply')
    const toOtherRoute = createMockRoute('/flow/useCachetApply')
    const toSamePathHash = createMockRoute('/flow/useCarApply', { hash: '#sec-detail' })
    const toSamePathQuery = createMockRoute('/flow/useCarApply', { query: { wfInstId: '101' } })

    // 优先保留浏览器前进/后退的 savedPosition
    const saved = { left: 12, top: 340 }
    expect(scrollBehavior(toOtherRoute, fromRoute, saved)).toEqual(saved)

    // 同路径仅 hash 变化按 hash 定位
    expect(scrollBehavior(toSamePathHash, fromRoute, null)).toEqual({ el: '#sec-detail' })

    // 同路径仅 query 变化保持当前滚动位置
    expect(scrollBehavior(toSamePathQuery, fromRoute, null)).toBeUndefined()

    // 跨路径切页返回 { top: 0, left: 0 }
    expect(scrollBehavior(toOtherRoute, fromRoute, null)).toEqual({ top: 0, left: 0 })
  })

  it('3. resetScrollContainers 与 resetViewportScroll：同步复位 documentElement / body / .content-area / .app-main 及 window.scrollTo', () => {
    const contentArea = document.createElement('div')
    contentArea.className = 'content-area'
    contentArea.scrollTop = 320
    contentArea.scrollLeft = 18

    const appMain = document.createElement('div')
    appMain.className = 'app-main'
    appMain.scrollTop = 260
    appMain.scrollLeft = 10

    document.body.append(contentArea, appMain)
    document.documentElement.scrollTop = 410
    document.body.scrollTop = 190

    resetScrollContainers(document)
    expect(contentArea.scrollTop).toBe(0)
    expect(contentArea.scrollLeft).toBe(0)
    expect(appMain.scrollTop).toBe(0)
    expect(appMain.scrollLeft).toBe(0)

    contentArea.scrollTop = 380
    resetViewportScroll(document)

    expect(document.documentElement.scrollTop).toBe(0)
    expect(document.body.scrollTop).toBe(0)
    expect(contentArea.scrollTop).toBe(0)
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0 })
  })

  it('4. resetViewportScroll 在 window.scrollTo(options) 抛错时平滑降级为 window.scrollTo(0, 0)', () => {
    scrollToSpy.mockImplementationOnce(() => {
      throw new TypeError('ScrollToOptions not supported')
    })

    expect(() => resetViewportScroll(document)).not.toThrow()
    expect(scrollToSpy).toHaveBeenNthCalledWith(1, { top: 0, left: 0 })
    expect(scrollToSpy).toHaveBeenNthCalledWith(2, 0, 0)
  })

  it('5. 真实路由跨路径切换后，nextTick 兜底复位视口与内层滚动容器；同路径改 query 不误重置', async () => {
    const handlers = createRouterScrollHandlers()
    const testRouter = createRouter({
      history: createMemoryHistory(),
      scrollBehavior: handlers.scrollBehavior,
      routes: [
        { path: '/flow/useCarApply', component: { template: '<div>car</div>' } },
        { path: '/flow/useCachetApply', component: { template: '<div>cachet</div>' } }
      ]
    })
    testRouter.afterEach(handlers.onAfterEach)

    const contentArea = document.createElement('div')
    contentArea.className = 'content-area'
    document.body.appendChild(contentArea)

    await testRouter.push('/flow/useCarApply')
    await nextTick()
    scrollToSpy.mockClear()

    // 模拟用户在当前页滚动后仅切换 query
    document.documentElement.scrollTop = 280
    contentArea.scrollTop = 280
    await testRouter.push('/flow/useCarApply?wfInstId=99')
    await nextTick()
    expect(document.documentElement.scrollTop).toBe(280)
    expect(contentArea.scrollTop).toBe(280)
    expect(scrollToSpy).not.toHaveBeenCalled()

    // 跨路径切至另一流程页面：视口与内层滚动容器全部归顶
    await testRouter.push('/flow/useCachetApply')
    await nextTick()
    expect(document.documentElement.scrollTop).toBe(0)
    expect(contentArea.scrollTop).toBe(0)
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0 })
  })

  it('6. 浏览器回退命中 savedPosition 或导航失败时，afterEach 兜底不会覆盖原滚动位置', async () => {
    const handlers = createRouterScrollHandlers()
    const contentArea = document.createElement('div')
    contentArea.className = 'content-area'
    contentArea.scrollTop = 360
    document.body.appendChild(contentArea)
    document.documentElement.scrollTop = 360

    const fromRoute = createMockRoute('/flow/useCachetApply')
    const toRoute = createMockRoute('/flow/useCarApply')

    // 模拟 Vue Router popstate 时序：scrollBehavior 先返回 savedPosition，随后 afterEach 触发 nextTick
    const result = handlers.scrollBehavior(toRoute, fromRoute, { left: 0, top: 360 })
    expect(result).toEqual({ left: 0, top: 360 })
    handlers.onAfterEach(toRoute, fromRoute)
    await nextTick()

    expect(document.documentElement.scrollTop).toBe(360)
    expect(contentArea.scrollTop).toBe(360)
    expect(scrollToSpy).not.toHaveBeenCalled()

    // 模拟真实路由守卫拦截取消导航（failure 存在）：同样不重置滚动位置
    const guardedHandlers = createRouterScrollHandlers()
    const guardedRouter = createRouter({
      history: createMemoryHistory(),
      scrollBehavior: guardedHandlers.scrollBehavior,
      routes: [
        { path: '/flow/useCachetApply', component: { template: '<div>cachet</div>' } },
        { path: '/flow/useCarApply', component: { template: '<div>car</div>' } }
      ]
    })
    guardedRouter.beforeEach((to) => (to.path === '/flow/useCarApply' ? false : true))
    guardedRouter.afterEach(guardedHandlers.onAfterEach)

    await guardedRouter.push('/flow/useCachetApply')
    await nextTick()
    scrollToSpy.mockClear()

    document.documentElement.scrollTop = 360
    contentArea.scrollTop = 360
    await guardedRouter.push('/flow/useCarApply')
    await nextTick()

    expect(document.documentElement.scrollTop).toBe(360)
    expect(contentArea.scrollTop).toBe(360)
    expect(scrollToSpy).not.toHaveBeenCalled()
  })

  it('7. 与 AppShell <Transition name="oa-page" mode="out-in"> 路由切场配合流畅无报错并复位滚动', async () => {
    const handlers = createRouterScrollHandlers()
    const testRouter = createRouter({
      history: createMemoryHistory(),
      scrollBehavior: handlers.scrollBehavior,
      routes: [
        { path: '/flow/page-a', component: { template: '<section class="page-a">A</section>' } },
        { path: '/flow/page-b', component: { template: '<section class="page-b">B</section>' } }
      ]
    })
    testRouter.afterEach(handlers.onAfterEach)

    const ShellHost = defineComponent({
      template: `
        <div class="content-area">
          <main class="content">
            <router-view v-slot="{ Component, route: currentRoute }">
              <Transition name="oa-page" mode="out-in" appear>
                <div v-if="Component" :key="currentRoute.path" class="route-stage">
                  <component :is="Component" />
                </div>
              </Transition>
            </router-view>
          </main>
        </div>
      `
    })

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await testRouter.push('/flow/page-a')
    await testRouter.isReady()

    const wrapper = mount(ShellHost, {
      attachTo: document.body,
      global: {
        plugins: [testRouter]
      }
    })

    await nextTick()
    const contentAreaEl = wrapper.find('.content-area').element as HTMLElement
    contentAreaEl.scrollTop = 310
    document.documentElement.scrollTop = 310
    scrollToSpy.mockClear()

    await testRouter.push('/flow/page-b')
    await nextTick()
    await nextTick()

    expect(wrapper.find('.page-b').exists()).toBe(true)
    expect(contentAreaEl.scrollTop).toBe(0)
    expect(document.documentElement.scrollTop).toBe(0)
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0 })
    expect(warnSpy).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()

    wrapper.unmount()
  })
})

describe('路由历史模式动态解析 (router.spec.ts · T-0082 resolveRouterHistory)', () => {
  const EmptyHost = defineComponent({ template: '<div />' })

  function buildTestRouter(history: ReturnType<typeof resolveRouterHistory>) {
    return createRouter({
      history,
      routes: [
        { path: '/auth/login', component: EmptyHost },
        { path: '/flow/waitdeal', component: EmptyHost }
      ]
    })
  }

  afterEach(() => {
    // 复位平台适配器与 jsdom 地址，避免跨用例串扰
    resetPlatformAdaptersForTest()
    window.history.replaceState(null, '', '/')
  })

  it('1. 默认（未配置 VITE_ROUTER_MODE）使用 hash 历史：仅写 hash 不改 pathname', async () => {
    const hashRouter = buildTestRouter(resolveRouterHistory())
    await hashRouter.push('/auth/login')
    await hashRouter.isReady()

    expect(hashRouter.currentRoute.value.path).toBe('/auth/login')
    expect(window.location.hash).toBe('#/auth/login')
    expect(window.location.pathname).toBe('/')
  })

  it('2. 显式 history 模式在标准 Web 环境（jsdom http:）启用 HTML5 History', async () => {
    const webRouter = buildTestRouter(resolveRouterHistory('history'))
    await webRouter.push('/auth/login')
    await webRouter.isReady()

    expect(webRouter.currentRoute.value.path).toBe('/auth/login')
    expect(window.location.pathname).toBe('/auth/login')
    expect(window.location.hash).toBe('')
  })

  it('3. 模式配置大小写与首尾空白宽容： history / HASH 归一后生效', async () => {
    const trimmedHistoryRouter = buildTestRouter(resolveRouterHistory('  HISTORY '))
    await trimmedHistoryRouter.push('/flow/waitdeal')
    await trimmedHistoryRouter.isReady()
    expect(window.location.pathname).toBe('/flow/waitdeal')

    window.history.replaceState(null, '', '/')
    const upperHashRouter = buildTestRouter(resolveRouterHistory('HASH'))
    await upperHashRouter.push('/flow/waitdeal')
    await upperHashRouter.isReady()
    expect(window.location.hash).toBe('#/flow/waitdeal')
    expect(window.location.pathname).toBe('/')
  })

  it('4. 原生壳运行时（shell 非 web）强制回落 hash 历史，阻断 file: 协议下 HTML5 失效', async () => {
    configurePlatformAdapters({ runtime: { shell: 'electron' } })

    const shellRouter = buildTestRouter(resolveRouterHistory('history'))
    await shellRouter.push('/auth/login')
    await shellRouter.isReady()

    expect(shellRouter.currentRoute.value.path).toBe('/auth/login')
    expect(window.location.hash).toBe('#/auth/login')
    expect(window.location.pathname).toBe('/')
  })

  it('5. baseUrl 透传：灰度子路径 /next/ 作为历史基址', async () => {
    // 先模拟应用部署于 /next/ 子路径（hash 模式 pushState 仅写 hash，保留 pathname）
    window.history.replaceState(null, '', '/next/')

    const grayHashRouter = createRouter({
      history: resolveRouterHistory(undefined, '/next/'),
      routes: [{ path: '/auth/login', component: EmptyHost }]
    })
    await grayHashRouter.push('/auth/login')
    await grayHashRouter.isReady()

    expect(grayHashRouter.currentRoute.value.path).toBe('/auth/login')
    expect(window.location.pathname).toBe('/next/')
    expect(window.location.hash).toBe('#/auth/login')
  })
})

describe('顶栏 2px 路由加载进度条与 router.onError 懒加载分包兜底 (router.spec.ts · D29 #12)', () => {
  const Dummy = { template: '<div />' }

  beforeEach(() => {
    vi.useFakeTimers()
    routeProgress.reset()
  })

  afterEach(() => {
    routeProgress.reset()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('路由切换小于 80ms 时不闪烁展示；超过 80ms 展示进度并推进，结束后置 100% 收尾隐藏', async () => {
    const controller = createRouteProgressController()

    // 1. 快速切换（50ms < 80ms）：保持隐藏零闪烁
    controller.start()
    vi.advanceTimersByTime(ROUTE_PROGRESS_DELAY_MS - 30)
    expect(controller.visible.value).toBe(false)
    controller.finish()
    expect(controller.visible.value).toBe(false)
    expect(controller.percent.value).toBe(0)

    // 2. 慢速切换（> 80ms）：展现并缓慢推进，finish 后拉满 100% 再收尾隐藏
    controller.start()
    vi.advanceTimersByTime(ROUTE_PROGRESS_DELAY_MS + 10)
    expect(controller.visible.value).toBe(true)
    const initialPercent = controller.percent.value
    expect(initialPercent).toBeGreaterThan(0)

    vi.advanceTimersByTime(360)
    expect(controller.percent.value).toBeGreaterThan(initialPercent)
    expect(controller.percent.value).toBeLessThanOrEqual(88)

    controller.finish()
    expect(controller.percent.value).toBe(100)
    expect(controller.visible.value).toBe(true)

    vi.advanceTimersByTime(ROUTE_PROGRESS_HIDE_MS + 10)
    expect(controller.visible.value).toBe(false)
    expect(controller.percent.value).toBe(0)
  })

  it('TopbarRouteProgress 组件响应全局 routeProgress 状态切换 .is-visible 与 aria-valuenow', async () => {
    const wrapper = mount(TopbarRouteProgress)
    expect(wrapper.find('.topbar-route-progress').classes()).not.toContain('is-visible')

    routeProgress.start()
    vi.advanceTimersByTime(ROUTE_PROGRESS_DELAY_MS + 10)
    await nextTick()

    expect(wrapper.find('.topbar-route-progress').classes()).toContain('is-visible')
    expect(
      Number(wrapper.find('.topbar-route-progress').attributes('aria-valuenow'))
    ).toBeGreaterThan(0)

    routeProgress.finish()
    await nextTick()
    expect(wrapper.find('.topbar-route-progress').attributes('aria-valuenow')).toBe('100')

    vi.advanceTimersByTime(ROUTE_PROGRESS_HIDE_MS + 10)
    await nextTick()
    expect(wrapper.find('.topbar-route-progress').classes()).not.toContain('is-visible')

    wrapper.unmount()
  })

  it('attachRouterProgressHooks 捕获懒加载分包异常并立即收尾进度条与轻提示', async () => {
    expect(
      isRouteChunkLoadError(new TypeError('Failed to fetch dynamically imported module'))
    ).toBe(true)
    expect(isRouteChunkLoadError(new Error('Loading chunk 42 failed'))).toBe(true)
    expect(isRouteChunkLoadError(new Error('ordinary runtime error'))).toBe(false)

    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    const controller = createRouteProgressController()
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: Dummy },
        {
          path: '/broken-chunk',
          component: () =>
            Promise.reject(new TypeError('Failed to fetch dynamically imported module: /chunk.js'))
        }
      ]
    })

    const detach = attachRouterProgressHooks(testRouter, controller)
    await testRouter.push('/')
    await testRouter.isReady()

    await expect(testRouter.push('/broken-chunk')).rejects.toThrow()
    expect(warnSpy).toHaveBeenCalledWith('页面资源加载失败，请检查网络或刷新页面重试')
    expect(controller.visible.value).toBe(false)

    detach()
  })
})
