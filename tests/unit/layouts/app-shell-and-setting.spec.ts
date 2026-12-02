import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { useSettingStore } from '@/stores/setting'
import { swStorage } from '@/core/storage'
import AppTopbar from '@/layouts/components/AppTopbar.vue'
import FlowNavRail from '@/flow/components/FlowNavRail.vue'
import OaTable from '@/components/table/OaTable.vue'
import * as msgApi from '@/api/msg'

const mockPush = vi.fn()
const mockRoute = {
  path: '/index/mfindex',
  meta: { title: '工作台' }
}

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn()
  }),
  useRoute: () => mockRoute
}))

describe('Wave 1 布局折叠、快捷搜索、进度导航与表格密度回归', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    swStorage.remove('sidebarCollapsed')
    setActivePinia(createPinia())
    vi.spyOn(msgApi, 'listUnreadMsgApi').mockResolvedValue([])
  })

  it('useSettingStore 支持侧栏折叠偏好持久化到 swStorage', () => {
    const store = useSettingStore()
    expect(store.sidebarCollapsed).toBe(false)

    store.toggleSidebarCollapsed()
    expect(store.sidebarCollapsed).toBe(true)
    expect(swStorage.get<boolean>('sidebarCollapsed')).toBe(true)

    store.setSidebarCollapsed(false)
    expect(store.sidebarCollapsed).toBe(false)
    expect(swStorage.get<boolean>('sidebarCollapsed')).toBe(false)
  })

  it('AppTopbar 支持侧栏折叠事件、点击命令面板入口与 / 快捷键唤起命令面板，且 AppShell 采用 mode="out-in" 纯透明度快出柔入过渡', async () => {
    const shellSource = readFileSync(resolve(process.cwd(), 'src/layouts/AppShell.vue'), 'utf-8')
    expect(shellSource).toContain('<Transition name="oa-page" mode="out-in" appear>')

    const indexScss = readFileSync(resolve(process.cwd(), 'src/styles/index.scss'), 'utf-8')
    expect(indexScss).toContain('transition: opacity 90ms var(--ease-standard);')
    expect(indexScss).toContain('transition: opacity var(--motion-page) var(--ease-out);')

    const wrapper = mount(AppTopbar, {
      props: { collapsed: false },
      global: {
        plugins: [createPinia(), ElementPlus],
        stubs: {
          TopbarMessagePopover: { template: '<div class="stub-msg" />' },
          FeedbackDialog: { template: '<div class="stub-feedback" />' }
        }
      }
    })

    await flushPromises()

    // 折叠按钮派发 toggleCollapse
    await wrapper.find('.sidebar-collapse-btn').trigger('click')
    expect(wrapper.emitted('toggleCollapse')).toHaveLength(1)

    // 点击命令面板入口展示全局命令面板
    await wrapper.find('.topbar-search-btn').trigger('click')
    await flushPromises()
    expect(document.body.querySelector('.command-palette-backdrop')).not.toBeNull()

    // 按 Esc 关闭命令面板
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(document.body.querySelector('.command-palette-backdrop')).toBeNull()

    // 无页内搜索框时按下 / 键唤起命令面板
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }))
    await flushPromises()
    expect(document.body.querySelector('.command-palette-backdrop')).not.toBeNull()

    wrapper.unmount()
  })

  it('FlowNavRail 传入 sectionStatus 展示进度百分比，不传时向后兼容退化为经典锚点导航', () => {
    const sections = [
      { id: 'sec-1', number: '01', title: '基础信息' },
      { id: 'sec-2', number: '02', title: '用印信息' },
      { id: 'sec-3', number: '03', title: '附件材料' }
    ]

    // 不传 sectionStatus：不展示进度百分比，仍正常渲染 3 项导航
    const plainRail = mount(FlowNavRail, {
      props: { sections, activeId: 'sec-1' }
    })
    expect(plainRail.find('.progress-header').exists()).toBe(false)
    expect(plainRail.findAll('.step-link')).toHaveLength(3)

    // 传入 sectionStatus：展示友好「已填 / 总必填」（1 / 2 必填，optional 不计分母）
    const progressRail = mount(FlowNavRail, {
      props: {
        sections,
        activeId: 'sec-2',
        sectionStatus: {
          'sec-1': 'done',
          'sec-2': 'todo',
          'sec-3': 'optional'
        }
      }
    })
    expect(progressRail.find('.progress-header').exists()).toBe(true)
    expect(progressRail.find('.progress-count').text()).toBe('1 / 2 必填')
    expect(progressRail.findAll('.step-link')[0].classes()).toContain('is-done')
    expect(progressRail.findAll('.step-link')[2].text()).toContain('选填')
  })

  it('OaTable 支持 density 密度切换与精致空态插画渲染', () => {
    const wrapper = mount(OaTable, {
      props: { list: [], density: 'compact', emptyText: '当前筛选无记录' },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.oa-table').classes()).toContain('density-compact')
    expect(wrapper.find('.oa-table-empty .empty-illustration svg').exists()).toBe(true)
    expect(wrapper.text()).toContain('当前筛选无记录')
  })
})
