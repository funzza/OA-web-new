/**
 * 流程中心列表页 Wave 3 精修单元测试（P1-3 & P2-4）
 * 覆盖：
 * - flowCenterPure 新增纯函数（resolveFlowCenterMeta / isFlowArchived / formatFlowCell / resolveFlowStateTone）
 * - FlowCenterListView 流程名称列纠偏（展示 wfName 而非重复渲染 wfTitle）
 * - 空单元格兜底 "—" 与语义化状态徽章
 * - 待办展开高级筛选隐藏顶栏重复查询按钮、按钮层级收敛（无杂色 danger/success/warning 滥用）
 * - 标准分页器每页条数切换重新拉取列表
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElPagination } from 'element-plus'
import FlowCenterListView from '@/modules/flow/center/views/FlowCenterListView.vue'
import {
  formatFlowCell,
  isFlowArchived,
  resolveFlowCenterMeta,
  resolveFlowStateTone
} from '@/modules/flow/center/utils/flowCenterPure'
import * as centerApi from '@/api/flow/center'
import * as taskApi from '@/api/flow/task'

const routerPushMock = vi.fn()
const routeState = {
  path: '/flow/waitdeal',
  query: {} as Record<string, string>
}

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ push: routerPushMock })
}))

describe('flowCenterPure 列表展示辅助纯函数', () => {
  it('resolveFlowCenterMeta 按五合一类型返回对应页头标题与副标题', () => {
    expect(resolveFlowCenterMeta(1).title).toBe('我的请求')
    expect(resolveFlowCenterMeta(2).title).toBe('已办事宜')
    expect(resolveFlowCenterMeta(3).title).toBe('待办事宜')
    expect(resolveFlowCenterMeta(4).title).toBe('查询流程')
    expect(resolveFlowCenterMeta(5).title).toBe('流程监控')
  })

  it('isFlowArchived 严格防御 Jackson null -> "" 陷阱', () => {
    expect(isFlowArchived(1)).toBe(true)
    expect(isFlowArchived('1')).toBe(true)
    expect(isFlowArchived(0)).toBe(false)
    expect(isFlowArchived('')).toBe(false)
    expect(isFlowArchived(null)).toBe(false)
    expect(isFlowArchived(undefined)).toBe(false)
  })

  it('formatFlowCell 空值与空白串统一兜底为 "—"', () => {
    expect(formatFlowCell('宏发路桥')).toBe('宏发路桥')
    expect(formatFlowCell('  离职申请  ')).toBe('离职申请')
    expect(formatFlowCell('')).toBe('—')
    expect(formatFlowCell('   ')).toBe('—')
    expect(formatFlowCell(null)).toBe('—')
    expect(formatFlowCell(undefined)).toBe('—')
  })

  it('resolveFlowStateTone 精确映射进行中/已归档/取消/失败语义色标', () => {
    expect(resolveFlowStateTone({ processState: 2, processStateName: '流程中', isH: 0 })).toBe(
      'running'
    )
    expect(resolveFlowStateTone({ processState: 1, processStateName: '结束', isH: 1 })).toBe('done')
    expect(resolveFlowStateTone({ processState: 4, processStateName: '取消', isH: 1 })).toBe(
      'canceled'
    )
    expect(resolveFlowStateTone({ processState: 3, processStateName: '生成失败', isH: 0 })).toBe(
      'error'
    )
    expect(resolveFlowStateTone({ processState: '', processStateName: '', isH: 1 })).toBe('done')
    expect(resolveFlowStateTone({ processState: '', processStateName: '', isH: '' })).toBe(
      'neutral'
    )
  })
})

describe('FlowCenterListView.vue 列表视觉与交互精修', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    routeState.path = '/flow/waitdeal'
    routeState.query = {}

    vi.spyOn(centerApi, 'listFlowCateApi').mockResolvedValue([
      { wfCateId: 1, cateName: '人力资源类' }
    ])
    vi.spyOn(centerApi, 'listWfInfoApi').mockResolvedValue([{ wfId: 11, wfName: '离职申请' }])
  })

  it('流程名称与流程标题分列展示不重复，归档空字段渲染 "—"，状态列渲染语义标签', async () => {
    routeState.path = '/flow/dealed'
    vi.spyOn(taskApi, 'pageDealedTaskApi').mockResolvedValue({
      list: [
        {
          wfInstId: 10,
          entName: '宏发路桥',
          wfCateName: '人力资源类',
          wfName: '离职申请',
          wfTitle: '内部系统管理员_离职申请',
          isH: 0,
          createMan: '内部系统管理员',
          createTime: '2026-11-20 11:25:22',
          actName: '填写申请单',
          userName: '内部系统管理员',
          processState: 2,
          processStateName: '流程中'
        },
        {
          wfInstId: 11,
          entName: '宏发路桥',
          wfCateName: '信息发布类',
          wfName: '公司新闻',
          wfTitle: '内部系统管理员_公司新闻',
          isH: 1,
          createMan: '内部系统管理员',
          createTime: '2026-11-22 19:00:59',
          actName: '',
          userName: '',
          processState: 4,
          processStateName: '取消'
        }
      ],
      total: 2,
      pages: 1
    })

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 轻量化页头与条数徽章
    expect(wrapper.find('.header-title').text()).toBe('已办事宜')
    expect(wrapper.find('.total-badge').text()).toContain('2')

    // 流程名称列显示 wfName，不重复渲染 wfTitle
    const wfNameCells = wrapper.findAll('.flow-name-text')
    expect(wfNameCells[0].text()).toBe('离职申请')
    expect(wfNameCells[1].text()).toBe('公司新闻')

    const wfTitleCells = wrapper.findAll('.flow-title-link')
    expect(wfTitleCells[0].text()).toBe('内部系统管理员_离职申请')

    // 空节点与空处理人统一兜底为 "—"
    const emptyCells = wrapper.findAll('.cell-empty')
    expect(emptyCells.length).toBeGreaterThanOrEqual(2)
    expect(emptyCells.every((c) => c.text() === '—')).toBe(true)

    // 语义化状态标签
    const stateTags = wrapper.findAll('.flow-state-tag')
    expect(stateTags).toHaveLength(2)
    expect(stateTags[0].classes()).toContain('is-running')
    expect(stateTags[1].classes()).toContain('is-canceled')
  })

  it('待办页收敛杂色按钮，且展开高级筛选后隐藏顶栏重复查询按钮', async () => {
    routeState.path = '/flow/waitdeal'
    const waitSpy = vi.spyOn(taskApi, 'pageWaitDealTaskApi').mockResolvedValue({
      list: [{ taskId: 101, wfName: '离职申请', wfTitle: '内部系统管理员_离职申请', isH: 0 }],
      total: 15,
      pages: 2
    })

    const wrapper = mount(FlowCenterListView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 批量按钮收敛：批量审批 primary、批量知晓不再使用 danger 红
    const toolbarBtns = wrapper.findAll('.table-toolbar button')
    const approveBtn = toolbarBtns.find((b) => b.text().includes('批量审批'))
    const knowBtn = toolbarBtns.find((b) => b.text().includes('批量知晓'))
    expect(approveBtn?.classes()).toContain('el-button--primary')
    expect(knowBtn?.classes()).not.toContain('el-button--danger')

    // 初始收起高级筛选时，顶栏显示查询按钮；高级筛选按钮不用刺眼绿色 success
    expect(wrapper.find('.top-search-btn').exists()).toBe(true)
    const advBtn = wrapper.findAll('.top-right button').find((b) => b.text().includes('高级筛选'))
    expect(advBtn?.classes()).not.toContain('el-button--success')

    // 展开高级筛选后，顶栏查询按钮隐藏，避免双蓝查询按钮并存
    await advBtn!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.top-search-btn').exists()).toBe(false)

    // 重置按钮收敛为中性线框，不用亮橙 warning
    const resetBtn = wrapper
      .findAll('.action-buttons-left button')
      .find((b) => b.text().includes('重置'))
    expect(resetBtn?.classes()).not.toContain('el-button--warning')

    // 标准分页器支持切换每页条数并重新请求
    const pagination = wrapper.findComponent(ElPagination)
    expect(pagination.exists()).toBe(true)
    pagination.vm.$emit('size-change', 20)
    await flushPromises()
    expect(waitSpy).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 1, pageSize: 20 }))
  })
})
