/**
 * T-0106 专项单测：新建流程大厅精修（去双 `/`、首次标星气泡、3 列紧凑网格、深色未标星对比度）
 * 与流程中心 5 列表 / 流程监控 P0-5（全选与禁用 Tooltip、列宽、全页签标题搜索、OaTable error/@retry）
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElTooltip } from 'element-plus'
import { createMockUserInfo } from '../../../../helpers'
import { resetPlatformStorageForTest } from '@/core/platform/storage'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'
import FlowCategoryLaunchGrid from '@/modules/flow/center/components/FlowCategoryLaunchGrid.vue'
import FlowCenterListView from '@/modules/flow/center/views/FlowCenterListView.vue'
import { buildFlowHallStarTipKey } from '@/modules/flow/center/composables/useFlowHallStarTip'
import OaTable from '@/components/table/OaTable.vue'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import * as centerApi from '@/api/flow/center'
import * as taskApi from '@/api/flow/task'
import type { FlowCateWfGroup } from '@/api/flow/center'

const routerPushMock = vi.fn()
const routeState = {
  path: '/flow/control',
  query: {} as Record<string, string>
}

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ push: routerPushMock })
}))

const SAMPLE_GROUPS: FlowCateWfGroup[] = [
  {
    wfCate: { wfCateId: 1, cateName: '行政办公' },
    wfCount: 2,
    wfInfos: [
      { wfId: 101, wfName: '公章使用申请', baseUrl: '/flow/seal/use', isCommon: 1 },
      { wfId: 102, wfName: '用车申请', baseUrl: '/flow/car', isCommon: 0 }
    ]
  }
]

describe('T-0106 新建流程大厅精修（去 `/` 角标、首次标星气泡、3 列布局与星标对比度）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    resetPlatformStorageForTest()
    vi.clearAllMocks()
  })

  it('空闲态移除重复 `/` 角标但保留 [data-flow-search] 与 `/` 键盘聚焦逻辑，输入后保留 Esc / 回车直达角标', async () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      attachTo: document.body,
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false,
        isMod: false,
        userId: 101
      },
      global: { plugins: [ElementPlus] }
    })

    const searchInput = wrapper.find('#flow-hall-search[data-flow-search="true"]')
    expect(searchInput.exists()).toBe(true)
    expect(wrapper.find('.search-kbd').exists()).toBe(false)

    // 按 / 依然可聚焦页内搜索框
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
    await flushPromises()
    expect(document.activeElement).toBe(searchInput.element)

    // 输入多命中关键词展示 Esc 角标，唯一命中展示 ↵ 直达
    await searchInput.setValue('申请')
    expect(wrapper.find('.search-kbd').text()).toBe('Esc')
    await searchInput.setValue('公章')
    expect(wrapper.find('.search-kbd').text()).toContain('直达')

    wrapper.unmount()
  })

  it('首次进入展示标星轻提示气泡，点击关闭按 userId 持久化至 swStorage，多账号隔离且模板页不展示', async () => {
    const wrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false,
        isMod: false,
        userId: 201
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.hall-star-tip').exists()).toBe(true)
    await wrapper.find('.star-tip-close-btn').trigger('click')
    expect(wrapper.find('.hall-star-tip').exists()).toBe(false)
    expect(swStorage.get<boolean>(buildFlowHallStarTipKey(201))).toBe(true)

    // 同一用户重新进入不再展示
    const remountSameUser = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false,
        isMod: false,
        userId: 201
      },
      global: { plugins: [ElementPlus] }
    })
    expect(remountSameUser.find('.hall-star-tip').exists()).toBe(false)

    // 切换至未读用户 202：首次仍展示；首次标星后永久消失（取消标星也不复现）
    await remountSameUser.setProps({ userId: 202 })
    expect(remountSameUser.find('.hall-star-tip').exists()).toBe(true)
    const firstStarBtn = remountSameUser.find('.flow-wide-card button.star-btn')
    await firstStarBtn.trigger('click')
    expect(remountSameUser.find('.hall-star-tip').exists()).toBe(false)
    expect(swStorage.get<boolean>(buildFlowHallStarTipKey(202))).toBe(true)

    await firstStarBtn.trigger('click')
    expect(remountSameUser.find('.hall-star-tip').exists()).toBe(false)

    // 模板页（isMod: true）不展示该气泡
    const modWrapper = mount(FlowCategoryLaunchGrid, {
      props: {
        activeType: 0,
        categoryList: SAMPLE_GROUPS,
        loading: false,
        isMod: true,
        userId: 203
      },
      global: { plugins: [ElementPlus] }
    })
    expect(modWrapper.find('.hall-star-tip').exists()).toBe(false)
  })

  it('静态样式回归：≥ 1360px 升级为 3 列紧凑网格，未标星图标使用 var(--icon-tertiary)', () => {
    const gridScss = readFileSync(
      resolve(process.cwd(), 'src/modules/flow/center/components/flow-category-launch-grid.scss'),
      'utf8'
    )
    expect(gridScss).toMatch(
      /@media\s*\(min-width:\s*1360px\)[\s\S]*repeat\(3,\s*minmax\(0,\s*1fr\)\)/
    )

    const starVue = readFileSync(
      resolve(process.cwd(), 'src/modules/flow/center/components/FlowStarButton.vue'),
      'utf8'
    )
    expect(starVue).toContain('color: var(--icon-tertiary);')
  })
})

describe('T-0106 流程中心 5 列表与流程监控 P0-5 修复', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    routeState.path = '/flow/control'
    routeState.query = {}
    useAuthStore().userInfo = createMockUserInfo({ userId: 999 })

    vi.spyOn(centerApi, 'listFlowCateApi').mockResolvedValue([
      { wfCateId: 1, cateName: '综合办公' }
    ])
    vi.spyOn(centerApi, 'listWfInfoApi').mockResolvedValue([{ wfId: 11, wfName: '请假申请' }])
  })

  it('/flow/control 表头全选仅勾选可催办行，不可催办行禁用并带 Tooltip，顶栏禁用催办按钮带轻提示', async () => {
    vi.spyOn(centerApi, 'pageProcActApi').mockResolvedValue({
      list: [
        { wfInstId: 1, userId: 801, isH: 0, wfTitle: '可催办流程A' },
        { wfInstId: 2, userId: 802, isH: 0, wfTitle: '可催办流程B' },
        { wfInstId: 3, userId: 803, isH: 1, wfTitle: '已归档流程' },
        { wfInstId: 4, userId: 999, isH: 0, wfTitle: '本人处理流程' }
      ],
      total: 4,
      pages: 1
    })

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 顶栏禁用态催办按钮包裹 el-tooltip 轻提示
    const urgeBtn = wrapper.find('.table-toolbar button')
    expect((urgeBtn.element as HTMLButtonElement).disabled).toBe(true)
    const tooltips = wrapper.findAllComponents(ElTooltip)
    expect(
      tooltips.some((t) => String(t.props('content')).includes('请先勾选未归档且非本人处理的流程'))
    ).toBe(true)
    expect(tooltips.some((t) => t.props('content') === '已归档或当前处理人为本人，无需催办')).toBe(
      true
    )

    // 表头全选：勾选后仅选中 2 条可催办行
    const headerCheckbox = wrapper.find('.flow-table thead .el-checkbox__input input')
    expect(headerCheckbox.exists()).toBe(true)
    expect((headerCheckbox.element as HTMLInputElement).disabled).toBe(false)
    await headerCheckbox.setValue(true)
    await flushPromises()
    expect(wrapper.find('.selection-hint').text()).toContain('2')
    expect((urgeBtn.element as HTMLButtonElement).disabled).toBe(false)

    // 再次点击表头全选取消全选
    await headerCheckbox.setValue(false)
    await flushPromises()
    expect(wrapper.find('.selection-hint').exists()).toBe(false)
    expect((urgeBtn.element as HTMLButtonElement).disabled).toBe(true)
  })

  it('/flow/control 当前页全不可催办时，表头全选与行内选框均禁用且顶栏提示原因', async () => {
    vi.spyOn(centerApi, 'pageProcActApi').mockResolvedValue({
      list: [
        { wfInstId: 10, userId: 801, isH: 1, wfTitle: '全部已归档' },
        { wfInstId: 11, userId: 999, isH: 0, wfTitle: '全部本人处理' }
      ],
      total: 2,
      pages: 1
    })

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const headerCheckbox = wrapper.find('.flow-table thead .el-checkbox__input input')
    expect((headerCheckbox.element as HTMLInputElement).disabled).toBe(true)
    const rowInputs = wrapper.findAll('.flow-table tbody .el-checkbox__input input')
    expect(rowInputs).toHaveLength(2)
    expect(rowInputs.every((el) => (el.element as HTMLInputElement).disabled)).toBe(true)

    const tooltips = wrapper.findAllComponents(ElTooltip)
    expect(tooltips.some((t) => String(t.props('content')).includes('当前页无可催办流程'))).toBe(
      true
    )
  })

  it('全部 5 类流程列表均开放顶栏快捷标题搜索，并满足关键列宽预算', async () => {
    const emptyPage = { list: [], total: 0, pages: 1 }
    const reqSpy = vi.spyOn(centerApi, 'pageReqProcApi').mockResolvedValue(emptyPage)
    const dealedSpy = vi.spyOn(taskApi, 'pageDealedTaskApi').mockResolvedValue(emptyPage)
    const waitSpy = vi.spyOn(taskApi, 'pageWaitDealTaskApi').mockResolvedValue(emptyPage)
    const actSpy = vi.spyOn(centerApi, 'pageProcActApi').mockResolvedValue(emptyPage)

    const routes = [
      { path: '/flow/index', spy: reqSpy },
      { path: '/flow/dealed', spy: dealedSpy },
      { path: '/flow/waitdeal', spy: waitSpy },
      { path: '/flow/search', spy: actSpy },
      { path: '/flow/control', spy: actSpy }
    ]

    for (const item of routes) {
      routeState.path = item.path
      const wrapper = mount(FlowCenterListView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const keywordInput = wrapper.find('.keyword-search input')
      expect(keywordInput.exists()).toBe(true)
      await keywordInput.setValue('测试标题')
      await keywordInput.trigger('keyup.enter')
      await flushPromises()
      expect(item.spy).toHaveBeenLastCalledWith(expect.objectContaining({ wfTitle: '测试标题' }))

      // 核验关键表头列宽预算
      const columns = wrapper.findAllComponents({ name: 'ElTableColumn' })
      const findColWidth = (label: string): number => {
        const col = columns.find((c) => c.props().label === label)
        const colProps = col?.props()
        return Number(colProps?.width || colProps?.minWidth || 0)
      }
      expect(findColWidth('是否归档')).toBeGreaterThanOrEqual(90)
      expect(findColWidth('流程状态')).toBeGreaterThanOrEqual(92)
      expect(findColWidth('发起人')).toBeGreaterThanOrEqual(112)
      expect(findColWidth('当前处理人')).toBeGreaterThanOrEqual(112)

      wrapper.unmount()
    }
  })

  it('列表接口异常时透传 error 给 OaTable 渲染异常态，点击重试重新拉取并恢复', async () => {
    routeState.path = '/flow/control'
    const actSpy = vi
      .spyOn(centerApi, 'pageProcActApi')
      .mockRejectedValueOnce(new Error('后端查询超时'))
      .mockResolvedValueOnce({
        list: [{ wfInstId: 901, userId: 808, isH: 0, wfTitle: '恢复后的流程' }],
        total: 1,
        pages: 1
      })

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const oaTable = wrapper.findComponent(OaTable)
    expect(oaTable.exists()).toBe(true)
    expect(oaTable.props('error')).toBe('后端查询超时')
    expect(wrapper.findComponent(OaErrorState).exists()).toBe(true)

    oaTable.vm.$emit('retry')
    await flushPromises()

    expect(actSpy).toHaveBeenCalledTimes(2)
    expect(oaTable.props('error')).toBe(false)
    expect(wrapper.text()).toContain('恢复后的流程')
  })
})
