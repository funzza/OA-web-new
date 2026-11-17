import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import ResignApplyView from '@/modules/flow/hr-staff/views/ResignApplyView.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as resignApi from '@/api/flow/hr-staff/resign-apply'
import * as fileApi from '@/api/file'
import * as instApi from '@/api/flow/inst'
import * as orgApi from '@/api/sys/org'
import * as projectCoreApi from '@/api/project/core'
import {
  ARCHIVE_TACHE_CODES,
  HANDOVER_SUMMARY_GROUPS,
  HANDOVER_TACHE_CODES,
  HANDOVER_TACHE_MAP,
  applyHandoverSummary,
  buildResignDefWfTitle,
  buildResignSavePayload,
  canReadPassOnSheet,
  checkResignBeforeSave,
  checkResignBeforeSubmit,
  createResignExchangeForms,
  createResignForm,
  isHandoverTacheCode,
  mapHaveCertificateName,
  mergeSelectedLicences,
  validateHandoverRes,
  validateResignRequiredFields,
  type ResignExchangeFormKey
} from '@/modules/flow/hr-staff/composables/resignPure'
import { formatDateText } from '@/modules/flow/hr-staff/types'

interface ResignApplyVm {
  form: Record<string, unknown>
  attach: { fileId: number | string; fileName: string } | null
  licences: Array<Record<string, unknown>>
  exchangeForms: Record<string, Record<string, unknown>>
  opinion: string
  certExchangeVisible: boolean
  certFeeExchangeVisible: boolean
  handoverSummaryVisible: boolean
}

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

/** 测试用户（新张家口技术部工程师） */
function createUser(overrides: Partial<UserInfo> = {}): UserInfo {
  return {
    userId: 101,
    userName: '张三',
    loginCode: 'zhangsan',
    orgId: 10,
    orgName: '技术部',
    staffId: 1001,
    stationName: '工程师',
    userType: 3,
    ...overrides
  }
}

/** 离职申请详情 mock（旧接口返回：wfBaseMsg + resignApply + fileInfo + licenceInfos） */
const resignDetail = {
  wfBaseMsg: {
    wfInstId: 10,
    wfId: 1,
    wfTitle: '技术部_工程师_张三_离职申请',
    importance: '1',
    isHide: '0',
    nextStaffId: ''
  },
  resignApply: {
    applyMan: 101,
    applyManName: '张三',
    applyDate: '2025-05-11',
    orgName: '技术部',
    stationName: '工程师',
    hireDate: '2020-03-05',
    expectedDepartureTime: '2026-05-27',
    dimissionTypeName: '辞职',
    haveCertificate: 1,
    cause: '个人原因',
    projectId: 88,
    handoverId: 66
  },
  fileInfo: { fileId: 99, fileName: '离职申请表.pdf' },
  licenceInfos: [
    {
      licenceId: 5,
      ownerName: '张三',
      cateName: '职业资格证',
      professionalName: '一级建造师',
      licenceNo: 'A123',
      expiration: '2027-01-01'
    }
  ]
}

/** 交接汇总 mock：6 组 25 个字段各给一个可识别值 */
function createHandoverSummary(): Record<string, string> {
  const summary: Record<string, string> = {}
  HANDOVER_SUMMARY_GROUPS.forEach((group) => {
    group.fields.forEach((field) => {
      summary[field.key] = `汇总-${field.key}`
    })
  })
  return summary
}

function setupApiMocks() {
  vi.spyOn(resignApi, 'getResignApplyInfoApi').mockResolvedValue(resignDetail)
  // 旧 ResignApply.vue:1344 响应体即 wfInstId 本身（裸值）
  vi.spyOn(resignApi, 'saveResignApplyApi').mockResolvedValue(10)
  vi.spyOn(resignApi, 'submitResignApplyApi').mockResolvedValue(10)
  vi.spyOn(resignApi, 'getCertExchangeApi').mockResolvedValue({
    professionalCertificatesEntry: '已交接-职业资格证',
    jobTitleCertificatesEntry: '已交接-职称证',
    functionalDepartmentCertificatesEntry: '已交接-职能部门证书'
  })
  vi.spyOn(resignApi, 'saveCertExchangeApi').mockResolvedValue(undefined)
  vi.spyOn(resignApi, 'saveCertFeeExchangeApi').mockResolvedValue(undefined)
  vi.spyOn(resignApi, 'saveDeptExchangeApi').mockResolvedValue(undefined)
  vi.spyOn(resignApi, 'saveAdminExchangeApi').mockResolvedValue(undefined)
  vi.spyOn(resignApi, 'saveFinanceExchangeApi').mockResolvedValue(undefined)
  vi.spyOn(resignApi, 'saveHrExchangeApi').mockResolvedValue(undefined)
  vi.spyOn(resignApi, 'getHandoverResApi').mockResolvedValue(createHandoverSummary())
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
    projectId: 88,
    projectName: '某某项目'
  })
}

async function mountView() {
  const wrapper = mount(ResignApplyView, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return wrapper
}

/** 进入指定交接环节的办理态 */
function enterHandoverTache(tacheCode: string) {
  routeQuery.wfInstId = '10'
  routeQuery.procInstId = '50'
  routeQuery.tacheCode = tacheCode
  routeQuery.userId = '202'
  routeQuery.taskId = '99'
}

describe('离职申请纯函数（resignPure.ts）', () => {
  it('isHandoverTacheCode：6 个交接环节返回 true，其他环节返回 false', () => {
    expect(HANDOVER_TACHE_CODES).toHaveLength(6)
    HANDOVER_TACHE_CODES.forEach((code) => {
      expect(isHandoverTacheCode(code)).toBe(true)
    })
    expect(isHandoverTacheCode('wfApply')).toBe(false)
    expect(isHandoverTacheCode('leaderCheck')).toBe(false)
    expect(isHandoverTacheCode('HRArchiveStep')).toBe(false)
    expect(isHandoverTacheCode('ProjectManagementCenterArchiveA')).toBe(false)
    expect(isHandoverTacheCode('')).toBe(false)
    expect(isHandoverTacheCode(undefined)).toBe(false)
    expect(isHandoverTacheCode(null)).toBe(false)
  })

  it('canReadPassOnSheet：9 个归档环节返回 true，交接与发起环节返回 false', () => {
    expect(ARCHIVE_TACHE_CODES).toHaveLength(9)
    ARCHIVE_TACHE_CODES.forEach((code) => {
      expect(canReadPassOnSheet(code)).toBe(true)
    })
    HANDOVER_TACHE_CODES.forEach((code) => {
      expect(canReadPassOnSheet(code)).toBe(false)
    })
    expect(canReadPassOnSheet('wfApply')).toBe(false)
    expect(canReadPassOnSheet('')).toBe(false)
  })

  it('环节 → 交接表单 / 保存接口映射表：6 个环节各对应唯一表单与接口', () => {
    expect(Object.keys(HANDOVER_TACHE_MAP).sort()).toEqual([...HANDOVER_TACHE_CODES].sort())
    const metas = Object.values(HANDOVER_TACHE_MAP)
    const formKeys = metas.map((item) => item.formKey)
    const saveApiNames = metas.map((item) => item.saveApiName)
    expect(new Set(formKeys).size).toBe(6)
    expect(new Set(saveApiNames).size).toBe(6)
    expect([...saveApiNames].sort()).toEqual(
      [
        'saveAdminExchangeApi',
        'saveCertExchangeApi',
        'saveCertFeeExchangeApi',
        'saveDeptExchangeApi',
        'saveFinanceExchangeApi',
        'saveHrExchangeApi'
      ].sort()
    )
    // 每个环节的表单键都能在 6 张交接表单初始化结果中找到
    const forms = createResignExchangeForms()
    formKeys.forEach((key) => {
      expect(Object.keys(forms)).toContain(key)
    })
  })

  it('validateHandoverRes：任一字段为空返回 false，全填充返回 true', () => {
    expect(validateHandoverRes({ handoverCompleted: '已交接', documentsReturned: '已归还' })).toBe(
      true
    )
    expect(validateHandoverRes({ handoverCompleted: '', documentsReturned: '已归还' })).toBe(false)
    expect(validateHandoverRes({ handoverCompleted: '已交接', documentsReturned: '' })).toBe(false)
    // 交接保存时组装的对象含 handoverId，为空同样不通过
    expect(
      validateHandoverRes({
        handoverCompleted: '已交接',
        documentsReturned: '已归还',
        handoverId: ''
      })
    ).toBe(false)
    expect(
      validateHandoverRes({
        handoverCompleted: '已交接',
        documentsReturned: '已归还',
        handoverId: 66
      })
    ).toBe(true)
  })

  it('提交前校验链：5 步顺序与文案严格复刻旧 :1249-1276', () => {
    const attach = { fileId: 99, fileName: '离职申请表.pdf' }
    const validForm = {
      ...createResignForm(),
      hireDate: '2020-03-05',
      expectedDepartureTime: '2026-05-27',
      dimissionTypeName: '辞职',
      haveCertificate: '0',
      cause: '个人原因'
    }
    // 基线：全部通过
    expect(checkResignBeforeSubmit({ form: validForm, licences: [], attach })).toBeNull()
    // 第 1 步：入职时间晚于预计离职时间
    expect(
      checkResignBeforeSubmit({
        form: { ...validForm, hireDate: '2026-06-01', expectedDepartureTime: '2026-05-01' },
        licences: [],
        attach
      })
    ).toBe('请检查并输入正确的入、离职时间')
    // 第 2 步：离职类型为「其它」
    expect(
      checkResignBeforeSubmit({
        form: { ...validForm, dimissionTypeName: '其它' },
        licences: [],
        attach
      })
    ).toBe('请填写具体的离职类型')
    // 第 3 步：有证书在公司注册但未选择证照
    expect(
      checkResignBeforeSubmit({
        form: { ...validForm, haveCertificate: '1' },
        licences: [],
        attach
      })
    ).toBe('请选择您在公司注册的证照')
    expect(
      checkResignBeforeSubmit({
        form: { ...validForm, haveCertificate: '1' },
        licences: [{ licenceId: 5 }],
        attach
      })
    ).toBeNull()
    // 第 4 步：未上传《离职申请表》附件
    expect(checkResignBeforeSubmit({ form: validForm, licences: [], attach: null })).toBe(
      '请上传《离职申请表》附件'
    )
    expect(checkResignBeforeSubmit({ form: validForm, licences: [], attach: undefined })).toBe(
      '请上传《离职申请表》附件'
    )
    // 第 5 步：表单必填校验（顺序：入职时间 → 预计离职时间 → 证书注册 → 离职原因）
    // 注意旧代码固有行为：入职时间已填而预计离职时间为空时，第 1 步字符串比较
    // （'2020-03-05' > '' 为真）会先抛出时间错误，遮蔽「预计离职时间不能为空」，
    // 故提交链中该文案不可达（保存链可达，见下一测试），原样复刻不擅改。
    expect(
      checkResignBeforeSubmit({
        form: { ...validForm, hireDate: '', expectedDepartureTime: '' },
        licences: [],
        attach
      })
    ).toBe('入职时间不能为空')
    expect(
      checkResignBeforeSubmit({
        form: { ...validForm, expectedDepartureTime: '' },
        licences: [],
        attach
      })
    ).toBe('请检查并输入正确的入、离职时间')
    expect(
      checkResignBeforeSubmit({
        form: { ...validForm, haveCertificate: '' },
        licences: [],
        attach
      })
    ).toBe('请选择是否有证书在公司注册')
    expect(
      checkResignBeforeSubmit({
        form: { ...validForm, cause: '' },
        licences: [],
        attach
      })
    ).toBe('离职原因不能为空')
  })

  it('表单必填校验：4 个必填字段按旧对象键序返回首条文案', () => {
    const attach = { fileId: 99, fileName: '离职申请表.pdf' }
    const validForm = {
      ...createResignForm(),
      hireDate: '2020-03-05',
      expectedDepartureTime: '2026-05-27',
      haveCertificate: '0',
      cause: '个人原因'
    }
    expect(validateResignRequiredFields(validForm)).toBeNull()
    expect(validateResignRequiredFields({ ...validForm, hireDate: '' })).toBe('入职时间不能为空')
    expect(validateResignRequiredFields({ ...validForm, expectedDepartureTime: '' })).toBe(
      '预计离职时间不能为空'
    )
    expect(validateResignRequiredFields({ ...validForm, haveCertificate: '' })).toBe(
      '请选择是否有证书在公司注册'
    )
    expect(validateResignRequiredFields({ ...validForm, cause: '' })).toBe('离职原因不能为空')
    // 提交链走到第 5 步时同样返回该文案
    expect(
      checkResignBeforeSubmit({ form: { ...validForm, cause: '' }, licences: [], attach })
    ).toBe('离职原因不能为空')
  })

  it('保存前校验链：3 步文案与提交不同，严禁合并', () => {
    const attach = { fileId: 99, fileName: '离职申请表.pdf' }
    const form = {
      ...createResignForm(),
      hireDate: '2020-03-05',
      expectedDepartureTime: '2026-05-27',
      dimissionTypeName: '辞职',
      haveCertificate: '0',
      cause: '个人原因'
    }
    // 保存不做时间倒置与附件校验
    expect(
      checkResignBeforeSave({
        form: { ...form, hireDate: '2026-06-01', expectedDepartureTime: '2026-05-01' },
        licences: []
      })
    ).toBeNull()
    // 「其它」文案：保存「请填写离职类型」≠ 提交「请填写具体的离职类型」
    expect(
      checkResignBeforeSave({ form: { ...form, dimissionTypeName: '其它' }, licences: [] })
    ).toBe('请填写离职类型')
    expect(
      checkResignBeforeSubmit({
        form: { ...form, dimissionTypeName: '其它' },
        licences: [],
        attach
      })
    ).toBe('请填写具体的离职类型')
    // 证照文案：保存「请选择您的证照」≠ 提交「请选择您在公司注册的证照」
    expect(checkResignBeforeSave({ form: { ...form, haveCertificate: '1' }, licences: [] })).toBe(
      '请选择您的证照'
    )
    expect(
      checkResignBeforeSubmit({ form: { ...form, haveCertificate: '1' }, licences: [], attach })
    ).toBe('请选择您在公司注册的证照')
    // 表单必填校验与提交一致（保存链无时间比较，「预计离职时间不能为空」可达）
    expect(checkResignBeforeSave({ form: { ...form, cause: '' }, licences: [] })).toBe(
      '离职原因不能为空'
    )
    expect(
      checkResignBeforeSave({ form: { ...form, expectedDepartureTime: '' }, licences: [] })
    ).toBe('预计离职时间不能为空')
    expect(checkResignBeforeSave({ form, licences: [] })).toBeNull()
  })

  it('提交载荷组装：wfCode / attachId / 毫秒时间戳 / licences / defWfTitle', () => {
    const form = {
      ...createResignForm(),
      wfInstId: 10,
      wfId: 1,
      applyDate: '2026-05-11',
      applyMan: 101,
      applyManName: '张三',
      orgName: '技术部',
      stationName: '工程师',
      hireDate: '2020-03-05',
      expectedDepartureTime: '2026-05-27',
      haveCertificate: '1',
      cause: '个人原因'
    }
    const payload = buildResignSavePayload({
      form,
      licences: [
        { licenceId: 5, expiration: '2027-01-01' },
        { licenceId: 6, expiration: '2028-02-02' }
      ],
      attach: { fileId: 99, fileName: '离职申请表.pdf' }
    })
    expect(payload.resignApply.wfCode).toBe('resignApply')
    expect(payload.resignApply.applyDate).toBeUndefined()
    expect(payload.resignApply.attachId).toBe(99)
    expect(payload.resignApply.hireDate).toBe(new Date('2020-03-05').getTime())
    expect(payload.resignApply.expectedDepartureTime).toBe(new Date('2026-05-27').getTime())
    expect(payload.licences).toEqual([
      { licenceId: 5, expiration: new Date('2027-01-01').getTime() },
      { licenceId: 6, expiration: new Date('2028-02-02').getTime() }
    ])
    expect(payload.wfBaseMsg).toEqual({
      wfInstId: 10,
      wfId: 1,
      wfTitle: '技术部_工程师_张三_离职申请',
      importance: '1',
      isHide: '0',
      nextStaffId: ''
    })
  })

  it('证照回选合并：去重合并与整体替换两分支（旧 onEditOk :1510-1528）', () => {
    const existing = [
      { licenceId: 1, ownerName: '张三' },
      { licenceId: 2, ownerName: '张三' }
    ]
    // 选中数 2 不大于已有数 2 → 整体替换（用于取消勾选移除证照）
    const selected = [{ licenceId: 2 }, { licenceId: 3 }]
    expect(mergeSelectedLicences(existing, selected)).toEqual(selected)
    // 选中数 3 大于已有数 2 → 按 licenceId 去重合并
    expect(mergeSelectedLicences(existing, [...selected, { licenceId: 4 }])).toEqual([
      { licenceId: 1, ownerName: '张三' },
      { licenceId: 2, ownerName: '张三' },
      { licenceId: 3 },
      { licenceId: 4 }
    ])
    // 首次新增：已有为空，选中全部合入
    expect(mergeSelectedLicences([], [{ licenceId: 7 }, { licenceId: 8 }])).toEqual([
      { licenceId: 7 },
      { licenceId: 8 }
    ])
  })

  it('交接汇总回填：25 个字段按归属分发到 6 张交接表单', () => {
    const forms = createResignExchangeForms()
    const summary = createHandoverSummary()
    let fieldCount = 0
    HANDOVER_SUMMARY_GROUPS.forEach((group) => {
      group.fields.forEach((field) => {
        fieldCount += 1
        expect(summary[field.key]).toBe(`汇总-${field.key}`)
      })
    })
    expect(fieldCount).toBe(25)

    applyHandoverSummary(forms, summary)

    HANDOVER_SUMMARY_GROUPS.forEach((group) => {
      group.fields.forEach((field) => {
        expect(Reflect.get(forms[group.formKey], field.key)).toBe(`汇总-${field.key}`)
      })
    })
    expect(forms.deptExchangeForm.handoverCompleted).toBe('汇总-handoverCompleted')
    expect(forms.adminExchangeForm.businessTravelRetrieved).toBe('汇总-businessTravelRetrieved')
    expect(forms.financeExchangeForm.socialSecurityDeductionsSettled).toBe(
      '汇总-socialSecurityDeductionsSettled'
    )
    expect(forms.certExchangeForm.functionalDepartmentCertificatesEntry).toBe(
      '汇总-functionalDepartmentCertificatesEntry'
    )
    expect(forms.certFeeExchangeForm.socialSecurityStopPaymentDate).toBe(
      '汇总-socialSecurityStopPaymentDate'
    )
    expect(forms.hrExchangeForm.trainingAgreementSettled).toBe('汇总-trainingAgreementSettled')
  })

  it('默认标题、证书展示名与「其它」类型判定', () => {
    expect(
      buildResignDefWfTitle({ orgName: '技术部', stationName: '工程师', applyManName: '张三' })
    ).toBe('技术部_工程师_张三_离职申请')
    expect(mapHaveCertificateName(1)).toBe('是')
    expect(mapHaveCertificateName('1')).toBe('是')
    expect(mapHaveCertificateName(0)).toBe('否')
    expect(mapHaveCertificateName('')).toBe('否')
  })
})

describe('离职申请视图（ResignApplyView.vue）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]
    setupApiMocks()
  })

  it('保存态徽标与按钮显隐：新建 / 办理 / 归档三态', async () => {
    const authStore = useAuthStore()

    // 新建态：填写中徽标 + 保存 / 提交申请 / 打印
    authStore.userInfo = createUser()
    let wrapper = await mountView()
    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    let actions = wrapper.find('.form-actions').text()
    expect(actions).toContain('保存')
    expect(actions).toContain('提交申请')
    expect(actions).toContain('打印')
    expect(actions).not.toContain('回退')
    expect(actions).not.toContain('撤销')
    expect(actions).not.toContain('撤回')
    wrapper.unmount()

    // 办理态（证书交接环节）：待办理徽标 + 回退 / 撤销 / 提交（交接）
    authStore.userInfo = createUser({ userId: 202 })
    enterHandoverTache('CertExchange')
    wrapper = await mountView()
    expect(wrapper.find('.status-badge').text()).toBe('待办理')
    actions = wrapper.find('.form-actions').text()
    expect(actions).toContain('回退')
    expect(actions).toContain('提交')
    expect(actions).not.toContain('保存')
    expect(actions).not.toContain('提交申请')
    wrapper.unmount()

    // 归档态：已归档徽标，仅保留打印
    authStore.userInfo = createUser()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    wrapper = await mountView()
    expect(wrapper.find('.status-badge').text()).toBe('已归档')
    actions = wrapper.find('.form-actions').text()
    expect(actions).toContain('打印')
    expect(actions).not.toContain('保存')
    expect(actions).not.toContain('回退')
    expect(actions).not.toContain('撤销')
    expect(actions).not.toContain('提交申请')
    // 归档态隐藏「是否有证书在公司注册」行
    expect(wrapper.text()).not.toContain('是否有证书在公司注册')
  })

  it('详情回填：wfBaseMsg 与 resignApply 合并、日期格式化、证照 / 附件 / 项目名', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = createUser()
    routeQuery.wfInstId = '10'

    const wrapper = await mountView()
    await flushPromises()
    const vm = wrapper.vm as unknown as ResignApplyVm

    expect(resignApi.getResignApplyInfoApi).toHaveBeenCalledWith('10')
    expect(vm.form.hireDate).toBe(formatDateText('2020-03-05'))
    expect(vm.form.expectedDepartureTime).toBe(formatDateText('2026-05-27'))
    expect(vm.form.applyDate).toBe(formatDateText('2025-05-11'))
    expect(vm.form.haveCertificateName).toBe('是')
    expect(vm.attach).toEqual({ fileId: 99, fileName: '离职申请表.pdf' })
    expect(vm.licences).toHaveLength(1)
    expect(vm.licences[0].expiration).toBe(formatDateText('2027-01-01'))
    expect(vm.form.projectName).toBe('某某项目')
    expect(projectCoreApi.getProjectFormInfoApi).toHaveBeenCalledWith(88)
    // 证照表格渲染（序号 / 姓名 / 证照类型 / 证照名称 / 证书编号 / 过期时间 / 操作）
    expect(wrapper.find('.licence-table').exists()).toBe(true)
    expect(wrapper.find('.licence-table').text()).toContain('一级建造师')
    expect(wrapper.find('.licence-table').text()).toContain('A123')
  })

  it('提交载荷：wfCode / attachId / licences 时间戳 / defWfTitle 与旧一致', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = createUser()

    const wrapper = await mountView()
    const vm = wrapper.vm as unknown as ResignApplyVm

    vm.form.hireDate = '2020-03-05'
    vm.form.expectedDepartureTime = '2026-05-27'
    vm.form.dimissionTypeName = '辞职'
    vm.form.haveCertificate = '1'
    vm.form.cause = '个人原因'
    vm.attach = { fileId: 99, fileName: '离职申请表.pdf' }
    vm.licences = [{ licenceId: 5, expiration: '2027-01-01' }]

    const submitBtn = wrapper.findAll('button').find((btn) => btn.text().includes('提交申请'))
    expect(submitBtn).toBeDefined()
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(resignApi.submitResignApplyApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(resignApi.submitResignApplyApi).mock.calls[0][0]
    expect(payload.resignApply.wfCode).toBe('resignApply')
    expect(payload.resignApply.attachId).toBe(99)
    expect(payload.resignApply.hireDate).toBe(new Date('2020-03-05').getTime())
    expect(payload.resignApply.expectedDepartureTime).toBe(new Date('2026-05-27').getTime())
    expect(payload.licences).toEqual([
      { licenceId: 5, expiration: new Date('2027-01-01').getTime() }
    ])
    expect(payload.wfBaseMsg.wfTitle).toBe('技术部_工程师_张三_离职申请')
  })

  it('保存前置校验：缺附件时按保存链路提示，补齐后调用保存接口', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = createUser()

    const wrapper = await mountView()
    const vm = wrapper.vm as unknown as ResignApplyVm
    vm.form.hireDate = '2020-03-05'
    vm.form.expectedDepartureTime = '2026-05-27'
    vm.form.cause = '个人原因'

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const saveBtn = wrapper.findAll('button').find((btn) => btn.text().trim() === '保存')
    expect(saveBtn).toBeDefined()

    // 未填「是否有证书在公司注册」→ 必填校验拦截
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请选择是否有证书在公司注册')
    expect(resignApi.saveResignApplyApi).not.toHaveBeenCalled()

    // 补齐后保存成功
    vm.form.haveCertificate = '0'
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(resignApi.saveResignApplyApi).toHaveBeenCalledTimes(1)
  })

  it('证书交接环节：意见为空拦截，填写后打开弹窗，空表单拦截，填全后保存并调度提交', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = createUser({ userId: 202 })
    enterHandoverTache('CertExchange')

    const wrapper = await mountView()
    const vm = wrapper.vm as unknown as ResignApplyVm
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    const submitBtn = wrapper.findAll('button').find((btn) => btn.text().trim() === '提交')
    expect(submitBtn).toBeDefined()

    // 意见为空 → 拦截且不打开弹窗
    await submitBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请填写您的审批意见或建议')
    expect(wrapper.find('.resign-exchange-dialog').exists()).toBe(false)
    expect(resignApi.saveCertExchangeApi).not.toHaveBeenCalled()

    // 填写意见 → 打开资质部证书交接弹窗
    vm.opinion = '同意离职'
    await submitBtn!.trigger('click')
    await flushPromises()
    const dialog = wrapper.find('.resign-exchange-dialog')
    expect(dialog.exists()).toBe(true)
    expect(dialog.text()).toContain('资质部证书交接')
    expect(vm.certExchangeVisible).toBe(true)

    // 空表单确定 → 「请完整填写交接相关信息」且不调用接口
    warningSpy.mockClear()
    const okBtn = dialog.findAll('button').find((btn) => btn.text().trim() === '确定')
    expect(okBtn).toBeDefined()
    await okBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请完整填写交接相关信息')
    expect(resignApi.saveCertExchangeApi).not.toHaveBeenCalled()

    // 填全 3 个字段 → 保存并走调度提交
    const inputs = dialog.findAll('input')
    expect(inputs).toHaveLength(3)
    await inputs[0].setValue('已交接')
    await inputs[1].setValue('已交接')
    await inputs[2].setValue('已交接')
    await okBtn!.trigger('click')
    await flushPromises()
    expect(resignApi.saveCertExchangeApi).toHaveBeenCalledTimes(1)
    expect(resignApi.saveCertExchangeApi).toHaveBeenCalledWith({
      professionalCertificatesEntry: '已交接',
      jobTitleCertificatesEntry: '已交接',
      functionalDepartmentCertificatesEntry: '已交接',
      handoverId: 66
    })
    expect(instApi.finishTaskApi).toHaveBeenCalledTimes(1)
  })

  it('证书费用交接环节：先调 getCertExchange 预填 3 个只读证书字段', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = createUser({ userId: 202 })
    enterHandoverTache('CertFeeExchange')

    const wrapper = await mountView()
    const vm = wrapper.vm as unknown as ResignApplyVm
    vm.opinion = '同意'

    const submitBtn = wrapper.findAll('button').find((btn) => btn.text().trim() === '提交')
    await submitBtn!.trigger('click')
    await flushPromises()
    await flushPromises()

    expect(resignApi.getCertExchangeApi).toHaveBeenCalledWith(66)
    expect(vm.certFeeExchangeVisible).toBe(true)
    expect(vm.exchangeForms.certExchangeForm.professionalCertificatesEntry).toBe(
      '已交接-职业资格证'
    )

    const dialog = wrapper.find('.resign-exchange-dialog')
    expect(dialog.exists()).toBe(true)
    expect(dialog.text()).toContain('资质部证书费用交接')
    // 3 个只读证书字段 + 5 个费用字段
    const inputs = dialog.findAll('input')
    expect(inputs).toHaveLength(8)
    expect((inputs[0].element as HTMLInputElement).value).toBe('已交接-职业资格证')
    expect((inputs[1].element as HTMLInputElement).value).toBe('已交接-职称证')
    expect((inputs[2].element as HTMLInputElement).value).toBe('已交接-职能部门证书')
    expect((inputs[0].element as HTMLInputElement).disabled).toBe(true)
    expect((inputs[1].element as HTMLInputElement).disabled).toBe(true)
    expect((inputs[2].element as HTMLInputElement).disabled).toBe(true)
    expect((inputs[3].element as HTMLInputElement).disabled).toBe(false)
  })

  it('部门 / 行政 / 财务 / 人事交接环节分别打开对应弹窗并调用对应接口', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = createUser({ userId: 202 })

    const cases: Array<{ tacheCode: string; formKey: ResignExchangeFormKey; api: unknown }> = [
      {
        tacheCode: 'DeptExchange',
        formKey: 'deptExchangeForm',
        api: resignApi.saveDeptExchangeApi
      },
      {
        tacheCode: 'AdminExchange',
        formKey: 'adminExchangeForm',
        api: resignApi.saveAdminExchangeApi
      },
      {
        tacheCode: 'FinanceExchange',
        formKey: 'financeExchangeForm',
        api: resignApi.saveFinanceExchangeApi
      },
      { tacheCode: 'HRExchange', formKey: 'hrExchangeForm', api: resignApi.saveHrExchangeApi }
    ]

    for (const item of cases) {
      for (const key of Object.keys(routeQuery)) delete routeQuery[key]
      enterHandoverTache(item.tacheCode)
      const wrapper = await mountView()
      const vm = wrapper.vm as unknown as ResignApplyVm
      vm.opinion = '同意'

      const submitBtn = wrapper.findAll('button').find((btn) => btn.text().trim() === '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      const dialog = wrapper.find('.resign-exchange-dialog')
      expect(dialog.exists()).toBe(true)
      expect(dialog.text()).toContain(
        HANDOVER_TACHE_MAP[item.tacheCode as 'DeptExchange'].dialogTitle
      )

      // 填全该表单全部字段后保存
      const fields = HANDOVER_SUMMARY_GROUPS.find((group) => group.formKey === item.formKey)!.fields
      const inputs = dialog.findAll('input')
      expect(inputs).toHaveLength(fields.length)
      for (const input of inputs) {
        await input.setValue('已完成')
      }
      const okBtn = dialog.findAll('button').find((btn) => btn.text().trim() === '确定')
      await okBtn!.trigger('click')
      await flushPromises()

      expect(item.api).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(item.api as (p: unknown) => Promise<unknown>).mock.calls[0][0]
      expect(Object.keys(payload as Record<string, unknown>).sort()).toEqual(
        [...fields.map((field) => field.key), 'handoverId'].sort()
      )
      expect((payload as Record<string, unknown>).handoverId).toBe(66)
      expect(instApi.finishTaskApi).toHaveBeenCalled()
      vi.mocked(item.api as (p: unknown) => Promise<unknown>).mockClear()
      vi.mocked(instApi.finishTaskApi).mockClear()
      wrapper.unmount()
    }
  })

  it('交接汇总：点击按钮拉取 getHandoverRes 并回填 25 个字段（旧第 4 页签）', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = createUser()
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'

    const wrapper = await mountView()
    const vm = wrapper.vm as unknown as ResignApplyVm

    const summaryBtn = wrapper.findAll('button').find((btn) => btn.text().includes('交接汇总'))
    expect(summaryBtn).toBeDefined()
    await summaryBtn!.trigger('click')
    await flushPromises()

    expect(resignApi.getHandoverResApi).toHaveBeenCalledWith(66)
    expect(vm.handoverSummaryVisible).toBe(true)
    expect(wrapper.find('#section-handover').exists()).toBe(true)

    // 6 组 25 个字段全部渲染
    let rendered = 0
    HANDOVER_SUMMARY_GROUPS.forEach((group) => {
      group.fields.forEach((field) => {
        rendered += 1
        expect(vm.exchangeForms[group.formKey][field.key]).toBe(`汇总-${field.key}`)
      })
    })
    expect(rendered).toBe(25)
    expect(wrapper.find('#section-handover').text()).toContain('汇总-handoverCompleted')
    expect(wrapper.find('#section-handover').text()).toContain('汇总-trainingAgreementSettled')
  })

  it('《离职申请表》附件：上传成功后回填、删除后置空', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = createUser()
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([
      { fileId: 99, fileName: '离职申请表.pdf' }
    ])

    const wrapper = await mountView()
    const vm = wrapper.vm as unknown as ResignApplyVm

    const fileInput = wrapper.find('input[type="file"]')
    expect(fileInput.exists()).toBe(true)
    const file = new File(['附件内容'], '离职申请表.pdf', { type: 'application/pdf' })
    Object.defineProperty(fileInput.element, 'files', { value: [file], configurable: true })
    await fileInput.trigger('change')
    await flushPromises()

    expect(fileApi.uploadAttachmentApi).toHaveBeenCalled()
    expect(vm.attach).toEqual({ fileId: 99, fileName: '离职申请表.pdf' })
    expect(wrapper.text()).toContain('离职申请表.pdf')

    // 删除后置空（旧 deleteFile :1159-1161）
    const deleteBtn = wrapper.findAll('button').find((btn) => btn.text().includes('删除'))
    expect(deleteBtn).toBeDefined()
    await deleteBtn!.trigger('click')
    await flushPromises()
    expect(vm.attach).toBeNull()
  })

  it('证照联动：haveCertificate 置 0 时清空证照列表，删除需确认', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = createUser()

    const wrapper = await mountView()
    const vm = wrapper.vm as unknown as ResignApplyVm

    vm.form.haveCertificate = '1'
    vm.licences = [
      {
        licenceId: 5,
        ownerName: '张三',
        cateName: '职业资格证',
        professionalName: '一级建造师',
        expiration: '2027-01-01'
      }
    ]
    await flushPromises()
    expect(wrapper.find('.licence-table').exists()).toBe(true)

    // 旧 :932-938：haveCertificate === '0' 时清空 licences
    vm.form.haveCertificate = '0'
    await flushPromises()
    expect(vm.licences).toEqual([])
    expect(wrapper.find('.licence-table').exists()).toBe(false)

    // 删除需二次确认
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as unknown as MessageBoxData)
    vm.form.haveCertificate = '1'
    vm.licences = [
      {
        licenceId: 5,
        ownerName: '张三',
        cateName: '职业资格证',
        professionalName: '一级建造师',
        expiration: '2027-01-01'
      },
      {
        licenceId: 6,
        ownerName: '张三',
        cateName: '职称证',
        professionalName: '工程师',
        expiration: '2028-01-01'
      }
    ]
    await flushPromises()
    const deleteBtn = wrapper.findAll('button').find((btn) => btn.text().includes('删除'))
    expect(deleteBtn).toBeDefined()
    await deleteBtn!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(vm.licences).toHaveLength(1)
    expect(vm.licences[0].licenceId).toBe(6)
  })
})
