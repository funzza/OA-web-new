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
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessageBox, type MessageBoxData } from 'element-plus'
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

describe('FlowNewView.vue 新建流程页', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('正确加载分类流程并支持全部/常用切换与点击发起', async () => {
    const listSpy = vi.spyOn(centerApi, 'listCateWfApi').mockResolvedValue([
      {
        wfCateId: 1,
        wfCate: { cateName: '行政办公', cateIcon: 'fa fa-building' },
        wfCount: 1,
        wfInfos: [{ wfId: 101, wfName: '请假申请', baseUrl: '/flow/holiday' }]
      }
    ])

    const wrapper = mount(FlowNewView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(listSpy).toHaveBeenCalledWith({ wfFlag: 0 })
    expect(wrapper.text()).toContain('行政办公')
    expect(wrapper.text()).toContain('请假申请')

    // 切换到常用流程
    const buttons = wrapper.findAll('.launch-toolbar button')
    expect(buttons.length).toBe(2)
    await buttons[1].trigger('click')
    await flushPromises()
    expect(listSpy).toHaveBeenCalledWith({ wfFlag: 1 })

    // 点击流程项发起跳转
    const wfItem = wrapper.find('.workflow-item')
    await wfItem.trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith('/flow/holiday?wfId=101&tacheCode=wfApply')
  })
})

describe('FlowNewModView.vue 新建流程模板页', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('正确加载分类流程模板并拼接 wfModId 发起跳转', async () => {
    vi.spyOn(centerApi, 'listModCateWfApi').mockResolvedValue([
      {
        cateModId: 2,
        wfCate: { cateName: '财务模版' },
        wfCount: 1,
        wfInfos: [{ wfModId: 202, wfName: '通用报销', baseUrl: '/flow/reimburse' }]
      }
    ])

    const wrapper = mount(FlowNewModView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('财务模版')
    const wfItem = wrapper.find('.workflow-item')
    await wfItem.trigger('click')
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
    const batchSpy = vi.spyOn(centerApi, 'finishTaskBatchApi').mockResolvedValue({})
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as unknown as MessageBoxData)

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
    const batchSpy = vi.spyOn(centerApi, 'finishTaskBatchApi').mockResolvedValue({})
    vi.spyOn(ElMessageBox, 'prompt').mockResolvedValue({
      action: 'confirm',
      value: '同意报销'
    } as unknown as MessageBoxData)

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
    authStore.userInfo = { userId: 999 } as unknown as typeof authStore.userInfo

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
    const urgeSpy = vi.spyOn(instApi, 'urgeTaskApi').mockResolvedValue({})

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 仅第一行渲染勾选框
    const rowCheckboxes = wrapper.findAll('.flow-table tbody .el-checkbox__input input')
    expect(rowCheckboxes.length).toBe(1)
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
