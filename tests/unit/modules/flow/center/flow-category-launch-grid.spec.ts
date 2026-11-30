import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, type DOMWrapper } from '@vue/test-utils'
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

const LONG_WF_NAME = '工程建设项目临时用章及跨部门联合审批备案申请表（含特殊资质核验）'

const SAMPLE_GROUPS: FlowCateWfGroup[] = [
  {
    wfCate: { wfCateId: 1, cateName: '印章证照' },
    wfCount: 2,
    wfInfos: [
      {
        wfId: 101,
        wfName: '公章使用申请',
        wfDesc: '公章使用申请',
        baseUrl: '/flow/seal/use',
        isCommon: 1
      },
      {
        wfId: 102,
        wfName: '证照使用申请',
        wfDesc: '营业执照原件外借与复印件盖章登记',
        baseUrl: '/flow/licence/use',
        isCommon: 0
      }
    ]
  },
  {
    wfCate: { wfCateId: 2, cateName: '财务报销' },
    wfCount: 1,
    wfInfos: [
      { wfId: 201, wfName: '差旅费报销', wfDesc: '财务报销', baseUrl: '/flow/travel', isCommon: 1 }
    ]
  }
]

const CONTRACT_MIX_GROUPS: FlowCateWfGroup[] = [
  ...SAMPLE_GROUPS,
  {
    wfCate: { wfCateId: 3, cateName: '合同管理' },
    wfCount: 1,
    wfInfos: [
      {
        wfId: 301,
        wfName: LONG_WF_NAME,
        wfDesc: '',
        baseUrl: '/flow/ContractApproval',
        isCommon: 1
      }
    ]
  }
]

function mountGrid(
  props: {
    activeType?: number
    categoryList?: (FlowCateWfGroup | FlowModCateWfGroup)[]
    loading?: boolean
    isMod?: boolean
    userId?: number | string | null
  },
  attachToBody = false
) {
  return mount(FlowCategoryLaunchGrid, {
    ...(attachToBody ? { attachTo: document.body } : {}),
    props: { activeType: 0, loading: false, isMod: false, userId: 1001, ...props },
    global: { plugins: [ElementPlus] }
  })
}

function expectStarBtnState(
  btn: DOMWrapper<Element>,
  starred: boolean,
  variant: 'card' | 'chip'
): void {
  const label = starred ? '取消收藏' : '收藏为常用'
  expect(btn.attributes('type')).toBe('button')
  expect(btn.attributes('aria-pressed')).toBe(String(starred))
  expect(btn.attributes('aria-label')).toBe(label)
  expect(btn.attributes('title')).toBe(label)
  expect(btn.classes().includes('is-starred')).toBe(starred)
  expect(btn.classes()).toContain(`is-${variant}`)
  expect(btn.classes()).not.toContain(variant === 'card' ? 'is-chip' : 'is-card')
  expect(btn.text()).not.toMatch(/[★☆]/)
  const svg = btn.find('svg.star-icon')
  expect(svg.exists()).toBe(true)
  expect(svg.attributes('aria-hidden')).toBe('true')
  expect(svg.attributes('stroke')).toBe('currentColor')
  expect(svg.attributes('fill')).toBe(starred ? 'currentColor' : 'none')
}

async function syncScope(
  wrapper: ReturnType<typeof mountGrid>,
  trigger: () => Promise<void>
): Promise<void> {
  const prev = wrapper.emitted('select-type')?.length ?? 0
  await trigger()
  const emitted = wrapper.emitted('select-type')
  if (emitted && emitted.length > prev) {
    const nextType = emitted[emitted.length - 1]?.[0]
    if (typeof nextType === 'number') await wrapper.setProps({ activeType: nextType })
  }
}

describe('FlowCategoryLaunchGrid.vue 新建流程大厅组件（方案 A 双栏宽卡）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    resetPlatformStorageForTest()
    vi.clearAllMocks()
    routeState.query = {}
  })

  it('双栏工作台契约：左轻分类栏、去外框独立宽卡、零重复副标题、超长名完整展示与暂缓合同徽标', () => {
    const wrapper = mountGrid({ categoryList: CONTRACT_MIX_GROUPS })

    // 顶栏窄屏条 + 双栏工作台 + 左分类栏 + 右画布
    expect(wrapper.find('.flow-category-launch-grid').exists()).toBe(true)
    expect(wrapper.find('.hall-sticky-bar').exists()).toBe(true)
    expect(wrapper.find('.hall-workbench aside.flow-category-side-nav').exists()).toBe(true)
    expect(wrapper.find('.hall-workbench .hall-main').exists()).toBe(true)
    expect(wrapper.find('#flow-hall-search[data-flow-search="true"]').exists()).toBe(true)
    expect(wrapper.find('.hall-title').text()).toBe('新建流程')
    expect(wrapper.find('.hall-stats').text()).toContain('4')
    expect(wrapper.find('.hall-stats').text()).toContain('3')

    // 侧栏顶部 .launch-toolbar 严格只有 2 颗按钮：全部流程 / 我的常用
    const scopeButtons = wrapper.findAll('aside.flow-category-side-nav .launch-toolbar button')
    expect(scopeButtons).toHaveLength(2)
    expect(wrapper.findAll('.launch-toolbar button')).toHaveLength(2)
    expect(scopeButtons[0].text()).toContain('全部流程')
    expect(scopeButtons[0].text()).toContain('4')
    expect(scopeButtons[1].text()).toContain('我的常用')

    // 左侧业务分类按钮（含图标、名称与计数）
    const sideCats = wrapper.findAll('.side-category-list .side-category-btn')
    expect(sideCats).toHaveLength(3)
    expect(sideCats[0].find('.side-cat-icon svg').exists()).toBe(true)
    expect(sideCats[0].text()).toContain('印章证照')
    expect(sideCats[0].text()).toContain('2')

    // 已彻底移除旧瀑布流与文字行选择器，无本机记录时不铺开顶部常用区
    expect(wrapper.find('.category-masonry').exists()).toBe(false)
    expect(wrapper.find('.flow-row').exists()).toBe(false)
    expect(wrapper.find('.hall-rail').exists()).toBe(false)
    expect(wrapper.find('.density-switch').exists()).toBe(false)
    expect(wrapper.find('section.pinned-section').exists()).toBe(false)

    // 去外框分组 + 宽卡网格 + 独立宽卡
    expect(wrapper.findAll('.category-groups .category-section')).toHaveLength(3)
    const cards = wrapper.findAll(
      '.category-groups .category-card-grid .workflow-item.flow-wide-card'
    )
    expect(cards).toHaveLength(4)
    expect(cards[0].find('.card-cat-icon svg').exists()).toBe(true)
    expect(cards[0].find('.workflow-name').text()).toBe('公章使用申请')
    // 副标题去重：wfDesc 等于 wfName / 等于 cateName / 为空时均不渲染 .workflow-desc
    expect(cards[0].find('.workflow-desc').exists()).toBe(false)
    expect(cards[2].find('.workflow-desc').exists()).toBe(false)
    expect(cards[3].find('.workflow-desc').exists()).toBe(false)
    // 仅真实非空且不同于 wfName / cateName 的 wfDesc 才渲染 .workflow-desc
    expect(cards[1].find('.workflow-desc').text()).toBe('营业执照原件外借与复印件盖章登记')
    // 超长流程名完整渲染，暂缓合同显示旧版办理徽标
    expect(cards[3].find('.workflow-name').text()).toBe(LONG_WF_NAME)
    expect(cards[0].find('.legacy-badge').exists()).toBe(false)
    expect(cards[3].find('.legacy-badge').text()).toContain('旧版办理 ↗')
  })

  it('左侧单分类聚焦、跨全部分类即时搜索、/ 聚焦、回车直达与 Esc 恢复原选中分类', async () => {
    const wrapper = mountGrid({ categoryList: SAMPLE_GROUPS }, true)

    // 先点左侧「财务报销」，右侧仅聚焦渲染该分类（1 组 1 张卡）
    const sideCats = wrapper.findAll('.side-category-list .side-category-btn')
    await sideCats[1].trigger('click')
    expect(sideCats[1].classes()).toContain('is-active')
    expect(wrapper.findAll('.category-groups .category-section')).toHaveLength(1)
    expect(wrapper.findAll('.category-groups .workflow-item.flow-wide-card')).toHaveLength(1)
    expect(wrapper.find('.category-groups .workflow-name').text()).toBe('差旅费报销')

    // 按 / 快捷键聚焦搜索框
    const searchInput = wrapper.find('#flow-hall-search')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
    await flushPromises()
    expect(document.activeElement).toBe(searchInput.element)

    // 在「财务报销」选中态输入其他分类关键词「公章」：自动跨全部分类搜出并展示轻提示
    await searchInput.setValue('公章')
    const matchedCards = wrapper.findAll('.category-groups .workflow-item.flow-wide-card')
    expect(matchedCards).toHaveLength(1)
    expect(matchedCards[0].find('.workflow-name').text()).toBe('公章使用申请')
    expect(wrapper.find('mark.hall-mark').text()).toBe('公章')
    expect(wrapper.find('.cross-search-hint').text()).toContain('全部分类检索结果')
    expect(wrapper.find('.cross-search-hint').text()).toContain('匹配 1 项')
    expect(wrapper.find('.search-kbd').text()).toContain('直达')

    // 单命中回车直达触发 launch
    await searchInput.trigger('keydown.enter')
    expect(wrapper.emitted('launch')).toHaveLength(1)
    expect(wrapper.emitted('launch')?.[0]?.[0]).toEqual(SAMPLE_GROUPS[0].wfInfos?.[0])

    // 按 Esc 清空后自动恢复回原选中的「财务报销」单分类视图
    await searchInput.trigger('keydown.esc')
    expect((searchInput.element as HTMLInputElement).value).toBe('')
    expect(wrapper.find('.cross-search-hint').exists()).toBe(false)
    expect(sideCats[1].classes()).toContain('is-active')
    expect(wrapper.findAll('.category-groups .category-section')).toHaveLength(1)
    expect(wrapper.find('.category-groups .workflow-name').text()).toBe('差旅费报销')

    // 切至「我的常用」（因刚回车发起过「公章使用申请」故展示 1 项），再点左侧「印章证照」无缝切回并聚焦
    await syncScope(wrapper, () => wrapper.findAll('.launch-toolbar button')[1].trigger('click'))
    expect(wrapper.find('.common-panel').exists()).toBe(true)
    expect(wrapper.findAll('.common-list .workflow-item.flow-wide-card')).toHaveLength(1)
    await syncScope(wrapper, () => sideCats[0].trigger('click'))
    expect(wrapper.find('.common-panel').exists()).toBe(false)
    expect(sideCats[0].classes()).toContain('is-active')
    expect(wrapper.findAll('.category-groups .workflow-item.flow-wide-card')).toHaveLength(2)

    wrapper.unmount()
  })

  it('支持星标收藏(@click.stop)、发起记入最近、收藏优先合并排序与超 8 项折收/展开', async () => {
    const wrapper = mountGrid({ categoryList: SAMPLE_GROUPS })
    const wideCards = () => wrapper.findAll('.category-groups .workflow-item.flow-wide-card')
    const pinnedChips = () => wrapper.findAll('section.pinned-section .pinned-chip')

    // 宽卡星标未收藏 -> 点击收藏(@click.stop 不误触发 launch) -> 已收藏 SVG 与无障碍语义
    expectStarBtnState(wideCards()[1].find('button.star-btn'), false, 'card')
    await wideCards()[1].find('button.star-btn').trigger('click')
    expect(wrapper.emitted('launch')).toBeUndefined()
    expectStarBtnState(wideCards()[1].find('button.star-btn'), true, 'card')

    // 发起「公章使用申请」1 次、「差旅费报销」2 次 -> 收藏置顶 + 其余按频次降序
    await wideCards()[0].trigger('click')
    await wideCards()[2].trigger('click')
    await wideCards()[2].trigger('click')
    expect(wrapper.emitted('launch')).toHaveLength(3)
    expect(pinnedChips().map((c) => c.text())).toEqual([
      expect.stringContaining('证照使用申请'),
      expect.stringContaining('差旅费报销'),
      expect.stringContaining('公章使用申请')
    ])
    // 置顶区同时覆盖已收藏项与仅最近发起未收藏项星标语义
    expectStarBtnState(pinnedChips()[0].find('button.star-btn'), true, 'chip')
    expectStarBtnState(pinnedChips()[1].find('button.star-btn'), false, 'chip')

    // 点击置顶胶囊星标收藏「公章使用申请」：不冒泡触发 launch，置顶于最近项之前且同步宽卡态
    await pinnedChips()[2].find('button.star-btn').trigger('click')
    expect(wrapper.emitted('launch')).toHaveLength(3)
    expect(pinnedChips().map((c) => c.text())).toEqual([
      expect.stringContaining('证照使用申请'),
      expect.stringContaining('公章使用申请'),
      expect.stringContaining('差旅费报销')
    ])
    expectStarBtnState(pinnedChips()[1].find('button.star-btn'), true, 'chip')
    expectStarBtnState(wideCards()[0].find('button.star-btn'), true, 'card')

    // 取消收藏未发起项「证照使用申请」移出常用；点击置顶胶囊主体才触发 launch，再点其星标取消不冒泡
    await wideCards()[1].find('button.star-btn').trigger('click')
    expectStarBtnState(wideCards()[1].find('button.star-btn'), false, 'card')
    expect(pinnedChips()).toHaveLength(2)
    await pinnedChips()[0].trigger('click')
    expect(wrapper.emitted('launch')).toHaveLength(4)
    expect(wrapper.emitted('launch')?.[3]?.[0]).toEqual(SAMPLE_GROUPS[0].wfInfos?.[0])
    await pinnedChips()[0].find('button.star-btn').trigger('click')
    expect(wrapper.emitted('launch')).toHaveLength(4)
    expectStarBtnState(
      pinnedChips()
        .find((c) => c.text().includes('公章使用申请'))!
        .find('button.star-btn'),
      false,
      'chip'
    )

    // 超 8 项默认折收至 8 项，支持展开全部 / 收起
    const manyGroups: FlowCateWfGroup[] = [
      {
        wfCate: { wfCateId: 10, cateName: '高频测试类' },
        wfCount: 10,
        wfInfos: Array.from({ length: 10 }, (_, idx) => ({
          wfId: 500 + idx,
          wfName: `测试流程${idx + 1}`,
          baseUrl: `/flow/demo-${idx + 1}`,
          isCommon: 1
        }))
      }
    ]
    const manyWrapper = mountGrid({ categoryList: manyGroups, userId: 2001 })
    expect(manyWrapper.find('section.pinned-section').exists()).toBe(false)
    for (const card of manyWrapper.findAll('.category-groups .workflow-item.flow-wide-card')) {
      await card.find('button.star-btn').trigger('click')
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

  it('「我的常用」支持空态引导返回、宽卡渲染（无重复分类副标题）与清空最近记录', async () => {
    const wrapper = mountGrid({ categoryList: SAMPLE_GROUPS })

    await syncScope(wrapper, () => wrapper.findAll('.launch-toolbar button')[1].trigger('click'))
    expect(wrapper.find('.hall-empty-card').text()).toContain(
      '点击任意流程右侧 ☆ 收藏为个人常用，发起过的流程也会自动记入本机'
    )
    await syncScope(wrapper, () => wrapper.find('.hall-view-all-btn').trigger('click'))
    const cards = wrapper.findAll('.category-groups .workflow-item.flow-wide-card')
    expect(cards).toHaveLength(3)

    // 收藏 1 项 + 发起 1 项，再切「我的常用」
    await cards[0].find('button.star-btn').trigger('click')
    await cards[2].trigger('click')
    await syncScope(wrapper, () => wrapper.findAll('.launch-toolbar button')[1].trigger('click'))

    expect(wrapper.find('section.pinned-section').exists()).toBe(false)
    const commonCards = wrapper.findAll('.common-list .workflow-item.flow-wide-card')
    expect(commonCards).toHaveLength(2)
    expect(commonCards[0].find('.workflow-desc').exists()).toBe(false)
    expect(commonCards[1].find('.workflow-desc').exists()).toBe(false)

    // 清空最近记录：仅保留手动收藏项
    await wrapper.find('button.clear-recents-btn').trigger('click')
    const remainCards = wrapper.findAll('.common-list .workflow-item.flow-wide-card')
    expect(remainCards).toHaveLength(1)
    expect(remainCards[0].text()).toContain('公章使用申请')
    expect(wrapper.find('button.clear-recents-btn').exists()).toBe(false)
  })

  it('切换 userId 完全隔离本机个人常用，权限收回/停用后自动隐藏失效项', async () => {
    const wrapper = mountGrid({ categoryList: SAMPLE_GROUPS, userId: 1001 })
    const cards = () => wrapper.findAll('.category-groups .workflow-item.flow-wide-card')

    await cards()[0].find('button.star-btn').trigger('click')
    await cards()[1].trigger('click')
    expect(wrapper.findAll('section.pinned-section .pinned-chip')).toHaveLength(2)

    // 切至账号 1002 互不串台
    await wrapper.setProps({ userId: 1002 })
    expect(wrapper.find('section.pinned-section').exists()).toBe(false)
    expect(cards()[0].find('button.star-btn').classes()).not.toContain('is-starred')
    await cards()[2].find('button.star-btn').trigger('click')
    expect(wrapper.findAll('section.pinned-section .pinned-chip')).toHaveLength(1)

    // 切回 1001 并收回「公章使用申请」权限后自动隐藏失效项
    await wrapper.setProps({ userId: 1001 })
    expect(wrapper.findAll('section.pinned-section .pinned-chip')).toHaveLength(2)
    const reducedGroups: FlowCateWfGroup[] = [
      {
        wfCate: { wfCateId: 1, cateName: '印章证照' },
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

  it('支持窄屏分类胶囊筛选、无匹配空态清空、isMod 流程模板模式与 FlowNewView 聚焦联动', async () => {
    const wrapper = mountGrid({ categoryList: SAMPLE_GROUPS })
    await wrapper
      .findAll('.category-groups .workflow-item.flow-wide-card')[0]
      .find('button.star-btn')
      .trigger('click')
    expect(wrapper.find('section.pinned-section').exists()).toBe(true)

    const finPill = wrapper
      .findAll('.category-pills .category-pill')
      .find((b) => b.text().includes('财务报销'))
    expect(finPill).toBeDefined()
    await finPill!.trigger('click')
    expect(wrapper.findAll('.category-groups .workflow-item.flow-wide-card')).toHaveLength(1)
    expect(wrapper.find('.category-groups .workflow-item.flow-wide-card').text()).toContain(
      '差旅费报销'
    )
    expect(wrapper.find('section.pinned-section').exists()).toBe(false)

    const modGroups: FlowModCateWfGroup[] = [
      {
        wfCate: { cateModId: 9, cateName: '通用模板' },
        wfCount: 1,
        wfInfos: [{ wfModId: 901, wfName: '审批模板A', baseUrl: '/flow/mod-a' }]
      }
    ]
    const modWrapper = mountGrid({ categoryList: modGroups, isMod: true })
    expect(modWrapper.find('.hall-title').text()).toBe('新建流程模板')
    await modWrapper.find('#flow-hall-search').setValue('不存在流程')
    expect(modWrapper.find('.hall-empty-card').text()).toContain('未找到匹配的流程模板')
    await modWrapper.find('button.hall-reset-btn').trigger('click')
    expect(modWrapper.findAll('.category-groups .workflow-item.flow-wide-card')).toHaveLength(1)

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
