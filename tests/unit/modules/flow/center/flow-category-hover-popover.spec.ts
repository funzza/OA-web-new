/**
 * T-0115 专项单测：新建流程大厅左侧分类毛玻璃悬浮快选面板
 * 覆盖：120ms 展开防抖、50ms 相邻切换、180ms 移出宽限与跨面板保持、智能规避、
 *       单/双列阈值、底部视口向上夹紧、直达发起、星标不关窗、Esc/滚动/resize/卸载清理及毛玻璃样式契约
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { resetPlatformStorageForTest } from '@/core/platform/storage'
import FlowCategoryLaunchGrid from '@/modules/flow/center/components/FlowCategoryLaunchGrid.vue'
import {
  HOVER_CLOSE_DELAY_MS,
  HOVER_OPEN_DELAY_MS,
  HOVER_SWITCH_DELAY_MS,
  POPOVER_DOUBLE_COL_WIDTH,
  POPOVER_EDGE_GAP_PX,
  POPOVER_SINGLE_COL_WIDTH,
  computePopoverPosition,
  isPopoverDoubleColumn,
  resolvePopoverWidth
} from '@/modules/flow/center/composables/useCategoryHoverPopover'
import type { FlowCateWfGroup } from '@/api/flow/center'

function buildItems(cateId: number, prefix: string, count: number, includeDeferred = false) {
  return Array.from({ length: count }, (_, idx) => ({
    wfId: cateId * 100 + idx + 1,
    wfName: `${prefix}流程${idx + 1}`,
    wfDesc: '',
    baseUrl:
      includeDeferred && idx === count - 1
        ? '/flow/ContractApproval'
        : `/flow/cat-${cateId}-item-${idx + 1}`,
    isCommon: 0
  }))
}

const DEMO_GROUPS: FlowCateWfGroup[] = [
  {
    wfCate: { wfCateId: 1, cateName: '检测管理' },
    wfCount: 5,
    wfInfos: buildItems(1, '检测', 5)
  },
  {
    wfCate: { wfCateId: 2, cateName: '人力资源类' },
    wfCount: 6,
    wfInfos: buildItems(2, '人事', 6)
  },
  {
    wfCate: { wfCateId: 3, cateName: '合同管理' },
    wfCount: 3,
    wfInfos: buildItems(3, '合同', 3, true)
  }
]

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height })
}

function mockMatchMedia(hoverNone: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('hover: none') ? hoverNone : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))
  })
}

function mockButtonRect(el: Element, top: number, right = 210) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    x: 20,
    y: top,
    top,
    left: 20,
    right,
    bottom: top + 36,
    width: right - 20,
    height: 36,
    toJSON: () => ({})
  })
}

function mountHall(categoryList: FlowCateWfGroup[] = DEMO_GROUPS) {
  return mount(FlowCategoryLaunchGrid, {
    attachTo: document.body,
    props: { activeType: 0, categoryList, loading: false, isMod: false, userId: 3001 },
    global: { plugins: [ElementPlus] }
  })
}

function queryPopover(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('.flow-category-hover-popover')
}

describe('T-0115 新建流程大厅左侧分类毛玻璃悬浮快选面板', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    window.localStorage.clear()
    resetPlatformStorageForTest()
    setViewport(1440, 860)
    mockMatchMedia(false)
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('纯算法：单双列阈值（≤5 单列 300px，≥6 双列 540px）与底边/顶边视口夹紧', () => {
    expect(isPopoverDoubleColumn(5)).toBe(false)
    expect(resolvePopoverWidth(5)).toBe(POPOVER_SINGLE_COL_WIDTH)
    expect(isPopoverDoubleColumn(6)).toBe(true)
    expect(resolvePopoverWidth(6)).toBe(POPOVER_DOUBLE_COL_WIDTH)
    expect(resolvePopoverWidth(14)).toBe(POPOVER_DOUBLE_COL_WIDTH)

    // 常规中部锚点：正常紧贴右缘弹出，未触底夹紧
    const midPos = computePopoverPosition({
      anchorRect: { top: 200, bottom: 236, left: 20, right: 210, width: 190, height: 36 },
      panelWidth: POPOVER_SINGLE_COL_WIDTH,
      panelHeight: 280,
      viewportWidth: 1440,
      viewportHeight: 900,
      topbarHeight: 60
    })
    expect(midPos.left).toBe(220)
    expect(midPos.top).toBe(192)
    expect(midPos.maxHeight).toBe(900 - 60 - POPOVER_EDGE_GAP_PX * 2)
    expect(midPos.clampedBottom).toBe(false)

    // 底部分类锚点（接近视口底边）：自动向上夹紧并保留 16px 底边留白
    const bottomPos = computePopoverPosition({
      anchorRect: { top: 760, bottom: 796, left: 20, right: 210, width: 190, height: 36 },
      panelWidth: POPOVER_DOUBLE_COL_WIDTH,
      panelHeight: 360,
      viewportWidth: 1440,
      viewportHeight: 820,
      topbarHeight: 60
    })
    expect(bottomPos.clampedBottom).toBe(true)
    expect(bottomPos.top + 360).toBeLessThanOrEqual(820 - POPOVER_EDGE_GAP_PX)
    expect(bottomPos.top).toBe(820 - POPOVER_EDGE_GAP_PX - 360)

    // 极高面板超过最大高度时：顶部受顶栏+16px 约束不溢出
    const tallPos = computePopoverPosition({
      anchorRect: { top: 680, bottom: 716, left: 20, right: 210, width: 190, height: 36 },
      panelWidth: POPOVER_DOUBLE_COL_WIDTH,
      panelHeight: 1200,
      viewportWidth: 1440,
      viewportHeight: 720,
      topbarHeight: 60
    })
    expect(tallPos.top).toBe(60 + POPOVER_EDGE_GAP_PX)
    expect(tallPos.maxHeight).toBe(720 - 60 - POPOVER_EDGE_GAP_PX * 2)
  })

  it('120ms 展开防抖（快速路过不弹）、50ms 相邻分类平滑切换与单/双列自适应', async () => {
    const wrapper = mountHall()
    const btns = wrapper.findAll('.side-category-list .side-category-btn')
    mockButtonRect(btns[0].element, 180)
    mockButtonRect(btns[1].element, 224)

    // 快速路过（80ms 后移出）：不弹出
    await btns[0].trigger('mouseenter')
    vi.advanceTimersByTime(80)
    await btns[0].trigger('mouseleave')
    vi.advanceTimersByTime(300)
    await flushPromises()
    expect(queryPopover()).toBeNull()

    // 悬停满 120ms 展开单列面板（5 项 -> 300px）
    await btns[0].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS - 1)
    await flushPromises()
    expect(queryPopover()).toBeNull()

    vi.advanceTimersByTime(1)
    await flushPromises()
    const popover = queryPopover()
    expect(popover).not.toBeNull()
    expect(popover?.dataset.categoryKey).toBe('1')
    expect(popover?.classList.contains('is-single-col')).toBe(true)
    expect(popover?.style.width).toBe(`${POPOVER_SINGLE_COL_WIDTH}px`)
    expect(popover?.querySelector('.flyout-title')?.textContent).toBe('检测管理')
    expect(popover?.querySelector('.flyout-count')?.textContent).toBe('5')
    expect(popover?.querySelectorAll('.flyout-item')).toHaveLength(5)

    // 面板已开态下移至相邻分类「人力资源类」（6 项）：仅需 50ms 切换且升为双列 540px
    await btns[0].trigger('mouseleave')
    await btns[1].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_SWITCH_DELAY_MS - 1)
    await flushPromises()
    expect(queryPopover()?.dataset.categoryKey).toBe('1')

    vi.advanceTimersByTime(1)
    await flushPromises()
    const switched = queryPopover()
    expect(switched?.dataset.categoryKey).toBe('2')
    expect(switched?.classList.contains('is-double-col')).toBe(true)
    expect(switched?.style.width).toBe(`${POPOVER_DOUBLE_COL_WIDTH}px`)
    expect(switched?.querySelectorAll('.flyout-item')).toHaveLength(6)

    wrapper.unmount()
  })

  it('180ms 移出缓闭、滑入面板保持常驻，以及面板内点击发起与星标不关窗', async () => {
    const wrapper = mountHall()
    const btns = wrapper.findAll('.side-category-list .side-category-btn')
    mockButtonRect(btns[2].element, 260)

    await btns[2].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS)
    await flushPromises()
    const popover = queryPopover()
    expect(popover).not.toBeNull()
    expect(popover?.querySelector('.flyout-legacy-badge')?.textContent).toContain('旧版办理 ↗')

    // 离开左侧按钮 120ms（<180ms）后进入面板：保持展开不关闭
    await btns[2].trigger('mouseleave')
    vi.advanceTimersByTime(120)
    popover?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    vi.advanceTimersByTime(400)
    await flushPromises()
    expect(queryPopover()).not.toBeNull()

    // 点击面板内星标收藏：不触发 launch、面板保持展开、且状态同步为主网格已收藏
    const firstStarBtn = popover?.querySelector<HTMLButtonElement>('.flyout-item button.star-btn')
    expect(firstStarBtn).not.toBeNull()
    expect(firstStarBtn?.getAttribute('aria-pressed')).toBe('false')
    firstStarBtn?.click()
    await flushPromises()
    expect(wrapper.emitted('launch')).toBeUndefined()
    expect(queryPopover()).not.toBeNull()
    expect(firstStarBtn?.getAttribute('aria-pressed')).toBe('true')

    // 点击面板内暂缓旧版流程项：复用主网格 launch 载荷并立即收起浮层
    const items = popover?.querySelectorAll<HTMLElement>('.flyout-item')
    expect(items).toHaveLength(3)
    items?.[2].click()
    await flushPromises()
    expect(wrapper.emitted('launch')).toHaveLength(1)
    expect(wrapper.emitted('launch')?.[0]?.[0]).toEqual(DEMO_GROUPS[2].wfInfos?.[2])
    expect(queryPopover()).toBeNull()

    // 再次展开后移出面板：179ms 保持、180ms 自动收起
    await btns[2].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS)
    await flushPromises()
    const reopened = queryPopover()
    expect(reopened).not.toBeNull()
    reopened?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    reopened?.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    vi.advanceTimersByTime(HOVER_CLOSE_DELAY_MS - 1)
    await flushPromises()
    expect(queryPopover()).not.toBeNull()
    vi.advanceTimersByTime(1)
    await flushPromises()
    expect(queryPopover()).toBeNull()

    wrapper.unmount()
  })

  it('智能规避：已锁定该分类不弹、跨分类搜索不弹、点击分类筛选立即关闭、<1024px 与触屏禁用', async () => {
    const wrapper = mountHall()
    const btns = wrapper.findAll('.side-category-list .side-category-btn')
    mockButtonRect(btns[0].element, 180)
    mockButtonRect(btns[1].element, 224)

    // 先悬停展开分类 1，再点击分类 1：触发右侧单分类筛选并立即关闭浮层
    await btns[0].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS)
    await flushPromises()
    expect(queryPopover()).not.toBeNull()

    await btns[0].trigger('click')
    await flushPromises()
    expect(queryPopover()).toBeNull()
    expect(btns[0].classes()).toContain('is-active')

    // 已在右侧单独锁定分类 1，再次悬停分类 1 不重复弹出
    await btns[0].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS + 100)
    await flushPromises()
    expect(queryPopover()).toBeNull()

    // 悬停未锁定的分类 2 仍可正常弹出
    await btns[1].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS)
    await flushPromises()
    expect(queryPopover()?.dataset.categoryKey).toBe('2')

    // 输入搜索词进入跨分类搜索态：立即关闭浮层且后续悬停任意分类不弹
    const searchInput = wrapper.find('#flow-hall-search')
    await searchInput.setValue('人事')
    await flushPromises()
    expect(queryPopover()).toBeNull()
    await btns[1].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS + 100)
    await flushPromises()
    expect(queryPopover()).toBeNull()

    // 清空搜索后测试窄屏（<1024px）自动禁用
    await searchInput.setValue('')
    setViewport(960, 800)
    await btns[1].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS + 100)
    await flushPromises()
    expect(queryPopover()).toBeNull()

    // 恢复宽屏但切换为无悬停触屏环境（hover: none）：同样自动禁用
    setViewport(1440, 860)
    mockMatchMedia(true)
    await btns[1].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS + 100)
    await flushPromises()
    expect(queryPopover()).toBeNull()

    wrapper.unmount()
  })

  it('底部视口夹紧、Esc/外层滚动/resize 关闭（放行面板内滚）、卸载清理与毛玻璃样式契约', async () => {
    setViewport(1440, 760)
    const removeSpy = vi.spyOn(window, 'removeEventListener')
    const wrapper = mountHall()
    const btns = wrapper.findAll('.side-category-list .side-category-btn')
    mockButtonRect(btns[1].element, 680)

    // 悬停底部分类：DOM top 应向上夹紧而非停留在 672px
    await btns[1].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS)
    await flushPromises()
    const popover = queryPopover()
    expect(popover).not.toBeNull()
    expect(Number.parseInt(popover?.style.top || '0', 10)).toBeLessThan(672)

    // 面板内部 .flyout-body 滚动不误关面板
    const flyoutBody = popover?.querySelector('.flyout-body')
    flyoutBody?.dispatchEvent(new Event('scroll', { bubbles: false }))
    await flushPromises()
    expect(queryPopover()).not.toBeNull()

    // 主窗口滚动立即收起
    window.dispatchEvent(new Event('scroll'))
    await flushPromises()
    expect(queryPopover()).toBeNull()

    // 再次展开 -> Esc 收起
    await btns[1].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS)
    await flushPromises()
    expect(queryPopover()).not.toBeNull()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(queryPopover()).toBeNull()

    // 再次展开 -> resize 收起
    await btns[1].trigger('mouseenter')
    vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS)
    await flushPromises()
    expect(queryPopover()).not.toBeNull()
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(queryPopover()).toBeNull()

    // 存在待触发 timer 时卸载组件：清理全部 timer 与监听器，不留残留浮层
    await btns[1].trigger('mouseenter')
    wrapper.unmount()
    vi.advanceTimersByTime(500)
    await flushPromises()
    expect(queryPopover()).toBeNull()
    const removedEvents = removeSpy.mock.calls.map((c) => c[0])
    expect(removedEvents).toContain('keydown')
    expect(removedEvents).toContain('resize')
    expect(removedEvents).toContain('scroll')

    // 毛玻璃样式契约回归校验
    const scss = readFileSync(
      resolve(process.cwd(), 'src/modules/flow/center/components/flow-category-hover-popover.scss'),
      'utf8'
    )
    expect(scss).toContain('var(--card)')
    expect(scss).toContain('var(--glass-float-bg)')
    expect(scss).toContain('var(--glass-float-border)')
    expect(scss).toContain('var(--glass-blur-float)')
    expect(scss).toContain('var(--shadow-3)')
    expect(scss).toContain('@supports (backdrop-filter: blur(1px))')
    expect(scss).toContain('calc(100vh - var(--topbar-effective-height) - 32px)')
    expect(scss).toContain('left: -12px')
    expect(scss).toContain('width: 12px')
  })
})
