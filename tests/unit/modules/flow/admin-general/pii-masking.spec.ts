import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../../helpers/platformStubs'
import { useAuthStore } from '@/stores/auth'
import * as adminGeneralApi from '@/api/flow/admin-general'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import FinancialInvitationApplyView from '@/modules/flow/admin-general/views/FinancialInvitationApplyView.vue'
import StateOutApplyView from '@/modules/flow/admin-general/views/StateOutApplyView.vue'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

describe('Slice B（admin-general）只读 PII 脱敏单测', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    setupPlatformTestSpies()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([])
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('FinancialInvitationApplyView：只读态对 outAccount 启用银行卡脱敏', async () => {
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    vi.spyOn(adminGeneralApi, 'getFinPayInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '请款单', applyMan: 101 },
      finPay: { outAccount: '6222000011112222' },
      attachs: []
    })

    const wrapper = mount(FinancialInvitationApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('6222********2222')
    expect(wrapper.text()).not.toContain('6222000011112222')
  })

  it('StateOutApplyView：只读态对 phone 启用手机号脱敏', async () => {
    routeQuery.wfInstId = '20'
    routeQuery.isH = '1'
    vi.spyOn(adminGeneralApi, 'getStayInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 20, wfId: 1, wfTitle: '入退宿申请单', applyMan: 101 },
      stay: { phone: '13800138000', stayPerson: '赵六' },
      fileInfos: []
    })

    const wrapper = mount(StateOutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('138****8000')
    expect(wrapper.text()).not.toContain('13800138000')
  })
})
