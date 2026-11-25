import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../../helpers/platformStubs'
import { useAuthStore } from '@/stores/auth'
import * as fileApi from '@/api/file'
import * as instApi from '@/api/flow/inst'
import * as hrStaffApi from '@/api/flow/hr-staff'
import { useHrStaffFlowBase } from '@/modules/flow/hr-staff/composables/useHrStaffFlowBase'
import { useContractSignShared } from '@/modules/flow/hr-staff/components/entry-contract-sign/useContractSignShared'
import ResignAttachUpload from '@/modules/flow/hr-staff/components/resign/ResignAttachUpload.vue'
import RelevanceFlowSection from '@/modules/flow/hr-staff/components/regular-social/RelevanceFlowSection.vue'
import StaffEntryApplyView from '@/modules/flow/hr-staff/views/StaffEntryApplyView.vue'
import { JOB_APPLY_CANDIDATE_FIELDS } from '@/modules/flow/hr-staff/composables/jobApplyFields'
import { buildRecruitRequirementFields } from '@/modules/flow/hr-staff/composables/recruitApplyFields'

const routeQuery: Record<string, string> = {}
const routerMock = { back: vi.fn(), push: vi.fn(), replace: vi.fn() }

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => routerMock
}))

let spies: PlatformTestSpies

describe('Slice B（hr-staff）平台解耦与只读 PII 脱敏单测', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    spies = setupPlatformTestSpies()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    const authStore = useAuthStore()
    authStore.token = 'test-session-token'
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 3,
      orgName: '技术部',
      staffId: 1001,
      entId: 88,
      userType: 3
    }
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('useHrStaffFlowBase：提交完成后经平台 navigateBack 安全回退至 /flow/waitdeal', async () => {
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    const Harness = defineComponent({
      setup() {
        const form = reactive({ wfId: '1', wfInstId: '10', applyMan: '101' })
        const base = useHrStaffFlowBase(form)
        return { base }
      },
      template: '<div />'
    })

    const wrapper = mount(Harness)
    await wrapper.vm.base.handleSubmit({
      onSubmit: async () => {}
    })
    await flushPromises()

    expect(spies.navigation.navigateBack).toHaveBeenCalledTimes(1)
    expect(spies.navigation.navigateBack).toHaveBeenCalledWith(routerMock, '/flow/waitdeal')
  })

  it('useContractSignShared：previewFile 与 downloadFile 收口至 openProtectedFilePreview', async () => {
    const shared = useContractSignShared()

    await shared.previewFile(901)
    expect(spies.file.openProtectedFilePreview).toHaveBeenNthCalledWith(1, {
      fileId: 901,
      mode: 'preview',
      token: 'test-session-token',
      staffId: 1001,
      entId: 88
    })

    await shared.downloadFile(901)
    expect(spies.file.openProtectedFilePreview).toHaveBeenNthCalledWith(2, {
      fileId: 901,
      mode: 'download'
    })
  })

  it('ResignAttachUpload：预览与下载收口至 openProtectedFilePreview 并保留文件名回源', async () => {
    vi.spyOn(fileApi, 'getFileNameApi').mockResolvedValue('最新离职申请表.pdf')
    const wrapper = mount(ResignAttachUpload, {
      props: {
        modelValue: { fileId: 99, fileName: '离职申请表.pdf' },
        readonly: true
      },
      global: { plugins: [ElementPlus] }
    })

    const buttons = wrapper.findAll('button')
    const previewBtn = buttons.find((b) => b.text().trim() === '预览')
    const downloadBtn = buttons.find((b) => b.text().trim() === '下载')
    expect(previewBtn).toBeDefined()
    expect(downloadBtn).toBeDefined()

    await previewBtn!.trigger('click')
    await flushPromises()
    expect(spies.file.openProtectedFilePreview).toHaveBeenCalledWith({
      fileId: 99,
      fileName: '离职申请表.pdf',
      mode: 'preview',
      token: 'test-session-token',
      staffId: 1001,
      entId: 88
    })

    await downloadBtn!.trigger('click')
    await flushPromises()
    expect(fileApi.getFileNameApi).toHaveBeenCalledWith(99)
    expect(spies.file.openProtectedFilePreview).toHaveBeenCalledWith({
      fileId: 99,
      fileName: '最新离职申请表.pdf',
      mode: 'download'
    })
  })

  it('RelevanceFlowSection：使用语义按钮替代 javascript: 伪协议链接并正常派发 show-flow', async () => {
    const wrapper = mount(RelevanceFlowSection, {
      props: {
        relevanceFlowList: [],
        relationJobApplyWfInstId: 77,
        jobApplyWfInstIdName: '张三-求职申请',
        isHRProcessTache: false
      },
      global: { plugins: [ElementPlus] }
    })

    const btn = wrapper.find('button.flow-link')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('type')).toBe('button')
    expect(wrapper.html()).not.toContain('javascript:')

    await btn.trigger('click')
    expect(wrapper.emitted('show-flow')).toHaveLength(1)
  })

  it('薪资字段 sensitiveType 配置：useJobApplyForm 与 useRecruitApplyForm 均配置为 salary', () => {
    const salaryField = JOB_APPLY_CANDIDATE_FIELDS.find((f) => f.key === 'salary')
    expect(salaryField?.sensitiveType).toBe('salary')

    const recruitFields = buildRecruitRequirementFields(false, 0)
    const salaryRecField = recruitFields.find((f) => f.key === 'salaryRecommendations')
    expect(salaryRecField?.sensitiveType).toBe('salary')
  })

  it('StaffEntryApplyView：已归档只读态对 idCard/mobile/emergencyPhone 启用脱敏展示', async () => {
    routeQuery.wfInstId = '888'
    routeQuery.isH = '1'
    vi.spyOn(hrStaffApi, 'pageStaffStateApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(hrStaffApi, 'pagePostApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(hrStaffApi, 'pageStationApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(hrStaffApi, 'getEsignEnableStatusApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(hrStaffApi, 'getStaffEntryInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfId: 1, wfTitle: '入职申请', applyMan: 101 },
      staffBaseExtend: {
        applyMan: 101,
        staffName: '李四',
        mobile: '13800138000',
        emergencyPhone: '13900139000',
        idCard: '110101199001011234'
      },
      staffEntryApplyExtend: { wfCode: 'staffEntryApply' },
      staffContractList: [],
      onlineSealAttachInfos: []
    })

    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const text = wrapper.text()
    expect(text).toContain('138****8000')
    expect(text).toContain('139****9000')
    expect(text).toContain('110101********1234')
    expect(text).not.toContain('110101199001011234')
  })
})
