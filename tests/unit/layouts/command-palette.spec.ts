/**
 * T-0103 全局 Ctrl+K 命令面板单测
 * 覆盖：Ctrl+K / Meta+K 唤起、/ 智能聚焦页内搜索或唤起面板、模糊搜索授权菜单/快捷操作/最近 5 条访问记录、
 * 键盘 ↑/↓/Enter/Esc 全流程交互、swStorage 按 userId 持久化与外链平台桥接。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { MenuNode } from '@/api'
import { configurePlatformAdapters, resetPlatformAdaptersForTest } from '@/core/platform'
import { swStorage } from '@/core/storage'
import CommandPaletteDialog from '@/layouts/components/CommandPaletteDialog.vue'
import {
  MAX_RECENT_VISITS,
  scoreFuzzyMatch,
  useCommandPalette
} from '@/layouts/composables/useCommandPalette'
import { useAuthStore } from '@/stores/auth'
import {
  CHENGKONG_THEME,
  DARK_THEME,
  IVORY_BLUE_THEME,
  OBSIDIAN_BLUE_THEME,
  OBSIDIAN_COPPER_THEME,
  THEME_PRESETS,
  useSettingStore,
  XUANZHI_BLUE_THEME,
  XUANZHI_COPPER_THEME
} from '@/stores/setting'

const mockPush = vi.fn(async () => undefined)
const mockRoute = reactive<{
  path: string
  query: Record<string, string>
  meta: Record<string, string>
}>({
  path: '/index/mfindex',
  query: {},
  meta: { title: '工作台' }
})

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  useRoute: () => mockRoute
}))

const TEST_MENUS: MenuNode[] = [
  {
    menuId: 10,
    menuName: '流程',
    menuUrl: '#',
    state: 1,
    subMenus: [
      { menuId: 101, menuName: '新建流程', menuUrl: '#/flow/new', state: 1 },
      { menuId: 102, menuName: '待办事项', menuUrl: '#/flow/waitdeal', state: 1 },
      { menuId: 103, menuName: '请假申请', menuUrl: '#/flow/holiday', state: 1 }
    ]
  },
  {
    menuId: 20,
    menuName: '财务管理',
    menuUrl: '#',
    state: 1,
    subMenus: [
      { menuId: 201, menuName: '报销付款', menuUrl: '#/financial/reimbursement', state: 1 },
      { menuId: 202, menuName: '外部知识库', menuUrl: 'https://docs.example.com', state: 1 },
      { menuId: 203, menuName: '通知公告栏', menuUrl: '#/info/index?bigCate=2', state: 1 }
    ]
  }
]

describe('T-0103 全局 Ctrl+K 命令面板 (command-palette.spec.ts)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockPush.mockClear()
    resetPlatformAdaptersForTest()
    swStorage.clearOwnPrefix()
    mockRoute.path = '/index/mfindex'
    mockRoute.query = {}
    mockRoute.meta = { title: '工作台' }
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
    swStorage.clearOwnPrefix()
    document.body.innerHTML = ''
  })

  function mountPaletteHost() {
    const pinia = createPinia()
    setActivePinia(pinia)
    const authStore = useAuthStore()
    authStore.authMenus = TEST_MENUS
    authStore.userInfo = { userId: 77, userName: '陈工', loginCode: 'cheng' }

    const onToggleTheme = vi.fn()
    const onOpenFeedback = vi.fn()
    const onStartTour = vi.fn()

    const Host = defineComponent({
      components: { CommandPaletteDialog },
      setup() {
        const palette = useCommandPalette({ onToggleTheme, onOpenFeedback, onStartTour })
        return { palette }
      },
      template: `
        <CommandPaletteDialog
          :visible="palette.visible.value"
          :query="palette.query.value"
          :active-index="palette.activeIndex.value"
          :groups="palette.groupedResults.value"
          :flat-items="palette.flatResults.value"
          @close="palette.closePalette"
          @update:query="(v) => (palette.query.value = v)"
          @update:active-index="(v) => (palette.activeIndex.value = v)"
          @select="palette.executeItem"
        />
      `
    })

    const wrapper = mount(Host, { global: { plugins: [pinia] } })
    return { wrapper, onToggleTheme, onOpenFeedback, onStartTour }
  }

  it('scoreFuzzyMatch 支持前缀、连续子串与子序列模糊匹配', () => {
    expect(scoreFuzzyMatch('请假', ['请假申请'])).toBeGreaterThan(
      scoreFuzzyMatch('请申', ['请假申请'])
    )
    expect(scoreFuzzyMatch('请申', ['请假申请'])).toBeGreaterThan(0)
    expect(scoreFuzzyMatch('不存在词', ['请假申请'])).toBe(0)
  })

  it('Ctrl+K / Meta+K 全局唤起与切换关闭，↑/↓/Enter/Esc 完整可控', async () => {
    const { wrapper, onToggleTheme } = mountPaletteHost()
    await flushPromises()

    expect(document.body.querySelector('.command-palette-backdrop')).toBeNull()

    // Ctrl+K 打开
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()
    expect(document.body.querySelector('.command-palette-backdrop')).not.toBeNull()

    // 搜索“主题”并按 Enter 执行切换深浅主题
    const input = document.body.querySelector<HTMLInputElement>('.cmd-input')
    expect(input).not.toBeNull()
    input!.value = '深浅主题'
    input!.dispatchEvent(new Event('input'))
    await flushPromises()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await flushPromises()
    expect(onToggleTheme).toHaveBeenCalledTimes(1)
    expect(document.body.querySelector('.command-palette-backdrop')).toBeNull()

    // Meta+K 再次打开，测试 ↓ / ↑ 切换选中并按 Esc 关闭
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))
    await flushPromises()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    await flushPromises()
    expect(wrapper.vm.palette.activeIndex.value).toBe(1)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))
    await flushPromises()
    expect(wrapper.vm.palette.activeIndex.value).toBe(0)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(document.body.querySelector('.command-palette-backdrop')).toBeNull()

    wrapper.unmount()
  })

  it('T-0117：命令面板自动注册全部 7 套主题切换命令，按关键词检索并一键直达切换', async () => {
    const { wrapper } = mountPaletteHost()
    const settingStore = useSettingStore()
    await flushPromises()

    // 搜索「主题」命中全部 7 套注册主题
    wrapper.vm.palette.openPalette()
    wrapper.vm.palette.query.value = '主题'
    await flushPromises()
    const themeCommands = wrapper.vm.palette.flatResults.value.filter(
      (item) => item.actionId === 'set-theme'
    )
    expect(themeCommands).toHaveLength(THEME_PRESETS.length)

    // 关键词逐一精准命中并回车切换
    const keywordCases: Array<[string, string]> = [
      ['宣纸墨蓝', XUANZHI_BLUE_THEME],
      ['象牙', IVORY_BLUE_THEME],
      ['暖铜', XUANZHI_COPPER_THEME],
      ['澄空', CHENGKONG_THEME],
      ['曜墨深色', OBSIDIAN_BLUE_THEME],
      ['鎏金', OBSIDIAN_COPPER_THEME],
      ['星夜', DARK_THEME]
    ]
    for (const [keyword, expectedTheme] of keywordCases) {
      wrapper.vm.palette.openPalette()
      wrapper.vm.palette.query.value = keyword
      await flushPromises()
      await wrapper.vm.palette.executeActive()
      expect(settingStore.theme).toBe(expectedTheme)
      expect(document.documentElement.dataset.theme).toBe(expectedTheme)
    }

    wrapper.unmount()
  })

  it('/ 快捷键在存在页内搜索框时聚焦页内搜索，无页内搜索框时唤起命令面板，编辑态不劫持', async () => {
    const { wrapper } = mountPaletteHost()
    await flushPromises()

    // 1. 存在页内搜索框：聚焦该搜索框，不打开命令面板
    const inPageSearch = document.createElement('input')
    inPageSearch.setAttribute('data-flow-search', 'true')
    document.body.appendChild(inPageSearch)
    const focusSpy = vi.spyOn(inPageSearch, 'focus')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }))
    await flushPromises()
    expect(focusSpy).toHaveBeenCalledTimes(1)
    expect(document.body.querySelector('.command-palette-backdrop')).toBeNull()

    // 2. 编辑态按键不劫持
    inPageSearch.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
    await flushPromises()
    expect(document.body.querySelector('.command-palette-backdrop')).toBeNull()

    // 3. 页面存在可见弹窗（.el-overlay）且无页内搜索框时，按 / 不抢弹命令面板
    inPageSearch.remove()
    const modalOverlay = document.createElement('div')
    modalOverlay.className = 'el-overlay'
    document.body.appendChild(modalOverlay)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }))
    await flushPromises()
    expect(document.body.querySelector('.command-palette-backdrop')).toBeNull()

    // 4. 关闭弹窗且无页内搜索框后按 / 唤起命令面板
    modalOverlay.remove()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }))
    await flushPromises()
    expect(document.body.querySelector('.command-palette-backdrop')).not.toBeNull()

    wrapper.unmount()
  })

  it('按 userId 经 swStorage 持久化最近 5 条访问记录，并支持外链菜单经平台桥打开', async () => {
    const openExternalMock = vi.fn(async () => true)
    configurePlatformAdapters({ navigation: { openExternalUrl: openExternalMock } })

    const { wrapper } = mountPaletteHost()
    await flushPromises()

    // 依次访问 6 个页面，自动裁剪保留最近 5 条
    const paths = [
      ['/flow/new', '新建流程'],
      ['/flow/waitdeal', '待办事项'],
      ['/flow/holiday', '请假申请'],
      ['/financial/reimbursement', '报销付款'],
      ['/project/index', '项目列表'],
      ['/bid/manage', '投标项目管理']
    ]
    for (const [p, title] of paths) {
      mockRoute.path = p
      mockRoute.meta = { title }
      await flushPromises()
    }

    expect(wrapper.vm.palette.recentVisits.value).toHaveLength(MAX_RECENT_VISITS)
    expect(wrapper.vm.palette.recentVisits.value[0].path).toBe('/bid/manage')
    const persisted = swStorage.get<Array<{ path: string }>>('oa_cmd_recent_v1:77')
    expect(persisted).toHaveLength(MAX_RECENT_VISITS)

    // 检索外链菜单并回车执行：走 openExternalUrl 平台桥
    wrapper.vm.palette.openPalette()
    wrapper.vm.palette.query.value = '外部知识库'
    await flushPromises()
    await wrapper.vm.palette.executeActive()
    expect(openExternalMock).toHaveBeenCalledWith('https://docs.example.com/')

    // 检索带 ?query 的站内菜单并执行：保留完整 target 查询串（不丢参）
    wrapper.vm.palette.openPalette()
    wrapper.vm.palette.query.value = '通知公告栏'
    await flushPromises()
    await wrapper.vm.palette.executeActive()
    expect(mockPush).toHaveBeenCalledWith('/info/index?bigCate=2')

    wrapper.unmount()
  })
})
