/**
 * D29 #3 流程核心 4 步聚光灯导览单测（存储前缀升版至 v2）
 * 覆盖：
 * 1. 存储键升版为 oa_onboarding_tour_v2:，老 v1 缓存不阻断新版流程导览；
 * 2. 围绕「走流程、批流程」的 4 步流转与候选选择器按序回退（自动跳过折叠隐藏子菜单）；
 * 3. 1500ms 空闲自动触发、可见 .el-overlay 避让、pointerdown/键盘退让、「稍后」最多 2 次上限与卸载清理；
 * 4. OnboardingTour 气泡定位算法：左侧栏目标右侧安全定位、底边不足自动翻顶、水平+垂直视口防溢出夹紧。
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { swStorage } from '@/core/storage'
import OnboardingTour from '@/layouts/components/OnboardingTour.vue'
import {
  computeTourPopoverPosition,
  ONBOARDING_IDLE_DELAY_MS,
  ONBOARDING_TOUR_STEPS,
  ONBOARDING_TOUR_STORAGE_PREFIX,
  readOnboardingTourState,
  resolveTourTargetElement,
  useOnboardingTour
} from '@/layouts/composables/useOnboardingTour'
import { useAuthStore } from '@/stores/auth'

describe('D29 #3 流程核心 4 步聚光灯导览 (onboarding-tour.spec.ts)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    swStorage.clearOwnPrefix()
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.useRealTimers()
    swStorage.clearOwnPrefix()
    document.body.innerHTML = ''
  })

  function mountTourHost(userId: number = 42, options: { withHeroButtons?: boolean } = {}) {
    const withHero = options.withHeroButtons ?? true
    const pinia = createPinia()
    setActivePinia(pinia)
    const authStore = useAuthStore()
    authStore.userInfo = { userId, userName: '刘工', loginCode: `liug_${userId}` }

    const Host = defineComponent({
      components: { OnboardingTour },
      setup() {
        const tour = useOnboardingTour()
        return { tour, withHero }
      },
      template: `
        <div>
          <aside class="app-sidebar">
            <div data-tour-target="flow-menu">流程菜单</div>
            <div style="display: none">
              <div data-tour-target="flow-new">隐藏子菜单新建流程</div>
              <div data-tour-target="flow-waitdeal">隐藏子菜单待办</div>
            </div>
          </aside>
          <section v-if="withHero" class="home-hero-banner">
            <button class="hero-btn--primary">发起流程</button>
            <button class="hero-btn--ghost">处理待办</button>
          </section>
          <button data-tour-target="command-palette">命令面板</button>
          <button data-tour-target="feedback">问题反馈</button>
          <button data-tour-target="topbar-messages">未读消息</button>
          <button class="outside-action-btn">页面外部按钮</button>
          <OnboardingTour
            :visible="tour.visible.value"
            :step="tour.currentStep.value"
            :step-index="tour.currentStepIndex.value"
            :total-steps="tour.steps.length"
            :is-last-step="tour.isLastStep.value"
            :can-defer="tour.canDefer.value"
            @next="tour.nextStep"
            @complete="tour.completeTour"
            @skip="tour.skipTour"
            @defer="tour.deferTour"
          />
        </div>
      `
    })

    return mount(Host, {
      attachTo: document.body,
      global: { plugins: [pinia] }
    })
  }

  it('存储前缀升版至 oa_onboarding_tour_v2: 且导览层 pointer-events: none 不吞噬底层点击', async () => {
    expect(ONBOARDING_TOUR_STORAGE_PREFIX).toBe('oa_onboarding_tour_v2:')
    expect(ONBOARDING_TOUR_STEPS).toHaveLength(4)

    const vueSrc = readFileSync(
      resolve(process.cwd(), 'src/layouts/components/OnboardingTour.vue'),
      'utf-8'
    )
    expect(vueSrc).toMatch(/\.onboarding-tour-layer\s*\{[^}]*pointer-events:\s*none/)
    expect(vueSrc).toMatch(/\.tour-popover\s*\{[^}]*pointer-events:\s*auto/)
    expect(vueSrc).not.toContain('aria-modal="true"')

    // 老 v1 已完成缓存不影响 v2 新版流程导览自动触发
    swStorage.set('oa_onboarding_tour_v1:41', { completed: true, deferCount: 0 })

    const wrapper = mountTourHost(41)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 10)
    await flushPromises()

    const layer = document.body.querySelector('.onboarding-tour-layer')
    const popover = document.body.querySelector('.tour-popover')
    expect(layer?.getAttribute('role')).toBeNull()
    expect(popover?.getAttribute('role')).toBe('dialog')
    expect(popover?.getAttribute('aria-modal')).toBeNull()

    wrapper.unmount()
  })

  it('首次登录空闲 1500ms 自动触发 4 步流程核心导览，逐步完成并按 userId 持久化至 v2', async () => {
    const wrapper = mountTourHost(42)

    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS - 10)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()

    // 第 1 步：发起新流程（走流程）
    vi.advanceTimersByTime(20)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).not.toBeNull()
    expect(document.body.querySelector('.tour-title')?.textContent).toBe('发起新流程（走流程）')
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('1 / 4')

    // 第 2 步：处理待办审批（批流程）
    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.tour-title')?.textContent).toBe('处理待办审批（批流程）')
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('2 / 4')

    // 第 3 步：全局秒搜流程（Ctrl + K）
    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.tour-title')?.textContent).toBe('全局秒搜流程（Ctrl + K）')
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('3 / 4')

    // 第 4 步：问题反馈与切回旧版 -> 完成
    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.tour-title')?.textContent).toBe('问题反馈与切回旧版')
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('4 / 4')
    expect(document.body.querySelector('.tour-primary-btn')?.textContent?.trim()).toBe('完成')

    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    expect(readOnboardingTourState('42')).toEqual({ completed: true, deferCount: 0 })

    wrapper.unmount()

    // 已完成后再次挂载不再自动弹出，但手动重看仍可随时拉起
    const wrapper2 = mountTourHost(42)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 100)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()

    wrapper2.vm.tour.startTour({ manual: true })
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).not.toBeNull()
    expect(document.body.querySelector('.tour-defer-btn')).toBeNull()

    wrapper2.unmount()
  })

  it('非首页场景自动按候选选择器列表回退，并跳过 display:none 折叠子菜单项命中可见侧栏入口', () => {
    const wrapper = mountTourHost(50, { withHeroButtons: false })

    // 首页按钮不存在、且 [data-tour-target="flow-new"] 在折叠隐藏容器中 → 自动回退至可见的 [data-tour-target="flow-menu"]
    const matchedStart = resolveTourTargetElement(ONBOARDING_TOUR_STEPS[0])
    expect(matchedStart?.getAttribute('data-tour-target')).toBe('flow-menu')

    const matchedTodo = resolveTourTargetElement(ONBOARDING_TOUR_STEPS[1])
    expect(matchedTodo?.getAttribute('data-tour-target')).toBe('flow-menu')

    wrapper.unmount()
  })

  it('computeTourPopoverPosition 支持左侧栏目标右侧安全定位、底边不足自动翻顶与双轴视口夹紧', () => {
    // 1. 左侧栏目标：向右安全展开，不遮挡下方菜单
    const sidebarPos = computeTourPopoverPosition({
      rect: { top: 180, left: 10, width: 216, height: 40 },
      viewportWidth: 1280,
      viewportHeight: 800,
      popoverWidth: 304,
      popoverHeight: 190,
      placeRight: true
    })
    expect(sidebarPos.placement).toBe('right')
    expect(sidebarPos.left).toBe(240)
    expect(sidebarPos.top).toBe(174)

    // 2. 底部近边目标：下方空间不足时自动翻到目标上方
    const bottomTargetPos = computeTourPopoverPosition({
      rect: { top: 680, left: 420, width: 120, height: 36 },
      viewportWidth: 1280,
      viewportHeight: 760,
      popoverWidth: 304,
      popoverHeight: 190
    })
    expect(bottomTargetPos.placement).toBe('top')
    expect(bottomTargetPos.top).toBe(476)

    // 3. 375px 窄屏右角目标：水平与垂直严格夹紧在 [12, viewport - size - 12] 内
    const narrowPos = computeTourPopoverPosition({
      rect: { top: 620, left: 320, width: 44, height: 32 },
      viewportWidth: 375,
      viewportHeight: 667,
      popoverWidth: 304,
      popoverHeight: 200,
      placeRight: true
    })
    expect(narrowPos.left).toBeGreaterThanOrEqual(12)
    expect(narrowPos.left + 304).toBeLessThanOrEqual(375 - 12)
    expect(narrowPos.top).toBeGreaterThanOrEqual(12)
    expect(narrowPos.top + 200).toBeLessThanOrEqual(667 - 12)
  })

  it('页面存在可见 .el-overlay 弹窗时不自动弹出；pointerdown / Esc 退让计入 deferCount 上限', async () => {
    const overlay = document.createElement('div')
    overlay.className = 'el-overlay'
    document.body.appendChild(overlay)

    const wOverlay = mountTourHost(43)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 100)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    wOverlay.unmount()
    overlay.remove()

    // 弹出后点外部与 Esc 各计 1 次 deferCount（上限 2 次）
    const w1 = mountTourHost(48)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 10)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).not.toBeNull()

    document.body
      .querySelector<HTMLElement>('.outside-action-btn')
      ?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    expect(readOnboardingTourState('48')).toEqual({ completed: false, deferCount: 1 })
    w1.unmount()

    const w2 = mountTourHost(48)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 10)
    await flushPromises()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(readOnboardingTourState('48')).toEqual({ completed: false, deferCount: 2 })
    w2.unmount()

    // 满 2 次后不再自动弹出
    const w3 = mountTourHost(48)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 100)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    w3.unmount()
  })

  it('卸载时彻底清理自动弹窗 timer 与 keydown/pointerdown 监听', async () => {
    const addSpy = vi.spyOn(window, 'addEventListener')
    const removeSpy = vi.spyOn(window, 'removeEventListener')
    const wrapper = mountTourHost(46)

    expect(addSpy).toHaveBeenCalledWith('keydown', expect.any(Function))
    expect(addSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function), true)

    wrapper.unmount()

    expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function), true)

    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 500)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
  })
})
