import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import FlowCategoryLaunchGrid from '@/modules/flow/center/components/FlowCategoryLaunchGrid.vue'
import FlowNewView from '@/modules/flow/center/views/FlowNewView.vue'
import * as centerApi from '@/api/flow/center'
import type { FlowCateWfGroup, FlowModCateWfGroup } from '@/api/flow/center'

const routerPushMock = vi.fn()
const routeState = {
  path: '/flow/new',
  query: {} as Record<string, string>
}

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ push: routerPushMock })
}))

const SAMPLE_GROUPS: FlowCateWfGroup[] = [
  {
    wfCateId: 1,
    wfCate: { cateName: '印章证照' },
    wfCount: 2,
    wfInfos: [
      { wfId: 101, wfName: '公章使用申请', baseUrl: '/flow/seal/use', isCommon: 1 },
      { wfId: 102, wfName: '证照使用申请', baseUrl: '/flow/licence/use', isCommon: 0 }
    ]
  },
  {
    wfCateId: 2,
    wfCate: { cateName: '财务报销' },
    wfCount: 1,
    wfInfos: [{ wfId: 201, wfName: '差旅费报销', baseUrl: '/flow/travel', isCommon: 1 }]
  }
]

describe('FlowCategoryLaunchGrid.vue 新建流程大厅组件', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    routeState.query = {}
  })

  it('渲染大厅统计、常用置顶区、分类整行磁贴、吸顶胶囊与右侧辅助栏', () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false,
        isMod: false
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.hall-title').text()).toBe('新建流程')
    expect(wrapper.find('.hall-stats').text()).toContain('3')
    expect(wrapper.find('.hall-stats').text()).toContain('2')

    // 保留 .launch-toolbar 恰好 2 个切换按钮（兼容旧测试契约）
    const scopeButtons = wrapper.findAll('.launch-toolbar button')
    expect(scopeButtons).toHaveLength(2)

    // 常用流程置顶区展示 isCommon=1 的 2 项
    const pinnedCards = wrapper.findAll('.pinned-section .pinned-card')
    expect(pinnedCards).toHaveLength(2)

    // 分类胶囊：全部 + 2 个分类
    const pills = wrapper.findAll('.category-pills .category-pill')
    expect(pills).toHaveLength(3)

    // 右侧辅助栏存在
    expect(wrapper.find('.hall-rail').exists()).toBe(true)
  })

  it('支持中文关键词即时过滤、高亮 <mark>、Esc 清空与单结果回车直达发起', async () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false
      },
      global: { plugins: [ElementPlus] }
    })

    const searchInput = wrapper.find('#flow-hall-search')
    await searchInput.setValue('公章')

    // 过滤后仅剩 1 项且高亮匹配词
    const tiles = wrapper.findAll('.category-section .flow-tile')
    expect(tiles).toHaveLength(1)
    expect(wrapper.find('mark.hall-mark').text()).toBe('公章')
    expect(wrapper.find('.search-kbd').text()).toContain('直达')

    // 过滤后仅剩 1 项时回车直接触发 launch
    await searchInput.trigger('keydown.enter')
    expect(wrapper.emitted('launch')).toHaveLength(1)
    expect(wrapper.emitted('launch')?.[0]?.[0]).toEqual(SAMPLE_GROUPS[0].wfInfos?.[0])

    // 按 Esc 清空关键词并恢复全部 3 项
    await searchInput.trigger('keydown.esc')
    expect((searchInput.element as HTMLInputElement).value).toBe('')
    expect(wrapper.findAll('.category-section .flow-tile')).toHaveLength(3)
  })

  it('支持分类胶囊筛选、磁贴/紧凑密度切换与 / 快捷键聚焦', async () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      attachTo: document.body,
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false
      },
      global: { plugins: [ElementPlus] }
    })

    // 点击「财务报销」分类胶囊
    const pills = wrapper.findAll('.category-pill')
    await pills[2].trigger('click')
    const tiles = wrapper.findAll('.category-section .flow-tile')
    expect(tiles).toHaveLength(1)
    expect(tiles[0].text()).toContain('差旅费报销')

    // 切换至紧凑视图
    const compactBtn = wrapper.findAll('.density-btn')[1]
    await compactBtn.trigger('click')
    expect(wrapper.find('.tiles-grid').classes()).toContain('is-compact')

    // 按 / 快捷键聚焦搜索框
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.find('#flow-hall-search').element)

    wrapper.unmount()
  })

  it('无匹配结果时显示清空筛选空态；支持 isMod 流程模板模式', async () => {
    const modGroups: FlowModCateWfGroup[] = [
      {
        cateModId: 9,
        wfCate: { cateName: '通用模板' },
        wfCount: 1,
        wfInfos: [{ wfModId: 901, wfName: '审批模板A', baseUrl: '/flow/mod-a' }]
      }
    ]
    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: modGroups,
        isMod: true
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.hall-title').text()).toBe('新建流程模板')
    await wrapper.find('#flow-hall-search').setValue('不存在流程')
    expect(wrapper.find('.hall-empty-card').text()).toContain('未找到匹配的流程模板')

    await wrapper.find('.hall-reset-btn').trigger('click')
    expect(wrapper.findAll('.category-section .flow-tile')).toHaveLength(1)
  })

  it('FlowNewView 响应顶栏跳转 query.focusSearch=1 与 query.q 并聚焦搜索框', async () => {
    routeState.query = { focusSearch: '1', q: '公章' }
    vi.spyOn(centerApi, 'listCateWfApi').mockResolvedValue(SAMPLE_GROUPS)

    const wrapper = mount(FlowNewView, {
      attachTo: document.body,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const inputEl = wrapper.find('#flow-hall-search').element as HTMLInputElement
    expect(inputEl.value).toBe('公章')
    expect(document.activeElement).toBe(inputEl)

    wrapper.unmount()
  })

  it('常用流程超过 8 项时默认折收至前 8 项，并支持展开全部与收起切换（修复 G-008）', async () => {
    const manyCommonGroups: FlowCateWfGroup[] = [
      {
        wfCateId: 1,
        wfCate: { cateName: '投标管理类' },
        wfCount: 6,
        wfInfos: Array.from({ length: 6 }, (_, i) => ({
          wfId: 100 + i,
          wfName: `投标流程${i + 1}`,
          baseUrl: `/flow/bid-${i + 1}`,
          isCommon: 1
        }))
      },
      {
        wfCateId: 2,
        wfCate: { cateName: '项目管理类' },
        wfCount: 4,
        wfInfos: Array.from({ length: 4 }, (_, i) => ({
          wfId: 200 + i,
          wfName: `项目流程${i + 1}`,
          baseUrl: `/flow/proj-${i + 1}`,
          isCommon: 1
        }))
      },
      {
        wfCateId: 3,
        wfCate: { cateName: '合同管理' },
        wfCount: 2,
        wfInfos: Array.from({ length: 2 }, (_, i) => ({
          wfId: 300 + i,
          wfName: `合同流程${i + 1}`,
          baseUrl: `/flow/contract-${i + 1}`,
          isCommon: 1
        }))
      }
    ]

    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: manyCommonGroups,
        loading: false
      },
      global: { plugins: [ElementPlus] }
    })

    // 默认折叠仅展示前 8 项常用卡片
    expect(wrapper.findAll('.pinned-section .pinned-card')).toHaveLength(8)
    const toggleBtn = wrapper.find('.pinned-toggle-btn')
    expect(toggleBtn.exists()).toBe(true)
    expect(toggleBtn.text()).toContain('展开全部 (12)')

    // 三大分类色标互不碰撞
    const pills = wrapper.findAll('.category-pills .category-pill')
    expect(pills[1].classes()).toContain('cat-tone-6')
    expect(pills[2].classes()).toContain('cat-tone-2')
    expect(pills[3].classes()).toContain('cat-tone-1')

    // 点击展开全部 -> 渲染全部 12 项
    await toggleBtn.trigger('click')
    expect(wrapper.findAll('.pinned-section .pinned-card')).toHaveLength(12)
    expect(toggleBtn.text()).toContain('收起')

    // 再次点击收起 -> 恢复 8 项
    await toggleBtn.trigger('click')
    expect(wrapper.findAll('.pinned-section .pinned-card')).toHaveLength(8)
    expect(toggleBtn.text()).toContain('展开全部 (12)')
  })
})
