import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import FlowLogPanel from '@/flow/components/FlowLogPanel.vue'
import TaskLogDialog from '@/flow/components/TaskLogDialog.vue'
import BackDirectDialog from '@/flow/components/BackDirectDialog.vue'
import SelDealManDialog from '@/flow/components/SelDealManDialog.vue'
import RelaProcDialog from '@/flow/components/RelaProcDialog.vue'
import * as flowInstApi from '@/api/flow/inst'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'

const mockPush = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush
  })
}))

describe('流程日志与三大公共弹窗 (flow-dialogs-and-log)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  })

  it('FlowLogPanel：procInstId > 0 时分页拉取日志明细', async () => {
    const pageLogSpy = vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [
        {
          actName: '填写申请单',
          dealUserName: '张三',
          actionName: '提交',
          createTime: '2026-10-13 09:00:00',
          dealTime: '2026-10-13 09:10:00',
          useTime: '10分钟',
          suggest: '同意申请'
        }
      ],
      total: 1,
      pageSize: 10,
      pages: 1
    })

    const wrapper = mount(FlowLogPanel, {
      props: {
        procInstId: 1001
      }
    })

    await flushPromises()
    expect(pageLogSpy).toHaveBeenCalledWith({
      procInstId: 1001,
      pageNo: 1,
      pageSize: 10
    })
    expect(wrapper.text()).toContain('填写申请单')
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('同意申请')
  })

  it('FlowLogPanel：procInstId <= 0 时不发请求，清空表格', async () => {
    const pageLogSpy = vi.spyOn(flowInstApi, 'pageProcTaskLogApi')

    const wrapper = mount(FlowLogPanel, {
      props: {
        procInstId: 0
      }
    })

    await flushPromises()
    expect(pageLogSpy).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('暂无流程日志')
  })

  it('TaskLogDialog：加载单环节任务日志并展示详情', async () => {
    const actLogSpy = vi.spyOn(flowInstApi, 'listActTaskLogApi').mockResolvedValue([
      {
        actName: '部门经理审核',
        dealUserName: '王经理',
        actionName: '审核通过',
        createTime: '2026-10-14 10:00',
        dealTime: '2026-10-14 10:30',
        useTime: '30分钟',
        suggest: '情况属实，准予休假'
      }
    ])

    const wrapper = mount(TaskLogDialog, {
      props: {
        modelValue: true,
        procInstId: 2002,
        actId: 3003,
        appendToBody: false
      }
    })

    await flushPromises()
    expect(actLogSpy).toHaveBeenCalledWith({
      procInstId: 2002,
      actInstId: 3003
    })
    expect(wrapper.text()).toContain('部门经理审核')
    expect(wrapper.text()).toContain('王经理')
    expect(wrapper.text()).toContain('情况属实，准予休假')
  })

  it('BackDirectDialog：拉取可选节点，回退成功后派发 success 事件', async () => {
    const getActsSpy = vi.spyOn(flowInstApi, 'getRefundableActApi').mockResolvedValue([
      { key: 11, label: '环节一：部门初核' },
      { key: 12, label: '环节二：分管复核' }
    ])
    const backDirectSpy = vi.spyOn(flowInstApi, 'backDirectApi').mockResolvedValue({})

    const wrapper = mount(BackDirectDialog, {
      props: {
        modelValue: true,
        taskId: 888,
        appendToBody: false
      }
    })

    await flushPromises()
    expect(getActsSpy).toHaveBeenCalledWith({ taskId: 888 })

    // 验证退往节点列表拉取成功
    const vm = wrapper.vm as unknown as {
      toActInstId: number | string
      note: string
      actList: flowInstApi.RefundableActItem[]
      onConfirm: () => Promise<void>
    }
    expect(vm.actList.length).toBe(2)
    expect(vm.actList[0].label).toBe('环节一：部门初核')

    // 选中退往节点并输入原因
    vm.toActInstId = 11
    vm.note = '信息补充不完整，请补充凭证'

    await vm.onConfirm()
    await flushPromises()

    expect(backDirectSpy).toHaveBeenCalledWith({
      taskId: 888,
      toActInstId: 11,
      note: '信息补充不完整，请补充凭证'
    })
    expect(wrapper.emitted('success')).toBeTruthy()
  })

  it('SelDealManDialog：查询员工列表并在确认时派发已选人员', async () => {
    const pageStaffSpy = vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [
        {
          staffId: 501,
          staffName: '李四',
          stationName: '项目经理'
        }
      ],
      total: 1,
      pageSize: 200000,
      pages: 1
    })

    const wrapper = mount(SelDealManDialog, {
      props: {
        modelValue: true,
        appendToBody: false
      }
    })

    await flushPromises()
    expect(pageStaffSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        hasUser: 1,
        state: 1,
        deleteMark: 0
      })
    )
    expect(wrapper.text()).toContain('李四')
    expect(wrapper.text()).toContain('项目经理')

    // 选择员工并点击确认
    const vm = wrapper.vm as unknown as {
      selectedStaff: staffApi.StaffItem | null
      onConfirm: () => void
    }
    vm.selectedStaff = { staffId: 501, staffName: '李四' }
    vm.onConfirm()

    expect(wrapper.emitted('confirm')).toBeTruthy()
    expect(wrapper.emitted('confirm')![0]).toEqual([{ staffId: 501, staffName: '李四' }])
  })

  it('RelaProcDialog：根据 bidId 查询并在行点击时执行 ?? "" 空值保护跳转 (D22)', async () => {
    const listBidSpy = vi.spyOn(flowInstApi, 'listBidProcApi').mockResolvedValue([
      {
        wfInstId: 101,
        procInstId: 202,
        tacheCode: 'audit',
        taskId: 303,
        isH: 1,
        userId: 404,
        wfCateName: '经营流程',
        wfName: '投标申请',
        wfTitle: '江西南昌路面工程投标',
        createMan: '王五',
        createTime: '2026-10-10 14:00',
        baseUrl: '/flow/bidApply'
      }
    ])

    const wrapper = mount(RelaProcDialog, {
      props: {
        modelValue: true,
        bidId: 99,
        appendToBody: false
      }
    })

    await flushPromises()
    expect(listBidSpy).toHaveBeenCalledWith({ bidId: 99 })
    expect(wrapper.text()).toContain('江西南昌路面工程投标')
    expect(wrapper.text()).toContain('已归档')

    // 点击行触发跳转
    const vm = wrapper.vm as unknown as { onRowClick: (row: flowInstApi.RelaProcItem) => void }
    vm.onRowClick({
      wfInstId: 101,
      procInstId: undefined, // 测试 undefined 是否回退为空字符串
      tacheCode: 'audit',
      taskId: 303,
      isH: 1,
      userId: 404,
      baseUrl: '/flow/bidApply'
    })

    expect(mockPush).toHaveBeenCalledWith(
      '/flow/bidApply?wfInstId=101&procInstId=&tacheCode=audit&taskId=303&isH=1&userId=404'
    )
  })
})
