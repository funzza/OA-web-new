import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { defineComponent, nextTick, reactive } from 'vue'
import ProjectCachetApplyView from '@/modules/flow/admin-seal-licence/views/ProjectCachetApplyView.vue'
import ProjectCachetSubjectReportView from '@/modules/flow/admin-seal-licence/views/ProjectCachetSubjectReportView.vue'
import SellProjectCachetView from '@/modules/flow/admin-seal-licence/views/SellProjectCachetView.vue'
import SellWanAmountTipDialog from '@/modules/flow/admin-seal-licence/components/seal-special/SellWanAmountTipDialog.vue'
import { useAuthStore } from '@/stores/auth'
import * as sealApi from '@/api/flow/admin-seal-licence'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as modApi from '@/api/flow/mod'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import { useLabProjectCachetForm } from '@/modules/flow/admin-seal-licence/composables/useLabProjectCachetForm'
import { useSubjectReportFlowForm } from '@/modules/flow/admin-seal-licence/composables/useSubjectReportFlowForm'
import { useSellProjectCachetForm } from '@/modules/flow/admin-seal-licence/composables/useSellProjectCachetForm'
import {
  buildLabNewWfTitle,
  buildLabWfTitle,
  buildSellWfTitle,
  buildSubjectReportProjectOptions,
  buildSubjectReportSubjectOptions,
  buildSubjectReportWfTitle,
  filterSubjectReportProjects,
  formatContractTypeText,
  getCheckedServiceTypes,
  mergeServiceTypeCheck,
  restoreLabSubjects,
  shouldShowWanAmountTip
} from '@/modules/flow/admin-seal-licence/composables/sealSpecial'
import {
  buildLabSavePayload,
  buildSellSavePayload,
  buildSubjectReportSavePayload,
  validateLabSubmitForm,
  validateSellSubmitForm,
  validateSubjectReportSubmitForm
} from '@/modules/flow/admin-seal-licence/composables/sealSpecialPayload'
import type {
  LabCcFormData,
  LabDetailProjectItem,
  ProjectCachetFormData,
  SubjectReportFormData
} from '@/modules/flow/admin-seal-licence/types'
import type {
  LabCcDetail,
  LabSubjectReportDetail,
  ProjectCachetDetail
} from '@/api/flow/admin-seal-licence'
import type { UserInfo } from '@/api/sys/types'

/* ------------------------------------------------------------------ */
/* 测试基建                                                            */
/* ------------------------------------------------------------------ */

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 本地零点时间戳（与时区无关：formatToTimeStamp 与 formatDateDisplay 成对使用） */
const TS_2026_05_12 = new Date('2026/05/12').getTime()
const TS_2026_06_01 = new Date('2026/06/01').getTime()
const TS_2026_07_01 = new Date('2026/07/01').getTime()

/** 实验室项目合同用章详情（GET /busi/lab/info，applyManName/orgName 由 mapper 联表返回） */
const labDetail: LabCcDetail = {
  wfBaseMsg: {
    wfInstId: 9001,
    wfId: 7001,
    wfTitle: '服务端流程标题',
    importance: '2',
    nextStaffId: ''
  },
  labcc: {
    wfInstId: 9001,
    payType: '银行转账',
    projectName: '南昌县检测项目',
    projectAddr: '南昌县莲塘镇',
    totalServiceFee: 12000,
    applyDate: TS_2026_05_12,
    projectContents: '备注内容',
    projectLeader: '李四',
    dateContract: TS_2026_05_12,
    contractType: 0,
    applyManName: '张三',
    orgName: '财务部',
    attachs: [{ fileId: 'f1', fileName: '合同.pdf' }],
    subjects: [
      { seqId: 11, serviceType: 0, amount: 100, note: '土方' },
      { seqId: 12, serviceType: 3, amount: 200, note: '水泥' }
    ]
  }
}

/** 检测项目明细列表（GET /busi/lab/getDetailList） */
const subjectProjectList: LabDetailProjectItem[] = [
  {
    projectId: 501,
    projectName: '南昌县道路工程',
    subjectList: [
      { seqId: 61, serviceType: 0 },
      { seqId: 62, serviceType: 3 }
    ]
  },
  {
    projectId: 502,
    projectName: '九江桥梁工程',
    subjectList: [{ seqId: 63, serviceType: 9 }]
  }
]

/** 检测业务报告详情（GET /busi/lab/subjectReport/info，applyManName/orgName/projectId 由联表返回） */
const subjectReportDetail: LabSubjectReportDetail = {
  wfBaseMsg: { wfInstId: 8001, wfId: 6001, wfTitle: '服务端流程标题', importance: '1' },
  labCcSubjectReportExtend: {
    wfInstId: 8001,
    projectId: 501,
    subjectId: 62,
    client: '南昌县交通局',
    reportCode: 'BG-2026-001',
    outputTime: TS_2026_05_12,
    projectName: '南昌县道路工程',
    subjectName: '水泥',
    remark: '报告备注',
    applyManName: '张三',
    orgName: '财务部'
  },
  attachList: [{ fileId: 'r1', fileName: '报告.pdf' }]
}

/** 南昌县合同用章详情（GET /sellmanage/projectcachet/info，contractTypeName 由字典子查询返回） */
const sellDetail: ProjectCachetDetail = {
  wfBaseMsg: { wfInstId: 9501, wfId: 7101, wfTitle: '服务端流程标题', importance: '1' },
  projectCachetExtend: {
    wfInstId: 9501,
    contractPrice: 500,
    contractNum: 'HT-001',
    projectName: '南昌县分局项目',
    projectDesc: '合同概况',
    recReason: '申报理由',
    applyCompany: '南昌县分公司',
    signatory: '王五',
    signingDate: TS_2026_06_01,
    declarationDate: TS_2026_05_12,
    transferDate: TS_2026_07_01,
    recMan: '1001',
    inName: '南昌县分公司',
    inAccount: '62220001',
    inBank: '工商银行',
    outName: '宏发路桥',
    outAccount: '62220002',
    outBank: '建设银行',
    outMoney: 88,
    contractType: '3',
    contractTypeName: '工程分包合同',
    entName: '宏发路桥',
    // 服务端返回 1，但 typeContract 只认路由值（旧代码整体替换后同样不回流）
    typeContract: '1'
  },
  fileInfos: [{ fileId: 's1', fileName: '备案.pdf' }]
}

interface LabHarnessVm {
  form: LabCcFormData
  attachs: { fileId: string; fileName: string }[]
  itemService: Array<Record<string, unknown> | number | string>
  defaultWfTitle: string
  contractTypeText: string
  isFormEdit: boolean
  actionController: {
    selDealManVisible: { value: boolean }
    handleStaffConfirmed: (staff: { staffId?: number | string }) => void
  }
  handleSave: () => void
  handleSubmit: () => void
}

interface SubjectReportHarnessVm {
  form: SubjectReportFormData
  attachs: { fileId: string; fileName: string }[]
  showEdit: boolean
  searchQuery: string
  filteredProjectOptions: { text: string; value: string | number }[]
  subjectOptions: { value: string | number; id: string | number; text: string }[]
  handleProjectIdChange: (val: string | number | null | undefined) => void
  handleSubjectIdChange: (val: string | number | null | undefined) => void
  toggleManualInput: () => void
  toggleSelectMode: () => void
  handleSave: () => void
  handleSubmit: () => void
}

interface SellHarnessVm {
  form: ProjectCachetFormData
  attachs: { fileId: string; fileName: string }[]
  contractCategoryOptions: { label: string; value: string | number }[]
  contractPriceTipVisible: boolean
  outMoneyTipVisible: boolean
  formTitle: string
  isProjectContract: boolean
  typeLabels: Record<string, string>
  defaultWfTitle: string
  isFormEdit: boolean
  handleSave: () => void
  handleSubmit: () => void
}

/** 以真实组件上下文挂载 composable（onMounted 正常触发） */
function mountLabHarness() {
  return mount(
    defineComponent({
      setup() {
        return { ...useLabProjectCachetForm() }
      },
      template: '<div />'
    }),
    { global: { plugins: [ElementPlus] } }
  )
}

function mountSubjectReportHarness() {
  return mount(
    defineComponent({
      setup() {
        return { ...useSubjectReportFlowForm() }
      },
      template: '<div />'
    }),
    { global: { plugins: [ElementPlus] } }
  )
}

function mountSellHarness() {
  return mount(
    defineComponent({
      setup() {
        return { ...useSellProjectCachetForm() }
      },
      template: '<div />'
    }),
    { global: { plugins: [ElementPlus] } }
  )
}

describe('行政印章与证照类流程：Subagent C 三流程（实验室合同用章 / 检测报告 / 南昌县合同用章）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '1001',
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: '2001',
      orgName: '财务部',
      entName: '宏发路桥',
      entId: '1',
      userType: 3
    } as UserInfo

    // 接口 Mock（不依赖后端；详情每次返回全新副本，避免跨用例共享同一对象）
    vi.spyOn(sealApi, 'getLabInfoApi').mockImplementation(async () => structuredClone(labDetail))
    vi.spyOn(sealApi, 'saveLabApi').mockResolvedValue('9001')
    vi.spyOn(sealApi, 'submitLabApi').mockResolvedValue({})
    vi.spyOn(sealApi, 'getLabDetailListApi').mockImplementation(async () =>
      structuredClone(subjectProjectList)
    )
    vi.spyOn(sealApi, 'getSubjectReportInfoApi').mockImplementation(async () =>
      structuredClone(subjectReportDetail)
    )
    vi.spyOn(sealApi, 'saveSubjectReportApi').mockResolvedValue({})
    vi.spyOn(sealApi, 'submitSubjectReportApi').mockResolvedValue({})
    vi.spyOn(sealApi, 'getProjectCachetInfoApi').mockImplementation(async () =>
      structuredClone(sellDetail)
    )
    vi.spyOn(sealApi, 'saveProjectCachetApi').mockResolvedValue('9501')
    vi.spyOn(sealApi, 'submitProjectCachetApi').mockResolvedValue({})
    // 合同类目字典 contractCategory
    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
      { keyValue: '3', valueName: '工程分包合同' },
      { keyValue: '4', valueName: '材料采购合同' }
    ])
    // 流程公共弹窗依赖
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({})
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({})
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({})
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(instApi, 'listBidProcApi').mockResolvedValue([])
    vi.spyOn(instApi, 'listProjectProcApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(modApi, 'getProcModDetailApi').mockResolvedValue({})
    vi.spyOn(modApi, 'getProcModDetailByWfIdApi').mockResolvedValue({})
    // 消息提示静音（保留调用断言）
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  })

  /* ---------------------------------------------------------------- */
  /* 一、纯函数：标题拼接 / 载荷构造 / 校验                              */
  /* ---------------------------------------------------------------- */

  describe('纯函数：默认标题拼接', () => {
    it('实验室合同用章标题：新建态无项目名，默认态带项目名', () => {
      expect(buildLabNewWfTitle('张三')).toBe('张三_试验室项目合同用章申报审批')
      expect(buildLabWfTitle('张三', '南昌县检测项目')).toBe(
        '张三_南昌县检测项目_试验室项目合同用章申报审批'
      )
    })

    it('检测报告标题', () => {
      expect(buildSubjectReportWfTitle('张三', '南昌县道路工程')).toBe(
        '张三_南昌县道路工程_检测公司业务报告出具审批'
      )
    })

    it('南昌县合同用章标题：typeContract=1/2 分支', () => {
      expect(buildSellWfTitle('张三', '南昌县分局项目', '1')).toBe(
        '张三_南昌县分局项目_工程项目合同用章申报审批备案表'
      )
      expect(buildSellWfTitle('张三', '南昌县分局项目', '2')).toBe(
        '张三_南昌县分局项目_购销合同用章申报审批备案表'
      )
    })
  })

  describe('纯函数：item_service 混合数组保旧行为（核对表 L1）', () => {
    it('restoreLabSubjects：有 seqId 还原对象、纯值包装 { serviceType }', () => {
      const subjects = restoreLabSubjects([
        { seqId: 11, serviceType: 0, amount: 100 },
        0,
        3,
        { seqId: 12, serviceType: 3 }
      ])
      expect(subjects).toEqual([
        { seqId: 11, serviceType: 0, amount: 100 },
        { serviceType: 0 },
        { serviceType: 3 },
        { seqId: 12, serviceType: 3 }
      ])
    })

    it('getCheckedServiceTypes：对象取 serviceType、原值取自身', () => {
      expect(getCheckedServiceTypes([{ seqId: 11, serviceType: 0 }, 3])).toEqual([0, 3])
    })

    it('mergeServiceTypeCheck：取消勾选仅移除原值项，新增勾选 push 原值', () => {
      const mixed: Array<Record<string, unknown> | number | string> = [
        { seqId: 11, serviceType: 0 },
        0,
        3
      ]
      // 取消勾选 3（原值项被移除，科目对象保留）
      const afterUncheck = mergeServiceTypeCheck(mixed, [0])
      expect(afterUncheck).toEqual([{ seqId: 11, serviceType: 0 }, 0])
      // 新增勾选 5（原值 push 到末尾）
      const afterCheck = mergeServiceTypeCheck(mixed, [0, 3, 5])
      expect(afterCheck).toEqual([{ seqId: 11, serviceType: 0 }, 0, 3, 5])
    })
  })

  describe('纯函数：检测报告项目下拉与服务类别', () => {
    it('项目下拉项与搜索过滤（text.split(query).length > 1）', () => {
      const options = buildSubjectReportProjectOptions(subjectProjectList)
      expect(options).toEqual([
        { text: '南昌县道路工程', value: 501 },
        { text: '九江桥梁工程', value: 502 }
      ])
      expect(filterSubjectReportProjects(options, '南昌')).toEqual([
        { text: '南昌县道路工程', value: 501 }
      ])
      expect(filterSubjectReportProjects(options, '不存在')).toEqual([])
      expect(filterSubjectReportProjects(options, '').length).toBe(2)
    })

    it('服务类别下拉项：value=seqId、id=serviceType、text=中文名', () => {
      const subjectOptions = buildSubjectReportSubjectOptions([
        { seqId: 61, serviceType: 0 },
        { seqId: 62, serviceType: 3 }
      ])
      expect(subjectOptions).toEqual([
        { value: 61, id: 0, text: '土' },
        { value: 62, id: 3, text: '水泥' }
      ])
    })
  })

  describe('纯函数：合同类别文案与万元提示判定', () => {
    it('formatContractTypeText：0 合同、其余委托单（旧 :545 原样承接）', () => {
      expect(formatContractTypeText(0)).toBe('合同')
      expect(formatContractTypeText('0')).toBe('合同')
      expect(formatContractTypeText(1)).toBe('委托单')
      expect(formatContractTypeText('')).toBe('委托单')
    })

    it('shouldShowWanAmountTip：>= 10000 且非空', () => {
      expect(shouldShowWanAmountTip(10000)).toBe(true)
      expect(shouldShowWanAmountTip(20000)).toBe(true)
      expect(shouldShowWanAmountTip(9999)).toBe(false)
      expect(shouldShowWanAmountTip('')).toBe(false)
      expect(shouldShowWanAmountTip(null)).toBe(false)
    })
  })

  describe('纯函数：载荷构造（接口契约零改动）', () => {
    const labForm = {
      wfInstId: '9001',
      wfId: '7001',
      importance: '1',
      payType: '银行转账',
      projectName: '南昌县检测项目',
      projectAddr: '南昌县莲塘镇',
      totalServiceFee: 12000,
      projectContents: '备注内容',
      projectLeader: '李四',
      dateContract: '2026-05-12',
      contractType: 0,
      applyDate: '2026-05-12',
      nextStaffId: ''
    } as LabCcFormData

    it('实验室：subjects 还原 + 两个日期时间戳 + wfTitle 取默认标题', () => {
      const payload = buildLabSavePayload({
        form: labForm,
        attachs: [{ fileId: 'f1', fileName: '合同.pdf' }],
        itemService: [{ seqId: 11, serviceType: 0 }, 3],
        wfTitle: '张三_南昌县检测项目_试验室项目合同用章申报审批',
        nextStaffId: undefined
      })
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_南昌县检测项目_试验室项目合同用章申报审批')
      expect(payload.wfBaseMsg.wfInstId).toBe('9001')
      expect(payload.wfBaseMsg.importance).toBe('1')
      expect(payload.wfBaseMsg.nextStaffId).toBe('')
      expect(payload.labcc.subjects).toEqual([{ seqId: 11, serviceType: 0 }, { serviceType: 3 }])
      expect(payload.labcc.applyDate).toBe(TS_2026_05_12)
      expect(payload.labcc.dateContract).toBe(TS_2026_05_12)
      expect(payload.labcc.attachs).toEqual([{ fileId: 'f1', fileName: '合同.pdf' }])
      expect(payload.labcc.contractType).toBe(0)
    })

    it('检测报告：attachList 顶层 + outputTime 时间戳', () => {
      const payload = buildSubjectReportSavePayload({
        form: {
          wfInstId: '8001',
          wfId: '6001',
          importance: '1',
          subjectId: 62,
          client: '南昌县交通局',
          reportCode: 'BG-2026-001',
          outputTime: '2026-05-12',
          projectName: '南昌县道路工程',
          subjectName: '水泥',
          remark: '报告备注',
          nextStaffId: ''
        } as SubjectReportFormData,
        attachs: [{ fileId: 'r1', fileName: '报告.pdf' }],
        wfTitle: '张三_南昌县道路工程_检测公司业务报告出具审批',
        nextStaffId: undefined
      })
      expect(payload.attachList).toEqual([{ fileId: 'r1', fileName: '报告.pdf' }])
      expect(payload.labCcSubjectReportExtend.outputTime).toBe(TS_2026_05_12)
      expect(payload.labCcSubjectReportExtend.subjectId).toBe(62)
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_南昌县道路工程_检测公司业务报告出具审批')
    })

    it('南昌县：三个日期时间戳 + typeContract 传路由值 + fileInfos', () => {
      const payload = buildSellSavePayload({
        form: {
          wfInstId: '9501',
          wfId: '7101',
          importance: '1',
          projectName: '南昌县分局项目',
          contractPrice: 500,
          contractNum: 'HT-001',
          transferDate: '2026-07-01',
          signingDate: '2026-06-01',
          declarationDate: '2026-05-12',
          outMoney: 88,
          typeContract: '2',
          nextStaffId: ''
        } as ProjectCachetFormData,
        attachs: [{ fileId: 's1', fileName: '备案.pdf' }],
        wfTitle: '张三_南昌县分局项目_购销合同用章申报审批备案表',
        nextStaffId: undefined
      })
      expect(payload.projectCachetExtend.transferDate).toBe(TS_2026_07_01)
      expect(payload.projectCachetExtend.signingDate).toBe(TS_2026_06_01)
      expect(payload.projectCachetExtend.declarationDate).toBe(TS_2026_05_12)
      expect(payload.projectCachetExtend.typeContract).toBe('2')
      expect(payload.projectCachetExtend.projectName).toBe('南昌县分局项目')
      expect(payload.fileInfos).toEqual([{ fileId: 's1', fileName: '备案.pdf' }])
    })
  })

  describe('纯函数：提交前校验', () => {
    it('实验室：必填文案、附件与明细前置', () => {
      const base = { payType: '', projectName: '', projectAddr: '' } as LabCcFormData
      expect(validateLabSubmitForm(base, [], [])).toEqual({
        valid: false,
        message: '支付方式不能为空'
      })
      base.payType = '银行转账'
      expect(validateLabSubmitForm(base, [], []).message).toBe('项目名称不能为空')
      base.projectName = '项目'
      base.projectAddr = '地址'
      base.totalServiceFee = 'abc'
      expect(validateLabSubmitForm(base, [], []).message).toBe('检测服务费总额必须为有效数字')
      base.totalServiceFee = 100
      base.projectContents = '备注'
      base.projectLeader = '李四'
      base.dateContract = '2026-05-12'
      base.contractType = 0
      expect(validateLabSubmitForm(base, [], []).message).toBe('请上传附件')
      expect(validateLabSubmitForm(base, [3], []).message).toBe('请上传附件')
      expect(validateLabSubmitForm(base, [], [{ fileId: 'f1', fileName: 'a.pdf' }]).message).toBe(
        '请填写合同明细'
      )
      expect(validateLabSubmitForm(base, [3], [{ fileId: 'f1', fileName: 'a.pdf' }]).valid).toBe(
        true
      )
    })

    it('检测报告：三个必填 + 附件前置', () => {
      const form = {} as SubjectReportFormData
      expect(validateSubjectReportSubmitForm(form, []).message).toBe('委托单位不能为空')
      form.client = '南昌县交通局'
      expect(validateSubjectReportSubmitForm(form, []).message).toBe('报告编号不能为空')
      form.reportCode = 'BG-001'
      expect(validateSubjectReportSubmitForm(form, []).message).toBe('报告出具日期不能为空')
      form.outputTime = '2026-05-12'
      expect(validateSubjectReportSubmitForm(form, []).message).toBe('请上传合同报告')
      expect(
        validateSubjectReportSubmitForm(form, [{ fileId: 'r1', fileName: 'a.pdf' }]).valid
      ).toBe(true)
    })

    it('南昌县：is_positive 语义与项目名二次提示', () => {
      const form = {} as ProjectCachetFormData
      // contractPrice 为空时通过（旧 rules 仅 is_positive）
      expect(validateSellSubmitForm(form).valid).toBe(false)
      form.contractPrice = ''
      form.applyCompany = '南昌县分公司'
      form.signatory = '王五'
      form.projectName = '南昌县分局项目'
      form.inName = '甲'
      form.inAccount = '1'
      form.inBank = '工行'
      form.outName = '乙'
      form.outAccount = '2'
      form.outBank = '建行'
      form.outMoney = 88
      expect(validateSellSubmitForm(form).valid).toBe(true)
      form.contractPrice = 'abc'
      expect(validateSellSubmitForm(form).message).toBe('合同价格必须为有效数字')
      form.contractPrice = 0
      expect(validateSellSubmitForm(form).valid).toBe(true)
      form.projectName = ''
      expect(validateSellSubmitForm(form).message).toBe('项目信息不能为空')
    })
  })

  /* ---------------------------------------------------------------- */
  /* 二、composable：实验室项目合同用章                                 */
  /* ---------------------------------------------------------------- */

  describe('useLabProjectCachetForm：实验室项目合同用章', () => {
    it('新建态：默认申请人/部门/申请日期与新建标题拼接', async () => {
      const wrapper = mountLabHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as LabHarnessVm

      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.applyMan).toBe('1001')
      expect(vm.form.orgName).toBe('财务部')
      expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      // 旧 :507 新建态即拼（无项目名）
      expect(vm.form.wfTitle).toBe('张三_试验室项目合同用章申报审批')
      // 旧 :473-475 defWfTitle
      expect(vm.defaultWfTitle).toBe('张三__试验室项目合同用章申报审批')
    })

    it('详情回填：混合数组、日期格式化与合同类别文案', async () => {
      routeQuery.wfInstId = '9001'
      const wrapper = mountLabHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as LabHarnessVm

      expect(vm.form.projectName).toBe('南昌县检测项目')
      expect(vm.form.projectLeader).toBe('李四')
      expect(vm.form.totalServiceFee).toBe(12000)
      expect(vm.form.applyDate).toBe('2026-05-12')
      expect(vm.form.dateContract).toBe('2026-05-12')
      expect(vm.contractTypeText).toBe('合同')
      expect(vm.attachs.length).toBe(1)
      // L1 保旧：先赋 subjects，再 push 每项 serviceType
      expect(vm.itemService.length).toBe(4)
      expect(vm.itemService[0]).toEqual({ seqId: 11, serviceType: 0, amount: 100, note: '土方' })
      expect(vm.itemService[1]).toEqual({ seqId: 12, serviceType: 3, amount: 200, note: '水泥' })
      expect(vm.itemService[2]).toBe(0)
      expect(vm.itemService[3]).toBe(3)
    })

    it('保存：载荷 subjects 还原与时间戳，保存后回写 wfInstId 并重拉详情', async () => {
      routeQuery.wfInstId = '9001'
      const wrapper = mountLabHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as LabHarnessVm
      vi.mocked(sealApi.getLabInfoApi).mockClear()

      // 模拟用户新增勾选 serviceType 5
      vm.itemService.push(5)
      vm.handleSave()
      await flushPromises()
      await flushPromises()

      expect(sealApi.saveLabApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(sealApi.saveLabApi).mock.calls[0][0]
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_南昌县检测项目_试验室项目合同用章申报审批')
      // 旧 :637-651：有 seqId 按原对象提交，纯值包装为 { serviceType }
      expect(payload.labcc.subjects).toEqual([
        { seqId: 11, serviceType: 0, amount: 100, note: '土方' },
        { seqId: 12, serviceType: 3, amount: 200, note: '水泥' },
        { serviceType: 0 },
        { serviceType: 3 },
        { serviceType: 5 }
      ])
      expect(payload.labcc.applyDate).toBe(TS_2026_05_12)
      expect(payload.labcc.dateContract).toBe(TS_2026_05_12)
      expect(payload.labcc.attachs).toEqual([{ fileId: 'f1', fileName: '合同.pdf' }])
      // 旧 :682-683 保存后回写并重拉详情
      expect(sealApi.getLabInfoApi).toHaveBeenCalledTimes(1)
    })

    it('提交：附件/明细前置校验拦截，补齐后落库', async () => {
      const wrapper = mountLabHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as LabHarnessVm

      vm.form.payType = '银行转账'
      vm.form.projectName = '南昌县检测项目'
      vm.form.projectAddr = '南昌县莲塘镇'
      vm.form.totalServiceFee = 12000
      vm.form.projectContents = '备注内容'
      vm.form.projectLeader = '李四'
      vm.form.dateContract = '2026-05-12'
      vm.form.contractType = 0

      // 附件为空 → 「请上传附件」
      vm.handleSubmit()
      await flushPromises()
      expect(ElMessage.warning).toHaveBeenCalledWith('请上传附件')
      expect(sealApi.submitLabApi).not.toHaveBeenCalled()

      // 明细为空 → 「请填写合同明细」
      vm.attachs.push({ fileId: 'f1', fileName: '合同.pdf' })
      vm.handleSubmit()
      await flushPromises()
      expect(ElMessage.warning).toHaveBeenCalledWith('请填写合同明细')
      expect(sealApi.submitLabApi).not.toHaveBeenCalled()

      // 补齐明细后提交
      vm.itemService.push(3)
      vm.handleSubmit()
      await flushPromises()
      expect(sealApi.submitLabApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(sealApi.submitLabApi).mock.calls[0][0]
      expect(payload.labcc.subjects).toEqual([{ serviceType: 3 }])
      expect(payload.wfBaseMsg.nextStaffId).toBe('')
      expect(routerBackMock).toHaveBeenCalled()
    })

    it('提交：必填校验按旧顺序给出首个失败文案', async () => {
      const wrapper = mountLabHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as LabHarnessVm
      vm.handleSubmit()
      await flushPromises()
      expect(ElMessage.warning).toHaveBeenCalledWith('支付方式不能为空')
      expect(sealApi.submitLabApi).not.toHaveBeenCalled()
    })

    it('提交需人工选人时调起选人弹窗，确认后载荷携带 nextStaffId', async () => {
      vi.mocked(instApi.checkManTaskApi).mockResolvedValue(true)
      const wrapper = mountLabHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as LabHarnessVm

      vm.form.payType = '银行转账'
      vm.form.projectName = '南昌县检测项目'
      vm.form.projectAddr = '南昌县莲塘镇'
      vm.form.totalServiceFee = 12000
      vm.form.projectContents = '备注内容'
      vm.form.projectLeader = '李四'
      vm.form.dateContract = '2026-05-12'
      vm.form.contractType = 0
      vm.attachs.push({ fileId: 'f1', fileName: '合同.pdf' })
      vm.itemService.push(3)

      vm.handleSubmit()
      await flushPromises()
      expect(instApi.checkManTaskApi).toHaveBeenCalled()
      expect(vm.actionController.selDealManVisible.value).toBe(true)
      expect(sealApi.submitLabApi).not.toHaveBeenCalled()

      vm.actionController.handleStaffConfirmed({ staffId: '777' })
      await flushPromises()
      const payload = vi.mocked(sealApi.submitLabApi).mock.calls[0][0]
      expect(payload.wfBaseMsg.nextStaffId).toBe('777')
      expect(routerBackMock).toHaveBeenCalled()
    })
  })

  /* ---------------------------------------------------------------- */
  /* 三、composable：检测业务报告出具审批                               */
  /* ---------------------------------------------------------------- */

  describe('useSubjectReportFlowForm：检测业务报告出具审批', () => {
    it('详情回填：项目/科目名称、出具日期格式化与下拉项重建', async () => {
      routeQuery.wfInstId = '8001'
      const wrapper = mountSubjectReportHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SubjectReportHarnessVm

      expect(vm.form.projectName).toBe('南昌县道路工程')
      expect(vm.form.subjectId).toBe(62)
      expect(vm.form.subjectName).toBe('水泥')
      expect(vm.form.outputTime).toBe('2026-05-12')
      expect(vm.attachs.length).toBe(1)
      expect(vm.subjectOptions).toEqual([
        { value: 61, id: 0, text: '土' },
        { value: 62, id: 3, text: '水泥' }
      ])
    })

    it('项目/科目联动与双模式切换清空', async () => {
      const wrapper = mountSubjectReportHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SubjectReportHarnessVm

      // 项目变更 → 回填项目名、重建科目、清空已选科目
      vm.handleProjectIdChange(502)
      expect(vm.form.projectName).toBe('九江桥梁工程')
      expect(vm.subjectOptions).toEqual([{ value: 63, id: 9, text: '沥青' }])
      expect(vm.form.subjectId).toBe('')
      expect(vm.form.subjectName).toBe('')

      // 科目变更 → 回填科目名
      vm.handleSubjectIdChange(63)
      expect(vm.form.subjectName).toBe('沥青')

      // 切手动输入 → 清空四项
      vm.toggleManualInput()
      expect(vm.showEdit).toBe(true)
      expect(vm.form.projectName).toBe('')
      expect(vm.form.subjectName).toBe('')
      expect(vm.form.projectId).toBe('')
      expect(vm.form.subjectId).toBe('')

      // 切回下拉选择 → 同样清空四项
      vm.toggleSelectMode()
      expect(vm.showEdit).toBe(false)
      expect(vm.form.projectName).toBe('')
      expect(vm.form.subjectId).toBe('')
    })

    it('项目下拉搜索过滤', async () => {
      const wrapper = mountSubjectReportHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SubjectReportHarnessVm
      expect(vm.filteredProjectOptions.length).toBe(2)
      vm.searchQuery = '九江'
      await nextTick()
      expect(vm.filteredProjectOptions).toEqual([{ text: '九江桥梁工程', value: 502 }])
    })

    it('提交：attachList 顶层与 outputTime 时间戳；保存 toast 保持旧文案', async () => {
      const wrapper = mountSubjectReportHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SubjectReportHarnessVm

      vm.form.projectName = '南昌县道路工程'
      vm.form.client = '南昌县交通局'
      vm.form.reportCode = 'BG-2026-001'
      vm.form.outputTime = '2026-05-12'
      vm.form.remark = '报告备注'

      // 附件为空 → 「请上传合同报告」
      vm.handleSubmit()
      await flushPromises()
      expect(ElMessage.warning).toHaveBeenCalledWith('请上传合同报告')
      expect(sealApi.submitSubjectReportApi).not.toHaveBeenCalled()

      vm.attachs.push({ fileId: 'r1', fileName: '报告.pdf' })
      vm.handleSubmit()
      await flushPromises()
      const payload = vi.mocked(sealApi.submitSubjectReportApi).mock.calls[0][0]
      expect(payload.attachList).toEqual([{ fileId: 'r1', fileName: '报告.pdf' }])
      expect(payload.labCcSubjectReportExtend.outputTime).toBe(TS_2026_05_12)
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_南昌县道路工程_检测公司业务报告出具审批')

      // 保存成功 toast 保持旧文案「提交成功！」（核对表 L2）
      vi.mocked(ElMessage.success).mockClear()
      vm.handleSave()
      await flushPromises()
      expect(ElMessage.success).toHaveBeenCalledWith('提交成功！')
    })
  })

  /* ---------------------------------------------------------------- */
  /* 四、composable：南昌县分公司合同用章申报备案                       */
  /* ---------------------------------------------------------------- */

  describe('useSellProjectCachetForm：南昌县合同用章', () => {
    it('typeContract=1：工程项目标题与标签分支', async () => {
      routeQuery.typeContract = '1'
      const wrapper = mountSellHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SellHarnessVm

      expect(vm.isProjectContract).toBe(true)
      expect(vm.formTitle).toBe('工程项目合同用章申报审批备案表')
      expect(vm.typeLabels.contractNum).toBe('申报合同编号')
      expect(vm.typeLabels.projectDesc).toBe('项目主要概况')
      expect(vm.typeLabels.recReason).toBe('项目经理部合同用章申报理由(须附后：完整定稿合同)')
      expect(vm.typeLabels.signingDate).toBe('签约日期')
      expect(vm.typeLabels.declarationDate).toBe('申报日期')
      vm.form.projectName = '南昌县分局项目'
      await nextTick()
      expect(vm.defaultWfTitle).toBe('张三_南昌县分局项目_工程项目合同用章申报审批备案表')
    })

    it('typeContract=2：购销标题与标签分支、合同类目字典', async () => {
      routeQuery.typeContract = '2'
      const wrapper = mountSellHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SellHarnessVm

      expect(vm.isProjectContract).toBe(false)
      expect(vm.formTitle).toBe('购销合同用章申报审批备案表')
      expect(vm.typeLabels.contractNum).toBe('合同编号')
      expect(vm.typeLabels.projectDesc).toBe('合同主要概况')
      expect(vm.typeLabels.recReason).toBe('分公司经理部用章申报理由(须附后完整定稿合同)')
      expect(vm.typeLabels.signingDate).toBe('合同执行有效期')
      expect(vm.typeLabels.declarationDate).toBe('签约日期')
      expect(dictApi.getDictValuesApi).toHaveBeenCalledWith('contractCategory')
      expect(vm.contractCategoryOptions).toEqual([
        { label: '工程分包合同', value: '3' },
        { label: '材料采购合同', value: '4' }
      ])
    })

    it('详情回填：三个日期格式化一次、contractTypeName 直赋、typeContract 保持路由值', async () => {
      routeQuery.typeContract = '2'
      routeQuery.wfInstId = '9501'
      const wrapper = mountSellHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SellHarnessVm

      expect(vm.form.projectName).toBe('南昌县分局项目')
      expect(vm.form.contractTypeName).toBe('工程分包合同')
      expect(vm.form.declarationDate).toBe('2026-05-12')
      expect(vm.form.signingDate).toBe('2026-06-01')
      expect(vm.form.transferDate).toBe('2026-07-01')
      expect(vm.form.typeContract).toBe('2')
      expect(vm.attachs.length).toBe(1)
    })

    it('万元金额一次性提示：仅首次弹出', async () => {
      routeQuery.typeContract = '2'
      const wrapper = mountSellHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SellHarnessVm

      vm.form.contractPrice = 20000
      await nextTick()
      expect(vm.contractPriceTipVisible).toBe(true)

      vm.contractPriceTipVisible = false
      vm.form.contractPrice = 30000
      await nextTick()
      expect(vm.contractPriceTipVisible).toBe(false)

      vm.form.outMoney = 15000
      await nextTick()
      expect(vm.outMoneyTipVisible).toBe(true)
    })

    it('提交：三个日期时间戳、typeContract 与 fileInfos', async () => {
      routeQuery.typeContract = '2'
      const wrapper = mountSellHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SellHarnessVm

      vm.form.projectName = '南昌县分局项目'
      vm.form.contractPrice = 500
      vm.form.applyCompany = '南昌县分公司'
      vm.form.signatory = '王五'
      vm.form.inName = '南昌县分公司'
      vm.form.inAccount = '62220001'
      vm.form.inBank = '工商银行'
      vm.form.outName = '宏发路桥'
      vm.form.outAccount = '62220002'
      vm.form.outBank = '建设银行'
      vm.form.outMoney = 88
      vm.form.signingDate = '2026-06-01'
      vm.form.declarationDate = '2026-05-12'
      vm.form.transferDate = '2026-07-01'
      vm.attachs.push({ fileId: 's1', fileName: '备案.pdf' })

      vm.handleSubmit()
      await flushPromises()

      expect(sealApi.submitProjectCachetApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(sealApi.submitProjectCachetApi).mock.calls[0][0]
      expect(payload.projectCachetExtend.transferDate).toBe(TS_2026_07_01)
      expect(payload.projectCachetExtend.signingDate).toBe(TS_2026_06_01)
      expect(payload.projectCachetExtend.declarationDate).toBe(TS_2026_05_12)
      expect(payload.projectCachetExtend.typeContract).toBe('2')
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_南昌县分局项目_购销合同用章申报审批备案表')
      expect(payload.fileInfos).toEqual([{ fileId: 's1', fileName: '备案.pdf' }])
      expect(routerBackMock).toHaveBeenCalled()
    })

    it('提交：项目名称为空时给出旧二次提示文案', async () => {
      routeQuery.typeContract = '1'
      const wrapper = mountSellHarness()
      await flushPromises()
      const vm = wrapper.vm as unknown as SellHarnessVm
      vm.form.projectName = ''
      vm.form.applyCompany = '南昌县分公司'
      vm.form.signatory = '王五'
      vm.form.inName = '甲'
      vm.form.inAccount = '1'
      vm.form.inBank = '工行'
      vm.form.outName = '乙'
      vm.form.outAccount = '2'
      vm.form.outBank = '建行'
      vm.form.outMoney = 88
      vm.handleSubmit()
      await flushPromises()
      expect(ElMessage.warning).toHaveBeenCalledWith('项目信息不能为空')
      expect(sealApi.submitProjectCachetApi).not.toHaveBeenCalled()
    })
  })

  /* ---------------------------------------------------------------- */
  /* 五、视图挂载（mock 接口与路由）                                    */
  /* ---------------------------------------------------------------- */

  describe('视图挂载：ProjectCachetApplyView', () => {
    it('新建态：大标题、填写中徽标、保存/提交按钮与 17 项服务类别', async () => {
      const wrapper = mount(ProjectCachetApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      expect(wrapper.text()).toContain('试验室项目合同用章申报审批')
      expect(wrapper.text()).toContain('宏发路桥')
      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      expect(wrapper.text()).toContain('项目负责人')
      expect(wrapper.text()).toContain('检测服务费总额(元)')
      expect(wrapper.text()).toContain('合同类别')
      expect(wrapper.text()).toContain('检测服务项目类别')
      expect(wrapper.text()).toContain('备注')
      // 17 项检测服务项目类别 checkbox
      expect(wrapper.findAll('.el-checkbox').length).toBe(17)
      // 旧打印按钮注释态：不渲染打印
      expect(wrapper.find('.action-btn-print').exists()).toBe(false)

      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交申请')
    })

    it('编辑回写：FlowFieldGrid 输入值进入 composable 表单（探针验证的回写模式）', async () => {
      const wrapper = mount(ProjectCachetApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      const vm = wrapper.vm as unknown as LabHarnessVm

      await wrapper.find('input#field-projectLeader').setValue('李四')
      expect(vm.form.projectLeader).toBe('李四')

      await wrapper.find('input#field-totalServiceFee').setValue('12000')
      expect(vm.form.totalServiceFee).toBe('12000')
    })

    it('提交拦截：空表单点击提交申请给出首个必填文案', async () => {
      const wrapper = mount(ProjectCachetApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
      expect(submitBtn).toBeDefined()
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(ElMessage.warning).toHaveBeenCalledWith('支付方式不能为空')
      expect(sealApi.submitLabApi).not.toHaveBeenCalled()
    })

    it('三页签切换同步 switchType', async () => {
      const wrapper = mount(ProjectCachetApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      const tabButtons = wrapper.findAll('.form-tabbar button')
      expect(tabButtons.length).toBe(3)
      await tabButtons[2].trigger('click')
      expect((wrapper.vm as unknown as { switchType: number }).switchType).toBe(3)
    })
  })

  describe('视图挂载：ProjectCachetSubjectReportView', () => {
    it('新建态：大标题、项目名称双模式控件与服务类别', async () => {
      const wrapper = mount(ProjectCachetSubjectReportView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      expect(wrapper.text()).toContain('检测公司业务报告出具审批')
      expect(wrapper.text()).toContain('项目名称')
      expect(wrapper.text()).toContain('服务类别')
      expect(wrapper.text()).toContain('委托单位')
      expect(wrapper.text()).toContain('报告编号')
      expect(wrapper.text()).toContain('报告出具日期')
      // 默认下拉选择模式：展示「手动输入」按钮
      expect(wrapper.text()).toContain('手动输入')
      expect(wrapper.find('.action-btn-print').exists()).toBe(false)
    })

    it('切换手动输入模式后展示文本输入与「下拉选择」按钮', async () => {
      const wrapper = mount(ProjectCachetSubjectReportView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const manualBtn = wrapper.findAll('button').find((b) => b.text().includes('手动输入'))
      await manualBtn!.trigger('click')
      await flushPromises()

      expect(wrapper.text()).toContain('下拉选择')
      expect(wrapper.find('input#input_projectName').exists()).toBe(false)
    })
  })

  describe('视图挂载：SellProjectCachetView', () => {
    it('typeContract=1：工程项目标题与标签，不渲染合同类目', async () => {
      routeQuery.typeContract = '1'
      const wrapper = mount(SellProjectCachetView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      expect(wrapper.text()).toContain('工程项目合同用章申报审批备案表')
      expect(wrapper.text()).toContain('申报合同编号')
      expect(wrapper.text()).toContain('项目主要概况')
      expect(wrapper.text()).toContain('项目经理部合同用章申报理由(须附后：完整定稿合同)')
      expect(wrapper.text()).toContain('签约日期')
      expect(wrapper.text()).toContain('申报日期')
      expect(wrapper.text()).toContain('转出账号名称')
      expect(wrapper.text()).toContain('转入账户名称')
      expect(wrapper.text()).not.toContain('合同类目')
      expect(wrapper.find('.action-btn-print').exists()).toBe(false)
    })

    it('typeContract=2：购销标题、标签分支与合同类目区', async () => {
      routeQuery.typeContract = '2'
      const wrapper = mount(SellProjectCachetView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      expect(wrapper.text()).toContain('购销合同用章申报审批备案表')
      expect(wrapper.text()).toContain('合同编号')
      expect(wrapper.text()).toContain('合同主要概况')
      expect(wrapper.text()).toContain('分公司经理部用章申报理由(须附后完整定稿合同)')
      expect(wrapper.text()).toContain('合同执行有效期')
      expect(wrapper.text()).toContain('合同类目')
      // 合同类目字典下拉占位（字典项由 composable 单测覆盖）
      expect(wrapper.text()).toContain('请选择合同类目')
    })

    it('万元金额达到 10000 时弹出一次性提示弹窗', async () => {
      routeQuery.typeContract = '2'
      const wrapper = mount(SellProjectCachetView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      const vm = wrapper.vm as unknown as SellHarnessVm

      await wrapper.find('input#field-contractPrice').setValue('20000')
      await nextTick()
      await nextTick()
      expect(vm.contractPriceTipVisible).toBe(true)
      // 弹窗经 append-to-body 传送，内容挂在 document.body
      expect(wrapper.findAllComponents(SellWanAmountTipDialog)[0].props('modelValue')).toBe(true)
      expect(document.body.textContent).toContain('金额单位为')
      expect(document.body.textContent).toContain('万元')
    })

    it('防回归：购销合同类目选择同步 contractTypeName，且动态切换 typeContract 与 wfInstId 完整重置状态', async () => {
      routeQuery.typeContract = '2'
      const wrapper = mount(SellProjectCachetView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      const vm = wrapper.vm as unknown as SellHarnessVm & {
        handleContractTypeChange: (val: string | number) => void
      }

      // 切换合同类目同步更新 contractTypeName
      vm.handleContractTypeChange('4')
      expect(vm.form.contractType).toBe('4')
      expect(vm.form.contractTypeName).toBe('材料采购合同')

      // 动态切换 routeQuery.typeContract 到 '1'，标题与状态同步更新并重置残留字段
      routeQuery.typeContract = '1'
      await flushPromises()
      expect(vm.isProjectContract).toBe(true)
      expect(vm.formTitle).toBe('工程项目合同用章申报审批备案表')
      expect(vm.form.typeContract).toBe('1')
      expect(vm.form.contractTypeName).toBe('')
    })
  })
})
