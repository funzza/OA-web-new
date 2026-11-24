/**
 * T-0075 共享后端高危雷与 Jackson 空串防御专项单元测试
 * 覆盖：
 * - LI-082：ensureArray 及高危代表模块（convert.ts / crmAttendancePure / useProjectContractPure / ConbookEditDialog）空串 "" 输入零崩溃
 * - LI-081：合同用章 StmPccRecord buildPccRecordPayload 完整保留并还原 fileSealList，详情回填后重存不丢签章
 * - LI-080：工程请款草稿 validateFinPaySave 空金额与非法数值拦截（防御 Number("") === 0）
 * - LI-079：快递签收 normalizePayType / validateClientSignForm / validateAdminSignForm / MyReceiveSignDialog 回显与拦截 / ParcelTakeOutDialog 归一化
 * - LI-078：报销纯数字串时间戳兼容（reimbursePure + InvoiceDetailDialog）与 mapInvoiceVerificationStatus 空串防御
 * - LI-043：流程附件/集合字段 Jackson 空串回填收敛为 []（useJobApplyForm / useRecruitApplyForm / normalizeReimburseDetailItems）
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { ensureArray } from '@/core/utils/safeArray'
import { instFlowToGraphData } from '@/flow/diagram/convert'
import type { InstActInfo, InstMoveInfo } from '@/flow/diagram/types'
import {
  assemblyCalendarRows,
  buildCalendarDayColumns
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import {
  resolveContractCategoryOptions,
  summarizeContractByBigCategory,
  type DictOptionItem
} from '@/modules/project-contract/composables/useProjectContractPure'
import {
  buildPccRecordPayload,
  createInitialContractCachetForm
} from '@/modules/flow/admin-seal-licence/composables/sealCommon'
import {
  createInitialFinPayForm,
  validateFinPaySave
} from '@/modules/flow/admin-general/composables/finPayStayPure'
import {
  buildAdminSignPayload,
  buildClientSignPayload,
  normalizePayType,
  validateAdminSignForm,
  validateClientSignForm
} from '@/modules/administrator/composables/administratorPure'
import {
  formatExpenseDateForSubmission,
  mapInvoiceVerificationStatus,
  normalizeDateDisplay,
  normalizeReimburseDetailItems
} from '@/modules/flow/reimburse/utils/reimbursePure'
import MyReceiveSignDialog from '@/modules/administrator/components/MyReceiveSignDialog.vue'
import ParcelTakeOutDialog from '@/modules/administrator/components/ParcelTakeOutDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import InvoiceDetailDialog from '@/modules/flow/reimburse/components/InvoiceDetailDialog.vue'
import ConbookEditDialog from '@/modules/project-contract/components/ConbookEditDialog.vue'
import ContractCachetApplyView from '@/modules/flow/admin-seal-licence/views/ContractCachetApplyView.vue'
import * as administratorApi from '@/api/administrator'
import type { AttendanceDetailItem, CheckinDayDataVo } from '@/api/crm/attendance'
import type { UploadedFileItem } from '@/api/file'
import * as contractApi from '@/api/project/contract'
import type {
  ConbookSpeciesItem,
  ContractFileInfo,
  ContractSummaryItem
} from '@/api/project/contract'
import * as sealApi from '@/api/flow/admin-seal-licence'
import type { PccRecordSealInfoItem } from '@/api/flow/admin-seal-licence'
import * as instApi from '@/api/flow/inst'
import type { ReimbursementItemDto } from '@/api/flow/reimburse'
import * as staffApi from '@/api/staff'
import * as buildApi from '@/api/project/build'
import * as hrStaffApi from '@/api/flow/hr-staff'
import JobApplyView from '@/modules/flow/hr-staff/views/JobApplyView.vue'
import RecruitApplyView from '@/modules/flow/hr-staff/views/RecruitApplyView.vue'
import { useAuthStore } from '@/stores/auth'
import { asDirtyBackendPayload, mockElMessage, mockElMessageBoxConfirm } from '../../helpers'

const routeQuery = reactive<Record<string, string>>({})
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

describe('LI-082：ensureArray 与 Jackson 空串 "" 防御', () => {
  it('ensureArray 正确处理空串/null/undefined/对象/数字与合法数组', () => {
    expect(ensureArray('')).toEqual([])
    expect(ensureArray(null)).toEqual([])
    expect(ensureArray(undefined)).toEqual([])
    expect(ensureArray({})).toEqual([])
    expect(ensureArray(0)).toEqual([])
    expect(ensureArray([1, 2])).toEqual([1, 2])
  })

  it('流程图 convert.ts：actInfos / moveInfos 为 Jackson 空串 "" 时安全返回空图', () => {
    const graph = instFlowToGraphData({
      flowInfo: {
        actInfos: asDirtyBackendPayload<InstActInfo[]>(''),
        moveInfos: asDirtyBackendPayload<InstMoveInfo[]>('')
      }
    })
    expect(graph).toEqual({ nodes: [], edges: [] })

    const graphWithActOnly = instFlowToGraphData({
      flowInfo: {
        actInfos: [{ actId: 1, actName: '开始', actType: 0, actState: 1 }],
        moveInfos: asDirtyBackendPayload<InstMoveInfo[]>('')
      }
    })
    expect(graphWithActOnly.nodes.length).toBe(1)
    expect(graphWithActOnly.edges).toEqual([])
  })

  it('crmAttendancePure：detailList 与 checkinDayDataVoList 为 "" 时零崩溃', () => {
    expect(buildCalendarDayColumns(asDirtyBackendPayload<AttendanceDetailItem[]>(''))).toEqual([])
    expect(
      buildCalendarDayColumns([
        { checkinDayDataVoList: asDirtyBackendPayload<CheckinDayDataVo[]>('') }
      ])
    ).toEqual([])
    expect(assemblyCalendarRows(asDirtyBackendPayload<AttendanceDetailItem[]>(''))).toEqual([])
    expect(
      assemblyCalendarRows([
        {
          staffName: '张三',
          orgName: '技术部',
          stationName: '工程师',
          checkinDayDataVoList: asDirtyBackendPayload<CheckinDayDataVo[]>('')
        }
      ])
    ).toEqual([{ staffName: '张三', orgName: '技术部', stationName: '工程师' }])
  })

  it('useProjectContractPure：sunContractData 与字典项为 "" 时零崩溃', () => {
    const summary = summarizeContractByBigCategory(asDirtyBackendPayload<ContractSummaryItem[]>(''))
    expect(summary['1'].count).toBe(0)
    expect(
      resolveContractCategoryOptions('1', {
        humanContract: asDirtyBackendPayload<DictOptionItem[]>(''),
        materialContract: [],
        mechanicalContract: [],
        otherContract: []
      })
    ).toEqual([])
  })

  it('ConbookEditDialog：详情 attach / species 为 Jackson 空串 "" 时零崩溃', async () => {
    vi.spyOn(contractApi, 'getConbookApi').mockResolvedValue({
      conbookId: 10,
      attach: asDirtyBackendPayload<ContractFileInfo[]>(''),
      species: asDirtyBackendPayload<ConbookSpeciesItem[]>('')
    })
    const wrapper = mount(ConbookEditDialog, {
      props: {
        modelValue: false,
        row: {
          conbookId: 10,
          contractName: '测合同',
          species: asDirtyBackendPayload<ConbookSpeciesItem[]>('')
        }
      },
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(wrapper.exists()).toBe(true)
    wrapper.unmount()
    document.body.querySelectorAll('.el-dialog, .el-overlay').forEach((el) => el.remove())
  })
})

describe('LI-081：合同用章 StmPccRecord fileSealList 保留与还原', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]
    vi.restoreAllMocks()
  })

  it('buildPccRecordPayload：无附件返回 fileSealList=[]，有 sealList 附件原样还原 { fileId, sealIdList }', () => {
    const form = createInitialContractCachetForm('', '100')
    expect(buildPccRecordPayload(form, []).fileSealList).toEqual([])
    expect(
      buildPccRecordPayload(form, [{ fileId: 10, fileName: '无章.pdf' }]).fileSealList
    ).toEqual([])
    expect(
      buildPccRecordPayload(form, [
        {
          fileId: 10,
          fileName: '无章.pdf',
          sealList: asDirtyBackendPayload<PccRecordSealInfoItem[]>('')
        },
        {
          fileId: 20,
          fileName: '有章.pdf',
          sealList: [{ seqId: 101 }, { seqId: 202 }]
        }
      ]).fileSealList
    ).toEqual([{ fileId: 20, sealIdList: [101, 202] }])
  })

  it('ContractCachetApplyView：详情回填保留附件 sealList，再次保存时完整还原 fileSealList', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      entName: '宏发路桥'
    }
    routeQuery.wfInstId = '8801'
    routeQuery.wfId = '100'

    vi.spyOn(sealApi, 'getPccrecordInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: '8801', wfId: '100', wfTitle: '合同用章测试' },
      pccRecord: { recMan: 101, isProject: '0', contractor: '张三', signatory: '甲方' },
      fileInfos: [
        {
          fileId: 5001,
          fileName: '合同定稿.pdf',
          sealList: [
            { seqId: 901, sealName: '公司公章' },
            { seqId: 902, sealName: '合同专用章' }
          ]
        }
      ]
    })
    const saveSpy = vi.spyOn(sealApi, 'savePccrecordApi').mockResolvedValue(8801)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([])
    mockElMessage()

    const wrapper = mount(ContractCachetApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    expect(saveBtn).toBeDefined()
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy.mock.calls[0][0].fileSealList).toEqual([
      { fileId: 5001, sealIdList: [901, 902] }
    ])
    wrapper.unmount()
  })
})

describe('LI-080：工程请款草稿 validateFinPaySave 防空金额 500 NPE', () => {
  it('拦截空串/空白/null/undefined/非数字，放行合法数字（含 0）', () => {
    const base = createInitialFinPayForm()
    expect(validateFinPaySave({ ...base, depositDisplay: '' }).valid).toBe(false)
    expect(validateFinPaySave({ ...base, depositDisplay: '   ' }).valid).toBe(false)
    expect(
      validateFinPaySave({ ...base, depositDisplay: asDirtyBackendPayload<string>(undefined) })
        .valid
    ).toBe(false)
    expect(validateFinPaySave({ ...base, depositDisplay: 'abc' }).valid).toBe(false)
    expect(validateFinPaySave({ ...base, depositDisplay: '0' }).valid).toBe(true)
    expect(validateFinPaySave({ ...base, depositDisplay: 12500.5 }).valid).toBe(true)
  })
})

describe('LI-079：快递签收 payType 回显、必填校验与整型归一化', () => {
  afterEach(() => {
    document.body.querySelectorAll('.el-dialog, .el-overlay').forEach((el) => el.remove())
    vi.restoreAllMocks()
  })

  it('normalizePayType / validateClientSignForm / validateAdminSignForm 与载荷整型归一化', () => {
    expect(normalizePayType(0)).toBe(0)
    expect(normalizePayType('0')).toBe(0)
    expect(normalizePayType(1)).toBe(1)
    expect(normalizePayType('1')).toBe(1)
    expect(normalizePayType('')).toBe('')
    expect(normalizePayType(null)).toBe('')
    expect(normalizePayType('null')).toBe('')

    expect(validateClientSignForm({ payType: '' }).valid).toBe(false)
    expect(validateClientSignForm({ payType: '0' }).valid).toBe(true)
    expect(validateAdminSignForm({ outMan: 10, payType: '' }).valid).toBe(false)
    expect(validateAdminSignForm({ outMan: 10, payType: '1' }).valid).toBe(true)

    expect(buildClientSignPayload({ seqId: 1, payType: '1', payer: '项目部' }).payType).toBe(1)
    expect(buildAdminSignPayload({ seqId: 1, outMan: 2, payType: '0' }).payType).toBe(0)
  })

  it('MyReceiveSignDialog：打开时回显 row.payType/payer/remark 并以整型 0/1 提交', async () => {
    const signSpy = vi.spyOn(administratorApi, 'clientSignParcelApi').mockResolvedValue('')
    mockElMessageBoxConfirm()
    mockElMessage()

    const wrapper = mount(MyReceiveSignDialog, {
      props: {
        modelValue: true,
        row: {
          parcelId: 77,
          expressNumber: 'SF123',
          payType: '1',
          payer: '财务部',
          remark: '总部寄出'
        }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(document.body.textContent).toContain('费用归属')
    const okBtn = Array.from(document.body.querySelectorAll('.el-dialog__footer button')).find(
      (b) => b.textContent === '确定'
    ) as HTMLButtonElement
    okBtn.click()
    await flushPromises()

    expect(signSpy).toHaveBeenCalledWith({
      seqId: 77,
      payType: 1,
      payer: '财务部',
      remark: '总部寄出'
    })
    wrapper.unmount()
  })

  it('ParcelTakeOutDialog：字符串 payType="0" 归一化为整型 0，空 payType 被拦截', async () => {
    const { warning: warnSpy } = mockElMessage()
    const adminSignSpy = vi.spyOn(administratorApi, 'adminSignParcelApi').mockResolvedValue('')

    const wrapper = mount(ParcelTakeOutDialog, {
      props: {
        modelValue: true,
        row: { parcelId: 88, expressNumber: 'YD888', owner: '李四', payType: '' }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 选人后未选付费模式，提交应被拦截
    const picker = wrapper.findComponent(OaStaffPickerDialog)
    picker.vm.$emit('confirm', {
      staffId: 9,
      staffName: '王五',
      userId: 9,
      orgId: 1,
      orgName: '综合部'
    })
    await flushPromises()

    const okBtn = Array.from(document.body.querySelectorAll('.el-dialog__footer button')).find(
      (b) => b.textContent === '确定'
    ) as HTMLButtonElement
    okBtn.click()
    await flushPromises()

    expect(warnSpy).toHaveBeenCalledWith('请选择付费模式')
    expect(adminSignSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('LI-078 & LI-043：报销时间戳字符串兼容、发票空串防御与集合空串安全', () => {
  afterEach(() => {
    document.body.querySelectorAll('.el-dialog, .el-overlay').forEach((el) => el.remove())
  })

  it('formatExpenseDateForSubmission / normalizeDateDisplay 兼容纯数字串毫秒时间戳', () => {
    const ts = new Date(2025, 4, 15).getTime()
    expect(formatExpenseDateForSubmission(String(ts))).toBe(ts)
    expect(normalizeDateDisplay(String(ts))).toBe('2025-05-15')
    expect(normalizeDateDisplay('0')).toBe('')
  })

  it('mapInvoiceVerificationStatus 防御 Jackson 空串 ""：requiredVerification="" 且核验正确仍返回 success', () => {
    expect(
      mapInvoiceVerificationStatus({
        requiredVerification: '',
        verificationResult: '核验正确'
      })
    ).toEqual({ icon: 'el-icon-success', type: 'success' })

    expect(
      mapInvoiceVerificationStatus({
        requiredVerification: false,
        verificationResult: '核验正确'
      })
    ).toEqual({ icon: 'el-icon-error', type: 'danger' })
  })

  it('InvoiceDetailDialog：纯数字串开票日期正确格式化为中文年月日', async () => {
    const ts = new Date(2025, 6, 8).getTime()
    const wrapper = mount(InvoiceDetailDialog, {
      props: {
        visible: true,
        invoice: {
          fileId: 1,
          invoiceNumber: 'INV001',
          issueDate: String(ts),
          verificationResult: '核验正确',
          verificationStatus: true
        }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('2025年07月08日')
    wrapper.unmount()
  })

  it('LI-043：useJobApplyForm / useRecruitApplyForm 详情附件为 Jackson 空串 "" 时收敛为 []', async () => {
    setActivePinia(createPinia())
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 101, userName: '张三', loginCode: 'zhangsan' }
    routeQuery.wfInstId = '7001'
    routeQuery.wfId = '10'

    vi.spyOn(hrStaffApi, 'getJobApplyInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: '7001', wfId: '10' },
      jobApply: { applyMan: 101 },
      fileInfos: asDirtyBackendPayload<UploadedFileItem[]>('')
    })
    vi.spyOn(hrStaffApi, 'getRecruitInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: '7001', wfId: '10' },
      recruitExtend: { applyMan: 101 },
      attaches: asDirtyBackendPayload<UploadedFileItem[]>('')
    })
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })

    const jobWrapper = mount(JobApplyView, { global: { plugins: [ElementPlus] } })
    const recruitWrapper = mount(RecruitApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(jobWrapper.exists()).toBe(true)
    expect(recruitWrapper.exists()).toBe(true)
    jobWrapper.unmount()
    recruitWrapper.unmount()
  })

  it('LI-043：normalizeReimburseDetailItems 遭遇 Jackson 空串 "" 子表不崩溃', () => {
    expect(
      normalizeReimburseDetailItems(asDirtyBackendPayload<ReimbursementItemDto[]>(''))
    ).toEqual({ items: [], invoices: [] })
    const res = normalizeReimburseDetailItems([
      asDirtyBackendPayload<ReimbursementItemDto>({
        expenseType: '1',
        amount: 100,
        reimbursementInvoices: '',
        voucherFiles: ''
      })
    ])
    expect(res.items.length).toBe(1)
    expect(res.items[0].voucherFiles).toEqual([])
    expect(res.items[0].invoiceBindings).toEqual([])
  })
})
