/**
 * 流程中心组件与页面交互单元测试
 * 覆盖：
 * - FlowNewView / FlowNewModView 全部/常用切换与发起跳转
 * - FlowCenterListView 五合一接口分发
 * - 待办批量审批/批量知晓单次调用 finishTaskBatchApi (LI-063)
 * - 催办勾选过滤与提交后状态彻底重置 (LI-064)
 * - 高级筛选与年份切换
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, type DOMWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { createMockUserInfo, mockElMessageBoxConfirm } from '../../../helpers'
import * as platformNav from '@/core/platform/navigation'
import { resetPlatformStorageForTest } from '@/core/platform/storage'
import FlowNewView from '@/modules/flow/center/views/FlowNewView.vue'
import FlowNewModView from '@/modules/flow/center/views/FlowNewModView.vue'
import FlowCenterListView from '@/modules/flow/center/views/FlowCenterListView.vue'
import FlowUrgeDialog from '@/modules/flow/center/components/FlowUrgeDialog.vue'
import * as centerApi from '@/api/flow/center'
import * as taskApi from '@/api/flow/task'
import * as instApi from '@/api/flow/inst'
import { useAuthStore } from '@/stores/auth'

const routerPushMock = vi.fn()
const currentRouteState = {
  path: '/flow/index',
  query: {} as Record<string, unknown>
}

vi.mock('vue-router', () => ({
  useRoute: () => currentRouteState,
  useRouter: () => ({ push: routerPushMock })
}))

function expectStarState(
  btn: DOMWrapper<Element>,
  starred: boolean,
  variant: 'card' | 'chip'
): void {
  const title = starred ? '取消收藏' : '收藏为常用'
  expect(btn.attributes('aria-pressed')).toBe(String(starred))
  expect(btn.attributes('title')).toBe(title)
  expect(btn.classes().includes('is-starred')).toBe(starred)
  expect(btn.classes()).toContain(`is-${variant}`)
  const svg = btn.find('svg.star-icon')
  expect(svg.attributes('stroke')).toBe('currentColor')
  expect(svg.attributes('fill')).toBe(starred ? 'currentColor' : 'none')
}

describe('FlowNewView.vue 新建流程页', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    resetPlatformStorageForTest()
    vi.clearAllMocks()
    currentRouteState.path = '/flow/new'
    currentRouteState.query = {}
    useAuthStore().userInfo = createMockUserInfo({ userId: 1001 })
  })

  it('挂载仅请求一次 wfFlag=0，切「我的常用」不重发请求，且规范化相对 baseUrl 发起跳转', async () => {
    const listSpy = vi.spyOn(centerApi, 'listCateWfApi').mockResolvedValue([
      {
        wfCate: { wfCateId: 1, cateName: '行政办公', cateIcon: 'fa fa-building' },
        wfCount: 3,
        wfInfos: [
          { wfId: 101, wfName: '请假申请', baseUrl: 'flow/holiday', isCommon: 1 },
          { wfId: 102, wfName: '出差申请', baseUrl: '#/flow/trip', isCommon: 0 },
          { wfId: 103, wfName: '用车申请', baseUrl: '/flow/car', isCommon: 0 }
        ]
      }
    ])

    const wrapper = mount(FlowNewView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(listSpy).toHaveBeenCalledTimes(1)
    expect(listSpy).toHaveBeenCalledWith({ wfFlag: 0 })
    expect(wrapper.find('.category-masonry').exists()).toBe(false)
    expect(wrapper.text()).toContain('行政办公')
    expect(wrapper.text()).toContain('请假申请')

    // 切换至「我的常用」不再重发 wfFlag: 1 请求
    const buttons = wrapper.findAll('.launch-toolbar button')
    expect(buttons).toHaveLength(2)
    await buttons[1].trigger('click')
    await flushPromises()
    expect(listSpy).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.hall-empty-card').exists()).toBe(true)

    // 切回全部流程：宽卡与置顶胶囊星标切换均不触发路由/外链跳转，点击卡片主体才规范化发起跳转
    const openSpy = vi.spyOn(platformNav, 'openExternalUrl').mockResolvedValue(true)
    await buttons[0].trigger('click')
    const cards = wrapper.findAll('.category-groups .workflow-item.flow-wide-card')
    expect(cards).toHaveLength(3)
    expectStarState(cards[0].find('button.star-btn'), false, 'card')
    await cards[0].find('button.star-btn').trigger('click')
    expectStarState(cards[0].find('button.star-btn'), true, 'card')
    const pinnedStar = wrapper.find('section.pinned-section .pinned-chip button.star-btn')
    expectStarState(pinnedStar, true, 'chip')
    await pinnedStar.trigger('click')
    expectStarState(cards[0].find('button.star-btn'), false, 'card')
    expect(routerPushMock).not.toHaveBeenCalled()
    expect(openSpy).not.toHaveBeenCalled()
    await cards[0].trigger('click')
    await cards[1].trigger('click')
    await cards[2].trigger('click')
    expect(routerPushMock).toHaveBeenNthCalledWith(1, '/flow/holiday?wfId=101&tacheCode=wfApply')
    expect(routerPushMock).toHaveBeenNthCalledWith(2, '/flow/trip?wfId=102&tacheCode=wfApply')
    expect(routerPushMock).toHaveBeenNthCalledWith(3, '/flow/car?wfId=103&tacheCode=wfApply')
  })

  it('剩余 2 条暂缓合同流程走 openExternalUrl 跳旧版，已解禁的 3 条合同流程走站内 router.push', async () => {
    const openSpy = vi.spyOn(platformNav, 'openExternalUrl').mockResolvedValue(true)
    const migratedList = [
      { wfId: 301, wfName: '合同用章新', baseUrl: '/flow/contractcachetapplynew' },
      { wfId: 303, wfName: '合同变更', baseUrl: '/flow/AlterationOfContract' },
      { wfId: 304, wfName: '劳务分包合同', baseUrl: '/flow/LaborSubcontract' }
    ]
    const deferredList = [
      { wfId: 302, wfName: '材料采购合同', baseUrl: '/flow/ProjectMaterialPurchaseContractApply' },
      { wfId: 305, wfName: '合同审批', baseUrl: '/flow/ContractApproval' }
    ]
    const allList = [...migratedList, ...deferredList]
    vi.spyOn(centerApi, 'listCateWfApi').mockResolvedValue([
      { wfCate: { wfCateId: 3, cateName: '合同管理' }, wfCount: allList.length, wfInfos: allList }
    ])

    const wrapper = mount(FlowNewView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const cards = wrapper.findAll('.category-groups .workflow-item.flow-wide-card')
    expect(cards).toHaveLength(allList.length)

    // 前 3 条已解禁：不显示旧版徽标，点击走 router.push
    for (let i = 0; i < migratedList.length; i++) {
      expect(cards[i].find('.legacy-badge').exists()).toBe(false)
      await cards[i].trigger('click')
      const item = migratedList[i]
      expect(routerPushMock).toHaveBeenNthCalledWith(
        i + 1,
        `${item.baseUrl}?wfId=${item.wfId}&tacheCode=wfApply`
      )
    }

    // 后 2 条仍暂缓：渲染旧版徽标，点击走 openExternalUrl 跳旧 OA
    for (let i = 0; i < deferredList.length; i++) {
      const card = cards[migratedList.length + i]
      expect(card.find('.legacy-badge').text()).toContain('旧版办理')
      await card.trigger('click')
      const item = deferredList[i]
      expect(openSpy).toHaveBeenNthCalledWith(
        i + 1,
        expect.stringMatching(
          new RegExp(`^/#${item.baseUrl}\\?wfId=${item.wfId}&tacheCode=wfApply$`, 'i')
        )
      )
    }
    expect(routerPushMock).toHaveBeenCalledTimes(migratedList.length)
    expect(openSpy).toHaveBeenCalledTimes(deferredList.length)
    const pinnedChips = () => wrapper.findAll('section.pinned-section .pinned-chip')
    expect(pinnedChips()).toHaveLength(allList.length)
    // 暂缓合同宽卡与置顶胶囊星标切换均不触发 openExternalUrl / routerPush
    const deferredCard = cards[migratedList.length]
    expectStarState(pinnedChips()[0].find('button.star-btn'), false, 'chip')
    await deferredCard.find('button.star-btn').trigger('click')
    expectStarState(deferredCard.find('button.star-btn'), true, 'card')
    expectStarState(pinnedChips()[0].find('button.star-btn'), true, 'chip')
    await pinnedChips()[0].find('button.star-btn').trigger('click')
    expectStarState(deferredCard.find('button.star-btn'), false, 'card')
    expect(openSpy).toHaveBeenCalledTimes(deferredList.length)
    expect(routerPushMock).toHaveBeenCalledTimes(migratedList.length)
  })
})

describe('FlowNewModView.vue 新建流程模板页', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    resetPlatformStorageForTest()
    vi.clearAllMocks()
    currentRouteState.path = '/flow/newmod'
    currentRouteState.query = {}
    useAuthStore().userInfo = createMockUserInfo({ userId: 1001 })
  })

  it('仅请求一次 wfFlag=0、切换「我的常用」不重发且拼接 wfModId 发起跳转', async () => {
    const listModSpy = vi.spyOn(centerApi, 'listModCateWfApi').mockResolvedValue([
      {
        wfCate: { cateModId: 2, cateName: '财务模版' },
        wfCount: 1,
        wfInfos: [{ wfModId: 202, wfName: '通用报销', baseUrl: '/flow/reimburse', isCommon: 1 }]
      }
    ])

    const wrapper = mount(FlowNewModView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(listModSpy).toHaveBeenCalledTimes(1)
    expect(listModSpy).toHaveBeenCalledWith({ wfFlag: 0 })
    expect(wrapper.find('.category-masonry').exists()).toBe(false)
    expect(wrapper.text()).toContain('财务模版')

    await wrapper.findAll('.launch-toolbar button')[1].trigger('click')
    await flushPromises()
    expect(listModSpy).toHaveBeenCalledTimes(1)

    await wrapper.findAll('.launch-toolbar button')[0].trigger('click')
    const modCard = wrapper.find('.category-groups .workflow-item.flow-wide-card')
    await modCard.find('button.star-btn').trigger('click')
    expectStarState(modCard.find('button.star-btn'), true, 'card')
    await wrapper.find('section.pinned-section .pinned-chip button.star-btn').trigger('click')
    expectStarState(modCard.find('button.star-btn'), false, 'card')
    expect(routerPushMock).not.toHaveBeenCalled()
    await modCard.trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith('/flow/reimburse?wfModId=202&tacheCode=wfApply')
  })
})

describe('FlowCenterListView.vue 五合一列表与批量操作', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    currentRouteState.path = '/flow/index'
    currentRouteState.query = {}

    vi.spyOn(centerApi, 'listFlowCateApi').mockResolvedValue([
      { wfCateId: 1, cateName: '综合办公' }
    ])
    vi.spyOn(centerApi, 'listWfInfoApi').mockResolvedValue([{ wfId: 11, wfName: '请假流程' }])
  })

  it('根据路由路径分发正确的接口：我的请求 (type = 1)', async () => {
    currentRouteState.path = '/flow/index'
    const reqSpy = vi.spyOn(centerApi, 'pageReqProcApi').mockResolvedValue({
      list: [{ wfInstId: 1, wfTitle: '我的请假单', isH: 0 }],
      total: 1,
      pages: 1
    })

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(reqSpy).toHaveBeenCalled()
    expect(wrapper.text()).toContain('我的请假单')
    expect(wrapper.text()).toContain('未归档')
  })

  it('待办事项 (type = 3)：批量知晓在循环外仅调用 1 次 finishTaskBatchApi (LI-063)', async () => {
    currentRouteState.path = '/flow/waitdeal'
    vi.spyOn(taskApi, 'pageWaitDealTaskApi').mockResolvedValue({
      list: [
        { taskId: 101, wfTitle: '待办任务1' },
        { taskId: 102, wfTitle: '待办任务2' }
      ],
      total: 2,
      pages: 1
    })
    const batchSpy = vi.spyOn(centerApi, 'finishTaskBatchApi').mockResolvedValue('')
    mockElMessageBoxConfirm()

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 勾选两个任务
    const checkboxes = wrapper.findAll('.flow-table tbody .el-checkbox__input input')
    expect(checkboxes.length).toBe(2)
    await checkboxes[0].trigger('change')
    await checkboxes[1].trigger('change')
    await flushPromises()

    // 点击批量知晓
    const batchButtons = wrapper.findAll('.table-toolbar button')
    const knowBtn = batchButtons.find((b) => b.text().includes('批量知晓'))
    expect(knowBtn).toBeDefined()
    await knowBtn!.trigger('click')
    await flushPromises()

    // 验证在循环外仅调用 1 次，携带完整数组
    expect(batchSpy).toHaveBeenCalledTimes(1)
    expect(batchSpy).toHaveBeenCalledWith([
      { taskId: 101, note: '知晓' },
      { taskId: 102, note: '知晓' }
    ])
  })

  it('待办事项 (type = 3)：批量审批在循环外仅调用 1 次 finishTaskBatchApi (LI-063)', async () => {
    currentRouteState.path = '/flow/waitdeal'
    vi.spyOn(taskApi, 'pageWaitDealTaskApi').mockResolvedValue({
      list: [
        { taskId: 301, wfTitle: '待办任务3' },
        { taskId: 302, wfTitle: '待办任务4' }
      ],
      total: 2,
      pages: 1
    })
    const batchSpy = vi.spyOn(centerApi, 'finishTaskBatchApi').mockResolvedValue('')
    vi.spyOn(ElMessageBox, 'prompt').mockResolvedValue(
      Object.assign('confirm' as const, { value: '同意报销', action: 'confirm' as const })
    )

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 勾选任务
    const checkboxes = wrapper.findAll('.flow-table tbody .el-checkbox__input input')
    expect(checkboxes.length).toBe(2)
    await checkboxes[0].trigger('change')
    await checkboxes[1].trigger('change')
    await flushPromises()

    // 点击批量审批
    const batchButtons = wrapper.findAll('.table-toolbar button')
    const approveBtn = batchButtons.find((b) => b.text().includes('批量审批'))
    expect(approveBtn).toBeDefined()
    await approveBtn!.trigger('click')
    await flushPromises()

    expect(batchSpy).toHaveBeenCalledTimes(1)
    expect(batchSpy).toHaveBeenCalledWith([
      { taskId: 301, note: '同意报销' },
      { taskId: 302, note: '同意报销' }
    ])
  })

  it('流程监控/查询 (type = 5)：催办勾选过滤与成功后彻底重置状态 (LI-064)', async () => {
    currentRouteState.path = '/flow/control'
    const authStore = useAuthStore()
    authStore.userInfo = createMockUserInfo({ userId: 999 })

    vi.spyOn(centerApi, 'pageProcActApi').mockResolvedValue({
      list: [
        // 允许催办：未归档、有 userId 且不是当前用户 999
        { wfInstId: 501, userId: 888, isH: 0, wfTitle: '可催办任务' },
        // 不允许催办：已归档
        { wfInstId: 502, userId: 888, isH: 1, wfTitle: '已归档任务' },
        // 不允许催办：处理人即当前用户 999
        { wfInstId: 503, userId: 999, isH: 0, wfTitle: '自己处理的任务' }
      ],
      total: 3,
      pages: 1
    })
    const urgeSpy = vi.spyOn(instApi, 'urgeTaskApi').mockResolvedValue('')

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 三行均渲染勾选框：仅第一行可勾选，后两行（已归档/处理人为本人）呈禁用态
    const rowCheckboxes = wrapper.findAll('.flow-table tbody .el-checkbox__input input')
    expect(rowCheckboxes.length).toBe(3)
    expect((rowCheckboxes[0].element as HTMLInputElement).disabled).toBe(false)
    expect((rowCheckboxes[1].element as HTMLInputElement).disabled).toBe(true)
    expect((rowCheckboxes[2].element as HTMLInputElement).disabled).toBe(true)
    await rowCheckboxes[0].trigger('change')
    await flushPromises()

    // 点击催办
    const urgeBtn = wrapper.find('.table-toolbar button')
    expect(urgeBtn.text()).toContain('催办')
    await urgeBtn.trigger('click')
    await flushPromises()

    // 弹窗确认
    const dialog = wrapper.findComponent(FlowUrgeDialog)
    expect(dialog.exists()).toBe(true)

    // 触发弹窗确认
    dialog.vm.$emit('confirm', { isSendSms: 0, content: '催办提醒' })
    await flushPromises()

    expect(urgeSpy).toHaveBeenCalledTimes(1)
    // 验证成功后弹窗关闭
    expect(dialog.props('modelValue')).toBe(false)
  })

  it('高级筛选联动与年份范围切换', async () => {
    currentRouteState.path = '/flow/search'
    const actSpy = vi.spyOn(centerApi, 'pageProcActApi').mockResolvedValue({
      list: [],
      total: 0,
      pages: 1
    })

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 展开高级筛选
    const advToggle = wrapper
      .findAll('.top-right button')
      .find((b) => b.text().includes('高级筛选'))
    await advToggle!.trigger('click')
    await flushPromises()

    // 年份范围切换按钮
    const yearBtn = wrapper
      .findAll('.action-buttons-right button')
      .find((b) => b.text().includes('全部数据') || b.text().includes('近一年数据'))
    expect(yearBtn).toBeDefined()
    await yearBtn!.trigger('click')
    await flushPromises()

    expect(actSpy).toHaveBeenCalled()
  })

  it('点击流程标题调用 router.push 查看详情', async () => {
    currentRouteState.path = '/flow/index'
    vi.spyOn(centerApi, 'pageReqProcApi').mockResolvedValue({
      list: [
        {
          baseUrl: '/flow/holiday',
          wfInstId: 101,
          procInstId: 202,
          tacheCode: 'audit',
          taskId: 303,
          isH: 0,
          userId: 404,
          wfTitle: '张三请假申请'
        }
      ],
      total: 1,
      pages: 1
    })

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const titleLink = wrapper.find('.flow-title-link')
    expect(titleLink.text()).toBe('张三请假申请')
    await titleLink.trigger('click')

    expect(routerPushMock).toHaveBeenCalledWith(
      '/flow/holiday?wfInstId=101&procInstId=202&tacheCode=audit&taskId=303&isH=0&userId=404'
    )
  })
})
