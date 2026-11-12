/**
 * T-0037 地基分组单元测试
 * 覆盖：绩效 V1 路由骨架契约（21 条记录 / 18 挂组件 / 3 redirect / 1 别名、
 * 根重定向与两条 Evaluation 重定向）+ useCountdownGuard 纯逻辑（fake timers
 * 验证启动/停表/卸载清理/路由离开清理）。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/router/performance/index.js:85-254（21 条 V1 路由记录）
 * - src/views/performance/setting/EmployeeSetting.vue:370-385（倒计时行为）
 * 依赖说明：无真实后端（D19），全部为本地 fixture/内存路由。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView, type RouteRecordRaw } from 'vue-router'
import { performanceV1Routes } from '@/modules/performance-v1/routes'
import {
  PERFORMANCE_COUNTDOWN_SECONDS,
  useCountdownGuard,
  type CountdownGuardReturn
} from '@/modules/performance-v1/composables/useCountdownGuard'

function flattenRecords(records: RouteRecordRaw[]): RouteRecordRaw[] {
  return records.flatMap((record) => [
    record,
    ...flattenRecords((record.children ?? []) as RouteRecordRaw[])
  ])
}

describe('绩效 V1 路由骨架', () => {
  const allRecords = flattenRecords(performanceV1Routes)

  it('共 21 条路由记录（1 根容器 + 20 子记录，对照旧 index.js:85-254）', () => {
    expect(allRecords).toHaveLength(21)
  })

  it('挂组件 18 条、redirect 3 条、别名 1 条', () => {
    const withComponent = allRecords.filter(
      (record) => typeof record.component === 'function' || typeof record.component === 'object'
    )
    const withRedirect = allRecords.filter((record) => Boolean(record.redirect))
    const withAlias = allRecords.filter((record) => record.alias !== undefined)

    expect(withComponent).toHaveLength(18)
    expect(withRedirect).toHaveLength(3)
    expect(withAlias).toHaveLength(1)
    expect(withAlias[0]?.name).toBe('GeneralSettings')
    expect(withAlias[0]?.alias).toBe('GeneralSettings')
  })

  it('根容器重定向至 /performance/MyPerformanceReport', () => {
    const root = allRecords[0]
    expect(root?.path).toBe('/performance')
    expect(root?.name).toBe('performance')
    expect(root?.redirect).toBe('/performance/MyPerformanceReport')
  })

  it('MonthlyEvaluation / QuarterlyEvaluation 重定向至 /performance/EmployeeAssessmentResult', () => {
    const monthly = allRecords.find((record) => record.name === 'MonthlyEvaluation')
    const quarterly = allRecords.find((record) => record.name === 'QuarterlyEvaluation')
    const target = '/performance/EmployeeAssessmentResult'
    expect(monthly?.redirect).toBe(target)
    expect(quarterly?.redirect).toBe(target)
  })

  // 用真实导航断言 redirect/别名语义，但把路由副本的懒加载组件替换为同步
  // stub 组件：redirect 与 alias 的解析完全由 vue-router matcher/导航链处理
  // （与线上行为一致），却不触发任何视图依赖链实例化。原先直接导航原始路由
  // 表的写法会拉起 MyPerformanceReportView 完整依赖链（@/flow/dynamic-form +
  // Element Plus），jsdom 下单跑约 6.2s、全量并发下 60s 仍超时，属负载敏感
  // flaky，故替换为 stub 导航（断言目标不变）。
  it('vue-router 实际解析：根重定向 / GeneralSettings 别名可达 / Evaluation 重定向', async () => {
    const stub = defineComponent({ render: () => null })
    // 仅替换 component 为同步 stub，其余字段原样保留；运行时结构与原路由表
    // 等价（原本就是合法 RouteRecordRaw），spread 联合类型无法自动窄化故加断言
    const stubComponents = (records: RouteRecordRaw[]): RouteRecordRaw[] =>
      records.map(
        (record) =>
          ({
            ...record,
            component: stub,
            ...(record.children
              ? { children: stubComponents(record.children as RouteRecordRaw[]) }
              : {})
          }) as RouteRecordRaw
      )

    const router = createRouter({
      history: createMemoryHistory(),
      routes: stubComponents(performanceV1Routes)
    })

    await router.push('/performance')
    expect(router.currentRoute.value.name).toBe('MyPerformanceReport')

    await router.push('/performance/GeneralSettings')
    expect(router.currentRoute.value.name).toBe('GeneralSettings')

    await router.push('/performance/MonthlyEvaluation')
    expect(router.currentRoute.value.path).toBe('/performance/EmployeeAssessmentResult')

    await router.push('/performance/QuarterlyEvaluation')
    expect(router.currentRoute.value.path).toBe('/performance/EmployeeAssessmentResult')
  })
})

describe('useCountdownGuard（3 秒倒计时守卫）', () => {
  let latestGuard: CountdownGuardReturn | null = null

  /** 被守卫页面宿主：经 RouterView 挂载，保证 onBeforeRouteLeave 正常注册 */
  const GuardedHost = defineComponent({
    setup() {
      latestGuard = useCountdownGuard('绩效考核未启用')
      return () => h('div', latestGuard?.countdown.value ?? '')
    }
  })

  const PlainTarget = defineComponent({
    setup: () => () => h('div', 'plain')
  })

  function buildRouter() {
    return createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', redirect: '/performance/MyPerformanceReport' },
        { path: '/performance/MyPerformanceReport', component: PlainTarget },
        { path: '/performance/MyPerformanceResult', component: GuardedHost }
      ]
    })
  }

  async function mountGuardedHost() {
    latestGuard = null
    const router = buildRouter()
    const wrapper = mount(defineComponent({ setup: () => () => h(RouterView) }), {
      global: { plugins: [router] }
    })
    // 先进入一页再进入守卫页，保证 back() 有历史可回
    await router.push('/performance/MyPerformanceReport')
    await flushPromises()
    await router.push('/performance/MyPerformanceResult')
    await flushPromises()
    return { wrapper, router }
  }

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('倒计时初值 3 秒并逐秒递减，减至 0 自动返回上一页并停表', async () => {
    expect(PERFORMANCE_COUNTDOWN_SECONDS).toBe(3)
    const { router } = await mountGuardedHost()
    const guard = latestGuard as CountdownGuardReturn

    guard.startCountdown()
    expect(guard.started.value).toBe(true)
    expect(guard.seconds.value).toBe(3)
    expect(guard.countdown.value).toBe('绩效考核未启用，3 秒后自动返回')

    vi.advanceTimersByTime(1000)
    expect(guard.seconds.value).toBe(2)
    vi.advanceTimersByTime(1000)
    expect(guard.seconds.value).toBe(1)
    vi.advanceTimersByTime(1000)

    // 减至 0：停表并 router.back()
    expect(guard.started.value).toBe(false)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/performance/MyPerformanceReport')
  })

  it('startCountdown 可自定义提示文案', async () => {
    await mountGuardedHost()
    const guard = latestGuard as CountdownGuardReturn

    guard.startCountdown('考核未开放')
    expect(guard.countdown.value).toBe('考核未开放，3 秒后自动返回')
    guard.stopCountdown()
  })

  it('stopCountdown 幂等清理：停表后不再递减、不再触发返回', async () => {
    const { router } = await mountGuardedHost()
    const guard = latestGuard as CountdownGuardReturn

    guard.startCountdown()
    vi.advanceTimersByTime(1000)
    expect(guard.seconds.value).toBe(2)

    guard.stopCountdown()
    expect(guard.started.value).toBe(false)
    guard.stopCountdown() // 幂等：重复调用不抛错

    vi.advanceTimersByTime(5000)
    await flushPromises()
    expect(guard.seconds.value).toBe(2)
    expect(router.currentRoute.value.path).toBe('/performance/MyPerformanceResult')
  })

  it('组件卸载清理：卸载后定时器不再触发 back（对照旧 beforeDestroy 停表）', async () => {
    const { wrapper, router } = await mountGuardedHost()
    const guard = latestGuard as CountdownGuardReturn
    const backSpy = vi.spyOn(router, 'back')

    guard.startCountdown()
    wrapper.unmount()

    vi.advanceTimersByTime(5000)
    await flushPromises()
    // 卸载后 onUnmounted 已停表：不发生 back 导航
    // （app 卸载时 vue-router 会复位 currentRoute，故以 back 调用与否为准）
    expect(backSpy).not.toHaveBeenCalled()
    expect(guard.started.value).toBe(false)
  })

  it('路由离开清理：离开守卫页即停表（对照旧 beforeRouteLeave 停表放行）', async () => {
    const { router } = await mountGuardedHost()
    const guard = latestGuard as CountdownGuardReturn

    guard.startCountdown()
    await router.push('/performance/MyPerformanceReport')
    await flushPromises()

    vi.advanceTimersByTime(5000)
    await flushPromises()
    // 离开后定时器已清理：停在目标页且不会触发 back 拉回
    expect(router.currentRoute.value.path).toBe('/performance/MyPerformanceReport')
    expect(guard.started.value).toBe(false)
  })
})
