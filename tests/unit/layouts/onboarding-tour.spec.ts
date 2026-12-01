/**
 * T-0103 轻量 3 步聚光灯导览单测
 * 覆盖：1500ms 空闲自动触发、可见 .el-overlay 弹窗避让、用户键盘/指针交互即刻让路、
 * pointer-events: none 不吞底层点击、3 步流转（命令面板 → 问题反馈胶囊 → 星夜深浅主题）、
 * 「稍后」最多 2 次上限、Escape/点外退让统一计入 deferCount、swStorage 按 userId 持久化、
 * 手动重看与卸载彻底清理 timer 与 window 监听。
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
  ONBOARDING_IDLE_DELAY_MS,
  ONBOARDING_TOUR_STORAGE_PREFIX,
  readOnboardingTourState,
  useOnboardingTour
} from '@/layouts/composables/useOnboardingTour'
import { useAuthStore } from '@/stores/auth'

describe('T-0103 轻量 3 步聚光灯导览 (onboarding-tour.spec.ts)', () => {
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

  function mountTourHost(userId: number = 42) {
    const pinia = createPinia()
    setActivePinia(pinia)
    const authStore = useAuthStore()
    authStore.userInfo = { userId, userName: '刘工', loginCode: `liug_${userId}` }

    const Host = defineComponent({
      components: { OnboardingTour },
      setup() {
        const tour = useOnboardingTour()
        return { tour }
      },
      template: `
        <div>
          <button data-tour-target="command-palette">命令面板</button>
          <button data-tour-target="feedback">问题反馈</button>
          <button data-tour-target="theme">星夜主题</button>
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

  it('外层容器 pointer-events: none 不吞噬底层点击，仅 .tour-popover 设 pointer-events: auto 且承载无 aria-modal 的 dialog 角色', async () => {
    const vueSrc = readFileSync(
      resolve(process.cwd(), 'src/layouts/components/OnboardingTour.vue'),
      'utf-8'
    )
    expect(vueSrc).toMatch(/\.onboarding-tour-layer\s*\{[^}]*pointer-events:\s*none/)
    expect(vueSrc).toMatch(/\.tour-popover\s*\{[^}]*pointer-events:\s*auto/)
    expect(vueSrc).not.toContain('aria-modal="true"')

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

  it('首次登录空闲 1500ms 自动触发 3 步导览，逐步完成并按 userId 持久化至 swStorage', async () => {
    const wrapper = mountTourHost(42)

    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS - 10)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()

    vi.advanceTimersByTime(20)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).not.toBeNull()
    expect(document.body.querySelector('.tour-title')?.textContent).toBe('命令面板（Ctrl K）')
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('1 / 3')

    // 第 2 步：问题反馈胶囊
    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.tour-title')?.textContent).toBe('问题反馈胶囊')
    expect(document.body.querySelector('.tour-step-pill')?.textContent).toBe('2 / 3')

    // 第 3 步：星夜深浅主题 -> 完成
    document.body.querySelector<HTMLButtonElement>('.tour-primary-btn')?.click()
    await flushPromises()
    expect(document.body.querySelector('.tour-title')?.textContent).toBe('星夜深浅主题')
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

  it('页面存在可见 .el-overlay 弹窗时不自动弹出', async () => {
    const overlay = document.createElement('div')
    overlay.className = 'el-overlay'
    document.body.appendChild(overlay)

    const wrapper = mountTourHost(43)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 100)
    await flushPromises()

    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    wrapper.unmount()
  })

  it('pointerdown / 键盘退让：未弹出前点击取消自动弹窗；弹出后点外部或 Esc 自动收起并计入 deferCount，点气泡内部不误关', async () => {
    // 1. 弹出前用户点击页面取消当次自动弹窗
    const w0 = mountTourHost(47)
    vi.advanceTimersByTime(400)
    const outBtn0 = document.body.querySelector<HTMLElement>('.outside-action-btn')
    outBtn0?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    w0.unmount()

    // 2. 自动弹出后：点气泡内部不收起；点外部区域自动收起且 deferCount + 1
    const w1 = mountTourHost(48)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 10)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).not.toBeNull()

    const popoverTitle = document.body.querySelector<HTMLElement>('.tour-title')
    popoverTitle?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).not.toBeNull()

    const outBtn1 = document.body.querySelector<HTMLElement>('.outside-action-btn')
    outBtn1?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    expect(readOnboardingTourState('48')).toEqual({ completed: false, deferCount: 1 })

    // 3. 再次自动弹出后按 Escape 退让：计入第 2 次 deferCount，后续不再自动弹出
    w1.unmount()
    const w2 = mountTourHost(48)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 10)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).not.toBeNull()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    expect(readOnboardingTourState('48')).toEqual({ completed: false, deferCount: 2 })

    // 4. 手动重看时点外部区域仅收起，不修改 completed/deferCount
    w2.vm.tour.startTour({ manual: true })
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).not.toBeNull()
    document.body
      .querySelector<HTMLElement>('.outside-action-btn')
      ?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    expect(readOnboardingTourState('48')).toEqual({ completed: false, deferCount: 2 })
    w2.unmount()
  })

  it('用户开始键盘输入时自动让路取消弹出；「稍后」最多出现 2 次', async () => {
    // 1. 键盘输入让路
    const w1 = mountTourHost(44)
    vi.advanceTimersByTime(500)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    w1.unmount()

    // 2. 第 1 次「稍后」
    const w2 = mountTourHost(45)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS)
    await flushPromises()
    expect(document.body.querySelector('.tour-defer-btn')).not.toBeNull()
    document.body.querySelector<HTMLButtonElement>('.tour-defer-btn')?.click()
    await flushPromises()
    expect(swStorage.get(`${ONBOARDING_TOUR_STORAGE_PREFIX}45`)).toEqual({
      completed: false,
      deferCount: 1
    })
    w2.unmount()

    // 3. 第 2 次「稍后」
    const w3 = mountTourHost(45)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS)
    await flushPromises()
    expect(document.body.querySelector('.tour-defer-btn')).not.toBeNull()
    document.body.querySelector<HTMLButtonElement>('.tour-defer-btn')?.click()
    await flushPromises()
    expect(readOnboardingTourState('45')).toEqual({ completed: false, deferCount: 2 })
    w3.unmount()

    // 4. 第 3 次登录不再自动打扰
    const w4 = mountTourHost(45)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 100)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()
    w4.unmount()
  })

  it('卸载时彻底清理自动弹窗 timer 与 keydown/pointerdown 监听，不残留触发', async () => {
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
