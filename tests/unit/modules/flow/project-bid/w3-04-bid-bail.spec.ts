import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import BidProjectFlowView from '@/modules/flow/project-bid/views/BidProjectFlowView.vue'
import BidResultFlowView from '@/modules/flow/project-bid/views/BidResultFlowView.vue'
import DetectionPurchaseView from '@/modules/flow/project-bid/views/DetectionPurchaseView.vue'
import BailPayApplyView from '@/modules/flow/project-bid/views/BailPayApplyView.vue'
import BailBackApplyView from '@/modules/flow/project-bid/views/BailBackApplyView.vue'
import LetterOfGuaranteeApplyView from '@/modules/flow/project-bid/views/LetterOfGuaranteeApplyView.vue'
import BidAptitudeRows from '@/modules/flow/project-bid/components/bid-detection/BidAptitudeRows.vue'
import DetectionPurchaseItemsTable from '@/modules/flow/project-bid/components/bid-detection/DetectionPurchaseItemsTable.vue'
import BidSelectTrigger from '@/modules/flow/project-bid/components/bail-guarantee/BidSelectTrigger.vue'
import WanAmountTipDialog from '@/modules/flow/project-bid/components/shared/WanAmountTipDialog.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import {
  computeBailBackProgress,
  computeBailPayProgress,
  computeBidProjectProgress,
  computeBidResultProgress,
  computeDetectionPurchaseProgress,
  computeLetterOfGuaranteeProgress,
  formatDisplayWfTitle,
  hasNonEmptyValue,
  resolveBidBailSaveHint
} from '@/modules/flow/project-bid/composables/bidBailProgress'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as projectBidApi from '@/api/flow/project-bid'
import * as entConfigApi from '@/api/system/entConfig'
import * as carQualApi from '@/api/car-qual'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as flowModApi from '@/api/flow/mod'
import * as auditBidApi from '@/api/system/auditBid'

interface RouteQueryMap {
  [key: string]: string
}

const routeQuery: RouteQueryMap = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

const APPLICANT: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  entId: 1,
  entName: '宏发路桥集团',
  provinceId: '330000',
  staffId: 1001,
  userType: 3
}

const ASSIGNEE: UserInfo = {
  userId: 202,
  userName: '李领导',
  loginCode: 'lilingdao',
  orgId: 10,
  orgName: '技术部',
  staffId: 2002,
  userType: 3
}

async function mountWithUser<T extends Parameters<typeof mount>[0]>(component: T, user: UserInfo) {
  const authStore = useAuthStore()
  authStore.userInfo = user
  const wrapper = mount(component, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return wrapper
}

describe('W3-04 分片 C：投标/检测/保证金/保函 6 视图 P1/P2 修复与进度升级', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
      { keyValue: '1', valueName: '投标保证金' }
    ])
    vi.spyOn(entConfigApi, 'listProvinceApi').mockResolvedValue([
      { areaId: '330000', areaName: '浙江省' }
    ])
    vi.spyOn(entConfigApi, 'listSubAreaApi').mockResolvedValue([
      { areaId: '330100', areaName: '杭州市' }
    ])
    vi.spyOn(carQualApi, 'listQualInfoByUpApi').mockResolvedValue([
      { aptitudeId: '10', aptitudeName: '建筑工程' }
    ])
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue('')
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue('')
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'getProcInstDetailApi').mockResolvedValue({})
    vi.spyOn(flowModApi, 'getProcModDetailByWfIdApi').mockResolvedValue({})
    vi.spyOn(auditBidApi, 'pageBidOpenManApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 5,
      pages: 0
    })
    vi.spyOn(projectBidApi, 'getBidProjectByWfInstIdApi').mockResolvedValue({})
    vi.spyOn(projectBidApi, 'saveBidProjectApi').mockResolvedValue(1001)
    vi.spyOn(projectBidApi, 'getBidResultApi').mockResolvedValue({})
    vi.spyOn(projectBidApi, 'getDetectionPurchaseApi').mockResolvedValue({})
    vi.spyOn(projectBidApi, 'getDepPayApi').mockResolvedValue({})
    vi.spyOn(projectBidApi, 'saveDepPayApi').mockResolvedValue(9001)
    vi.spyOn(projectBidApi, 'getDepBackApi').mockResolvedValue({})
    vi.spyOn(projectBidApi, 'getProjectGuaranteeInfoApi').mockResolvedValue({})
    vi.spyOn(projectBidApi, 'pageBidProjectSelectApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 5,
      pages: 0
    })
    vi.spyOn(projectBidApi, 'listBuildRegistrantApi').mockResolvedValue([])
  })

  describe('P1-1：BailPayApplyView 分节编号严格连续无重复', () => {
    it('branch=1（分公司）：5 个分节编号严格为 01~05 无重复无跳号', async () => {
      routeQuery.branch = '1'
      const wrapper = await mountWithUser(BailPayApplyView, APPLICANT)
      const shell = wrapper.findComponent(FlowShell)
      const sections = shell.props('sections') ?? []

      expect(sections.map((s) => s.id)).toEqual([
        'section-base',
        'section-bid',
        'section-out-account',
        'section-in-account',
        'section-attach'
      ])
      expect(sections.map((s) => s.number)).toEqual(['01', '02', '03', '04', '05'])
      // 含 FlowShell 追加的「您的意见」分节，全页编号连续为 01~06，无撞号无跳号
      const renderedNumbers = wrapper.findAll('.section-number').map((el) => el.text().trim())
      expect(renderedNumbers).toEqual(['01', '02', '03', '04', '05', '06'])
    })

    it('branch=2（总公司）：6 个分节编号严格为 01~06，消除双 05 撞号', async () => {
      routeQuery.branch = '2'
      const wrapper = await mountWithUser(BailPayApplyView, APPLICANT)
      const shell = wrapper.findComponent(FlowShell)
      const sections = shell.props('sections') ?? []

      expect(sections.map((s) => s.id)).toEqual([
        'section-base',
        'section-bid',
        'section-out-account',
        'section-deposit-desc',
        'section-in-account',
        'section-attach'
      ])
      expect(sections.map((s) => s.number)).toEqual(['01', '02', '03', '04', '05', '06'])
      // 含 FlowShell 追加的「您的意见」分节，全页编号连续为 01~07，无双 05 撞号
      const renderedNumbers = wrapper.findAll('.section-number').map((el) => el.text().trim())
      expect(renderedNumbers).toEqual(['01', '02', '03', '04', '05', '06', '07'])
    })
  })

  describe('P2-3：草稿重开回填跳过 wanPrompt，手工编辑仍正常提示', () => {
    it('BailPayApplyView 草稿回填大额金额不误弹确认框，后续手工修改触发提示', async () => {
      routeQuery.wfInstId = '88'
      vi.spyOn(projectBidApi, 'getDepPayApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 88, wfId: 1, wfTitle: '张三_测试项目_保证金支付申请' },
        applyMan: 101,
        applyManName: '张三',
        bidName: '测试项目',
        deposit: 25000,
        bidAmount: 80000,
        transferAmount: 100000
      })

      const wrapper = await mountWithUser(BailPayApplyView, APPLICANT)
      const dialog = wrapper.findComponent(WanAmountTipDialog)
      expect(dialog.props('visible')).toBe(false)

      // 模拟用户手工修改投标保证金字段
      await wrapper.find('#field-deposit').setValue('30000')
      await flushPromises()
      expect(dialog.props('visible')).toBe(true)
    })

    it('BailBackApplyView 草稿回填大额返还金额不误弹，后续手工修改触发提示', async () => {
      routeQuery.wfInstId = '89'
      vi.spyOn(projectBidApi, 'getDepBackApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 89, wfId: 2, wfTitle: '张三_测试项目_保证金返还申请' },
        applyMan: 101,
        applyManName: '张三',
        bidName: '测试项目',
        backAmount: 20000
      })

      const wrapper = await mountWithUser(BailBackApplyView, APPLICANT)
      const dialog = wrapper.findComponent(WanAmountTipDialog)
      expect(dialog.props('visible')).toBe(false)

      await wrapper.find('#field-backAmount').setValue('25000')
      await flushPromises()
      expect(dialog.props('visible')).toBe(true)
    })
  })

  describe('P1-3 / P2-2：bidBailProgress 纯函数与 6 视图进度/分态提示接入', () => {
    it('hasNonEmptyValue 防御空串并保留 0 / Date；formatDisplayWfTitle 收敛 __', () => {
      expect(hasNonEmptyValue('')).toBe(false)
      expect(hasNonEmptyValue('   ')).toBe(false)
      expect(hasNonEmptyValue(null)).toBe(false)
      expect(hasNonEmptyValue(0)).toBe(true)
      expect(hasNonEmptyValue('0')).toBe(true)
      expect(hasNonEmptyValue(new Date('2026-06-01'))).toBe(true)

      expect(formatDisplayWfTitle('张三__项目登记申请')).toBe('张三_项目登记申请')
      expect(formatDisplayWfTitle('_张三__保证金支付申请_')).toBe('张三_保证金支付申请')
      expect(formatDisplayWfTitle('')).toBe('—')
    })

    it('resolveBidBailSaveHint 精准区分编辑/办理/已归档/只读态', () => {
      expect(resolveBidBailSaveHint({ isFormEdit: true, isOprate: false, isH: false }, [])).toBe(
        '必填信息已完整，可保存或提交申请。'
      )
      expect(
        resolveBidBailSaveHint({ isFormEdit: true, isOprate: false, isH: false }, ['项目名称'])
      ).toBe('还差 1 项必填：项目名称')
      expect(
        resolveBidBailSaveHint({ isFormEdit: true, isOprate: false, isH: false }, [
          'A',
          'B',
          'C',
          'D',
          'E'
        ])
      ).toBe('还差 5 项必填：A、B、C 等')
      expect(resolveBidBailSaveHint({ isFormEdit: false, isOprate: true, isH: false }, ['A'])).toBe(
        '当前为审批办理态，可填写处理意见后办理或回退。'
      )
      expect(resolveBidBailSaveHint({ isFormEdit: false, isOprate: false, isH: true }, ['A'])).toBe(
        '当前为已归档只读查阅态，仅支持流转查阅与打印。'
      )
      expect(
        resolveBidBailSaveHint({ isFormEdit: false, isOprate: false, isH: false }, ['A'])
      ).toBe('当前为只读查阅态，仅支持流转查阅与打印。')
    })

    it('6 个进度纯函数按真实业务规则计算 done / todo / optional', () => {
      const edit = { isFormEdit: true, isOprate: false, isH: false }
      const bidProj = computeBidProjectProgress({
        form: {
          province: '330000',
          city: '',
          projectName: '',
          projectCate: '99',
          projectCost: '100',
          tenderMethod: '1',
          tenderee: 'A',
          bidOpenDate: '2026-06-01',
          projectOverview: '概况',
          biddingUrl: 'http://a.com',
          ohterFee: '0',
          costIncome: '0',
          partnerType: '',
          partnerUnit: '',
          partnerRela: '',
          partnerDesc: ''
        },
        isOtherProject: true,
        otherProjectCate: '',
        info: [{ aptitudeCate: '', aptitudeProfession: '', aptitudeLevel: '', qualLevel2: '' }],
        attachs: [],
        branch: '2',
        state: edit
      })
      expect(bidProj.sectionStatus['section-base']).toBe('todo')
      expect(bidProj.sectionStatus['section-outfee']).toBe('todo')

      const bidRes = computeBidResultProgress({
        form: {
          applyManName: '张三',
          applyDate: '2026-06-01',
          isBided: '1',
          bidedOrg: '宏发',
          bidPrice: '100',
          companyBidPrice: '90',
          bidOpenManName: '王五',
          finalOpenDate: '2026-06-01',
          depositType: '1',
          backAmount: '10',
          backDate: '2026-07-01',
          noticeUrl: 'http://a.com'
        },
        projectName: '大桥',
        attachs: [
          { fileId: 1, fileName: 'a.pdf', attachType: 1 },
          { fileId: 6, fileName: 'b.pdf', attachType: 6 }
        ],
        state: edit
      })
      expect(bidRes.sectionStatus['section-bid']).toBe('done')
      expect(bidRes.sectionStatus['section-deposit']).toBe('done')
      expect(bidRes.sectionStatus['section-attach']).toBe('todo')

      const detect = computeDetectionPurchaseProgress({
        form: { applyManName: '张三', applyDate: '2026-06-01', reason: '', attachs: [] },
        osList: [],
        state: edit
      })
      expect(detect.sectionStatus['section-reason']).toBe('optional')
      expect(detect.sectionStatus['section-items']).toBe('todo')

      const bailPay = computeBailPayProgress({
        form: {
          bidName: '',
          depositType: '',
          deposit: '',
          transferAmount: '',
          endDate: '',
          outName: '',
          outAccount: '',
          outBank: '',
          depositDesc: '',
          inName: '',
          inAccount: '',
          inBank: ''
        },
        resolvedWfTitle: '张三__保证金支付申请',
        attachCount: 0,
        showDepositDesc: false,
        state: edit
      })
      expect(bailPay.sectionStatus['section-in-account']).toBe('optional')
      expect(bailPay.sectionStatus['section-deposit-desc']).toBeUndefined()

      const bailBack = computeBailBackProgress({
        form: { bidName: 'A', depositType: '1', backAmount: '50', backDate: '2026-07-01' },
        resolvedWfTitle: '张三_A_保证金返还申请',
        state: edit
      })
      expect(bailBack.sectionStatus['section-bail-back']).toBe('done')

      const guarantee = computeLetterOfGuaranteeProgress({
        form: {
          applyManName: '张三',
          applyDate: '2026-06-01',
          projectName: '',
          guaranteeAmountYuan: '',
          guaranteeType: '',
          issuerEntity: '',
          beneficiaryName: '',
          beneficiaryAddress: '',
          validityType: null,
          guaranteeDurationDays: '',
          validityEndDate: '',
          depositAmountYuan: '',
          handlingFeeRate: '',
          handlingFeeYuan: '',
          additionalFeesYuan: '',
          desiredIssuanceDate: '',
          desiredProcessingDays: '',
          requiresTransferIssuance: false,
          transferringBankName: '',
          remark: ''
        },
        attachCount: 0,
        state: edit
      })
      expect(guarantee.sectionStatus['section-project']).toBe('todo')
      expect(guarantee.sectionStatus['section-elements']).toBe('optional')
    })

    it('6 张视图全部向 FlowShell 传入 sectionStatus/saveHint 并展示右侧进度条', async () => {
      const views = [
        { comp: BidProjectFlowView, eyebrow: 'BID PROJECT' },
        { comp: BidResultFlowView, eyebrow: 'BID RESULT' },
        { comp: DetectionPurchaseView, eyebrow: 'DETECTION PURCHASE' },
        { comp: BailPayApplyView, eyebrow: 'PROJECT DEPOSIT' },
        { comp: BailBackApplyView, eyebrow: 'PROJECT DEPOSIT' },
        { comp: LetterOfGuaranteeApplyView, eyebrow: 'PROJECT GUARANTEE' }
      ]
      for (const item of views) {
        const wrapper = await mountWithUser(item.comp, APPLICANT)
        const shell = wrapper.findComponent(FlowShell)
        expect(shell.props('eyebrow')).toBe(item.eyebrow)
        expect(shell.props('sectionStatus')).toBeDefined()
        expect(shell.props('saveHint')).toContain('还差')
        expect(wrapper.find('.progress-header').exists()).toBe(true)
      }
    })

    it('审批办理态与归档态切换对应动态 saveHint，不误导可保存提交', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'
      const oprateWrapper = await mountWithUser(BailBackApplyView, ASSIGNEE)
      expect(oprateWrapper.findComponent(FlowShell).props('saveHint')).toBe(
        '当前为审批办理态，可填写处理意见后办理或回退。'
      )

      for (const key of Object.keys(routeQuery)) delete routeQuery[key]
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'
      const archivedWrapper = await mountWithUser(BailBackApplyView, APPLICANT)
      expect(archivedWrapper.findComponent(FlowShell).props('saveHint')).toBe(
        '当前为已归档只读查阅态，仅支持流转查阅与打印。'
      )
    })

    it('P2-2 展示层清理 __ 且不改动提交后端的 wfTitle 协议', async () => {
      const wrapper = await mountWithUser(BailPayApplyView, APPLICANT)
      expect(wrapper.text()).toContain('张三_保证金支付申请')
      expect(wrapper.text()).not.toContain('张三__保证金支付申请')

      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn!.trigger('click')
      await flushPromises()
      const payload = vi.mocked(projectBidApi.saveDepPayApi).mock.calls[0][0]
      expect(payload.wfBaseMsg?.wfTitle).toBe('张三__保证金支付申请')
    })
  })

  describe('P1-5 / P1-6 / P2-1：选择触发按钮、澄空蓝按钮与填表说明去重标题', () => {
    it('P1-5：4 张选单视图在编辑态渲染带图标的轻量化选择按钮，只读态回落纯文本', async () => {
      const bidResEdit = await mountWithUser(BidResultFlowView, APPLICANT)
      const triggers = bidResEdit.findAllComponents(BidSelectTrigger)
      expect(triggers).toHaveLength(2)
      expect(triggers[0].text()).toContain('选择项目')
      expect(triggers[1].text()).toContain('选择人员')

      for (const comp of [BailPayApplyView, BailBackApplyView, LetterOfGuaranteeApplyView]) {
        const w = await mountWithUser(comp, APPLICANT)
        const trigger = w.findComponent(BidSelectTrigger)
        expect(trigger.exists()).toBe(true)
        const btn = trigger.find('button')
        expect(btn.classes()).toContain('el-button--primary')
        expect(btn.classes()).toContain('is-plain')
        expect(btn.text()).toContain('选择项目')
      }

      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'
      const bailPayReadonly = await mountWithUser(BailPayApplyView, APPLICANT)
      expect(bailPayReadonly.findComponent(BidSelectTrigger).exists()).toBe(false)
    })

    it('P1-6：BidAptitudeRows 与 DetectionPurchaseItemsTable 新增按钮统一为 primary plain', () => {
      const aptWrapper = mount(BidAptitudeRows, {
        props: {
          rows: [{ aptitudeCate: '', aptitudeProfession: '', aptitudeLevel: '', qualLevel2: '' }],
          bigCates: [],
          isFormEdit: true
        },
        global: { plugins: [ElementPlus] }
      })
      const addBtn = aptWrapper.findAll('button').find((b) => b.text().includes('增加条件'))
      expect(addBtn).toBeDefined()
      expect(addBtn!.classes()).toContain('el-button--primary')
      expect(addBtn!.classes()).toContain('is-plain')
      expect(addBtn!.classes()).not.toContain('el-button--success')

      const detWrapper = mount(DetectionPurchaseItemsTable, {
        props: { items: [], isFormEdit: true },
        global: { plugins: [ElementPlus] }
      })
      const detAddBtn = detWrapper.findAll('button').find((b) => b.text().includes('添加'))
      expect(detAddBtn).toBeDefined()
      expect(detAddBtn!.classes()).toContain('el-button--primary')
      expect(detAddBtn!.classes()).toContain('is-plain')
      expect(detAddBtn!.classes()).not.toContain('el-button--success')
    })

    it('P2-1：4 张视图 #instructions 插槽移除多余 <h4>填表说明：</h4>', async () => {
      const views = [
        BidProjectFlowView,
        BidResultFlowView,
        DetectionPurchaseView,
        LetterOfGuaranteeApplyView
      ]
      for (const comp of views) {
        const wrapper = await mountWithUser(comp, APPLICANT)
        expect(wrapper.find('h4').exists()).toBe(false)
      }
    })
  })
})
