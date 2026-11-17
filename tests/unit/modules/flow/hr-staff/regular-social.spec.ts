import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import RegularWorkerApplyView from '@/modules/flow/hr-staff/views/RegularWorkerApplyView.vue'
import SocialSecurityTransferView from '@/modules/flow/hr-staff/views/SocialSecurityTransferView.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as hrStaffApi from '@/api/flow/hr-staff'
import * as instApi from '@/api/flow/inst'
import {
  appendLinkedJobApplyFlow,
  buildJobApplyFlowPath,
  buildRegularWorkerDefWfTitle,
  buildRegularWorkerPayload,
  createRegularWorkerForm,
  mergeRegularWorkerDetail,
  validateRegularWorkerForm,
  type RegularWorkerFormModel
} from '@/modules/flow/hr-staff/composables/regularWorkerPure'
import {
  buildInsuranceRows,
  buildPayCompanyOptions,
  buildSocialSecurityDefWfTitle,
  buildSocialSecurityPayload,
  collectSelectedInsuranceKeys,
  createEmptyInsuranceRow,
  createSocialSecurityForm,
  filterAvailableInsuranceOptions,
  mergeSocialSecurityDetail,
  resolveInsuranceLabel,
  resolveTypeName,
  restoreInsuranceSelection,
  validateRelatedCompany,
  validateSocialSecurityForm,
  type HrStaffInsuranceRow,
  type SocialSecurityFormModel
} from '@/modules/flow/hr-staff/composables/socialSecurityPure'
import {
  extractSavedWfInstId,
  isEmptyFieldValue,
  mergeKnownKeys,
  normalizeEnumText
} from '@/modules/flow/hr-staff/composables/regularSocialPure'
import type { HrStaffInsuranceKey } from '@/modules/flow/hr-staff/types'
import { HR_STAFF_INSURANCE_OPTIONS } from '@/modules/flow/hr-staff/types'

/* ------------------------------------------------------------------ */
/* 测试基建                                                             */
/* ------------------------------------------------------------------ */

const routeQuery: Record<string, string> = {}
const routerPushMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ push: routerPushMock, back: vi.fn(), replace: vi.fn(), go: vi.fn() })
}))

/** 旧 RegularWorkerApply.vue:405 硬编码的人事部机构 ID */
const HR_ORG_ID = 423836532678656

interface RegularWorkerVm {
  form: RegularWorkerFormModel
  attachs: unknown[]
  relevanceFlowList: Array<{ wfInstId?: number | string; wfTitle?: string }>
  projectDialogVisible: boolean
}

interface SocialVm {
  form: SocialSecurityFormModel
  attachs: unknown[]
  insuranceRows: HrStaffInsuranceRow[]
  selected: HrStaffInsuranceKey[]
}

function setAuthUser(overrides: Partial<UserInfo> = {}) {
  const authStore = useAuthStore()
  authStore.userInfo = {
    userId: 101,
    userName: '张三',
    loginCode: 'zhangsan',
    orgId: 10,
    orgName: '技术部',
    stationName: '开发工程师',
    userType: 3,
    ...overrides
  } as UserInfo
  return authStore
}

/** 构造一份完整的转正详情响应 */
function createRegularWorkerDetail() {
  return {
    wfBaseMsg: {
      wfInstId: 10,
      wfId: 1,
      wfTitle: '技术部_张三_转正申请表',
      importance: 1,
      isHide: 0
    },
    regularWorkerExtend: {
      wfInstId: 10,
      applyMan: 101,
      applyManName: '张三',
      orgName: '技术部',
      postName: '开发工程师',
      superior: '李四',
      principal: '王五',
      hireDate: '2026-05-01',
      probationPeriodEndDate: '2026-11-01',
      probationPeriodSummary: '试用期表现良好',
      jobApplyWfInstIdName: '',
      relationJobApplyWfInstId: ''
    },
    attaches: []
  }
}

/** 构造一份六险一金全选的社保详情响应 */
function createSocialSecurityDetail() {
  return {
    wfBaseMsg: {
      wfInstId: 20,
      wfId: 2,
      wfTitle: '研发部_赵六_社保增员申请_张三',
      importance: '1'
    },
    socialSecurityTransfer: {
      wfInstId: 20,
      wfCode: 'SocialSecurityTransfer',
      staffName: '赵六',
      departmentName: '研发部',
      base: 5000,
      enterprise: 1200,
      personal: 300,
      amount: 1500,
      startDate: '2026-06-01',
      endDate: '2026-12-31',
      remark: '新员工参保',
      type: '0',
      typeName: '增员',
      relatedCompany: 'C001',
      pensionInsurance: 1,
      employmentInjuryInsurance: 1,
      unemploymentInsurance: 1,
      medicalInsurance: 1,
      maternityInsurance: 1,
      housingProvidentFund: 1
    },
    fileInfos: []
  }
}

function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((btn) => btn.text().includes(text))
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]

  // 流程公共动作依赖的接口
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
  // 流程图 / 流程日志页签由 FlowShell 常驻挂载，需同步打桩避免真实请求
  vi.spyOn(instApi, 'getProcInstDetailApi').mockResolvedValue({
    procInstId: 0,
    flowInfo: { actInfos: [], moveInfos: [] }
  })
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })

  // 人事类流程接口默认桩
  vi.spyOn(hrStaffApi, 'listJobApplyApi').mockResolvedValue([])
  vi.spyOn(hrStaffApi, 'bindRegularWorkerFlowApi').mockResolvedValue({})
  vi.spyOn(hrStaffApi, 'getProjectFormInfoForHrStaffApi').mockResolvedValue({
    projectName: '回查项目'
  })
  vi.spyOn(hrStaffApi, 'saveRegularWorkerApi').mockResolvedValue(10)
  vi.spyOn(hrStaffApi, 'submitRegularWorkerApi').mockResolvedValue(10)
  vi.spyOn(hrStaffApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([
    { keyValue: 'C001', valueName: '某某公司' }
  ])
  vi.spyOn(hrStaffApi, 'saveSocialSecurityTransferApi').mockResolvedValue(20)
  vi.spyOn(hrStaffApi, 'submitSocialSecurityTransferApi').mockResolvedValue(20)
})

/* ------------------------------------------------------------------ */
/* 一、纯函数单测（regularSocialPure.ts）                                */
/* ------------------------------------------------------------------ */

describe('人事分片 C 纯函数 (regularWorkerPure / socialSecurityPure / regularSocialPure)', () => {
  describe('新建态默认值', () => {
    it('转正表单默认 importance=1、isHide=0', () => {
      const form = createRegularWorkerForm()
      expect(form.importance).toBe('1')
      expect(form.isHide).toBe('0')
      expect(form.relationJobApplyWfInstId).toBe('')
    })

    it('社保表单默认 importance=1、isHide=0', () => {
      const form = createSocialSecurityForm()
      expect(form.importance).toBe('1')
      expect(form.isHide).toBe('0')
      expect(form.type).toBe('')
    })
  })

  describe('defWfTitle 生成', () => {
    it('转正：部门_申请人_转正申请表', () => {
      expect(buildRegularWorkerDefWfTitle({ orgName: '技术部', applyManName: '张三' })).toBe(
        '技术部_张三_转正申请表'
      )
    })

    it('社保增员/减员标题按办理类型切换', () => {
      expect(
        buildSocialSecurityDefWfTitle({
          departmentName: '研发部',
          staffName: '赵六',
          type: '0',
          applyManName: '张三'
        })
      ).toBe('研发部_赵六_社保增员申请_张三')
      expect(
        buildSocialSecurityDefWfTitle({
          departmentName: '研发部',
          staffName: '赵六',
          type: '1',
          applyManName: '张三'
        })
      ).toBe('研发部_赵六_社保减员申请_张三')
    })

    it('社保标题复刻旧松散相等：type 为空串时落入增员分支', () => {
      expect(
        buildSocialSecurityDefWfTitle({
          departmentName: '研发部',
          staffName: '赵六',
          type: '',
          applyManName: '张三'
        })
      ).toBe('研发部_赵六_社保增员申请_张三')
    })
  })

  describe('必填校验', () => {
    it('转正空表单首个失败字段为职位', () => {
      expect(validateRegularWorkerForm(createRegularWorkerForm())).toEqual({
        valid: false,
        message: '职位不能为空'
      })
    })

    it('转正补齐 6 个必填字段后通过', () => {
      const form = createRegularWorkerForm()
      Object.assign(form, {
        postName: '开发工程师',
        superior: '李四',
        principal: '王五',
        hireDate: '2026-05-01',
        probationPeriodEndDate: '2026-11-01',
        probationPeriodSummary: '试用期表现良好'
      })
      expect(validateRegularWorkerForm(form).valid).toBe(true)
    })

    it('社保空表单首个失败字段为姓名', () => {
      expect(validateSocialSecurityForm(createSocialSecurityForm())).toEqual({
        valid: false,
        message: '姓名不能为空'
      })
    })

    it('社保数字 0 视为已填（旧 validator required 语义）', () => {
      const form = createSocialSecurityForm()
      Object.assign(form, {
        staffName: '赵六',
        departmentName: '研发部',
        base: 0,
        enterprise: 0,
        personal: 0,
        amount: 0,
        startDate: '2026-06-01',
        endDate: '2026-12-31',
        remark: '新员工参保',
        type: '0'
      })
      expect(validateSocialSecurityForm(form).valid).toBe(true)
    })

    it('关联公司校验仅提交时使用', () => {
      expect(validateRelatedCompany('').message).toBe('请选择关联公司')
      expect(validateRelatedCompany(null).valid).toBe(false)
      expect(validateRelatedCompany('C001').valid).toBe(true)
    })

    it('isEmptyFieldValue 与旧 validator 一致（0 与 "0" 非空）', () => {
      expect(isEmptyFieldValue(0)).toBe(false)
      expect(isEmptyFieldValue('0')).toBe(false)
      expect(isEmptyFieldValue('')).toBe(true)
      expect(isEmptyFieldValue(null)).toBe(true)
      expect(isEmptyFieldValue(undefined)).toBe(true)
    })
  })

  describe('提交载荷组装', () => {
    it('转正载荷：删除 applyDate、wfCode 固定、日期转毫秒时间戳', () => {
      const form = createRegularWorkerForm()
      Object.assign(form, {
        wfInstId: 10,
        wfId: 1,
        orgName: '技术部',
        applyManName: '张三',
        postName: '开发工程师',
        superior: '李四',
        principal: '王五',
        hireDate: '2026-05-01',
        probationPeriodEndDate: '2026-11-01',
        probationPeriodSummary: '试用期表现良好'
      })
      const payload = buildRegularWorkerPayload(form, {
        defWfTitle: '技术部_张三_转正申请表',
        attaches: [{ fileId: 1, fileName: '总结.pdf' }]
      })

      expect('applyDate' in payload.regularWorkerExtend).toBe(false)
      expect(payload.regularWorkerExtend.wfCode).toBe('regularWorkerApply')
      expect(typeof payload.regularWorkerExtend.hireDate).toBe('number')
      expect(typeof payload.regularWorkerExtend.probationPeriodEndDate).toBe('number')
      expect(payload.regularWorkerExtend.hireDate).toBe(new Date('2026-05-01').getTime())
      expect(payload.wfBaseMsg.wfTitle).toBe('技术部_张三_转正申请表')
      expect(payload.wfBaseMsg.isHide).toBe('0')
      expect(payload.attaches).toHaveLength(1)
    })

    it('转正载荷：选人后 nextStaffId 优先生效', () => {
      const payload = buildRegularWorkerPayload(createRegularWorkerForm(), {
        defWfTitle: '标题',
        attaches: [],
        nextStaffId: 888
      })
      expect(payload.wfBaseMsg.nextStaffId).toBe(888)
      expect(payload.regularWorkerExtend.nextStaffId).toBe(888)
    })

    it('社保载荷：白名字段 + 6 个 0/1 险种标志位 + typeOfInsurance 保留键', () => {
      const form = createSocialSecurityForm()
      Object.assign(form, {
        wfInstId: 20,
        staffName: '赵六',
        departmentName: '研发部',
        base: 5000,
        enterprise: 1200,
        personal: 300,
        amount: 1500,
        startDate: '2026-06-01',
        endDate: '2026-12-31',
        remark: '新员工参保',
        type: '1',
        relatedCompany: 'C001'
      })
      const payload = buildSocialSecurityPayload(form, {
        defWfTitle: '研发部_赵六_社保减员申请_张三',
        attaches: [],
        selected: ['pensionInsurance', 'housingProvidentFund']
      })

      expect(payload.socialSecurityTransfer.wfCode).toBe('SocialSecurityTransfer')
      expect(payload.socialSecurityTransfer.pensionInsurance).toBe(1)
      expect(payload.socialSecurityTransfer.housingProvidentFund).toBe(1)
      expect(payload.socialSecurityTransfer.employmentInjuryInsurance).toBe(0)
      expect(payload.socialSecurityTransfer.unemploymentInsurance).toBe(0)
      expect(payload.socialSecurityTransfer.medicalInsurance).toBe(0)
      expect(payload.socialSecurityTransfer.maternityInsurance).toBe(0)
      // 旧白名单保留键：值恒为 undefined（序列化后不出现），键位原样保留
      expect('typeOfInsurance' in payload.socialSecurityTransfer).toBe(true)
      expect(payload.socialSecurityTransfer.typeOfInsurance).toBeUndefined()
      expect(payload.socialSecurityTransfer.relatedCompany).toBe('C001')
      // 旧 wfBaseMsg 不含 isHide
      expect('isHide' in payload.wfBaseMsg).toBe(false)
      expect(payload.wfBaseMsg.wfTitle).toBe('研发部_赵六_社保减员申请_张三')
      expect(payload.fileInfos).toEqual([])
    })
  })

  describe('险种映射与明细行', () => {
    it('restoreInsuranceSelection 仅还原值为 1 的险种', () => {
      expect(
        restoreInsuranceSelection({
          pensionInsurance: 1,
          medicalInsurance: 1,
          housingProvidentFund: 0,
          maternityInsurance: undefined
        })
      ).toEqual(['pensionInsurance', 'medicalInsurance'])
      expect(restoreInsuranceSelection(null)).toEqual([])
    })

    it('collectSelectedInsuranceKeys 忽略空白行', () => {
      expect(
        collectSelectedInsuranceKeys([
          { key: 'pensionInsurance' },
          { key: '' },
          { key: 'medicalInsurance' }
        ])
      ).toEqual(['pensionInsurance', 'medicalInsurance'])
    })

    it('等价性固化：明细行集合 → selected 键集合 → 6 个 0/1 字段（旧 selected 多选驱动契约）', () => {
      // 明细行集合：含一行用户添加后未选择的空白行（旧 SocialSecurityTransfer.vue:135 多选无此形态）
      const rows: HrStaffInsuranceRow[] = [
        { key: 'pensionInsurance' },
        { key: '' },
        { key: 'housingProvidentFund' }
      ]
      // 第一跳：明细行 → selected 键集合（对应旧 selected 数组）
      const selected = collectSelectedInsuranceKeys(rows)
      expect(selected).toEqual(['pensionInsurance', 'housingProvidentFund'])
      // 第二跳：selected → 6 个 0/1 字段（复刻旧 :789-821 的 switch 驱动）
      const payload = buildSocialSecurityPayload(createSocialSecurityForm(), {
        defWfTitle: '研发部_赵六_社保增员申请_张三',
        attaches: [],
        selected
      })
      expect(payload.socialSecurityTransfer.pensionInsurance).toBe(1)
      expect(payload.socialSecurityTransfer.housingProvidentFund).toBe(1)
      expect(payload.socialSecurityTransfer.employmentInjuryInsurance).toBe(0)
      expect(payload.socialSecurityTransfer.unemploymentInsurance).toBe(0)
      expect(payload.socialSecurityTransfer.medicalInsurance).toBe(0)
      expect(payload.socialSecurityTransfer.maternityInsurance).toBe(0)
    })

    it('反向等价：详情 6 个标志位 → selected → 明细行 → 再提交回到同样 6 个标志位', () => {
      const detail = createSocialSecurityDetail().socialSecurityTransfer
      const keys = restoreInsuranceSelection(detail)
      const rows = buildInsuranceRows(keys)
      const payload = buildSocialSecurityPayload(createSocialSecurityForm(), {
        defWfTitle: '标题',
        attaches: [],
        selected: collectSelectedInsuranceKeys(rows)
      })
      // 六险一金全选的详情回填后原样提交，6 个标志位全部为 1
      expect(keys).toHaveLength(6)
      expect(rows).toHaveLength(6)
      HR_STAFF_INSURANCE_OPTIONS.forEach((option) => {
        expect(payload.socialSecurityTransfer[option.value]).toBe(1)
      })
    })

    it('createEmptyInsuranceRow 新建空白险种行', () => {
      expect(createEmptyInsuranceRow()).toEqual({ key: '' })
    })

    it('buildInsuranceRows 由勾选集合生成明细行', () => {
      expect(buildInsuranceRows(['pensionInsurance'])).toEqual([{ key: 'pensionInsurance' }])
    })

    it('filterAvailableInsuranceOptions 剔除其它行已选项', () => {
      const rows: HrStaffInsuranceRow[] = [{ key: 'pensionInsurance' }, { key: '' }]
      const options = filterAvailableInsuranceOptions(rows, 1)
      expect(options).toHaveLength(5)
      expect(options.map((option) => option.value)).not.toContain('pensionInsurance')
    })

    it('resolveInsuranceLabel 返回险种中文名', () => {
      expect(resolveInsuranceLabel('housingProvidentFund')).toBe('公积金')
      expect(resolveInsuranceLabel('unknown')).toBe('unknown')
    })
  })

  describe('详情回填归一', () => {
    it('转正详情：仅合并已知键、importance 归一、日期格式化', () => {
      const form = createRegularWorkerForm()
      const rawExtend = {
        hireDate: 1746921600000,
        applyDate: 1746921600000,
        probationPeriodEndDate: 1746921600000,
        unknownKey: '不应进入表单'
      }
      mergeRegularWorkerDetail(form, {
        wfBaseMsg: { wfTitle: '标题', importance: 1 },
        regularWorkerExtend: rawExtend
      })
      expect(form.importance).toBe('1')
      expect(form.hireDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect('unknownKey' in form).toBe(false)
    })

    it('社保详情：type 归一为字符串并按 type 补全 typeName', () => {
      const form = createSocialSecurityForm()
      mergeSocialSecurityDetail(form, {
        wfBaseMsg: {},
        socialSecurityTransfer: { type: '0', applyDate: 1746921600000 }
      })
      expect(form.type).toBe('0')
      expect(form.typeName).toBe('增员')
      expect(form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })

    it('resolveTypeName 优先使用详情返回的 typeName', () => {
      expect(resolveTypeName('1', '减员(自定义)')).toBe('减员(自定义)')
      expect(resolveTypeName('1', '')).toBe('减员')
      expect(resolveTypeName('', '')).toBe('')
    })

    it('mergeKnownKeys 不写入目标之外的键', () => {
      const target: Record<string, unknown> = { a: 1, b: 2 }
      mergeKnownKeys(target, { a: 9, c: 3 })
      expect(target).toEqual({ a: 9, b: 2 })
    })

    it('normalizeEnumText 空值归一为空串', () => {
      expect(normalizeEnumText(null)).toBe('')
      expect(normalizeEnumText(0)).toBe('0')
      expect(normalizeEnumText('1')).toBe('1')
    })
  })

  describe('保存响应与关联流程辅助', () => {
    it('buildPayCompanyOptions 显示 valueName、取值 keyValue', () => {
      expect(
        buildPayCompanyOptions([
          { keyValue: 'C001', valueName: '某某公司' },
          { keyValue: 2, valueName: '某二公司' }
        ])
      ).toEqual([
        { label: '某某公司', value: 'C001' },
        { label: '某二公司', value: 2 }
      ])
      expect(buildPayCompanyOptions(null)).toEqual([])
    })

    it('extractSavedWfInstId 兼容裸 ID 与对象两种响应', () => {
      expect(extractSavedWfInstId(10)).toBe(10)
      expect(extractSavedWfInstId('10')).toBe('10')
      expect(extractSavedWfInstId({ wfInstId: 10 })).toBe(10)
      expect(extractSavedWfInstId(null)).toBeNull()
      expect(extractSavedWfInstId({})).toBeNull()
    })

    it('appendLinkedJobApplyFlow 按 wfInstId 去重追加', () => {
      expect(appendLinkedJobApplyFlow([], { wfInstId: 77, wfTitle: '求职申请' })).toEqual([
        { wfInstId: 77, wfTitle: '求职申请' }
      ])
      expect(
        appendLinkedJobApplyFlow([{ wfInstId: 77, wfTitle: '求职申请' }], {
          wfInstId: '77',
          wfTitle: '重复'
        })
      ).toHaveLength(1)
      expect(appendLinkedJobApplyFlow([{ wfInstId: 1 }], { wfInstId: '' })).toHaveLength(1)
    })

    it('buildJobApplyFlowPath 拼接求职申请跳转地址', () => {
      expect(buildJobApplyFlowPath(77)).toBe('/flow/jobapply?wfInstId=77')
    })
  })
})

/* ------------------------------------------------------------------ */
/* 二、员工转正申请视图                                                 */
/* ------------------------------------------------------------------ */

describe('员工转正申请视图 (RegularWorkerApplyView.vue)', () => {
  it('新建态：填写中徽标、保存/提交按钮显隐与必填星标', async () => {
    setAuthUser()
    const wrapper = mount(RegularWorkerApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交申请')
    expect(actionText).not.toContain('回退')
    expect(actionText).not.toContain('撤销')

    // 6 个必填字段星标（与旧 ruleTexts 一一对应；FlowNavRail 提示语中另有 1 个星标，故限定 .field-grid 范围）
    expect(wrapper.findAll('.field-grid .required')).toHaveLength(6)
    const labels = wrapper.findAll('.field-grid label')
    for (const text of [
      '岗位名称',
      '直属上级',
      '中心/部门负责人',
      '入职日期',
      '试用期结束日期',
      '试用期个人总结'
    ]) {
      const label = labels.find((item) => item.text().includes(text))
      expect(label, `缺少字段 ${text}`).toBeTruthy()
      expect(label!.find('.required').exists()).toBe(true)
    }

    // 新建态职位默认取当前登录用户岗位（旧 RegularWorkerApply.vue:515）
    const vm = wrapper.vm as unknown as RegularWorkerVm
    expect(vm.form.postName).toBe('开发工程师')
    expect(vm.form.importance).toBe('1')
  })

  it('关联求职申请：按申请人姓名拉取列表，空选时保存关联流程被拦截', async () => {
    setAuthUser({ orgId: HR_ORG_ID })
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'HRProcess'
    vi.spyOn(hrStaffApi, 'listJobApplyApi').mockResolvedValue([
      { wfInstId: 77, wfTitle: '张三-求职申请' }
    ])

    const wrapper = mount(RegularWorkerApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(hrStaffApi.listJobApplyApi).toHaveBeenCalledWith({ defaultName: '张三' })
    const vm = wrapper.vm as unknown as RegularWorkerVm
    expect(vm.relevanceFlowList).toEqual([{ wfInstId: 77, wfTitle: '张三-求职申请' }])

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const confirmBtn = findButton(wrapper, '确认')
    expect(confirmBtn).toBeTruthy()
    await confirmBtn!.trigger('click')
    await flushPromises()

    expect(warningSpy).toHaveBeenCalledWith('请选择关联流程')
    expect(hrStaffApi.bindRegularWorkerFlowApi).not.toHaveBeenCalled()
  })

  it('绑定流程：参数正确且成功后重新拉取详情', async () => {
    setAuthUser({ orgId: HR_ORG_ID })
    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'HRProcess'
    vi.spyOn(hrStaffApi, 'getRegularWorkerInfoApi').mockResolvedValue(createRegularWorkerDetail())
    vi.spyOn(hrStaffApi, 'listJobApplyApi').mockResolvedValue([
      { wfInstId: 77, wfTitle: '张三-求职申请' }
    ])
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as unknown as MessageBoxData)

    const wrapper = mount(RegularWorkerApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(hrStaffApi.getRegularWorkerInfoApi).toHaveBeenCalledTimes(1)

    const vm = wrapper.vm as unknown as RegularWorkerVm
    vm.form.relationJobApplyWfInstId = 77
    const confirmBtn = findButton(wrapper, '确认')
    await confirmBtn!.trigger('click')
    await flushPromises()

    expect(hrStaffApi.bindRegularWorkerFlowApi).toHaveBeenCalledWith({
      wfInstId: 10,
      relevanceFlowId: 77
    })
    // 绑定成功后重新拉取详情
    expect(hrStaffApi.getRegularWorkerInfoApi).toHaveBeenCalledTimes(2)
  })

  it('保存：载荷含 regularWorkerExtend/wfBaseMsg/attaches，wfCode 与毫秒时间戳正确', async () => {
    // 不预置岗位，保证空表单首个必填失败字段为「职位不能为空」
    setAuthUser({ stationName: '' })
    vi.spyOn(hrStaffApi, 'listJobApplyApi').mockResolvedValue([])
    const wrapper = mount(RegularWorkerApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as RegularWorkerVm
    const saveBtn = findButton(wrapper, '保存')
    expect(saveBtn).toBeTruthy()

    // 空表单保存被必填校验拦截
    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('职位不能为空')
    expect(hrStaffApi.saveRegularWorkerApi).not.toHaveBeenCalled()

    // 补齐必填字段后保存
    Object.assign(vm.form, {
      postName: '开发工程师',
      superior: '李四',
      principal: '王五',
      hireDate: '2026-05-01',
      probationPeriodEndDate: '2026-11-01',
      probationPeriodSummary: '试用期表现良好'
    })
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(hrStaffApi.saveRegularWorkerApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrStaffApi.saveRegularWorkerApi).mock.calls[0][0]
    expect(payload).toHaveProperty('regularWorkerExtend')
    expect(payload).toHaveProperty('wfBaseMsg')
    expect(payload).toHaveProperty('attaches')
    expect(Array.isArray(payload.attaches)).toBe(true)
    expect(payload.regularWorkerExtend.wfCode).toBe('regularWorkerApply')
    expect(typeof payload.regularWorkerExtend.hireDate).toBe('number')
    expect(typeof payload.regularWorkerExtend.probationPeriodEndDate).toBe('number')
    expect('applyDate' in payload.regularWorkerExtend).toBe(false)
    expect(payload.wfBaseMsg.wfTitle).toContain('转正申请表')
  })

  it('详情态：关联流程标题可跳转求职申请单', async () => {
    setAuthUser()
    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'leaderCheck'
    routeQuery.taskId = '99'
    const detail = createRegularWorkerDetail()
    detail.regularWorkerExtend!.relationJobApplyWfInstId = '77'
    detail.regularWorkerExtend!.jobApplyWfInstIdName = '张三-求职申请'
    vi.spyOn(hrStaffApi, 'getRegularWorkerInfoApi').mockResolvedValue(detail)
    vi.spyOn(hrStaffApi, 'listJobApplyApi').mockResolvedValue([
      { wfInstId: 77, wfTitle: '张三-求职申请' }
    ])

    const wrapper = mount(RegularWorkerApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as RegularWorkerVm
    // 已关联流程去重后仍只出现一次
    expect(vm.relevanceFlowList).toHaveLength(1)
    // 入职日期回填为 YYYY-MM-DD
    expect(vm.form.hireDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    const flowLink = wrapper.find('.flow-link')
    expect(flowLink.exists()).toBe(true)
    await flowLink.trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith('/flow/jobapply?wfInstId=77')
  })
})

/* ------------------------------------------------------------------ */
/* 三、社保增、减员申请视图                                             */
/* ------------------------------------------------------------------ */

describe('社保增、减员申请视图 (SocialSecurityTransferView.vue)', () => {
  it('详情回填：6 个险种字段为 1 时 selected 正确还原', async () => {
    setAuthUser()
    routeQuery.wfInstId = '20'
    vi.spyOn(hrStaffApi, 'getSocialSecurityTransferInfoApi').mockResolvedValue(
      createSocialSecurityDetail()
    )

    const wrapper = mount(SocialSecurityTransferView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as SocialVm
    expect(vm.selected).toEqual([
      'pensionInsurance',
      'employmentInjuryInsurance',
      'unemploymentInsurance',
      'medicalInsurance',
      'maternityInsurance',
      'housingProvidentFund'
    ])
    expect(vm.insuranceRows).toHaveLength(6)
    expect(vm.form.typeName).toBe('增员')
    expect(vm.form.type).toBe('0')
  })

  it('提交载荷：6 个 0/1 险种字段、wfCode 与 relatedCompany 拦截', async () => {
    setAuthUser()
    const wrapper = mount(SocialSecurityTransferView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as SocialVm
    Object.assign(vm.form, {
      staffName: '赵六',
      departmentName: '研发部',
      base: 5000,
      enterprise: 1200,
      personal: 300,
      amount: 1500,
      startDate: '2026-06-01',
      endDate: '2026-12-31',
      remark: '新员工参保',
      type: '1'
    })

    const submitBtn = findButton(wrapper, '提交申请')
    expect(submitBtn).toBeTruthy()
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    // 关联公司为空：提交被拦截（旧 SocialSecurityTransfer.vue:725-728）
    await submitBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请选择关联公司')
    expect(hrStaffApi.submitSocialSecurityTransferApi).not.toHaveBeenCalled()

    // 补齐关联公司与险种明细后提交
    vm.form.relatedCompany = 'C001'
    const addBtn = findButton(wrapper, '添加险种')
    await addBtn!.trigger('click')
    await flushPromises()
    expect(vm.insuranceRows).toHaveLength(2)
    vm.insuranceRows[0].key = 'pensionInsurance'
    vm.insuranceRows[1].key = 'housingProvidentFund'

    await submitBtn!.trigger('click')
    await flushPromises()

    expect(hrStaffApi.submitSocialSecurityTransferApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrStaffApi.submitSocialSecurityTransferApi).mock.calls[0][0]
    expect(payload.socialSecurityTransfer.wfCode).toBe('SocialSecurityTransfer')
    expect(payload.socialSecurityTransfer.pensionInsurance).toBe(1)
    expect(payload.socialSecurityTransfer.housingProvidentFund).toBe(1)
    expect(payload.socialSecurityTransfer.employmentInjuryInsurance).toBe(0)
    expect(payload.socialSecurityTransfer.unemploymentInsurance).toBe(0)
    expect(payload.socialSecurityTransfer.medicalInsurance).toBe(0)
    expect(payload.socialSecurityTransfer.maternityInsurance).toBe(0)
    expect('typeOfInsurance' in payload.socialSecurityTransfer).toBe(true)
    expect(payload.socialSecurityTransfer.relatedCompany).toBe('C001')
    expect(payload.fileInfos).toEqual([])
  })

  it('社保明细动态增删：新增行/删除行并同步勾选集合', async () => {
    setAuthUser()
    const wrapper = mount(SocialSecurityTransferView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as SocialVm
    // 新建态自带一行空白明细
    expect(vm.insuranceRows).toHaveLength(1)
    expect(vm.insuranceRows[0].key).toBe('')
    expect(vm.selected).toEqual([])

    // 新增一行
    const addBtn = findButton(wrapper, '添加险种')
    await addBtn!.trigger('click')
    await flushPromises()
    expect(vm.insuranceRows).toHaveLength(2)

    // 删除第一行
    const deleteBtn = wrapper.findAll('button').find((btn) => btn.text().includes('删除'))
    expect(deleteBtn).toBeTruthy()
    await deleteBtn!.trigger('click')
    await flushPromises()
    expect(vm.insuranceRows).toHaveLength(1)

    // 行键变更后勾选集合同步
    vm.insuranceRows[0].key = 'medicalInsurance'
    await flushPromises()
    expect(vm.selected).toEqual(['medicalInsurance'])
  })

  it('新建态：填写中徽标、保存/提交按钮与缴费公司下拉数据', async () => {
    setAuthUser()
    const wrapper = mount(SocialSecurityTransferView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交申请')

    // 缴费公司字典按 keyCode=payCompany 拉取（旧 SocialSecurityTransfer.vue:511）
    expect(hrStaffApi.getCustomDictValByKeyCodeApi).toHaveBeenCalledWith('payCompany')
    expect(wrapper.text()).toContain('请选择关联公司')

    // 10 个必填字段星标（与旧 ruleTexts 一一对应；FlowNavRail 提示语中另有 1 个星标，故限定 .field-grid 范围）
    expect(wrapper.findAll('.field-grid .required')).toHaveLength(10)
  })
})
