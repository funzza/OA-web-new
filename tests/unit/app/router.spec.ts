import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type RouteLocationNormalized } from 'vue-router'
import {
  createRouterScrollHandlers,
  resetScrollContainers,
  resetViewportScroll,
  router as appRouter
} from '@/app/router'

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
