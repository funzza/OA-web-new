/**
 * WfInstShow, WfModShow 与 FlowShell 页签 2 接入单元测试
 * 覆盖：
 * - WfInstShow: 接口调用、无有效 ID 提示、4 类节点点击日志拦截 vs 已过节点打开 TaskLogDialog
 * - WfModShow: modId 分支、wfId 分支、操作符优先级缺陷修复、无有效 ID 提示
 * - FlowShell 页签 2: 自动切换 WfInstShow / WfModShow / 空状态占位
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { ElMessage } from 'element-plus'
import WfInstShow from '@/flow/components/WfInstShow.vue'
import WfModShow from '@/flow/components/WfModShow.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import * as flowInstApi from '@/api/flow/inst'
import * as flowModApi from '@/api/flow/mod'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import { ActState, ActType } from '@/flow/diagram/types'

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn()
  })
}))

class MockResizeObserver {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}
globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver

describe('流程图只读查看组件与 FlowShell 页签 2 联动 (wf-inst-mod-show)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'info').mockImplementation(() => ({}) as never)
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(flowInstApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(flowInstApi, 'listActTaskLogApi').mockResolvedValue([])
    vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(flowInstApi, 'listBidProcApi').mockResolvedValue([])
    vi.spyOn(flowInstApi, 'listProjectProcApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
  })

  describe('WfInstShow 实例流程图组件', () => {
    const mockInstDetail = {
      procInstId: 9001,
      wfInstId: 8001,
      flowInfo: {
        id: 9001,
        type: 2,
        actInfos: [
          { actId: 1, actType: ActType.START, actName: '流程开始', actState: ActState.PASSED },
          { actId: 2, actType: ActType.TASK, actName: '申请人处理', actState: ActState.PASSED },
          { actId: 3, actType: ActType.TASK, actName: '部门审核', actState: ActState.CURRENT },
          { actId: 4, actType: ActType.TASK, actName: '领导审批', actState: ActState.WAIT },
          { actId: 5, actType: ActType.TASK, actName: '补偿节点', actState: ActState.FREEWAIT },
          { actId: 6, actType: ActType.END, actName: '流程结束', actState: ActState.WAIT }
        ],
        moveInfos: [
          { moveId: 101, fromActId: 1, toActId: 2 },
          { moveId: 102, fromActId: 2, toActId: 3 },
          { moveId: 103, fromActId: 3, toActId: 4 },
          { moveId: 104, fromActId: 4, toActId: 5 },
          { moveId: 105, fromActId: 5, toActId: 6 }
        ]
      }
    }

    it('Number(wfInstId) > 0 时正确拉取流程实例明细并保存 procInstId', async () => {
      const getSpy = vi.spyOn(flowInstApi, 'getProcInstDetailApi').mockResolvedValue(mockInstDetail)

      const wrapper = mount(WfInstShow, {
        props: {
          wfInstId: 8001,
          wfName: '请假申请'
        }
      })

      await flushPromises()

      expect(getSpy).toHaveBeenCalledWith({ wfInstId: 8001 })
      expect(wrapper.findComponent({ name: 'FlowDiagramCanvas' }).exists()).toBe(true)
    })

    it('!wfInstId 或 Number(wfInstId) <= 0 提示未找到流程图信息', async () => {
      const getSpy = vi.spyOn(flowInstApi, 'getProcInstDetailApi')
      mount(WfInstShow, {
        props: {
          wfInstId: 0
        }
      })

      await flushPromises()

      expect(getSpy).not.toHaveBeenCalled()
      expect(ElMessage.error).toHaveBeenCalledWith('未找到您要查看的流程图信息。')
    })

    it('节点点击：开始节点与结束节点提示系统自动处理', async () => {
      vi.spyOn(flowInstApi, 'getProcInstDetailApi').mockResolvedValue(mockInstDetail)

      const wrapper = mount(WfInstShow, {
        props: { wfInstId: 8001 }
      })
      await flushPromises()

      const canvas = wrapper.findComponent({ name: 'FlowDiagramCanvas' })

      // 点击开始节点
      canvas.vm.$emit('nodeClick', {
        id: '1',
        type: 'circle',
        x: 0,
        y: 0,
        text: { value: '流程开始' },
        properties: { actType: ActType.START, actState: ActState.PASSED }
      })
      expect(ElMessage.info).toHaveBeenCalledWith('流程开始任务系统自动处理，无日志可查阅。')

      // 点击结束节点
      canvas.vm.$emit('nodeClick', {
        id: '6',
        type: 'circle',
        x: 0,
        y: 0,
        text: { value: '流程结束' },
        properties: { actType: ActType.END, actState: ActState.WAIT }
      })
      expect(ElMessage.info).toHaveBeenCalledWith('流程结束任务系统自动处理，无日志可查阅。')
    })

    it('节点点击：正在处理与尚未抵达节点提示无日志', async () => {
      vi.spyOn(flowInstApi, 'getProcInstDetailApi').mockResolvedValue(mockInstDetail)

      const wrapper = mount(WfInstShow, {
        props: { wfInstId: 8001 }
      })
      await flushPromises()

      const canvas = wrapper.findComponent({ name: 'FlowDiagramCanvas' })

      // 正处理 (2)
      canvas.vm.$emit('nodeClick', {
        id: '3',
        type: 'rect',
        x: 0,
        y: 0,
        text: { value: '部门审核' },
        properties: { actType: ActType.TASK, actState: ActState.CURRENT }
      })
      expect(ElMessage.info).toHaveBeenCalledWith('流程活动正在处理，无日志可查阅。')

      // 未抵达 (6)
      canvas.vm.$emit('nodeClick', {
        id: '4',
        type: 'rect',
        x: 0,
        y: 0,
        text: { value: '领导审批' },
        properties: { actType: ActType.TASK, actState: ActState.WAIT }
      })
      expect(ElMessage.info).toHaveBeenCalledWith('流程活动尚未抵达该环节，无日志可查阅。')

      // 补偿等待 (7)
      canvas.vm.$emit('nodeClick', {
        id: '5',
        type: 'rect',
        x: 0,
        y: 0,
        text: { value: '补偿节点' },
        properties: { actType: ActType.TASK, actState: ActState.FREEWAIT }
      })
      expect(ElMessage.info).toHaveBeenCalledWith('流程活动尚未抵达该环节，无日志可查阅。')
    })

    it('节点点击：已过节点打开 TaskLogDialog 弹窗', async () => {
      vi.spyOn(flowInstApi, 'getProcInstDetailApi').mockResolvedValue(mockInstDetail)

      const wrapper = mount(WfInstShow, {
        props: { wfInstId: 8001 }
      })
      await flushPromises()

      const canvas = wrapper.findComponent({ name: 'FlowDiagramCanvas' })

      // 点击已过任务节点
      canvas.vm.$emit('nodeClick', {
        id: '2',
        type: 'rect',
        x: 0,
        y: 0,
        text: { value: '申请人处理' },
        properties: { actType: ActType.TASK, actState: ActState.PASSED }
      })

      await flushPromises()

      const logDialog = wrapper.findComponent({ name: 'TaskLogDialog' })
      expect(logDialog.props('modelValue')).toBe(true)
      expect(logDialog.props('procInstId')).toBe(9001)
      expect(logDialog.props('actId')).toBe('2')
    })
  })

  describe('WfModShow 模板流程图组件', () => {
    const mockModDetail = {
      modId: 1001,
      modName: '采购审批模板',
      nodeDataArray: JSON.stringify([
        { key: 'A', stepType: ActType.START, text: '开始', loc: '0 0' },
        { key: 'B', stepType: ActType.END, text: '结束', loc: '200 0' }
      ]),
      linkDataArray: JSON.stringify([{ lineId: 'L1', from: 'A', to: 'B' }])
    }

    it('modId > 0 时优先调用 getProcModDetailApi', async () => {
      const modSpy = vi.spyOn(flowModApi, 'getProcModDetailApi').mockResolvedValue(mockModDetail)
      const wfSpy = vi.spyOn(flowModApi, 'getProcModDetailByWfIdApi')

      mount(WfModShow, {
        props: {
          modId: 1001,
          wfId: 2002
        }
      })
      await flushPromises()

      expect(modSpy).toHaveBeenCalledWith({ modId: 1001 })
      expect(wfSpy).not.toHaveBeenCalled()
    })

    it('无有效 modId 但 wfId > 0 时调用 getProcModDetailByWfIdApi', async () => {
      const modSpy = vi.spyOn(flowModApi, 'getProcModDetailApi')
      const wfSpy = vi
        .spyOn(flowModApi, 'getProcModDetailByWfIdApi')
        .mockResolvedValue(mockModDetail)

      mount(WfModShow, {
        props: {
          modId: 0,
          wfId: 2002
        }
      })
      await flushPromises()

      expect(modSpy).not.toHaveBeenCalled()
      expect(wfSpy).toHaveBeenCalledWith({ wfId: 2002 })
    })

    it('运算符优先级修复：modId 与 wfId 均无效时提示错误并不发请求', async () => {
      const modSpy = vi.spyOn(flowModApi, 'getProcModDetailApi')
      const wfSpy = vi.spyOn(flowModApi, 'getProcModDetailByWfIdApi')

      mount(WfModShow, {
        props: {
          modId: 0,
          wfId: 0
        }
      })
      await flushPromises()

      expect(modSpy).not.toHaveBeenCalled()
      expect(wfSpy).not.toHaveBeenCalled()
      expect(ElMessage.error).toHaveBeenCalledWith('未找到您所配置的流程模板')
    })
  })

  describe('FlowShell 页签 2 流程图组件自动接入', () => {
    it('切换至页签 2 且 wfInstId > 0 时自动渲染 WfInstShow', async () => {
      vi.spyOn(flowInstApi, 'getProcInstDetailApi').mockResolvedValue({
        procInstId: 1,
        flowInfo: { actInfos: [], moveInfos: [] }
      })

      const wrapper = mount(FlowShell, {
        props: {
          title: '加班审批单',
          wfInstId: 888,
          switchType: 2
        }
      })
      await flushPromises()

      expect(wrapper.findComponent({ name: 'WfInstShow' }).exists()).toBe(true)
      expect(wrapper.findComponent({ name: 'WfModShow' }).exists()).toBe(false)
    })

    it('切换至页签 2 且无 wfInstId 但有 modId 或 wfId 时自动渲染 WfModShow', async () => {
      vi.spyOn(flowModApi, 'getProcModDetailApi').mockResolvedValue({
        modId: 55,
        nodeDataArray: '[]',
        linkDataArray: '[]'
      })

      const wrapper = mount(FlowShell, {
        props: {
          title: '报销审批单',
          modId: 55,
          switchType: 2
        }
      })
      await flushPromises()

      expect(wrapper.findComponent({ name: 'WfModShow' }).exists()).toBe(true)
      expect(wrapper.findComponent({ name: 'WfInstShow' }).exists()).toBe(false)
    })

    it('切换至页签 2 且无任何有效 ID 时显示未配置关联 ID 提示', async () => {
      const wrapper = mount(FlowShell, {
        props: {
          title: '空流程单',
          switchType: 2
        }
      })
      await flushPromises()

      expect(wrapper.findComponent({ name: 'WfInstShow' }).exists()).toBe(false)
      expect(wrapper.findComponent({ name: 'WfModShow' }).exists()).toBe(false)
      expect(wrapper.text()).toContain('未配置流程图关联 ID')
    })
  })
})
