/**
 * T-0121 全新页面 6 步聚光灯导览 + 上一步回退单测（存储前缀升版至 v3）
 * 覆盖：
 * 1. 存储键升版为 oa_onboarding_tour_v3:，老 v1/v2 缓存不阻断新版 6 步导览；
 * 2. 6 步完整顺序（sidebar-nav → flow-start → flow-todo → command-palette → appearance-scale → feedback-legacy）；
 * 3. sidebar-nav 右侧定位、appearance-scale 框住 [data-tour-target="theme"]、候选选择器回退与隐藏项跳过；
 * 4. prevStep() / canGoPrev / findPrevVisibleStepIndex 边界与跳过不可见步；
 * 5. 1500ms 空闲触发、可见 .el-overlay 避让、pointerdown/Esc 退让、「稍后」上限 2 次与卸载清理。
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

describe('T-0121 全新页面 6 步聚光灯导览与上一步回退 (onboarding-tour.spec.ts)', () => {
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

  function mountTourHost(
    userId: number = 42,
    options: { withHeroButtons?: boolean; hideCommandPalette?: boolean } = {}
  ) {
    const withHero = options.withHeroButtons ?? true
    const hidePalette = options.hideCommandPalette ?? false
    const pinia = createPinia()
    setActivePinia(pinia)
    const authStore = useAuthStore()
    authStore.userInfo = { userId, userName: '刘工', loginCode: `liug_${userId}` }

    const Host = defineComponent({
      components: { OnboardingTour },
      setup() {
        const tour = useOnboardingTour()
        return { tour, withHero, hidePalette }
      },
      template: `
        <div>
          <aside class="app-sidebar">
            <div class="sidebar-menu-wrapper">
              <div data-tour-target="flow-menu">流程菜单</div>
              <div style="display: none">
                <div data-tour-target="flow-new">隐藏子菜单新建流程</div>
                <div data-tour-target="flow-waitdeal">隐藏子菜单待办</div>
              </div>
            </div>
          </aside>
          <section v-if="withHero" class="home-hero-banner">
            <button class="hero-btn--primary">发起流程</button>
            <button class="hero-btn--ghost">处理待办</button>
          </section>
          <button
            data-tour-target="command-palette"
            :style="hidePalette ? 'display: none' : ''"
          >
            命令面板
          </button>
          <button data-tour-target="theme">主题与字号</button>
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
            :can-prev="tour.canGoPrev.value"
            @prev="tour.prevStep"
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

  it('存储前缀升版至 oa_onboarding_tour_v3:，老 v1/v2 缓存不阻断新版 6 步导览且 pointer-events: none', async () => {
    expect(ONBOARDING_TOUR_STORAGE_PREFIX).toBe('oa_onboarding_tour_v3:')
    expect(ONBOARDING_TOUR_STEPS.map((s) => s.id)).toEqual([
      'sidebar-nav',
      'flow-start',
      'flow-todo',
      'command-palette',
      'appearance-scale',
      'feedback-legacy'
    ])
    expect(ONBOARDING_TOUR_STEPS[0].preferredPlacement).toBe('right')
    expect(ONBOARDING_TOUR_STEPS[4].selector).toBe('[data-tour-target="theme"]')

    const vueSrc = readFileSync(
      resolve(process.cwd(), 'src/layouts/components/OnboardingTour.vue'),
      'utf-8'
    )
    const styleBlock = vueSrc.slice(vueSrc.indexOf('<style'))
    expect(vueSrc).toMatch(/\.onboarding-tour-layer\s*\{[^}]*pointer-events:\s*none/)
    expect(vueSrc).toMatch(/\.tour-popover\s*\{[^}]*pointer-events:\s*auto/)
    expect(vueSrc).not.toContain('aria-modal="true"')
    expect(styleBlock).not.toMatch(/backdrop-filter\s*:/)

    swStorage.set('oa_onboarding_tour_v1:41', { completed: true, deferCount: 0 })
    swStorage.set('oa_onboarding_tour_v2:41', { completed: true, deferCount: 0 })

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

  it('首次空闲 1500ms 自动触发 6 步导览，支持前进/上一步回退并按 userId 持久化至 v3', async () => {
    const wrapper = mountTourHost(42)

    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS - 10)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()

    // Step 1: sidebar-nav（第 1 步无「上一步」按钮）
    vi.advanceTimersByTime(20)
    await flushPromises()
    expect(document.body.querySelector('.tour-title')?.textContent).toBe(
      '全新导航栏，老功能都在这里'
    )
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('1 / 6')
    expect(wrapper.vm.tour.canGoPrev.value).toBe(false)
    expect(document.body.querySelector('.tour-prev-btn')).toBeNull()

    // 第 1 步调用 prevStep 保持边界不动
    wrapper.vm.tour.prevStep()
    await flushPromises()
    expect(wrapper.vm.tour.currentStepIndex.value).toBe(0)

    // Step 2: flow-start（出现「上一步」按钮）
    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.tour-title')?.textContent).toBe(
      '发起新流程（悬停快选 + 收藏）'
    )
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('2 / 6')
    expect(wrapper.vm.tour.canGoPrev.value).toBe(true)
    expect(document.body.querySelector('.tour-prev-btn')?.textContent?.trim()).toBe('上一步')

    // 点击「上一步」回退到 Step 1，再前进回 Step 2
    document.body.querySelector<HTMLButtonElement>('.tour-prev-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('1 / 6')
    expect(document.body.querySelector('.tour-prev-btn')).toBeNull()

    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('2 / 6')

    // Step 3 -> Step 4 -> Step 5 (appearance-scale) -> Step 6 (feedback-legacy)
    const expectedTail = [
      { pill: '3 / 6', title: '处理待办与审批（默认速览）', primary: '下一步' },
      { pill: '4 / 6', title: '找菜单更快：全局秒搜（Ctrl + K）', primary: '下一步' },
      { pill: '5 / 6', title: '字号比例与外观主题（随心调）', primary: '下一步' },
      { pill: '6 / 6', title: '问题反馈、切回旧版与个人设置', primary: '完成' }
    ]
    for (const stepMeta of expectedTail) {
      document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
      await flushPromises()
      expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe(stepMeta.pill)
      expect(document.body.querySelector('.tour-title')?.textContent).toBe(stepMeta.title)
      expect(document.body.querySelector('.tour-primary-btn')?.textContent?.trim()).toBe(
        stepMeta.primary
      )
    }

    // 第 6 步也可回退到第 5 步再回到第 6 步完成
    document.body.querySelector<HTMLButtonElement>('.tour-prev-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('5 / 6')

    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    expect(readOnboardingTourState('42')).toEqual({ completed: true, deferCount: 0 })
    wrapper.unmount()

    // 已完成后不再自动弹出，手动重看仍可拉起且隐藏「稍后」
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

  it('sidebar-nav / appearance-scale 精准命中目标，非首页回退与跳过不可见步（含 prevStep 回退跳过）', async () => {
    const wrapper = mountTourHost(50, { withHeroButtons: false, hideCommandPalette: true })

    expect(resolveTourTargetElement(ONBOARDING_TOUR_STEPS[0])?.className).toBe(
      'sidebar-menu-wrapper'
    )
    expect(
      resolveTourTargetElement(ONBOARDING_TOUR_STEPS[1])?.getAttribute('data-tour-target')
    ).toBe('flow-menu')
    expect(
      resolveTourTargetElement(ONBOARDING_TOUR_STEPS[2])?.getAttribute('data-tour-target')
    ).toBe('flow-menu')
    expect(resolveTourTargetElement(ONBOARDING_TOUR_STEPS[3])).toBeNull()
    expect(
      resolveTourTargetElement(ONBOARDING_TOUR_STEPS[4])?.getAttribute('data-tour-target')
    ).toBe('theme')

    // 手动打开：Step 3 (index 2) 前进跳过隐藏的 Step 4 (index 3) 直达 Step 5 (index 4)，回退同样跳过 index 3
    wrapper.vm.tour.startTour({ manual: true })
    wrapper.vm.tour.nextStep() // 0 -> 1
    wrapper.vm.tour.nextStep() // 1 -> 2
    wrapper.vm.tour.nextStep() // 2 -> 4 (skip hidden 3)
    await flushPromises()
    expect(wrapper.vm.tour.currentStep.value.id).toBe('appearance-scale')
    expect(wrapper.vm.tour.findPrevVisibleStepIndex(3)).toBe(2)

    wrapper.vm.tour.prevStep() // 4 -> 2 (skip hidden 3)
    await flushPromises()
    expect(wrapper.vm.tour.currentStep.value.id).toBe('flow-todo')
    wrapper.unmount()
  })

  it('computeTourPopoverPosition 支持 sidebar-nav 右侧定位、底边翻顶与窄屏双轴夹紧', () => {
    const sidebarPos = computeTourPopoverPosition({
      rect: { top: 72, left: 0, width: 248, height: 640 },
      viewportWidth: 1280,
      viewportHeight: 800,
      popoverWidth: 304,
      popoverHeight: 190,
      placeRight: ONBOARDING_TOUR_STEPS[0].preferredPlacement === 'right'
    })
    expect(sidebarPos.placement).toBe('right')
    expect(sidebarPos.left).toBe(262)
    expect(sidebarPos.top).toBe(66)

    const bottomTargetPos = computeTourPopoverPosition({
      rect: { top: 680, left: 420, width: 120, height: 36 },
      viewportWidth: 1280,
      viewportHeight: 760,
      popoverWidth: 304,
      popoverHeight: 190
    })
    expect(bottomTargetPos.placement).toBe('top')
    expect(bottomTargetPos.top).toBe(476)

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

  it('存在可见 .el-overlay 时避让；pointerdown / Esc 退让计入 deferCount 上限 2 次；卸载清理监听', async () => {
    const overlay = document.createElement('div')
    overlay.className = 'el-overlay'
    document.body.appendChild(overlay)
    const wOverlay = mountTourHost(43)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 100)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    wOverlay.unmount()
    overlay.remove()

    const w1 = mountTourHost(48)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 10)
    await flushPromises()
    document.body
      .querySelector<HTMLElement>('.outside-action-btn')
      ?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(readOnboardingTourState('48')).toEqual({ completed: false, deferCount: 1 })
    w1.unmount()

    const w2 = mountTourHost(48)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 10)
    await flushPromises()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(readOnboardingTourState('48')).toEqual({ completed: false, deferCount: 2 })
    w2.unmount()

    const w3 = mountTourHost(48)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 100)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    w3.unmount()

    const addSpy = vi.spyOn(window, 'addEventListener')
    const removeSpy = vi.spyOn(window, 'removeEventListener')
    const w4 = mountTourHost(46)
    expect(addSpy).toHaveBeenCalledWith('keydown', expect.any(Function))
    expect(addSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function), true)
    w4.unmount()
    expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function), true)
  })
})
