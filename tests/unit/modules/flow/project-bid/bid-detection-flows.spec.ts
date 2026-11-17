import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import BidProjectFlowView from '@/modules/flow/project-bid/views/BidProjectFlowView.vue'
import BidResultFlowView from '@/modules/flow/project-bid/views/BidResultFlowView.vue'
import DetectionPurchaseView from '@/modules/flow/project-bid/views/DetectionPurchaseView.vue'
import BidAptitudeRows from '@/modules/flow/project-bid/components/bid-detection/BidAptitudeRows.vue'
import DetectionPurchaseItemsTable from '@/modules/flow/project-bid/components/bid-detection/DetectionPurchaseItemsTable.vue'
import BidProjectSelectModal from '@/modules/flow/project-bid/components/shared/BidProjectSelectModal.vue'
import WanAmountTipDialog from '@/modules/flow/project-bid/components/shared/WanAmountTipDialog.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as projectBidApi from '@/api/flow/project-bid'
import * as entConfigApi from '@/api/system/entConfig'
import * as carQualApi from '@/api/car-qual'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as flowModApi from '@/api/flow/mod'
import * as auditBidApi from '@/api/system/auditBid'

/** 投标立项详情（GET /busi/bid/getBidByWfInstId） */
const BID_PROJECT_DETAIL = {
  wfInstId: 10,
  registrant: 202,
  registrantName: '李四',
  province: '330000',
  city: '330100',
  bidOpenDate: 1746921600000,
  projectCode: 'BID2025001',
  projectName: '漳州跨海大桥',
  attachs: [{ fileId: 1, fileName: 'notice.png', attachType: 1 }],
  wfBaseMsg: { wfInstId: 10, wfId: 5, wfTitle: '李四_漳州跨海大桥_项目登记申请', importance: '1' },
  outfee: {
    regFee: '100',
    notarialFee: '0',
    travelFee: '0',
    legalFee: '0',
    builderFee: '0',
    ohterFee: '0',
    costIncome: '5000'
  },
  bidAptitudes: [
    {
      aptitudeCate: '10',
      aptitudeProfession: '20',
      aptitudeLevel: '30',
      aptitudeLevel1: '',
      aptitudeCateName: '建筑工程',
      aptitudeProfessionName: '施工总承包',
      aptitudeLevelName: '一级',
      aptitudeLevel1Name: ''
    }
  ]
}

/** 中标结果反馈详情（GET /busi/bidResult/get） */
const BID_RESULT_DETAIL = {
  wfInstId: 10,
  bidName: '漳州跨海大桥',
  createManId: 999,
  createManName: '李四',
  isBided: '1',
  projectCode: 'BID2025001',
  bidedOrg: '宏发路桥集团',
  bidPrice: '5000',
  controlPrice: '6000',
  LowerRate: '16.67',
  companyBidPrice: '5500',
  companyLowerRate: '0.9167',
  depositType: '1',
  depositTypeName: '银行保函',
  backAmount: '100',
  backDate: 1751328000000,
  finalOpenDate: 1746921600000,
  noticeUrl: 'http://www.example.com/notice',
  attachs: [{ fileId: 2, fileName: 'result.pdf', attachType: 1 }],
  wfBaseMsg: {
    wfInstId: 10,
    wfId: 6,
    wfTitle: '李四_漳州跨海大桥_中标结果反馈及保证金返还',
    importance: '1'
  }
}

/** 检测采购详情（GET /detection/purchase/getDetectionPurchase） */
const DETECTION_DETAIL = {
  wfInstId: 30,
  applyMan: '999',
  applyManName: '李四',
  orgName: '技术部',
  applyDate: 1746921600000,
  projectName: '检测中心设备',
  reason: '买设备',
  wfTitle: '李四_检测采购申请_采购原因:_买设备',
  attachs: [],
  wfBaseMsg: { wfId: 8, wfTitle: '李四_检测采购申请_采购原因:_买设备', nextStaffId: '' },
  osList: [{ purchaseName: '检测仪', price: '100', num: '2', account: '200' }]
}

interface ViewVm {
  form: Record<string, unknown>
  wfBaseMsg: Record<string, unknown>
  attachs: Array<Record<string, unknown>>
  info: Array<Record<string, unknown>>
  osList: Array<Record<string, unknown>>
  projectName: string
  otherProjectCate: string
  totalMoney: string
  [key: string]: unknown
}

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 申请人（新建态） */
const CREATOR: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  entId: 1,
  entName: '宏发路桥集团',
  provinceId: '330000',
  userType: 3
}

/** 审批处理人 */
const LEADER: UserInfo = {
  userId: 202,
  userName: '李领导',
  loginCode: 'lilingdao',
  orgId: 10,
  orgName: '技术部',
  staffId: 2002,
  userType: 3
}

/** 中标结果反馈创建人（详情 createManId=999，用于编辑态回填附件回归） */
const BID_CREATOR: UserInfo = {
  userId: 999,
  userName: '李四',
  loginCode: 'lisi',
  orgId: 10,
  orgName: '技术部',
  entId: 1,
  entName: '宏发路桥集团',
  provinceId: '330000',
  userType: 3
}

function mountView(component: unknown, user: UserInfo) {
  const authStore = useAuthStore()
  authStore.userInfo = user
  return mount(component as never, { global: { plugins: [ElementPlus] } })
}

/** 查找动作栏按钮并点击 */
async function clickActionButton(wrapper: ReturnType<typeof mountView>, text: string) {
  const btn = wrapper.findAll('button').find((b) => b.text().includes(text))
  expect(btn, `动作栏按钮「${text}」应存在`).toBeDefined()
  await btn!.trigger('click')
  await flushPromises()
}

describe('T-0051 Subagent A：投标与检测采购 3 流程表单', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    // 数据字典（招标方式 / 项目类别 / 保证金类型）
    vi.spyOn(dictApi, 'getDictValuesApi').mockImplementation((async (keyCode: string) => {
      if (keyCode === 'tenderMethod') {
        return [
          { keyValue: '1', valueName: '公开招标' },
          { keyValue: '2', valueName: '邀请招标' }
        ]
      }
      if (keyCode === 'projectCate') {
        return [
          { keyValue: '01', valueName: '房屋建筑' },
          { keyValue: '99', valueName: '其他类别' }
        ]
      }
      if (keyCode === 'depositType') {
        return [
          { keyValue: '1', valueName: '银行保函' },
          { keyValue: '2', valueName: '现金保证金' }
        ]
      }
      return []
    }) as never)

    // 省市区两级
    vi.spyOn(entConfigApi, 'listProvinceApi').mockResolvedValue([
      { areaId: '330000', areaName: '浙江省' },
      { areaId: '320000', areaName: '江苏省' }
    ] as never)
    vi.spyOn(entConfigApi, 'listSubAreaApi').mockResolvedValue([
      { areaId: '330100', areaName: '杭州市' }
    ] as never)

    // 企业资质四级联动
    vi.spyOn(carQualApi, 'listQualInfoByUpApi').mockResolvedValue([
      { aptitudeId: '10', aptitudeName: '建筑工程' }
    ] as never)

    // 流程实例动作与日志/流程图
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
    } as never)
    vi.spyOn(instApi, 'getProcInstDetailApi').mockResolvedValue(null as never)
    vi.spyOn(flowModApi, 'getProcModDetailByWfIdApi').mockResolvedValue(null as never)

    // 开标人员选单
    vi.spyOn(auditBidApi, 'pageBidOpenManApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 5,
      pages: 0
    } as never)

    // 投标立项
    vi.spyOn(projectBidApi, 'getBidProjectByWfInstIdApi').mockResolvedValue(
      BID_PROJECT_DETAIL as never
    )
    vi.spyOn(projectBidApi, 'saveBidProjectApi').mockResolvedValue(1001 as never)
    vi.spyOn(projectBidApi, 'submitBidProjectApi').mockResolvedValue({} as never)

    // 中标结果反馈
    vi.spyOn(projectBidApi, 'getBidResultApi').mockResolvedValue(BID_RESULT_DETAIL as never)
    vi.spyOn(projectBidApi, 'saveBidResultApi').mockResolvedValue(2001 as never)
    vi.spyOn(projectBidApi, 'submitBidResultApi').mockResolvedValue({} as never)
    vi.spyOn(projectBidApi, 'getLowerRateApi').mockResolvedValue('16.67' as never)

    // 检测采购
    vi.spyOn(projectBidApi, 'getDetectionPurchaseApi').mockResolvedValue(DETECTION_DETAIL as never)
    vi.spyOn(projectBidApi, 'saveDetectionPurchaseApi').mockResolvedValue(3001 as never)
    vi.spyOn(projectBidApi, 'submitDetectionPurchaseApi').mockResolvedValue({} as never)

    // 选单（仅在弹窗打开时调用，默认不触发）
    vi.spyOn(projectBidApi, 'pageBidProjectSelectApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 5,
      pages: 0
    } as never)
    vi.spyOn(projectBidApi, 'listBuildRegistrantApi').mockResolvedValue([] as never)
  })

  /* ================================================================ */
  /* 一、公司投标项目立项（BidProjectFlowView）                          */
  /* ================================================================ */

  describe('BidProjectFlowView.vue（公司投标项目立项）', () => {
    it('新建态：渲染“填写中”徽标与保存/提交按钮，默认省份取用户省份', async () => {
      // 总公司（branch==2）展示费用与合作方分区（旧 :283-340）
      routeQuery.branch = '2'

      const wrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交申请')
      expect(actionText).not.toContain('回退')
      expect(actionText).not.toContain('撤销')
      expect(wrapper.text()).toContain('费用与合作方信息')

      // 字典 / 省份 / 资质大类加载
      expect(dictApi.getDictValuesApi).toHaveBeenCalledWith('tenderMethod')
      expect(dictApi.getDictValuesApi).toHaveBeenCalledWith('projectCate')
      expect(entConfigApi.listProvinceApi).toHaveBeenCalled()
      expect(carQualApi.listQualInfoByUpApi).toHaveBeenCalledWith({ upAptitudeId: 0 })
      // 新建默认省份（旧 BidProject.vue:789-790）
      expect(entConfigApi.listSubAreaApi).toHaveBeenCalledWith('330000')

      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.province).toBe('330000')
    })

    it('审批态（isOprate）：待办理徽标、回退/调度按钮且表单只读、详情回填', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'

      const wrapper = mountView(BidProjectFlowView, LEADER)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('回退')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('保存')

      // 只读态：可编辑控件不渲染，只读分区存在
      expect(wrapper.find('#field-projectName').exists()).toBe(false)
      expect(wrapper.find('.field-readonly').exists()).toBe(true)

      // 详情回填（旧 getProject）
      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.projectName).toBe('漳州跨海大桥')
      expect(vm.form.projectCode).toBe('BID2025001')
      expect(vm.form.applyManName).toBe('李四')
      expect(vm.form.bidOpenDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(vm.form.regFee).toBe('100')
      expect(vm.form.costIncome).toBe('5000')
      expect(vm.info.length).toBe(1)
      expect(vm.info[0].aptitudeCate).toBe('10')
      // 省市区联动回填
      expect(entConfigApi.listSubAreaApi).toHaveBeenCalledWith('330000')
    })

    it('归档态（isH=1）：徽标“已归档”且无保存/回退/提交按钮', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'

      const wrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).not.toContain('保存')
      expect(actionText).not.toContain('回退')
      expect(actionText).not.toContain('提交')
    })

    it('资质大类变更触发 /sys/aptitude/listByUp 四级联动', async () => {
      const wrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()

      wrapper.findComponent(BidAptitudeRows).vm.$emit('row-change', {
        index: 0,
        field: 'aptitudeCate',
        value: '10'
      })
      await flushPromises()

      expect(carQualApi.listQualInfoByUpApi).toHaveBeenCalledWith({ upAptitudeId: '10' })
      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.info[0].aptitudeCate).toBe('10')
      expect(vm.info[0].qualType).toEqual([{ aptitudeId: '10', aptitudeName: '建筑工程' }])
    })

    it('保存：触发 save 且载荷含 wfBaseMsg/时间戳 bidOpenDate/瘦身 bidAptitudes，保存后回写 wfInstId 并重取', async () => {
      const wrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm

      vm.form.projectName = '漳州跨海大桥'
      vm.form.tenderMethod = '1'
      vm.form.tenderMethodName = '公开招标'
      vm.form.province = '330000'
      vm.form.provinceName = '浙江省'
      vm.form.city = '330100'
      vm.form.cityName = '杭州市'
      vm.form.projectCate = '01'
      vm.form.projectCateName = '房屋建筑'
      vm.form.projectCost = '8800'
      vm.form.tenderee = '漳州市交通局'
      vm.form.bidOpenDate = '2026-06-01'
      vm.form.projectOverview = '项目概况说明'
      vm.form.biddingUrl = 'http://www.example.com/notice'
      // 三类附件（旧 :1110-1135 提交前置校验对象）
      vm.attachs.push(
        { fileId: 1, fileName: 'notice.png', attachType: 1 },
        { fileId: 2, fileName: 'bid.pdf', attachType: 2 },
        { fileId: 3, fileName: 'list.xlsx', attachType: 3 }
      )

      await clickActionButton(wrapper, '保存')

      expect(projectBidApi.saveBidProjectApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(projectBidApi.saveBidProjectApi).mock.calls[0][0] as unknown as {
        wfBaseMsg: Record<string, unknown>
        bidOpenDate: unknown
        bidAptitudes: Array<Record<string, unknown>>
        outfee: Record<string, unknown>
        regFee: unknown
        attachs: Array<Record<string, unknown>>
      }
      // 默认流程标题（旧 :746-748）
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_漳州跨海大桥_项目登记申请')
      expect(payload.wfBaseMsg.importance).toBe('1')
      // 开标时间为毫秒时间戳（旧 :1060）
      expect(typeof payload.bidOpenDate).toBe('number')
      expect(payload.bidOpenDate).toBe(new Date('2026-06-01').getTime())
      // 提交体剔除资质下拉数组（旧 :1064-1067）
      expect(payload.bidAptitudes[0]).not.toHaveProperty('qualType')
      expect(payload.bidAptitudes[0]).not.toHaveProperty('qualLevel')
      // outfee 十一字段与顶层扁平字段（旧 :1046-1058）
      expect(payload.outfee.regFee).toBe('0')
      expect(payload.outfee.costIncome).toBe('0')
      expect(payload.outfee).toHaveProperty('partnerType')
      expect(payload.regFee).toBe('0')
      // 附件随载荷提交（旧 :1038-1039 扁平化 params.attachs = form.attachs.value）
      expect(payload.attachs).toHaveLength(3)
      expect(payload.attachs.map((item) => item.attachType)).toEqual([1, 2, 3])
      expect(payload.attachs.map((item) => item.fileName)).toEqual([
        'notice.png',
        'bid.pdf',
        'list.xlsx'
      ])

      // 保存后以新 wfInstId 重取详情（旧 :1235-1237；详情回写会以响应 wfInstId 覆盖表单值）
      expect(projectBidApi.getBidProjectByWfInstIdApi).toHaveBeenCalledWith({ wfInstId: '1001' })
    })

    it('编辑态：详情回填的附件随保存载荷透传（attachs 契约回归）', async () => {
      // 创建人本人（详情 registrant=202）且未发起流程 → isFormEdit（旧 :725-745 状态机）
      routeQuery.wfInstId = '10'

      const wrapper = mountView(BidProjectFlowView, LEADER)
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      // 详情回填附件并补 fileType（旧 getProject :823-828）
      expect(vm.attachs).toHaveLength(1)
      expect(vm.attachs[0]).toMatchObject({
        fileId: 1,
        fileName: 'notice.png',
        attachType: 1,
        fileType: 'png'
      })

      await clickActionButton(wrapper, '保存')

      expect(projectBidApi.saveBidProjectApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(projectBidApi.saveBidProjectApi).mock.calls[0][0] as unknown as {
        attachs: Array<Record<string, unknown>>
      }
      expect(payload.attachs).toHaveLength(1)
      expect(payload.attachs[0]).toMatchObject({
        fileId: 1,
        fileName: 'notice.png',
        attachType: 1,
        fileType: 'png'
      })
    })

    it('提交：必填校验拦截（ElMessage.warning）且不触发 submit', async () => {
      const wrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      await clickActionButton(wrapper, '提交申请')

      expect(warnSpy).toHaveBeenCalledWith('项目名称不能为空')
      expect(projectBidApi.submitBidProjectApi).not.toHaveBeenCalled()
    })

    it('提交：附件三类缺失时按旧口径依次拦截（分公司跳过合作方校验）', async () => {
      // 分公司（branch==1）跳过合作方四字段校验（旧 :1094-1100）
      routeQuery.branch = '1'

      const wrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      vm.form.projectName = '漳州跨海大桥'
      vm.form.tenderMethod = '1'
      vm.form.province = '330000'
      vm.form.city = '330100'
      vm.form.projectCate = '01'
      vm.form.projectCost = '8800'
      vm.form.tenderee = '漳州市交通局'
      vm.form.bidOpenDate = '2026-06-01'
      vm.form.projectOverview = '项目概况说明'
      vm.form.biddingUrl = 'http://www.example.com/notice'
      vm.attachs.push({ fileId: 1, fileName: 'notice.png', attachType: 1 })
      await clickActionButton(wrapper, '提交申请')
      expect(warnSpy).toHaveBeenCalledWith('请上传招标文件！')

      vm.attachs.push({ fileId: 2, fileName: 'bid.pdf', attachType: 2 })
      await clickActionButton(wrapper, '提交申请')
      expect(warnSpy).toHaveBeenCalledWith('请上传清单文件！')
      expect(projectBidApi.submitBidProjectApi).not.toHaveBeenCalled()
    })

    it('提交：校验通过后触发 submit，“其他”项目类别拼接 code|otherName', async () => {
      // 总公司（branch==2）需填齐合作方四字段（旧 :1094-1100 仅 branch==1 跳过）
      routeQuery.branch = '2'

      const wrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm

      vm.form.projectName = '漳州跨海大桥'
      vm.form.tenderMethod = '1'
      vm.form.province = '330000'
      vm.form.city = '330100'
      vm.form.projectCate = '99'
      vm.form.projectCateName = '其他类别'
      vm.form.projectCost = '8800'
      vm.form.tenderee = '漳州市交通局'
      vm.form.bidOpenDate = '2026-06-01'
      vm.form.projectOverview = '项目概况说明'
      vm.form.biddingUrl = 'http://www.example.com/notice'
      vm.form.partnerType = '1'
      vm.form.partnerUnit = 'XX建筑公司'
      vm.form.partnerRela = '王五 13800000000'
      vm.form.partnerDesc = '联合体合作说明'
      vm.attachs.push(
        { fileId: 1, fileName: 'notice.png', attachType: 1 },
        { fileId: 2, fileName: 'bid.pdf', attachType: 2 },
        { fileId: 3, fileName: 'list.xlsx', attachType: 3 }
      )
      vm.info[0].aptitudeCate = '10'
      vm.info[0].aptitudeProfession = '20'
      vm.info[0].aptitudeLevel = '30'
      vm.isOtherProject = true
      vm.otherProjectCate = '市政工程'

      await clickActionButton(wrapper, '提交申请')

      expect(projectBidApi.submitBidProjectApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(projectBidApi.submitBidProjectApi).mock.calls[0][0] as unknown as {
        wfBaseMsg: Record<string, unknown>
        projectCate: string
        projectCateName: string
        bidAptitudes: Array<Record<string, unknown>>
        attachs: Array<Record<string, unknown>>
      }
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_漳州跨海大桥_项目登记申请')
      // 旧 :1078-1079 提交态拼接类别编码与自定义名
      expect(payload.projectCate).toBe('99|市政工程')
      expect(payload.projectCateName).toBe('市政工程')
      expect(payload.bidAptitudes[0]).not.toHaveProperty('qualType')
      expect(payload.bidAptitudes[0]).not.toHaveProperty('qualLevel')
      // 三类附件随提交载荷透传（旧 :1038-1039）
      expect(payload.attachs).toHaveLength(3)
      expect(payload.attachs.map((item) => item.attachType)).toEqual([1, 2, 3])
    })

    it('项目造价过万触发万元单位提示弹窗', async () => {
      const wrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm

      vm.form.projectCost = '15000'
      await flushPromises()

      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(true)
      expect(wrapper.text()).toContain('您确定输入金额正确吗')
    })

    it('FlowFieldGrid 回写后 composable 闭包内表单同步（v-model 闭包 staleness 回归）', async () => {
      const wrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()

      // 网格内置控件编辑后抛出整表快照，视图侧合并回同一响应式表单
      wrapper.findComponent({ name: 'FlowFieldGrid' }).vm.$emit('update:modelValue', {
        ...(wrapper.vm as unknown as ViewVm).form,
        projectName: '网格回填项目'
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.projectName).toBe('网格回填项目')

      await clickActionButton(wrapper, '保存')
      const payload = vi.mocked(projectBidApi.saveBidProjectApi).mock.calls[0][0] as unknown as {
        projectName: string
      }
      expect(payload.projectName).toBe('网格回填项目')
    })
  })

  /* ================================================================ */
  /* 二、公司中标结果反馈（BidResultFlowView）                            */
  /* ================================================================ */

  describe('BidResultFlowView.vue（公司中标结果反馈）', () => {
    it('新建态：渲染“填写中”徽标与保存/提交按钮，加载 depositType 字典', async () => {
      const wrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交申请')

      expect(dictApi.getDictValuesApi).toHaveBeenCalledWith('depositType')
      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })

    it('审批态（isOprate）：待办理徽标、回退/调度按钮且选单只读', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'

      const wrapper = mountView(BidResultFlowView, LEADER)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('回退')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('保存')

      // 只读态：项目/开标人员选单点击区不渲染
      expect(wrapper.find('.sel-input').exists()).toBe(false)
      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.projectCode).toBe('BID2025001')
      expect(vm.projectName).toBe('漳州跨海大桥')
      expect(vm.form.isBidedName).toBe('是')
      expect(vm.form.finalOpenDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(vm.form.backDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })

    it('归档态（isH=1）：徽标“已归档”且无操作按钮', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'

      const wrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).not.toContain('保存')
      expect(actionText).not.toContain('回退')
      expect(actionText).not.toContain('提交')
    })

    it('项目选单确认回填 bidId/项目编号/控制价/项目名称', async () => {
      const wrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()

      wrapper.findComponent(BidProjectSelectModal).vm.$emit('confirm', {
        bidId: '777',
        projectCode: 'BID777',
        projectName: '测试项目',
        projectCost: '8888'
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.bidId).toBe('777')
      expect(vm.form.projectCode).toBe('BID777')
      expect(vm.form.controlPrice).toBe('8888')
      expect(vm.projectName).toBe('测试项目')
    })

    it('中标价格与控制价联动触发 getLowerRate 下浮率试算', async () => {
      const wrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm

      vm.form.bidPrice = '5000'
      await flushPromises()
      // 控制价未填不试算（旧 :690-709 watch 口径）
      expect(projectBidApi.getLowerRateApi).not.toHaveBeenCalled()

      vm.form.controlPrice = '6000'
      await flushPromises()
      expect(projectBidApi.getLowerRateApi).toHaveBeenCalledWith({
        bidPrice: '5000',
        controlPrice: '6000'
      })
      expect(vm.form.LowerRate).toBe('16.67')
    })

    it('选中“是”回填中标单位为本单位名称，选中“否”清空', async () => {
      const wrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as { handleIsBidedChange: (val: string) => void } & ViewVm

      vm.handleIsBidedChange('1')
      expect(vm.form.bidedOrg).toBe('宏发路桥集团')
      vm.handleIsBidedChange('0')
      expect(vm.form.bidedOrg).toBe('')
    })

    it('提交：未选项目拦截（请选择项目！）', async () => {
      const wrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      await clickActionButton(wrapper, '提交申请')

      expect(warnSpy).toHaveBeenCalledWith('请选择项目！')
      expect(projectBidApi.submitBidResultApi).not.toHaveBeenCalled()
    })

    it('提交：载荷含 wfBaseMsg、时间戳字段与自动计算的本公司下浮率', async () => {
      const wrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm

      vm.projectName = '测试项目'
      vm.form.projectCode = 'BID777'
      vm.form.isBided = '1'
      vm.form.bidedOrg = '宏发路桥集团'
      vm.form.bidPrice = '5000'
      vm.form.controlPrice = '6000'
      vm.form.companyBidPrice = '5500'
      vm.form.depositType = '1'
      vm.form.depositTypeName = '银行保函'
      vm.form.backAmount = '100'
      vm.form.backDate = '2026-07-01'
      vm.form.finalOpenDate = '2026-06-01'
      vm.form.noticeUrl = 'http://www.example.com/notice'
      vm.form.bidOpenManName = '王五'
      // 中标公告(1) + 投标参与单位(6) + 本公司中标四类(2/3/4/5)
      vm.attachs.push(
        { fileId: 1, fileName: 'notice.png', attachType: 1 },
        { fileId: 6, fileName: 'join.pdf', attachType: 6 },
        { fileId: 2, fileName: 'bid.pdf', attachType: 2 },
        { fileId: 3, fileName: 'tender.pdf', attachType: 3 },
        { fileId: 4, fileName: 'list.pdf', attachType: 4 },
        { fileId: 5, fileName: 'prequal.pdf', attachType: 5 }
      )

      await clickActionButton(wrapper, '提交申请')

      expect(projectBidApi.submitBidResultApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(projectBidApi.submitBidResultApi).mock.calls[0][0] as unknown as {
        wfBaseMsg: Record<string, unknown>
        finalOpenDate: unknown
        backDate: unknown
        companyLowerRate: string
        attachs: Array<Record<string, unknown>>
      }
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_测试项目_中标结果反馈及保证金返还')
      expect(payload.finalOpenDate).toBe(new Date('2026-06-01').getTime())
      expect(payload.backDate).toBe(new Date('2026-07-01').getTime())
      // 本公司下浮率 = 5500/6000 保留 4 位（旧 :815-821）
      expect(payload.companyLowerRate).toBe('0.9167')
      // 六类附件随提交载荷透传（旧 :1053-1055 扁平化 params.attachs = form.attachs.value）
      expect(payload.attachs).toHaveLength(6)
      expect(payload.attachs.map((item) => item.attachType)).toEqual([1, 6, 2, 3, 4, 5])
    })

    it('保存：触发 save 后回写 wfInstId 并重取详情', async () => {
      const wrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm
      vm.attachs.push({ fileId: 1, fileName: 'notice.png', attachType: 1 })

      await clickActionButton(wrapper, '保存')

      expect(projectBidApi.saveBidResultApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(projectBidApi.saveBidResultApi).mock.calls[0][0] as unknown as {
        attachs: Array<Record<string, unknown>>
      }
      // 附件随保存载荷透传（旧 :1053-1055）
      expect(payload.attachs).toHaveLength(1)
      expect(payload.attachs[0]).toMatchObject({ fileId: 1, fileName: 'notice.png', attachType: 1 })
      // 保存后以新 wfInstId 重取详情（旧 :1242-1243）
      expect(projectBidApi.getBidResultApi).toHaveBeenCalledWith({ wfInstId: '2001' })
    })

    it('编辑态：详情回填的附件随保存载荷透传（attachs 契约回归）', async () => {
      // 创建人本人（详情 createManId=999）且未发起流程 → isFormEdit
      routeQuery.wfInstId = '10'

      const wrapper = mountView(BidResultFlowView, BID_CREATOR)
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      // 详情回填附件并补 fileType（旧 BidResult.vue:896-899）
      expect(vm.attachs).toHaveLength(1)
      expect(vm.attachs[0]).toMatchObject({
        fileId: 2,
        fileName: 'result.pdf',
        attachType: 1,
        fileType: 'pdf'
      })

      await clickActionButton(wrapper, '保存')

      expect(projectBidApi.saveBidResultApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(projectBidApi.saveBidResultApi).mock.calls[0][0] as unknown as {
        attachs: Array<Record<string, unknown>>
      }
      expect(payload.attachs).toHaveLength(1)
      expect(payload.attachs[0]).toMatchObject({
        fileId: 2,
        fileName: 'result.pdf',
        attachType: 1,
        fileType: 'pdf'
      })
    })

    it('中标价格过万触发万元单位提示弹窗', async () => {
      const wrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm

      vm.form.bidPrice = '15000'
      await flushPromises()

      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(true)
    })
  })

  /* ================================================================ */
  /* 三、检测采购申请（DetectionPurchaseView）                           */
  /* ================================================================ */

  describe('DetectionPurchaseView.vue（检测采购申请）', () => {
    it('新建态：渲染“填写中”徽标与保存/提交按钮，默认申请人/部门/日期与标题', async () => {
      const wrapper = mountView(DetectionPurchaseView, CREATOR)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交申请')

      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.orgName).toBe('技术部')
      expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      // 标题 = 当前用户名_检测采购申请_采购原因:_原因（旧 :342）
      expect(vm.form.wfTitle).toBe('张三_检测采购申请_采购原因:_')
    })

    it('审批态（isOprate）：待办理徽标、回退/调度按钮且明细只读、详情回填', async () => {
      routeQuery.wfInstId = '30'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'

      const wrapper = mountView(DetectionPurchaseView, LEADER)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('回退')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('保存')

      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.osList.length).toBe(1)
      expect(vm.totalMoney).toBe('200.00')
      expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      // 明细表格只读：无修改/删除按钮
      const tableText = wrapper.findComponent(DetectionPurchaseItemsTable).text()
      expect(tableText).not.toContain('修改')
    })

    it('归档态（isH=1）：徽标“已归档”且无操作按钮', async () => {
      routeQuery.wfInstId = '30'
      routeQuery.isH = '1'

      const wrapper = mountView(DetectionPurchaseView, CREATOR)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).not.toContain('保存')
      expect(actionText).not.toContain('回退')
      expect(actionText).not.toContain('提交')
    })

    it('明细新增/修改/删除与合计金额计算', async () => {
      const wrapper = mountView(DetectionPurchaseView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm
      const table = wrapper.findComponent(DetectionPurchaseItemsTable)

      table.vm.$emit('confirm', {
        index: null,
        values: { purchaseName: '检测仪', price: '100', num: '2', account: '200' }
      })
      await flushPromises()
      expect(vm.osList.length).toBe(1)
      expect(vm.totalMoney).toBe('200.00')

      // 修改第 1 行
      table.vm.$emit('confirm', {
        index: 0,
        values: { purchaseName: '检测仪', price: '150', num: '2', account: '300' }
      })
      await flushPromises()
      expect(vm.osList[0].account).toBe('300')
      expect(vm.totalMoney).toBe('300.00')

      // 删除第 1 行
      table.vm.$emit('remove', 0)
      await flushPromises()
      expect(vm.osList.length).toBe(0)
      expect(vm.totalMoney).toBe('0.00')
    })

    it('明细弹窗校验：空物品名称拦截并保持弹窗打开', async () => {
      const wrapper = mountView(DetectionPurchaseView, CREATOR)
      await flushPromises()

      const addBtn = wrapper.findAll('button').find((b) => b.text().includes('添加'))
      await addBtn!.trigger('click')
      await flushPromises()

      // 明细弹窗为原地渲染（组件内 el-dialog），在表格子组件内定位
      const table = wrapper.findComponent(DetectionPurchaseItemsTable)
      const dialog = table.find('.el-dialog')
      expect(dialog.exists()).toBe(true)
      expect(dialog.text()).toContain('新增检测采购物品')

      const confirmBtn = dialog.findAll('button').find((b) => b.text().includes('确定'))
      const warnSpy = vi.spyOn(ElMessage, 'warning')
      await confirmBtn!.trigger('click')
      await flushPromises()

      expect(warnSpy).toHaveBeenCalledWith('物品名称不能为空')
      // 校验失败保持弹窗打开（jsdom 不触发过渡结束，以组件状态断言）
      expect((table.vm as unknown as { dialogVisible: boolean }).dialogVisible).toBe(true)

      // 补齐必填后确认回抛，明细落库
      const inputs = dialog.findAll('input')
      await inputs[0].setValue('检测仪')
      await inputs[2].setValue('2')
      await inputs[3].setValue('200')
      await confirmBtn!.trigger('click')
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.osList.length).toBe(1)
      expect(vm.osList[0].purchaseName).toBe('检测仪')
      expect(vm.totalMoney).toBe('200.00')
      expect((table.vm as unknown as { dialogVisible: boolean }).dialogVisible).toBe(false)
    })

    it('提交：无采购明细拦截（请添加采购明细）', async () => {
      const wrapper = mountView(DetectionPurchaseView, CREATOR)
      await flushPromises()
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      await clickActionButton(wrapper, '提交申请')

      expect(warnSpy).toHaveBeenCalledWith('请添加采购明细')
      expect(projectBidApi.submitDetectionPurchaseApi).not.toHaveBeenCalled()
    })

    it('保存：载荷含 wfBaseMsg/osList/totalMoney 且不含 applyDate', async () => {
      routeQuery.wfId = '8'
      const wrapper = mountView(DetectionPurchaseView, CREATOR)
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm

      vm.form.projectName = '检测中心设备'
      vm.form.reason = '买设备'
      wrapper.findComponent(DetectionPurchaseItemsTable).vm.$emit('confirm', {
        index: null,
        values: { purchaseName: '检测仪', price: '100', num: '2', account: '200' }
      })
      await flushPromises()

      await clickActionButton(wrapper, '保存')

      expect(projectBidApi.saveDetectionPurchaseApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(projectBidApi.saveDetectionPurchaseApi).mock
        .calls[0][0] as unknown as {
        wfBaseMsg: Record<string, unknown>
        osList: Array<Record<string, unknown>>
        totalMoney: string
        applyDate?: unknown
      }
      expect(payload.wfBaseMsg).toEqual({
        wfId: '8',
        wfTitle: '张三_检测采购申请_采购原因:_买设备',
        nextStaffId: ''
      })
      expect(payload.osList.length).toBe(1)
      expect(payload.totalMoney).toBe('200.00')
      expect(payload).not.toHaveProperty('applyDate')

      const vmAfter = wrapper.vm as unknown as ViewVm
      expect(vmAfter.form.wfInstId).toBe('3001')
    })

    it('提交：明细齐备后触发 submit', async () => {
      routeQuery.wfId = '8'
      const wrapper = mountView(DetectionPurchaseView, CREATOR)
      await flushPromises()

      wrapper.findComponent(DetectionPurchaseItemsTable).vm.$emit('confirm', {
        index: null,
        values: { purchaseName: '检测仪', price: '100', num: '2', account: '200' }
      })
      await flushPromises()

      await clickActionButton(wrapper, '提交申请')

      expect(projectBidApi.submitDetectionPurchaseApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(projectBidApi.submitDetectionPurchaseApi).mock
        .calls[0][0] as unknown as {
        wfBaseMsg: Record<string, unknown>
        osList: Array<Record<string, unknown>>
      }
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_检测采购申请_采购原因:_')
      expect(payload.osList.length).toBe(1)
    })

    it('防回归：审批人打开检测采购不覆盖申请人 wfTitle，中标结果实时计算本公司下浮率，切换省份清空旧城市', async () => {
      // 1. 审批人（李四）打开张三创建的检测采购，wfTitle 保持张三标题不被覆盖
      routeQuery.wfInstId = '30'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'
      vi.mocked(projectBidApi.getDetectionPurchaseApi).mockResolvedValueOnce({
        wfBaseMsg: { wfId: '8', wfTitle: '张三_检测采购申请_采购原因:_校准设备' },
        applyMan: '101',
        applyManName: '张三',
        reason: '校准设备',
        osList: [{ purchaseName: '探伤仪', price: '100', num: '2', account: '200' }]
      })
      const detWrapper = mountView(DetectionPurchaseView, LEADER)
      await flushPromises()
      const detVm = detWrapper.vm as unknown as ViewVm
      expect(detVm.form.wfTitle).toBe('张三_检测采购申请_采购原因:_校准设备')

      // 2. 中标结果反馈：修改 companyBidPrice 与 controlPrice 实时计算 companyLowerRate，且兼容后端小写 lowerRate
      for (const k of Object.keys(routeQuery)) delete routeQuery[k]
      const resWrapper = mountView(BidResultFlowView, CREATOR)
      await flushPromises()
      const resVm = resWrapper.vm as unknown as ViewVm
      resVm.form.controlPrice = '1000'
      resVm.form.companyBidPrice = '850'
      await flushPromises()
      expect(resVm.form.companyLowerRate).toBe('0.8500')

      // 3. 投标立项：切换省份时清空旧城市 ID
      const bidWrapper = mountView(BidProjectFlowView, CREATOR)
      await flushPromises()
      const bidVm = bidWrapper.vm as unknown as {
        handleProvinceChange: (v: string) => void
      } & ViewVm
      bidVm.form.city = '350200'
      bidVm.form.cityName = '厦门市'
      bidVm.handleProvinceChange('330000')
      expect(bidVm.form.city).toBe('')
      expect(bidVm.form.cityName).toBe('')
    })
  })
})
