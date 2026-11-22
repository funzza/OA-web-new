import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import AppTopbar from '@/layouts/components/AppTopbar.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FeedbackDialog from '@/components/FeedbackDialog/FeedbackDialog.vue'
import * as msgApi from '@/api/msg'
import * as flowInstApi from '@/api/flow/inst'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'

const mockRoute = {
  path: '/project/ledger',
  meta: { title: '项目台账' }
}

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn()
  }),
  useRoute: () => mockRoute
}))

describe('反馈入口双底座挂载验证：AppTopbar & FlowShell (feedback-mounts.spec.ts)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    vi.spyOn(msgApi, 'listUnreadMsgApi').mockResolvedValue([])
    vi.spyOn(flowInstApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(flowInstApi, 'listBidProcApi').mockResolvedValue([])
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
  })

  it('AppTopbar 在消息按钮旁渲染反馈入口，点击打开双模式弹窗并透传当前路由 path', async () => {
    const wrapper = mount(AppTopbar, {
      global: {
        plugins: [createPinia(), ElementPlus],
        stubs: {
          TopbarMessagePopover: { template: '<div class="stub-msg-popover" />' }
        }
      }
    })

    await flushPromises()

    const triggerBtn = wrapper.find('.feedback-trigger-btn')
    expect(triggerBtn.exists()).toBe(true)

    const dialog = wrapper.findComponent(FeedbackDialog)
    expect(dialog.exists()).toBe(true)
    expect(dialog.props('modelValue')).toBe(false)
    expect(dialog.props('routePath')).toBe('/project/ledger')

    await triggerBtn.trigger('click')
    await flushPromises()

    expect(dialog.props('modelValue')).toBe(true)

    wrapper.unmount()
  })

  it('FlowShell 页头渲染带 no-print 的反馈入口，点击打开弹窗并自动透传完整流程上下文', async () => {
    const wrapper = mount(FlowShell, {
      props: {
        title: '出差申请单',
        wfId: 501,
        wfInstId: '1850000100000000001',
        procInstId: '1850000100000000002',
        taskId: '1850000100000000003'
      },
      global: {
        plugins: [ElementPlus]
      }
    })

    await flushPromises()

    const flowFeedbackBtn = wrapper.find('.flow-feedback-btn')
    expect(flowFeedbackBtn.exists()).toBe(true)
    expect(flowFeedbackBtn.classes()).toContain('no-print')

    const dialog = wrapper.findComponent(FeedbackDialog)
    expect(dialog.exists()).toBe(true)
    expect(dialog.props('modelValue')).toBe(false)
    expect(dialog.props('flowContext')).toEqual({
      flowTitle: '出差申请单',
      wfId: 501,
      wfInstId: '1850000100000000001',
      procInstId: '1850000100000000002',
      taskId: '1850000100000000003'
    })

    await flowFeedbackBtn.trigger('click')
    await flushPromises()

    expect(dialog.props('modelValue')).toBe(true)

    wrapper.unmount()
  })
})
