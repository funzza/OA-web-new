import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { useSlidingIndicator } from '@/core/motion/useSlidingIndicator'
import { installResizeObserverMock, type ResizeObserverMockHandle } from '../../helpers'

describe('通用滑动指示条 useSlidingIndicator', () => {
  let roHandle: ResizeObserverMockHandle
  let originalRaf: typeof window.requestAnimationFrame

  beforeEach(() => {
    roHandle = installResizeObserverMock()
    originalRaf = window.requestAnimationFrame
    window.requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
      cb(16)
      return 1
    })
  })

  afterEach(() => {
    roHandle.restore()
    window.requestAnimationFrame = originalRaf
    vi.restoreAllMocks()
  })

  function mockElementBox(el: Element, left: number, width: number): void {
    Object.defineProperty(el, 'offsetLeft', { configurable: true, value: left })
    Object.defineProperty(el, 'offsetWidth', { configurable: true, value: width })
  }

  it('首次定位计算 offsetLeft/offsetWidth 并切换 isReady，切换 activeKey 同步滑动', async () => {
    const active = ref(1)
    let indicatorRef: ReturnType<typeof useSlidingIndicator> | null = null

    const TestComp = defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(null)
        indicatorRef = useSlidingIndicator(containerRef, active, {
          activeSelector: 'button[aria-selected="true"]'
        })

        return () =>
          h(
            'div',
            {
              ref: containerRef,
              class: ['tabbar', { 'ind-ready': indicatorRef?.isReady.value }]
            },
            [
              h('button', { id: 't1', 'aria-selected': String(active.value === 1) }, '流程表单'),
              h('button', { id: 't2', 'aria-selected': String(active.value === 2) }, '流程图'),
              h('span', { class: 'ind', style: indicatorRef?.indicatorStyle.value })
            ]
          )
      }
    })

    const wrapper = mount(TestComp)
    const btn1 = wrapper.find('#t1').element
    const btn2 = wrapper.find('#t2').element
    mockElementBox(btn1, 0, 88)
    mockElementBox(btn2, 116, 72)

    indicatorRef!.update()
    await nextTick()

    expect(indicatorRef!.indicatorStyle.value).toEqual({
      transform: 'translateX(0px)',
      width: '88px',
      opacity: '1'
    })
    expect(indicatorRef!.isReady.value).toBe(true)
    expect(wrapper.find('.tabbar').classes()).toContain('ind-ready')

    // 切换激活项
    active.value = 2
    await nextTick()
    await nextTick()

    expect(indicatorRef!.indicatorStyle.value).toEqual({
      transform: 'translateX(116px)',
      width: '72px',
      opacity: '1'
    })

    // ResizeObserver 尺寸变化重新测量
    mockElementBox(btn2, 140, 80)
    const instances = roHandle.getInstances()
    expect(instances.length).toBeGreaterThan(0)
    roHandle.triggerAll()
    expect(indicatorRef!.indicatorStyle.value).toEqual({
      transform: 'translateX(140px)',
      width: '80px',
      opacity: '1'
    })

    // 卸载时自动 disconnect
    wrapper.unmount()
    expect(instances[0].disconnectSpy).toHaveBeenCalled()
  })
})
