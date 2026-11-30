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
    rawCount: 2,
    visual: { colorIndex: 3, icon: 'users', toneClass: 'cat-tone-3' },
    items: [],
    raw: {
      wfCateId: 1,
      wfCate: { wfCateId: 1, cateName: '人事行政' },
      wfCount: 2,
      wfInfos: []
    }
  },
  {
    key: 'fin',
    cateName: '财务报销',
    rawCount: 1,
    visual: { colorIndex: 5, icon: 'wallet', toneClass: 'cat-tone-5' },
    items: [],
    raw: {
      wfCateId: 2,
      wfCate: { wfCateId: 2, cateName: '财务报销' },
      wfCount: 1,
      wfInfos: []
    }
  }
]

describe('FlowHallFilterBar 窄屏切换条与 ResizeObserver 绑定', () => {
  beforeEach(() => {
    observedElements.length = 0
    observerCallbacks.length = 0
    disconnectCount = 0
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('首屏空 groups 不挂载 .category-pills，异步加载后自动绑定 ResizeObserver 并在卸载时断开', async () => {
    const wrapper = mount(FlowHallFilterBar, {
      props: {
        groups: [],
        selectedCategoryKey: ALL_CATEGORY_KEY,
        totalWorkflowCount: 0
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

  it('支持「我的常用」胶囊 (.is-common-pill) 触发 select-type(1) 与分类胶囊触发 select-category', async () => {
    const wrapper = mount(FlowHallFilterBar, {
      props: {
        groups: SAMPLE_GROUPS,
        selectedCategoryKey: ALL_CATEGORY_KEY,
        totalWorkflowCount: 3,
        scope: 'all',
        personalCommonCount: 2
      }
    })

    // 严禁复用 .launch-toolbar 类名，保证全页 .launch-toolbar button 唯一由侧栏提供
    expect(wrapper.find('.launch-toolbar').exists()).toBe(false)

    const pills = wrapper.findAll('.category-pills .category-pill')
    expect(pills).toHaveLength(4)
    expect(pills[0].text()).toContain('全部')
    expect(pills[0].classes()).toContain('is-active')

    const commonPill = wrapper.find('.category-pills .category-pill.is-common-pill')
    expect(commonPill.exists()).toBe(true)
    expect(commonPill.text()).toContain('我的常用')
    expect(commonPill.text()).toContain('2')

    // 点击「我的常用」胶囊触发 select-type(1)
    await commonPill.trigger('click')
    expect(wrapper.emitted('select-type')).toEqual([[1]])

    // 切至 common 态时仅常用胶囊处于选中态
    await wrapper.setProps({ scope: 'common' })
    expect(commonPill.classes()).toContain('is-active')
    expect(commonPill.attributes('aria-selected')).toBe('true')
    expect(pills[0].classes()).not.toContain('is-active')

    // 点击分类胶囊触发 select-category(key)
    await pills[2].trigger('click')
    await pills[3].trigger('click')
    await pills[0].trigger('click')
    expect(wrapper.emitted('select-category')).toEqual([['hr'], ['fin'], [ALL_CATEGORY_KEY]])
  })
})
