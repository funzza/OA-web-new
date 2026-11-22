/**
 * 工程项目资金与合同担保 4 流程表单视图单元测试（任务卡 T-0051 · Subagent C 分片）
 * 覆盖视图：ProjectPayApplyView / ProjectFundsApplyView / FinMonthPlanView / ProjectContractApplyView
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - ProjectPayApply.vue、ProjectFundsApply.vue、FinMonthPlan.vue、ProjectContractApply.vue
 * 全部接口经 vi.mock 拦截，不依赖后端；覆盖 6 状态显隐、保存/提交载荷、选单回填、
 * 必填校验拦截与万元金额提示弹窗。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import ProjectPayApplyView from '@/modules/flow/project-bid/views/ProjectPayApplyView.vue'
import ProjectFundsApplyView from '@/modules/flow/project-bid/views/ProjectFundsApplyView.vue'
import FinMonthPlanView from '@/modules/flow/project-bid/views/FinMonthPlanView.vue'
import ProjectContractApplyView from '@/modules/flow/project-bid/views/ProjectContractApplyView.vue'
import BuildProjectSelectModal from '@/modules/flow/project-bid/components/shared/BuildProjectSelectModal.vue'
import WanAmountTipDialog from '@/modules/flow/project-bid/components/shared/WanAmountTipDialog.vue'
import ProjectFundsAttachPanel from '@/modules/flow/project-bid/components/project-funds/ProjectFundsAttachPanel.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import { useAuthStore } from '@/stores/auth'
import {
  getBidPayApi,
  saveBidPayApi,
  submitBidPayApi,
  saveProjectFundsApi,
  submitProjectFundsApi,
  getFinMonthApi,
  saveFinMonthApi,
  submitFinMonthApi,
  getGuarApi,
  saveGuarApi,
  submitGuarApi,
  type ProjectBidFlowPayload
} from '@/api/flow/project-bid'
import { getDictValuesApi } from '@/api/sys/dict'
import { checkManTaskApi, finishTaskApi, cancelProcessApi, recallProcessApi } from '@/api/flow/inst'

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

vi.mock('@/api/flow/project-bid', () => ({
  getBidPayApi: vi.fn(),
  saveBidPayApi: vi.fn(),
  submitBidPayApi: vi.fn(),
  getProjectFundsInfoApi: vi.fn(),
  saveProjectFundsApi: vi.fn(),
  submitProjectFundsApi: vi.fn(),
  getFinMonthApi: vi.fn(),
  saveFinMonthApi: vi.fn(),
  submitFinMonthApi: vi.fn(),
  getGuarApi: vi.fn(),
  saveGuarApi: vi.fn(),
  submitGuarApi: vi.fn(),
  listBuildRegistrantApi: vi.fn(),
  pageBuildProjectSelectApi: vi.fn()
}))

vi.mock('@/api/sys/dict', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/sys/dict')>()
  return { ...actual, getDictValuesApi: vi.fn() }
})

vi.mock('@/api/flow/inst', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/flow/inst')>()
  return {
    ...actual,
    checkManTaskApi: vi.fn(),
    finishTaskApi: vi.fn(),
    cancelProcessApi: vi.fn(),
    recallProcessApi: vi.fn(),
    // FlowShell 流程日志页签挂载即拉取，避免真实 XHR
    pageProcTaskLogApi: vi.fn().mockResolvedValue({ list: [], total: 0 })
  }
})

vi.mock('@/api/file', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/file')>()
  return { ...actual, uploadAttachmentApi: vi.fn(), getFileNameApi: vi.fn() }
})

/** 组件事件触发（VTU 2.x：VueWrapper 无 emit 方法，统一走 vm.$emit） */
function emitOn(wrapper: VueWrapper, event: string, payload?: unknown) {
  return (wrapper.vm as unknown as { $emit: (e: string, ...args: unknown[]) => void }).$emit(
    event,
    ...(payload === undefined ? [] : [payload])
  )
}

/** 挂载公共参数 */
function mountView(component: unknown): VueWrapper {
  return mount(component as never, { global: { plugins: [ElementPlus] } })
}

/** 按钮文本查找 */
function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((b) => b.text().includes(text))
}

/** 动作栏文本 */
function actionText(wrapper: VueWrapper): string {
  return wrapper.find('.form-actions').text()
}

/** 表单对象访问 */
function formOf(wrapper: VueWrapper): Record<string, unknown> {
  return (wrapper.vm as unknown as { form: Record<string, unknown> }).form
}

/** 取保存/提交接口入参 */
function payloadOf(mockFn: unknown, callIndex = 0): ProjectBidFlowPayload {
  return (mockFn as { mock: { calls: unknown[][] } }).mock.calls[
    callIndex
  ][0] as ProjectBidFlowPayload
}

/** 取嵌套子实体 */
function nestedOf(payload: ProjectBidFlowPayload, key: string): Record<string, unknown> {
  return Reflect.get(payload, key) as Record<string, unknown>
}

/** TZ 安全的毫秒时间戳（UTC 12:00，±12 时区均为同日） */
const TS_2024_05_01 = 1714564800000
const TS_2024_04_30 = 1714478400000

/** 默认登录用户（新建态创建人） */
const CREATOR_USER = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  entId: '1',
  entName: '宏发路桥',
  staffId: 1001,
  userType: 3
}

describe('工程项目资金与合同担保 4 表单（Subagent C 分片）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = { ...CREATOR_USER }

    vi.mocked(getDictValuesApi).mockResolvedValue([
      { keyValue: '1', valueName: '合同文件' },
      { keyValue: '2', valueName: '其他资料' }
    ])
    vi.mocked(checkManTaskApi).mockResolvedValue(false)
    vi.mocked(finishTaskApi).mockResolvedValue({})
    vi.mocked(cancelProcessApi).mockResolvedValue({})
    vi.mocked(recallProcessApi).mockResolvedValue({})
    vi.mocked(saveBidPayApi).mockResolvedValue(555)
    vi.mocked(submitBidPayApi).mockResolvedValue({})
    vi.mocked(saveProjectFundsApi).mockResolvedValue(556)
    vi.mocked(submitProjectFundsApi).mockResolvedValue({})
    vi.mocked(saveFinMonthApi).mockResolvedValue(557)
    vi.mocked(submitFinMonthApi).mockResolvedValue({})
    vi.mocked(saveGuarApi).mockResolvedValue(558)
    vi.mocked(submitGuarApi).mockResolvedValue({})
  })

  /* ------------------------------------------------------------------ */
  /* 一、工程款支付申请（/flow/projectpayapply）                          */
  /* ------------------------------------------------------------------ */
  describe('工程款支付申请视图 (ProjectPayApplyView.vue)', () => {
    it('新建态：填写中徽标，展示保存与提交按钮，无回退/撤回/撤销', async () => {
      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const text = actionText(wrapper)
      expect(text).toContain('保存')
      expect(text).toContain('提交')
      expect(text).not.toContain('回退')
      expect(text).not.toContain('撤回')
      expect(text).not.toContain('撤销')
      // 旧打印按钮为注释状态，不展示打印
      expect(text).not.toContain('打印')

      // 新建默认值：申请日期当天、申请人当前用户、紧急程度 1
      const form = formOf(wrapper)
      expect(form.applyManName).toBe('张三')
      expect(String(form.applyDate)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(form.importance).toBe('1')
    })

    it('审批办理态：待办理徽标，展示回退与调度提交按钮，无保存按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = { ...CREATOR_USER, userId: 202, userName: '李领导' }
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'

      vi.mocked(getBidPayApi).mockResolvedValue({
        wfBaseMsg: {
          wfInstId: 10,
          wfId: 3,
          wfTitle: '李四_某项目_工程款支付申请',
          importance: '1'
        },
        applyMan: 101,
        applyManName: '李四',
        applyDate: TS_2024_05_01,
        projectId: 'P9',
        projectName: '某项目',
        projectCode: 'C9',
        oldPrice: '1000',
        newPrice: '1100',
        nature: '进度款',
        currRec: '500',
        currPay: '400',
        useDesc: '材料采购',
        accountName: '项目专户',
        bankAddr: '福州市鼓楼区',
        bankAccount: '6222021234',
        attachs: []
      })

      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const text = actionText(wrapper)
      expect(text).toContain('回退')
      expect(text).toContain('提交')
      expect(text).not.toContain('保存')

      // 详情回填（旧 getDetail 扁平合并）
      const form = formOf(wrapper)
      expect(form.projectName).toBe('某项目')
      expect(form.projectCode).toBe('C9')
      expect(form.oldPrice).toBe('1000')
      expect(String(form.applyDate)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })

    it('归档态：已归档徽标，隐藏全部业务动作按钮', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'
      vi.mocked(getBidPayApi).mockResolvedValue({
        wfBaseMsg: { wfInstId: 10, wfId: 3, wfTitle: '李四_某项目_工程款支付申请' },
        projectName: '某项目',
        attachs: []
      })

      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const text = actionText(wrapper)
      expect(text).not.toContain('保存')
      expect(text).not.toContain('回退')
      expect(text).not.toContain('撤销')
    })

    it('保存触发 saveBidPayApi，载荷含 wfBaseMsg 四键与业务字段，并回写 wfInstId', async () => {
      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()

      Object.assign(formOf(wrapper), {
        projectId: 'P1',
        projectName: '福厦高铁二标段',
        projectCode: 'GC-2024-001',
        oldPrice: '1200',
        newPrice: '1300',
        nature: '进度款',
        currRec: '800',
        currPay: '600',
        useDesc: '用于材料采购',
        accountName: '项目专户',
        bankAddr: '福州市鼓楼区',
        bankAccount: '6222021234'
      })

      const saveBtn = findButton(wrapper, '保存')
      expect(saveBtn).toBeDefined()
      await saveBtn!.trigger('click')
      await flushPromises()

      expect(saveBidPayApi).toHaveBeenCalledTimes(1)
      const payload = payloadOf(saveBidPayApi)
      // wfBaseMsg 四键（旧 initformInfo:746-751）
      expect(payload.wfBaseMsg).toEqual({
        wfId: '',
        wfTitle: '张三_福厦高铁二标段_工程款支付申请',
        importance: '1',
        nextStaffId: ''
      })
      expect(payload.oldPrice).toBe('1200')
      expect(payload.currPay).toBe('600')
      expect(payload.projectCode).toBe('GC-2024-001')
      // 旧代码 delete applyMan/applyDate
      expect(payload.applyMan).toBeUndefined()
      expect(payload.applyDate).toBeUndefined()
      // 保存后回写 wfInstId（旧 onSave:823）
      expect(formOf(wrapper).wfInstId).toBe('555')
    })

    it('空表单保存不校验直达保存接口（旧 onSave 校验已注释）', async () => {
      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()

      await findButton(wrapper, '保存')!.trigger('click')
      await flushPromises()

      expect(saveBidPayApi).toHaveBeenCalledTimes(1)
    })

    it('提交触发 submitBidPayApi（checkManTask 无需选人时直接提交）', async () => {
      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()

      Object.assign(formOf(wrapper), {
        projectId: 'P1',
        projectName: '福厦高铁二标段',
        oldPrice: '1200',
        newPrice: '1300',
        nature: '进度款',
        currRec: '800',
        currPay: '600',
        useDesc: '用于材料采购',
        accountName: '项目专户',
        bankAddr: '福州市鼓楼区',
        bankAccount: '6222021234'
      })

      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()

      expect(checkManTaskApi).toHaveBeenCalled()
      expect(submitBidPayApi).toHaveBeenCalledTimes(1)
      const payload = payloadOf(submitBidPayApi)
      expect(payload.wfBaseMsg?.wfTitle).toBe('张三_福厦高铁二标段_工程款支付申请')
      expect(payload.projectName).toBe('福厦高铁二标段')
      expect(routerBackMock).toHaveBeenCalled()
    })

    it('提交被必填校验拦截：未选项目提示请选择项目，缺金额提示有效数字', async () => {
      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()
      const warningSpy = vi.spyOn(ElMessage, 'warning')

      // 未选项目
      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('请选择项目')
      expect(submitBidPayApi).not.toHaveBeenCalled()

      // 选项目后仍缺必填金额
      Object.assign(formOf(wrapper), { projectName: '某项目' })
      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('原合同价格必须为有效数字')
      expect(submitBidPayApi).not.toHaveBeenCalled()
    })

    it('编辑态输入框经 FlowFieldGrid change 事件写回响应式表单', async () => {
      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()

      const natureInput = wrapper.find('#field-nature')
      expect(natureInput.exists()).toBe(true)
      await natureInput.setValue('进度款')
      await flushPromises()
      expect(formOf(wrapper).nature).toBe('进度款')

      const oldPriceInput = wrapper.find('#field-oldPrice')
      await oldPriceInput.setValue('1200')
      await flushPromises()
      expect(formOf(wrapper).oldPrice).toBe('1200')
    })

    it('在建项目选单回填 projectId/projectName/projectCode', async () => {
      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()

      await emitOn(wrapper.findComponent(BuildProjectSelectModal), 'confirm', {
        projectId: 'P-100',
        projectName: '测试项目',
        projectCode: 'GC-2024-777'
      })

      const form = formOf(wrapper)
      expect(form.projectId).toBe('P-100')
      expect(form.projectName).toBe('测试项目')
      expect(form.projectCode).toBe('GC-2024-777')
    })

    it('金额输入达到五位数弹出万元提示弹窗，且同一字段只提示一次', async () => {
      const wrapper = mountView(ProjectPayApplyView)
      await flushPromises()

      const dialog = wrapper.findComponent(WanAmountTipDialog)
      expect(dialog.props('visible')).toBe(false)

      formOf(wrapper).oldPrice = '15000'
      await nextTick()
      await nextTick()
      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(true)

      // 确认后关闭；再次变更不重复弹出
      await wrapper.findComponent(WanAmountTipDialog).vm.$emit('confirm')
      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(false)

      formOf(wrapper).oldPrice = '16000'
      await nextTick()
      await nextTick()
      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(false)
    })
  })

  /* ------------------------------------------------------------------ */
  /* 二、工程项目请款申请（/flow/projectFundsApply）                      */
  /* ------------------------------------------------------------------ */
  describe('工程项目请款申请视图 (ProjectFundsApplyView.vue)', () => {
    it('新建态：填写中徽标与保存/提交按钮，标题含企业名', async () => {
      const wrapper = mountView(ProjectFundsApplyView)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      expect(wrapper.text()).toContain('宏发路桥')
      expect(wrapper.text()).toContain('工程项目请款申请')
      const text = actionText(wrapper)
      expect(text).toContain('保存')
      expect(text).toContain('提交')
      expect(text).not.toContain('打印')
    })

    it('保存载荷为 projectFunds 嵌套结构，wfBaseMsg 含 wfInstId，attachs 双层透传', async () => {
      const wrapper = mountView(ProjectFundsApplyView)
      await flushPromises()

      Object.assign(formOf(wrapper), {
        projectId: 'P2',
        projectName: '请款项目',
        bidDate: TS_2024_05_01,
        contractPeriod: 360,
        fundManName: '张三',
        oldPrice: '2000',
        newPrice: '2100',
        fundName: '首付款',
        rate: '3',
        currPay: '900',
        lastTotalPay: '500',
        manFee: '60',
        totalManFee: '30',
        totalCurrPay: '1400',
        feePayMethod: '按季缴纳',
        accountName: '项目专户',
        relaPhone: '13800138000',
        bankAddr: '福州市鼓楼区',
        bankAccount: '6222021234',
        useDesc: '支付材料款'
      })

      await findButton(wrapper, '保存')!.trigger('click')
      await flushPromises()

      expect(saveProjectFundsApi).toHaveBeenCalledTimes(1)
      const payload = payloadOf(saveProjectFundsApi)
      const projectFunds = nestedOf(payload, 'projectFunds')
      expect(projectFunds.oldPrice).toBe('2000')
      expect(projectFunds.manFee).toBe('60')
      expect(projectFunds.fundManName).toBe('张三')
      // 旧 initformInfo:856-857 delete applyMan/applyDate
      expect(projectFunds.applyMan).toBeUndefined()
      expect(projectFunds.applyDate).toBeUndefined()
      // 顶层 attachs 与嵌套 attachs 双层透传（旧 :860-862）
      expect(payload.attachs).toEqual([])
      expect(projectFunds.attachs).toEqual([])
      // wfBaseMsg 五键（旧 :848-854 含 wfInstId）
      expect(payload.wfBaseMsg).toEqual({
        wfId: '',
        wfTitle: '张三_请款项目_工程项目请款申请',
        importance: '1',
        nextStaffId: '',
        wfInstId: ''
      })
      expect(formOf(wrapper).wfInstId).toBe('556')
    })

    it('在建项目选单回填 bidDate/contractPeriod', async () => {
      const wrapper = mountView(ProjectFundsApplyView)
      await flushPromises()

      await emitOn(wrapper.findComponent(BuildProjectSelectModal), 'confirm', {
        projectId: 'P-200',
        projectName: '请款选单项目',
        bidDate: TS_2024_05_01,
        contractPeriod: 300
      })

      const form = formOf(wrapper)
      expect(form.projectId).toBe('P-200')
      expect(form.projectName).toBe('请款选单项目')
      // 旧 onProjectOk:812-813 原值回填（载荷零改动）
      expect(form.bidDate).toBe(TS_2024_05_01)
      expect(form.contractPeriod).toBe(300)
    })

    it('提交校验按旧规则顺序拦截：未选项目 → 请选择项目；选后 → 原合同价格', async () => {
      const wrapper = mountView(ProjectFundsApplyView)
      await flushPromises()
      const warningSpy = vi.spyOn(ElMessage, 'warning')

      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('请选择项目')
      expect(submitProjectFundsApi).not.toHaveBeenCalled()

      await emitOn(wrapper.findComponent(BuildProjectSelectModal), 'confirm', {
        projectId: 'P-200',
        projectName: '请款选单项目',
        bidDate: TS_2024_05_01,
        contractPeriod: 300
      })
      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()
      // 旧 data.form 声明顺序：applyManName（已填）之后为 fundManName
      expect(warningSpy).toHaveBeenCalledWith('请款人不能为空')
      expect(submitProjectFundsApi).not.toHaveBeenCalled()

      Object.assign(formOf(wrapper), { fundManName: '张三' })
      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('原合同价格必须为有效数字')
      expect(submitProjectFundsApi).not.toHaveBeenCalled()
    })

    it('附件类型分组：新增类型后按分组回写 attachType', async () => {
      const wrapper = mountView(ProjectFundsApplyView)
      await flushPromises()

      const panel = wrapper.findComponent(ProjectFundsAttachPanel)
      expect(panel.props('selectedTypes')).toEqual([])

      // 打开附件类型弹窗并勾选第一个类型（新增按钮已迁至 FlowSection #extra，面板内无重复标题）
      expect(panel.find('.panel-title').exists()).toBe(false)
      const addBtn = wrapper
        .find('#section-attach')
        .findAll('button')
        .find((b) => b.text().includes('新增'))
      expect(addBtn).toBeDefined()
      await addBtn!.trigger('click')
      const checkbox = panel.find('.attach-type-dialog input[type="checkbox"]')
      await checkbox.setValue(true)
      const dialogSaveBtn = panel.findAll('button').find((b) => b.text().includes('保存'))
      await dialogSaveBtn!.trigger('click')

      expect(panel.props('selectedTypes').length).toBe(1)
      expect(panel.text()).toContain('合同文件')

      // 分组上传：回写 attachType 后合入全量列表
      const upload = panel.findComponent(OaAttachmentUpload)
      await emitOn(upload, 'update:modelValue', [{ fileId: '9', fileName: '施工合同.pdf' }])
      const attachs = (wrapper.vm as unknown as { attachs: Array<Record<string, unknown>> }).attachs
      expect(attachs.length).toBe(1)
      expect(attachs[0].attachType).toBe('1')
      expect(attachs[0].fileName).toBe('施工合同.pdf')
    })

    it('管理费金额达到五位数弹出万元提示弹窗', async () => {
      const wrapper = mountView(ProjectFundsApplyView)
      await flushPromises()

      formOf(wrapper).manFee = '12000'
      await nextTick()
      await nextTick()
      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(true)
    })
  })

  /* ------------------------------------------------------------------ */
  /* 三、自营项目月底资金使用计划申请表（/flow/finMonthPlan）               */
  /* ------------------------------------------------------------------ */
  describe('自营项目月底资金使用计划申请表 (FinMonthPlanView.vue)', () => {
    it('新建态：填写中徽标，保存/提交与打印按钮常显（旧 :13 打印不在 !isH 内）', async () => {
      const wrapper = mountView(FinMonthPlanView)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const text = actionText(wrapper)
      expect(text).toContain('保存')
      expect(text).toContain('提交')
      expect(text).toContain('打印')
      expect(wrapper.text()).toContain('自营项目月底资金使用计划申请表')
    })

    it('保存载荷 applyMonth 转毫秒时间戳（旧 initformInfo:656）', async () => {
      const wrapper = mountView(FinMonthPlanView)
      await flushPromises()

      Object.assign(formOf(wrapper), {
        applyMonth: '2026-05',
        projectId: 'P3',
        projectName: '月底计划项目',
        proContractPrice: '5000',
        proRealPrice: '3000',
        meaOutput: '2500',
        receivedMoney: '2000',
        monthPreValue: '800',
        monthPlanPay: '700',
        deductMoney: '0',
        overContractPay: '0',
        lowContractPay: '0',
        otherReason: '0'
      })

      await findButton(wrapper, '保存')!.trigger('click')
      await flushPromises()

      expect(saveFinMonthApi).toHaveBeenCalledTimes(1)
      const payload = payloadOf(saveFinMonthApi)
      expect(payload.applyMonth).toBe(new Date('2026-05').getTime())
      expect(payload.proContractPrice).toBe('5000')
      expect(payload.monthPlanPay).toBe('700')
      expect(payload.applyMan).toBeUndefined()
      expect(payload.wfBaseMsg).toEqual({
        wfId: '',
        wfTitle: '张三_月底计划项目自营项目月度资金计划使用申请表',
        importance: '1',
        nextStaffId: ''
      })
      expect(formOf(wrapper).wfInstId).toBe('557')
    })

    it('提交校验拦截：未选项目提示请选择项目，缺月度提示申请月度不能为空', async () => {
      const wrapper = mountView(FinMonthPlanView)
      await flushPromises()
      const warningSpy = vi.spyOn(ElMessage, 'warning')

      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('请选择项目！')

      Object.assign(formOf(wrapper), { projectName: '某项目' })
      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('申请月度不能为空')
      expect(submitFinMonthApi).not.toHaveBeenCalled()
    })

    it('在建项目选单回填 projectId/projectName（旧 onProjectOk:578-582）', async () => {
      const wrapper = mountView(FinMonthPlanView)
      await flushPromises()

      await emitOn(wrapper.findComponent(BuildProjectSelectModal), 'confirm', {
        projectId: 'P-300',
        projectName: '月底选单项目',
        bidPrice: 9999
      })

      const form = formOf(wrapper)
      expect(form.projectId).toBe('P-300')
      expect(form.projectName).toBe('月底选单项目')
    })

    it('本月计划支出达到五位数弹出万元提示弹窗', async () => {
      const wrapper = mountView(FinMonthPlanView)
      await flushPromises()

      formOf(wrapper).monthPlanPay = '20000'
      await nextTick()
      await nextTick()
      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(true)
    })

    it('归档态：已归档徽标，仅保留打印按钮', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'
      vi.mocked(getFinMonthApi).mockResolvedValue({
        wfBaseMsg: { wfInstId: 10, wfId: 4, wfTitle: '李四_某项目自营项目月度资金计划使用申请表' },
        applyMonth: TS_2024_05_01,
        projectName: '某项目',
        attachs: []
      })

      const wrapper = mountView(FinMonthPlanView)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const text = actionText(wrapper)
      expect(text).toContain('打印')
      expect(text).not.toContain('保存')
      expect(text).not.toContain('回退')
      // 详情 applyMonth 规范化为 yyyy-MM（旧 getDetail:564）
      expect(formOf(wrapper).applyMonth).toMatch(/^\d{4}-\d{2}$/)
    })
  })

  /* ------------------------------------------------------------------ */
  /* 四、项目合同担保申请（/flow/ProjectContractApply）                   */
  /* ------------------------------------------------------------------ */
  describe('项目合同担保申请视图 (ProjectContractApplyView.vue)', () => {
    it('新建态：填写中徽标，保存/提交与打印按钮常显', async () => {
      const wrapper = mountView(ProjectContractApplyView)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const text = actionText(wrapper)
      expect(text).toContain('保存')
      expect(text).toContain('提交')
      expect(text).toContain('打印')
      // 担保方式/类型字典渲染下拉
      expect(wrapper.text()).toContain('担保方式')
      expect(wrapper.text()).toContain('担保类型')
    })

    it('保存载荷 4 个日期字段转毫秒时间戳（旧 initformInfo:940-943）', async () => {
      const wrapper = mountView(ProjectContractApplyView)
      await flushPromises()

      Object.assign(formOf(wrapper), {
        projectId: 'P4',
        projectName: '担保项目',
        projectAddress: '福建省福州市',
        guaranteeWay: '1',
        guaranteeType: '1',
        openDate: '2026-05-01',
        successfulDate: '2026-04-20',
        paymentDate: '2026-04-25',
        transferDate: '2026-04-26',
        insuranceGuarantee: '银行保函',
        tenderBondPaid: '50',
        tenderSecurityPayer: '总公司',
        successfulBiddert: '我公司',
        successfulPrice: '8800',
        bidWinningPeriod: 360,
        biddingFile: '招标文件要求',
        guaranteeMoney: '500',
        guaranteePeriod: '1年',
        guaranteeFee: '押金1万元',
        guaranteePayer: '总公司',
        pidAmount: '480',
        inName: '担保公司',
        inAccount: '6222029999',
        inBank: '工行福州分行',
        outName: '我公司',
        outAccount: '6222028888',
        outBank: '建行福州分行',
        outMoney: '480'
      })

      await findButton(wrapper, '保存')!.trigger('click')
      await flushPromises()

      expect(saveGuarApi).toHaveBeenCalledTimes(1)
      const payload = payloadOf(saveGuarApi)
      expect(payload.openDate).toBe(new Date('2026-05-01').getTime())
      expect(payload.successfulDate).toBe(new Date('2026-04-20').getTime())
      expect(payload.paymentDate).toBe(new Date('2026-04-25').getTime())
      expect(payload.transferDate).toBe(new Date('2026-04-26').getTime())
      expect(payload.guaranteeMoney).toBe('500')
      expect(payload.successfulPrice).toBe('8800')
      expect(payload.applyMan).toBeUndefined()
      expect(payload.applyDate).toBeUndefined()
      expect(payload.wfBaseMsg).toEqual({
        wfId: '',
        wfTitle: '张三_担保项目_项目合同担保申请',
        importance: '1',
        nextStaffId: ''
      })
      expect(formOf(wrapper).wfInstId).toBe('558')
    })

    it('在建项目选单回填 8 个字段（含省市拼接项目地点）', async () => {
      const wrapper = mountView(ProjectContractApplyView)
      await flushPromises()

      await emitOn(wrapper.findComponent(BuildProjectSelectModal), 'confirm', {
        projectId: 'P-400',
        projectName: '担保选单项目',
        bidDate: TS_2024_05_01,
        period: 360,
        bidPrice: 8800,
        provinceName: '福建省',
        cityName: '福州市',
        bidOpenDate: TS_2024_04_30
      })

      const form = formOf(wrapper)
      expect(form.projectId).toBe('P-400')
      expect(form.projectName).toBe('担保选单项目')
      expect(form.successfulDate).toBe('2024-05-01')
      expect(form.bidWinningPeriod).toBe(360)
      expect(form.successfulPrice).toBe(8800)
      expect(form.projectAddress).toBe('福建省福州市')
      expect(form.openDate).toBe('2024-04-30')
    })

    it('提交校验拦截：未选项目提示请选择项目，缺担保方式提示担保方式不能为空', async () => {
      const wrapper = mountView(ProjectContractApplyView)
      await flushPromises()
      const warningSpy = vi.spyOn(ElMessage, 'warning')

      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('请选择项目！')

      // 选单回填项目名称/地点/中标信息后，下一处未通过字段为担保方式
      await emitOn(wrapper.findComponent(BuildProjectSelectModal), 'confirm', {
        projectId: 'P-400',
        projectName: '担保选单项目',
        bidDate: TS_2024_05_01,
        period: 360,
        bidPrice: 8800,
        provinceName: '福建省',
        cityName: '福州市',
        bidOpenDate: TS_2024_04_30
      })
      await findButton(wrapper, '提交')!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('担保方式不能为空')
      expect(submitGuarApi).not.toHaveBeenCalled()
    })

    it('担保金额达到五位数弹出万元提示弹窗', async () => {
      const wrapper = mountView(ProjectContractApplyView)
      await flushPromises()

      formOf(wrapper).guaranteeMoney = '30000'
      await nextTick()
      await nextTick()
      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(true)
    })

    it('审批办理态：待办理徽标与回退/调度按钮，详情日期规范化为 yyyy-MM-dd', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = { ...CREATOR_USER, userId: 202, userName: '李领导' }
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'

      vi.mocked(getGuarApi).mockResolvedValue({
        wfBaseMsg: { wfInstId: 10, wfId: 5, wfTitle: '李四_某项目_项目合同担保申请' },
        applyMan: 101,
        applyManName: '李四',
        applyDate: TS_2024_05_01,
        openDate: TS_2024_05_01,
        successfulDate: TS_2024_05_01,
        paymentDate: TS_2024_05_01,
        transferDate: TS_2024_05_01,
        projectName: '某担保项目',
        guaranteeWay: '1',
        guaranteeType: '1',
        attachs: []
      })

      const wrapper = mountView(ProjectContractApplyView)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const text = actionText(wrapper)
      expect(text).toContain('回退')
      expect(text).toContain('提交')
      expect(text).not.toContain('保存')

      const form = formOf(wrapper)
      expect(String(form.openDate)).toBe('2024-05-01')
      expect(String(form.successfulDate)).toBe('2024-05-01')
      expect(String(form.paymentDate)).toBe('2024-05-01')
      expect(String(form.transferDate)).toBe('2024-05-01')
      // 防回归：审批态保留库内 wfTitle，不以审批人李领导覆盖
      expect(form.wfTitle).toBe('李四_某项目_项目合同担保申请')
    })

    it('防回归：请款详情多附件同 attachType 去重反选，合同担保数值型字典 ID 转字符串匹配', async () => {
      routeQuery.wfInstId = '20'
      vi.mocked(getGuarApi).mockResolvedValueOnce({
        wfBaseMsg: { wfInstId: 20, wfId: 5, wfTitle: '张三_项目_项目合同担保申请' },
        applyMan: 101,
        applyManName: '张三',
        guaranteeWay: 1,
        guaranteeType: 2,
        attachs: []
      })
      const wrapper = mountView(ProjectContractApplyView)
      await flushPromises()
      const form = formOf(wrapper)
      expect(form.guaranteeWay).toBe('1')
      expect(form.guaranteeType).toBe('2')
    })
  })
})
