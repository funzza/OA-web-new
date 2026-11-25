import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import ReimburseApplyView from '@/modules/flow/reimburse/views/ReimburseApplyView.vue'
import PaymentInfoSection from '@/modules/flow/reimburse/components/PaymentInfoSection.vue'
import ReimbursementItemsTable from '@/modules/flow/reimburse/components/ReimbursementItemsTable.vue'
import ProjectSelectDialog from '@/modules/flow/reimburse/components/ProjectSelectDialog.vue'
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import type { ReimburseFormModel } from '@/modules/flow/reimburse/types'
import { useAuthStore } from '@/stores/auth'
import * as reimburseApi from '@/api/flow/reimburse'
import * as instApi from '@/api/flow/inst'
import * as projectBuildApi from '@/api/project/build'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../../helpers/platformStubs'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn() })
}))

function createBaseForm(overrides: Partial<ReimburseFormModel> = {}): ReimburseFormModel {
  return {
    wfInstId: '',
    wfId: '10',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    nextStaffId: '',
    applyMan: '1001',
    applyManName: '张三',
    applyDate: '2026-10-10',
    orgName: '财务部',
    entId: '1',
    orgId: '2001',
    taxpayer: '',
    isProject: '',
    isCorporateAccount: '',
    accountOwner: '',
    depositBank: '',
    accountNumber: '',
    invalid: '0',
    totalAmount: '',
    remark: '',
    projectName: '',
    projectId: '',
    ...overrides
  }
}

describe('T-0085 报销模块只读脱敏、平台解耦与项目弹窗共享回归', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '1001',
      staffId: '3001',
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: '2001',
      orgName: '财务部',
      entId: '1'
    }

    vi.spyOn(reimburseApi, 'getTaxpayerSelectListApi').mockResolvedValue([
      { identificationId: 1, taxNumber: '91350000', nameView: '宏发路桥集团' }
    ])
    vi.spyOn(reimburseApi, 'getBankAccountsApi').mockRejectedValue(new Error('LI-171 AES-32'))
    vi.spyOn(reimburseApi, 'getExpenseCategoryLeafListApi').mockResolvedValue([
      { id: 1, name: '办公用品' }
    ])
    vi.spyOn(reimburseApi, 'getTripForLastYearByUserApi').mockResolvedValue([])
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 100,
      pages: 0
    })
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('PaymentInfoSection 只读收款账号接入 OaSensitiveText 脱敏、打印块保持明文且编辑态绑定原值', async () => {
    const rawAccount = '6222021234567890'
    const baseProps = {
      form: createBaseForm({ accountNumber: rawAccount }),
      taxNumbers: [],
      bankAccounts: [],
      canUpdateAccount: false,
      isCashier: true,
      isSubmitPaperDocuments: false,
      disableOnSelectTaxpayer: false,
      totalAmount: 0
    }

    // 只读态：屏幕区渲染脱敏掩码，点击显隐切换；打印区 .print-item 保留完整明文
    const readonlyWrapper = mount(PaymentInfoSection, {
      props: { ...baseProps, isFormEdit: false },
      global: { plugins: [ElementPlus] }
    })
    const sensitiveBox = readonlyWrapper.find('.readonly-sensitive-value')
    expect(sensitiveBox.exists()).toBe(true)
    expect(sensitiveBox.text()).toContain('6222********7890')
    expect(sensitiveBox.text()).not.toContain(rawAccount)
    expect(readonlyWrapper.find('.print-area').text()).toContain(rawAccount)

    await sensitiveBox.find('.oa-sensitive-toggle').trigger('click')
    expect(sensitiveBox.text()).toContain(rawAccount)

    // 编辑态：走 el-autocomplete 绑定原始 accountNumberModel，严禁写入掩码
    const editWrapper = mount(PaymentInfoSection, {
      props: { ...baseProps, isFormEdit: true },
      global: { plugins: [ElementPlus] }
    })
    expect(editWrapper.find('.readonly-sensitive-value').exists()).toBe(false)
    const autocompletes = editWrapper.findAllComponents({ name: 'ElAutocomplete' })
    expect(autocompletes.some((ac) => ac.props('modelValue') === rawAccount)).toBe(true)
  })

  it('ReimburseApplyView 发票预览与 InvoiceUploadSection 外链收口至平台适配器且兜底异常提示', async () => {
    const spies = setupPlatformTestSpies()
    const authStore = useAuthStore()
    authStore.token = 'test-token'
    routeQuery.wfId = '10'

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const itemsTable = wrapper.findComponent(ReimbursementItemsTable)
    itemsTable.vm.$emit('preview-file', 'file-8899')
    await flushPromises()
    expect(spies.file.openProtectedFilePreview).toHaveBeenCalledWith({
      fileId: 'file-8899',
      mode: 'preview',
      token: 'test-token',
      staffId: '3001',
      entId: '1'
    })

    // 外部图片压缩工具 3 处外链均具备 rel="noopener noreferrer" 且通过 openExternalUrl 拦截
    const links = wrapper.findAll('.compress-tips-bar a')
    expect(links).toHaveLength(3)
    for (const link of links) {
      expect(link.attributes('rel')).toBe('noopener noreferrer')
      await link.trigger('click')
    }
    expect(spies.navigation.openExternalUrl).toHaveBeenCalledTimes(3)
    expect(spies.navigation.openExternalUrl).toHaveBeenNthCalledWith(
      1,
      'https://www.bejson.com/ui/compress_img/'
    )
    expect(spies.navigation.openExternalUrl).toHaveBeenNthCalledWith(
      2,
      'https://www.iloveimg.com/zh-cn/compress-image'
    )
    expect(spies.navigation.openExternalUrl).toHaveBeenNthCalledWith(
      3,
      'https://imageresizer.com/zh'
    )

    // 外链打开失败时通过 ElMessage.warning 兜底提示而非未捕获异常
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    spies.navigation.openExternalUrl.mockRejectedValueOnce(new Error('blocked'))
    await links[0].trigger('click')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('打开外部链接失败，请稍后重试')
  })

  it('ProjectSelectDialog 显式接入共享底座 OaBuildProjectSelectDialog 且保持查询载荷与事件兼容', async () => {
    const listRegistrantSpy = vi
      .spyOn(projectBuildApi, 'listBuildRegistrantApi')
      .mockResolvedValue([])
    const pageProjectSpy = vi.spyOn(projectBuildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: { list: [], total: 0, pageNo: 1, pageSize: 5, pages: 0 }
    })

    const wrapper = mount(ProjectSelectDialog, {
      props: { visible: true, flag: 6 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(listRegistrantSpy).toHaveBeenCalledTimes(1)
    expect(pageProjectSpy).toHaveBeenCalledWith({
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5,
      flag: 6
    })

    const shared = wrapper.findComponent(OaBuildProjectSelectDialog)
    expect(shared.exists()).toBe(true)
    expect(shared.props('flag')).toBe(6)
    expect(shared.props('secondColumn')).toBe('projectCateName')
    expect(shared.props('showReset')).toBe(true)

    const sampleProject = { projectId: 42, projectName: '福厦高铁一标' }
    shared.vm.$emit('confirm', sampleProject)
    shared.vm.$emit('cancel')
    expect(wrapper.emitted('confirm')?.[0]).toEqual([sampleProject])
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })
})
