import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import FlowHallFilterBar from '@/modules/flow/center/components/FlowHallFilterBar.vue'
import { ALL_CATEGORY_KEY, type HallCategoryGroup } from '@/modules/flow/center/utils/flowHallPure'

const observedElements: Element[] = []
const observerCallbacks: ResizeObserverCallback[] = []
let disconnectCount = 0

class MockResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    observerCallbacks.push(callback)
  }

  observe(el: Element): void {
    observedElements.push(el)
  }

  unobserve(): void {}

  disconnect(): void {
    disconnectCount += 1
  }
}

const SAMPLE_GROUPS: HallCategoryGroup[] = [
  {
    key: 'hr',
    cateName: '人事行政',
    rawCount: 0,
    visual: {
      colorIndex: 1,
      icon: 'users',
      toneClass: 'cat-tone-1'
    },
    items: [],
    raw: {
      wfCateId: 1,
      wfCate: { wfCateId: 1, cateName: '人事行政' },
      wfCount: 0,
      wfInfos: []
    }
  }
]

describe('FlowHallFilterBar 异步 groups 挂载与 ResizeObserver 绑定', () => {
  beforeEach(() => {
    observedElements.length = 0
    observerCallbacks.length = 0
    disconnectCount = 0
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('首屏空 groups 挂载后再异步加载数据时，watch(pillsRef) 自动绑定 ResizeObserver 并在卸载时断开', async () => {
    const wrapper = mount(FlowHallFilterBar, {
      props: {
        groups: [],
        selectedCategoryKey: ALL_CATEGORY_KEY,
        totalWorkflowCount: 0,
        viewDensity: 'tile'
      }
    })

    // 首屏 groups 为空时 v-if 未挂载 pillsRef，不应提前绑定
    expect(wrapper.find('.category-pills').exists()).toBe(false)
    expect(observedElements).toHaveLength(0)

    // 模拟接口异步返回 groups，pillsRef 挂载后应自动绑定 ResizeObserver
    await wrapper.setProps({
      groups: SAMPLE_GROUPS,
      totalWorkflowCount: 6
    })
    await nextTick()

    const pillsEl = wrapper.find('.category-pills').element as HTMLElement
    expect(pillsEl).toBeTruthy()
    expect(observedElements).toContain(pillsEl)

    // 模拟容器宽度变化导致溢出，触发 ResizeObserver 回调应实时显示向右翻页按钮
    Object.defineProperty(pillsEl, 'scrollWidth', { configurable: true, value: 900 })
    Object.defineProperty(pillsEl, 'clientWidth', { configurable: true, value: 400 })
    Object.defineProperty(pillsEl, 'scrollLeft', { configurable: true, value: 0, writable: true })

    for (const cb of observerCallbacks) {
      cb([], {} as ResizeObserver)
    }
    await nextTick()
    expect(wrapper.find('.pills-nav-btn.is-right').exists()).toBe(true)

    const beforeUnmountDisconnects = disconnectCount
    wrapper.unmount()
    expect(disconnectCount).toBeGreaterThan(beforeUnmountDisconnects)
  })
})
