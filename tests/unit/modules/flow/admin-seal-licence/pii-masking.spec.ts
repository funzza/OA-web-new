import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../../helpers/platformStubs'
import { useAuthStore } from '@/stores/auth'
import * as sealLicenceApi from '@/api/flow/admin-seal-licence'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import LicenceTransferRowsTable from '@/modules/flow/admin-seal-licence/components/licence/LicenceTransferRowsTable.vue'
import LicenceTransferApplyView from '@/modules/flow/admin-seal-licence/views/LicenceTransferApplyView.vue'
import SellProjectCachetView from '@/modules/flow/admin-seal-licence/views/SellProjectCachetView.vue'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

describe('Slice B（admin-seal-licence）只读 PII 脱敏单测', () => {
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
      orgId: 3,
      orgName: '技术部',
      staffId: 1001,
      entId: 1,
      userType: 3
    }
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([])
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('LicenceTransferRowsTable：身份证号列默认脱敏展示，点击切换可显隐原文', async () => {
    const wrapper = mount(LicenceTransferRowsTable, {
      props: {
        rows: [
          {
            licenceId: 1,
            ownerName: '李四',
            gender: '男',
            idCard: '110101199001011234',
            professionalName: '一级建造师',
            cateName: '注册证',
            licenceNo: 'L001',
            outstandingExpenses: 1,
            amount: '',
            note: ''
          }
        ],
        isFormEdit: false
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('110101********1234')
    expect(wrapper.text()).not.toContain('110101199001011234')

    const toggleBtn = wrapper.find('.oa-sensitive-toggle')
    expect(toggleBtn.exists()).toBe(true)
    await toggleBtn.trigger('click')
    expect(wrapper.text()).toContain('110101199001011234')
  })

  it('LicenceTransferApplyView：只读态对 phone 字段启用脱敏', async () => {
    routeQuery.wfInstId = '30'
    routeQuery.isH = '1'
    vi.spyOn(sealLicenceApi, 'getLicenceTransferInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 30, wfId: 1, wfTitle: '证照转出', applyMan: 101 },
      licenceTransferExtend: {
        applyMan: 101,
        phone: '13800138000',
        receiverEnterprise: '甲单位',
        linkMan: '王五'
      },
      licenseList: [],
      attaches: []
    })

    const wrapper = mount(LicenceTransferApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('138****8000')
    expect(wrapper.text()).not.toContain('13800138000')
  })

  it('SellProjectCachetView：只读态对 outAccount/inAccount 启用银行卡脱敏', async () => {
    routeQuery.wfInstId = '40'
    routeQuery.isH = '1'
    routeQuery.typeContract = '1'
    vi.spyOn(sealLicenceApi, 'getProjectCachetInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 40, wfId: 1, wfTitle: '合同用章', applyMan: 101 },
      projectCachetExtend: {
        outAccount: '6222000011112222',
        inAccount: '6228480099998888'
      },
      fileInfos: []
    })

    const wrapper = mount(SellProjectCachetView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('6222********2222')
    expect(wrapper.text()).toContain('6228********8888')
    expect(wrapper.text()).not.toContain('6222000011112222')
    expect(wrapper.text()).not.toContain('6228480099998888')
  })
})
