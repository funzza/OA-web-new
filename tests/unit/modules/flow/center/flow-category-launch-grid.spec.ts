import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { resetPlatformStorageForTest } from '@/core/platform/storage'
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

const CONTRACT_MIX_GROUPS: FlowCateWfGroup[] = [
  ...SAMPLE_GROUPS,
  {
    wfCateId: 3,
    wfCate: { cateName: '合同管理' },
    wfCount: 1,
    wfInfos: [{ wfId: 301, wfName: '合同审批', baseUrl: '/flow/ContractApproval', isCommon: 1 }]
  }
]

describe('FlowCategoryLaunchGrid.vue 新建流程大厅组件', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    resetPlatformStorageForTest()
    vi.clearAllMocks()
    routeState.query = {}
  })

  it('清爽布局契约：无旧视觉噪音、无本机记录不铺开常用区且暂缓合同展示旧版徽标', () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: CONTRACT_MIX_GROUPS,
        loading: false,
        isMod: false,
        userId: 1001
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.flow-category-launch-grid').exists()).toBe(true)
    expect(wrapper.find('#flow-hall-search[data-flow-search="true"]').exists()).toBe(true)
    expect(wrapper.find('.hall-title').text()).toBe('新建流程')
    expect(wrapper.find('.hall-stats').text()).toContain('4')
    expect(wrapper.find('.hall-stats').text()).toContain('3')

    // 保留 .launch-toolbar 恰好 2 按钮：全部流程 / 我的常用
    const scopeButtons = wrapper.findAll('.launch-toolbar button')
    expect(scopeButtons).toHaveLength(2)
    expect(scopeButtons[0].text()).toContain('全部流程')
    expect(scopeButtons[1].text()).toContain('我的常用')

    // 已清理的视觉噪音与辅助栏均不存在
    expect(wrapper.find('.hall-rail').exists()).toBe(false)
    expect(wrapper.find('.density-switch').exists()).toBe(false)
    expect(wrapper.find('.density-btn').exists()).toBe(false)
    expect(wrapper.find('.hall-eyebrow').exists()).toBe(false)
    expect(wrapper.find('.hall-header-deco').exists()).toBe(false)
    expect(wrapper.find('.pill-dot').exists()).toBe(false)

    // 即使后端返回 isCommon: 1，无本机个人记录时不渲染顶部常用条
    expect(wrapper.find('section.pinned-section').exists()).toBe(false)

    // 瀑布流分类目录卡、条目名称与暂缓合同旧版办理徽标
    expect(wrapper.findAll('.category-masonry .category-section.category-card')).toHaveLength(3)
    const rows = wrapper.findAll('.category-masonry .workflow-item.flow-row')
    expect(rows).toHaveLength(4)
    expect(rows[0].find('.workflow-name').text()).toBe('公章使用申请')
    expect(rows[0].find('.legacy-badge').exists()).toBe(false)
    expect(rows[3].find('.legacy-badge').text()).toContain('旧版办理')
  })

  it('支持 / 快捷键聚焦、关键词过滤与高亮、单结果回车直达与 Esc 清空', async () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      attachTo: document.body,
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false,
        userId: 1001
      },
      global: { plugins: [ElementPlus] }
    })

    const searchInput = wrapper.find('#flow-hall-search')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
    await flushPromises()
    expect(document.activeElement).toBe(searchInput.element)

    await searchInput.setValue('公章')
    const rows = wrapper.findAll('.category-masonry .workflow-item.flow-row')
    expect(rows).toHaveLength(1)
    expect(wrapper.find('mark.hall-mark').text()).toBe('公章')
    expect(wrapper.find('.search-kbd').text()).toContain('直达')

    // 单命中回车直达触发 launch
    await searchInput.trigger('keydown.enter')
    expect(wrapper.emitted('launch')).toHaveLength(1)
    expect(wrapper.emitted('launch')?.[0]?.[0]).toEqual(SAMPLE_GROUPS[0].wfInfos?.[0])

    // Esc 清空并恢复全部 3 项
    await searchInput.trigger('keydown.esc')
    expect((searchInput.element as HTMLInputElement).value).toBe('')
    expect(wrapper.findAll('.category-masonry .workflow-item.flow-row')).toHaveLength(3)

    wrapper.unmount()
  })

  it('支持星标收藏(@click.stop)、发起记入最近、收藏优先合并排序与超 8 项折收/展开', async () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false,
        userId: 1001
      },
      global: { plugins: [ElementPlus] }
    })

    const masonryRows = () => wrapper.findAll('.category-masonry .workflow-item.flow-row')

    // 点击星标收藏「证照使用申请」：切换状态且 @click.stop 不误触发 launch
    await masonryRows()[1].find('button.star-btn').trigger('click')
    expect(wrapper.emitted('launch')).toBeUndefined()
    expect(masonryRows()[1].find('button.star-btn').classes()).toContain('is-starred')
    expect(masonryRows()[1].find('button.star-btn').attributes('aria-pressed')).toBe('true')

    // 点击发起「公章使用申请」1 次、「差旅费报销」2 次
    await masonryRows()[0].trigger('click')
    await masonryRows()[2].trigger('click')
    await masonryRows()[2].trigger('click')
    expect(wrapper.emitted('launch')).toHaveLength(3)

    // 合并排序：收藏项置顶 -> 其余最近项按频次降序补充
    let chips = wrapper.findAll('section.pinned-section .pinned-chip')
    expect(chips.map((c) => c.text())).toEqual([
      expect.stringContaining('证照使用申请'),
      expect.stringContaining('差旅费报销'),
      expect.stringContaining('公章使用申请')
    ])

    // 再收藏「公章使用申请」，双收藏按收藏顺序置顶，且仍不触发 launch
    await masonryRows()[0].find('button.star-btn').trigger('click')
    expect(wrapper.emitted('launch')).toHaveLength(3)
    chips = wrapper.findAll('section.pinned-section .pinned-chip')
    expect(chips.map((c) => c.text())).toEqual([
      expect.stringContaining('证照使用申请'),
      expect.stringContaining('公章使用申请'),
      expect.stringContaining('差旅费报销')
    ])

    // 取消收藏未发起过的「证照使用申请」，从顶部常用移除且不触发 launch
    await masonryRows()[1].find('button.star-btn').trigger('click')
    expect(wrapper.emitted('launch')).toHaveLength(3)
    expect(masonryRows()[1].find('button.star-btn').classes()).not.toContain('is-starred')
    expect(wrapper.findAll('section.pinned-section .pinned-chip')).toHaveLength(2)

    // 超 8 项本机个人常用默认折收至 8 项并支持展开全部 / 收起
    const manyGroups: FlowCateWfGroup[] = [
      {
        wfCateId: 10,
        wfCate: { cateName: '高频测试类' },
        wfCount: 10,
        wfInfos: Array.from({ length: 10 }, (_, idx) => ({
          wfId: 500 + idx,
          wfName: `测试流程${idx + 1}`,
          baseUrl: `/flow/demo-${idx + 1}`,
          isCommon: 1
        }))
      }
    ]
    const manyWrapper = mount(FlowCategoryLaunchGrid, {
      props: { activeType: 0, categoryList: manyGroups, loading: false, userId: 2001 },
      global: { plugins: [ElementPlus] }
    })
    expect(manyWrapper.find('section.pinned-section').exists()).toBe(false)
    for (const row of manyWrapper.findAll('.category-masonry .workflow-item.flow-row')) {
      await row.find('button.star-btn').trigger('click')
    }
    expect(manyWrapper.findAll('section.pinned-section .pinned-chip')).toHaveLength(8)
    const toggleBtn = manyWrapper.find('.pinned-toggle-btn')
    expect(toggleBtn.text()).toContain('展开全部 (10)')

    await toggleBtn.trigger('click')
    expect(manyWrapper.findAll('section.pinned-section .pinned-chip')).toHaveLength(10)
    expect(toggleBtn.text()).toContain('收起')

    await toggleBtn.trigger('click')
    expect(manyWrapper.findAll('section.pinned-section .pinned-chip')).toHaveLength(8)
  })

  it('「我的常用」支持空态引导返回与清空最近记录（保留手动收藏）', async () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false,
        userId: 1001
      },
      global: { plugins: [ElementPlus] }
    })

    const syncScope = async (trigger: () => Promise<void>) => {
      const prev = wrapper.emitted('select-type')?.length ?? 0
      await trigger()
      const emitted = wrapper.emitted('select-type')
      if (emitted && emitted.length > prev) {
        const nextType = emitted[emitted.length - 1]?.[0]
        if (typeof nextType === 'number') await wrapper.setProps({ activeType: nextType })
      }
    }

    // 切至「我的常用」无记录 -> 空态引导文案与「查看全部流程」按钮
    await syncScope(() => wrapper.findAll('.launch-toolbar button')[1].trigger('click'))
    const emptyCard = wrapper.find('.hall-empty-card')
    expect(emptyCard.text()).toContain(
      '点击任意流程右侧 ☆ 收藏为个人常用，发起过的流程也会自动记入本机'
    )
    const viewAllBtn = wrapper.find('.hall-view-all-btn')
    expect(viewAllBtn.text()).toContain('查看全部流程')

    // 点击「查看全部流程」切回全部流程
    await syncScope(() => viewAllBtn.trigger('click'))
    const rows = wrapper.findAll('.category-masonry .workflow-item.flow-row')
    expect(rows).toHaveLength(3)

    // 收藏 1 项 + 发起 1 项，再切「我的常用」
    await rows[0].find('button.star-btn').trigger('click')
    await rows[2].trigger('click')
    await syncScope(() => wrapper.findAll('.launch-toolbar button')[1].trigger('click'))

    expect(wrapper.find('section.pinned-section').exists()).toBe(false)
    expect(wrapper.findAll('.common-list .workflow-item.flow-row')).toHaveLength(2)
    const clearBtn = wrapper.find('button.clear-recents-btn')
    expect(clearBtn.exists()).toBe(true)

    // 点击清空最近记录：移除最近发起项，保留手动收藏项
    await clearBtn.trigger('click')
    const remainRows = wrapper.findAll('.common-list .workflow-item.flow-row')
    expect(remainRows).toHaveLength(1)
    expect(remainRows[0].text()).toContain('公章使用申请')
    expect(wrapper.find('button.clear-recents-btn').exists()).toBe(false)
  })

  it('切换 userId 完全隔离本机个人常用，权限收回/停用后自动隐藏失效项', async () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false,
        userId: 1001
      },
      global: { plugins: [ElementPlus] }
    })

    // 账号 1001 收藏「公章使用申请」并发起「证照使用申请」
    const rows = wrapper.findAll('.category-masonry .workflow-item.flow-row')
    await rows[0].find('button.star-btn').trigger('click')
    await rows[1].trigger('click')
    expect(wrapper.findAll('section.pinned-section .pinned-chip')).toHaveLength(2)

    // 切换至账号 1002：互不串台
    await wrapper.setProps({ userId: 1002 })
    expect(wrapper.find('section.pinned-section').exists()).toBe(false)
    expect(
      wrapper
        .findAll('.category-masonry .workflow-item.flow-row')[0]
        .find('button.star-btn')
        .classes()
    ).not.toContain('is-starred')
    await wrapper
      .findAll('.category-masonry .workflow-item.flow-row')[2]
      .find('button.star-btn')
      .trigger('click')
    expect(wrapper.findAll('section.pinned-section .pinned-chip')).toHaveLength(1)
    expect(wrapper.find('section.pinned-section .pinned-chip').text()).toContain('差旅费报销')

    // 切回账号 1001：恢复自有数据且不含 1002 的收藏
    await wrapper.setProps({ userId: 1001 })
    const chips1001 = wrapper.findAll('section.pinned-section .pinned-chip')
    expect(chips1001).toHaveLength(2)
    expect(chips1001.map((c) => c.text()).join(' ')).not.toContain('差旅费报销')

    // 权限收回：移除「公章使用申请」(wfId: 101) 后自动隐藏失效项
    const reducedGroups: FlowCateWfGroup[] = [
      {
        wfCateId: 1,
        wfCate: { cateName: '印章证照' },
        wfCount: 1,
        wfInfos: [{ wfId: 102, wfName: '证照使用申请', baseUrl: '/flow/licence/use', isCommon: 0 }]
      },
      SAMPLE_GROUPS[1]
    ]
    await wrapper.setProps({ categoryList: reducedGroups })
    const aliveChips = wrapper.findAll('section.pinned-section .pinned-chip')
    expect(aliveChips).toHaveLength(1)
    expect(aliveChips[0].text()).toContain('证照使用申请')
  })

  it('支持分类胶囊筛选、无匹配空态清空、isMod 流程模板模式与 FlowNewView 聚焦联动', async () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: { activeType: 0, categoryList: SAMPLE_GROUPS, loading: false, userId: 1001 },
      global: { plugins: [ElementPlus] }
    })

    // 收藏一项后再点分类胶囊筛选：命中该分类且筛选态隐藏顶部常用条
    await wrapper
      .findAll('.category-masonry .workflow-item.flow-row')[0]
      .find('button.star-btn')
      .trigger('click')
    expect(wrapper.find('section.pinned-section').exists()).toBe(true)
    await wrapper.findAll('.category-pills .category-pill')[2].trigger('click')
    expect(wrapper.findAll('.category-masonry .workflow-item.flow-row')).toHaveLength(1)
    expect(wrapper.find('.category-masonry .workflow-item.flow-row').text()).toContain('差旅费报销')
    expect(wrapper.find('section.pinned-section').exists()).toBe(false)

    // 流程模板模式 (isMod: true) 与无匹配空态清空筛选
    const modGroups: FlowModCateWfGroup[] = [
      {
        cateModId: 9,
        wfCate: { cateName: '通用模板' },
        wfCount: 1,
        wfInfos: [{ wfModId: 901, wfName: '审批模板A', baseUrl: '/flow/mod-a' }]
      }
    ]
    const modWrapper = mount(FlowCategoryLaunchGrid, {
      props: { activeType: 0, categoryList: modGroups, isMod: true, userId: 1001 },
      global: { plugins: [ElementPlus] }
    })
    expect(modWrapper.find('.hall-title').text()).toBe('新建流程模板')
    await modWrapper.find('#flow-hall-search').setValue('不存在流程')
    expect(modWrapper.find('.hall-empty-card').text()).toContain('未找到匹配的流程模板')
    await modWrapper.find('button.hall-reset-btn').trigger('click')
    expect(modWrapper.findAll('.category-masonry .workflow-item.flow-row')).toHaveLength(1)

    // FlowNewView 响应 query.focusSearch=1 与 query.q 自动聚焦搜索框（验证 defineExpose focusSearch）
    routeState.query = { focusSearch: '1', q: '公章' }
    vi.spyOn(centerApi, 'listCateWfApi').mockResolvedValue(SAMPLE_GROUPS)
    const viewWrapper = mount(FlowNewView, {
      attachTo: document.body,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const inputEl = viewWrapper.find('#flow-hall-search').element as HTMLInputElement
    expect(inputEl.value).toBe('公章')
    expect(document.activeElement).toBe(inputEl)
    viewWrapper.unmount()
  })
})
