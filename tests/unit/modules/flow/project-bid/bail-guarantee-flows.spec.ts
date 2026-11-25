import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../../helpers/platformStubs'
import BailPayApplyView from '@/modules/flow/project-bid/views/BailPayApplyView.vue'
import BailBackApplyView from '@/modules/flow/project-bid/views/BailBackApplyView.vue'
import LetterOfGuaranteeApplyView from '@/modules/flow/project-bid/views/LetterOfGuaranteeApplyView.vue'
import BidProjectSelectModal from '@/modules/flow/project-bid/components/shared/BidProjectSelectModal.vue'
import BuildProjectSelectModal from '@/modules/flow/project-bid/components/shared/BuildProjectSelectModal.vue'
import WanAmountTipDialog from '@/modules/flow/project-bid/components/shared/WanAmountTipDialog.vue'
import GuaranteeElementsSection from '@/modules/flow/project-bid/components/bail-guarantee/GuaranteeElementsSection.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as projectBidApi from '@/api/flow/project-bid'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import {
  computeRatioPercent,
  computeTotalCostYuan,
  isOldViewMode,
  isPositiveAmount,
  resolveGuaranteeFieldEffects,
  toTimestampOrNull,
  validateBailBackForm,
  validateBailPayForm,
  validateGuaranteeForm
} from '@/modules/flow/project-bid/utils/bailGuaranteePure'

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

const APPLICANT: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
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

/** 挂载视图并等待 initForm（详情/字典异步拉取）完成 */
async function mountView<T extends Component>(component: T, user: UserInfo) {
  const authStore = useAuthStore()
  authStore.userInfo = user
  const wrapper = mount(component, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return wrapper
}

function actionText(wrapper: Pick<VueWrapper, 'find'>): string {
  return wrapper.find('.form-actions').text()
}

function findButton(wrapper: Pick<VueWrapper, 'findAll'>, text: string) {
  return wrapper.findAll('button').find((btn) => btn.text().includes(text))
}

/** 取最近一次保存/提交调用载荷 */
function lastPayload<TPayload>(fn: (payload: TPayload) => unknown): TPayload {
  const calls = vi.mocked(fn).mock.calls
  return calls[calls.length - 1][0]
}

describe('保证金支/返与项目保函 3 表单视图（T-0051 Subagent B）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    // 保证金类型字典（旧 getDictValByKeyCode('depositType')）
    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
      { keyValue: '1', valueName: '投标保证金' },
      { keyValue: '2', valueName: '履约保证金' }
    ])
    // 流程动作公共接口（选人判定/调度/撤销/撤回）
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

    // 保证金支付
    vi.spyOn(projectBidApi, 'getDepPayApi').mockResolvedValue({})
    vi.spyOn(projectBidApi, 'saveDepPayApi').mockResolvedValue(9001)
    vi.spyOn(projectBidApi, 'submitDepPayApi').mockResolvedValue(9001)
    // 保证金返还
    vi.spyOn(projectBidApi, 'getDepBackApi').mockResolvedValue({})
    vi.spyOn(projectBidApi, 'saveDepBackApi').mockResolvedValue(9002)
    vi.spyOn(projectBidApi, 'submitDepBackApi').mockResolvedValue(9002)
    // 项目保函
    vi.spyOn(projectBidApi, 'getProjectGuaranteeInfoApi').mockResolvedValue({})
    vi.spyOn(projectBidApi, 'saveProjectGuaranteeApi').mockResolvedValue(9003)
    vi.spyOn(projectBidApi, 'submitProjectGuaranteeApi').mockResolvedValue(9003)
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  /* ------------------------------------------------------------------ */
  /* 一、保证金支付申请                                                   */
  /* ------------------------------------------------------------------ */

  describe('BailPayApplyView 保证金支付申请', () => {
    it('新建态：填写中徽标与保存/提交按钮，无回退/调度按钮', async () => {
      const wrapper = await mountView(BailPayApplyView, APPLICANT)

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const text = actionText(wrapper)
      expect(text).toContain('保存')
      expect(text).toContain('提交申请')
      expect(text).not.toContain('回退')
      expect(text).not.toContain('撤销')
      // 新建态默认万元旧视图未开启：标签为元口径（旧 data.oldViewMode 默认 false）
      expect(wrapper.text()).toContain('本项目转款合计(元)')
    })

    it('审批办理态：待办理徽标，渲染回退与调度提交按钮，保存按钮隐藏', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'

      const wrapper = await mountView(BailPayApplyView, ASSIGNEE)

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const text = actionText(wrapper)
      expect(text).toContain('回退')
      expect(text).toContain('提交')
      expect(text).not.toContain('保存')
      expect(text).not.toContain('提交申请')
    })

    it('归档态：已归档徽标且隐藏全部业务操作按钮', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'

      const wrapper = await mountView(BailPayApplyView, APPLICANT)

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const text = actionText(wrapper)
      expect(text).not.toContain('保存')
      expect(text).not.toContain('提交')
      expect(text).not.toContain('回退')
      expect(text).not.toContain('撤销')
      expect(text).not.toContain('撤回')
    })

    it('保存：触发 saveDepPayApi，载荷为扁平表单 + wfBaseMsg 四键 + 毫秒日期 + attachs', async () => {
      const wrapper = await mountView(BailPayApplyView, APPLICANT)
      const vm = wrapper.vm

      // 旧 initformInfo 前直接驱动表单字段（保存无校验，旧 :775-801）
      vm.form.wfId = 5
      vm.form.importance = '1'
      vm.form.bidName = '福厦高铁二标段'
      vm.form.openDate = '2026-06-01'
      vm.form.endDate = new Date(2026, 5, 20)
      vm.form.deposit = '50'
      vm.form.outName = '宏发路桥'
      vm.attachs?.push({ fileId: 1, fileName: '汇款单.pdf' })
      await flushPromises()

      const saveBtn = findButton(wrapper, '保存')
      await saveBtn!.trigger('click')
      await flushPromises()

      expect(projectBidApi.saveDepPayApi).toHaveBeenCalledTimes(1)
      const payload = lastPayload(projectBidApi.saveDepPayApi)
      // wfBaseMsg 四键（旧 :709-714，不含 wfInstId）
      expect(payload.wfBaseMsg).toEqual({
        wfId: 5,
        wfTitle: '张三_福厦高铁二标段_保证金支付申请',
        importance: '1',
        nextStaffId: ''
      })
      // 日期走 formatTimeStamp：字符串按旧语义解析、Date 实例取本地毫秒
      expect(payload.openDate).toBe(new Date('2026-06-01').getTime())
      expect(payload.endDate).toBe(new Date(2026, 5, 20).getTime())
      // attachs 挂载在载荷顶层
      expect(payload.attachs).toEqual([{ fileId: 1, fileName: '汇款单.pdf' }])
      // 删除 applyMan/applyDate（旧 :717-718）
      expect(payload.applyMan).toBeUndefined()
      expect(payload.applyDate).toBeUndefined()
      // 保存后回写 wfInstId（旧 :797）
      expect(vm.form.wfInstId).toBe('9001')
    })

    it('提交：空表单被「请选择项目」拦截，补齐后触发 submitDepPayApi', async () => {
      // 总公司（branch=2）口径：保证金配比说明展示且必填（旧 :165-171 与 :731-734）
      routeQuery.branch = '2'
      const wrapper = await mountView(BailPayApplyView, APPLICANT)
      const vm = wrapper.vm
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      const submitBtn = findButton(wrapper, '提交申请')
      await submitBtn!.trigger('click')
      await flushPromises()
      expect(warnSpy).toHaveBeenCalledWith('请选择项目！')
      expect(projectBidApi.submitDepPayApi).not.toHaveBeenCalled()

      // 补齐旧 rules 必填项（inName/inAccount/inBank 旧代码注释掉 required，不填亦可）
      vm.form.bidName = '福厦高铁二标段'
      vm.form.openDate = '2026-06-01'
      vm.form.depositType = '1'
      vm.form.deposit = '50'
      vm.form.bidAmount = '12000'
      vm.form.transferAmount = '50'
      vm.form.endDate = new Date(2026, 5, 20)
      vm.form.outName = '宏发路桥'
      vm.form.outAccount = '622201000001'
      vm.form.outBank = '中国银行福州分行'
      vm.form.depositDesc = '各方按 5:3:2 配比，利息归总公司'
      await flushPromises()

      await submitBtn!.trigger('click')
      await flushPromises()
      expect(projectBidApi.submitDepPayApi).toHaveBeenCalledTimes(1)
      const payload = lastPayload(projectBidApi.submitDepPayApi)
      expect(payload.wfBaseMsg).toEqual({
        wfId: '',
        wfTitle: '张三_福厦高铁二标段_保证金支付申请',
        importance: '1',
        nextStaffId: ''
      })
      expect(payload.depositDesc).toBe('各方按 5:3:2 配比，利息归总公司')
      expect(instApi.checkManTaskApi).toHaveBeenCalled()
    })

    it('提交：branch=1（分公司）跳过保证金配比说明校验；branch=2 时该字段必填', async () => {
      routeQuery.branch = '1'
      const wrapper = await mountView(BailPayApplyView, APPLICANT)
      const vm = wrapper.vm

      vm.form.bidName = '福厦高铁二标段'
      vm.form.openDate = '2026-06-01'
      vm.form.depositType = '1'
      vm.form.deposit = '50'
      vm.form.bidAmount = '12000'
      vm.form.transferAmount = '50'
      vm.form.endDate = new Date(2026, 5, 20)
      vm.form.outName = '宏发路桥'
      vm.form.outAccount = '622201000001'
      vm.form.outBank = '中国银行福州分行'
      // depositDesc 保持为空
      await flushPromises()

      await findButton(wrapper, '提交申请')!.trigger('click')
      await flushPromises()
      expect(projectBidApi.submitDepPayApi).toHaveBeenCalledTimes(1)

      // 分公司态不渲染保证金配比分节（旧 :165-171 v-if branch==2）
      expect(wrapper.text()).not.toContain('保证金配比情况说明')
    })

    it('提交：branch=2（总公司）时保证金配比说明为空被拦截', async () => {
      routeQuery.branch = '2'
      const wrapper = await mountView(BailPayApplyView, APPLICANT)
      const vm = wrapper.vm
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      vm.form.bidName = '福厦高铁二标段'
      vm.form.openDate = '2026-06-01'
      vm.form.depositType = '1'
      vm.form.deposit = '50'
      vm.form.bidAmount = '12000'
      vm.form.transferAmount = '50'
      vm.form.endDate = new Date(2026, 5, 20)
      vm.form.outName = '宏发路桥'
      vm.form.outAccount = '622201000001'
      vm.form.outBank = '中国银行福州分行'
      await flushPromises()

      // 总公司态渲染保证金配比分节
      expect(wrapper.text()).toContain('保证金配比情况说明')

      await findButton(wrapper, '提交申请')!.trigger('click')
      await flushPromises()
      expect(warnSpy).toHaveBeenCalledWith('请描述各方保证金的配比关系及利息情况')
      expect(projectBidApi.submitDepPayApi).not.toHaveBeenCalled()
    })

    it('选单回填：BidProjectSelectModal confirm 回填 bidId/bidName/bidAmount/openDate', async () => {
      const wrapper = await mountView(BailPayApplyView, APPLICANT)
      const vm = wrapper.vm

      const modal = wrapper.findComponent(BidProjectSelectModal)
      modal.vm.$emit('confirm', {
        bidId: 'B-001',
        projectName: '福厦高铁二标段',
        projectCost: 12000,
        bidOpenDate: '2026-06-01 00:00:00'
      })
      await flushPromises()

      expect(vm.form.bidId).toBe('B-001')
      expect(vm.form.bidName).toBe('福厦高铁二标段')
      expect(vm.form.bidAmount).toBe(12000)
      expect(vm.form.openDate).toBe('2026-06-01')
      // 旧 onProjectOk 回填后关闭弹窗
      expect(modal.props('visible')).toBe(false)
    })

    it('详情回填：oldViewMode 按 transferAmountType 切换 万元/元 标签，编辑态 endDate 转 Date', async () => {
      routeQuery.wfInstId = '10'
      vi.spyOn(projectBidApi, 'getDepPayApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '历史标题', importance: '0' },
        transferAmountType: 0,
        applyMan: 101,
        bidName: '福厦高铁二标段',
        openDate: '2026-06-01 00:00:00',
        applyDate: '2026-05-01 00:00:00',
        endDate: '2026-06-20 00:00:00',
        attachs: [{ fileId: 7, fileName: '旧汇款单.pdf' }]
      })

      const wrapper = await mountView(BailPayApplyView, APPLICANT)
      const vm = wrapper.vm

      // transferAmountType == 0 → 万元旧视图
      expect(wrapper.text()).toContain('本项目转款合计(万元)')
      expect(vm.form.openDate).toBe('2026-06-01')
      expect(vm.form.applyDate).toBe('2026-05-01')
      // 编辑态转 Date（旧 :618-624）
      expect(vm.form.endDate).toBeInstanceOf(Date)
      expect((vm.form.endDate as Date).getTime()).toBe(new Date('2026-06-20 00:00:00').getTime())
      expect(vm.attachs).toEqual([{ fileId: 7, fileName: '旧汇款单.pdf' }])
    })

    it('详情回填：只读态 endDate 格式化为文本，万元标签按 transferAmountType=1 走元口径', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'
      vi.spyOn(projectBidApi, 'getDepPayApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '历史标题', importance: '0' },
        transferAmountType: 1,
        applyMan: 101,
        endDate: '2026-06-20 00:00:00'
      })

      const wrapper = await mountView(BailPayApplyView, APPLICANT)
      const vm = wrapper.vm

      expect(wrapper.text()).toContain('本项目转款合计(元)')
      expect(vm.form.endDate).toBe('2026-06-20')
    })

    it('万元提示：投标保证金达 10000 时弹出提示弹窗（单位万元）', async () => {
      const wrapper = await mountView(BailPayApplyView, APPLICANT)
      const vm = wrapper.vm

      vm.form.deposit = 20000
      await flushPromises()

      const dialog = wrapper.findComponent(WanAmountTipDialog)
      expect(dialog.props('visible')).toBe(true)
      expect(dialog.props('unit')).toBe('万元')

      // 旧 ok-only 弹窗：确认后关闭
      dialog.vm.$emit('confirm')
      await flushPromises()
      expect(dialog.props('visible')).toBe(false)
    })

    it('打印按钮可见且触发 printWithFallback 主通道', async () => {
      const spies = setupPlatformTestSpies()
      const wrapper = await mountView(BailPayApplyView, APPLICANT)

      const printBtn = findButton(wrapper, '打印')
      expect(printBtn).toBeDefined()
      await printBtn!.trigger('click')
      await flushPromises()
      expect(spies.print.print).toHaveBeenCalledTimes(1)
    })

    it('归档只读态：转出/转入银行账号通过 OaSensitiveText 默认掩码展示', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'
      vi.spyOn(projectBidApi, 'getDepPayApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '历史标题', importance: '0' },
        applyMan: 101,
        outAccount: '6222021200018888888',
        inAccount: '6228480012345678901'
      })

      const wrapper = await mountView(BailPayApplyView, APPLICANT)
      const text = wrapper.text()
      expect(text).toContain('6222***********8888')
      expect(text).toContain('6228***********8901')
      expect(text).not.toContain('6222021200018888888')
      expect(text).not.toContain('6228480012345678901')
    })
  })

  /* ------------------------------------------------------------------ */
  /* 二、保证金返还申请                                                   */
  /* ------------------------------------------------------------------ */

  describe('BailBackApplyView 保证金返还申请', () => {
    it('新建态：填写中徽标与保存/提交按钮，无附件区域（旧表单无附件）', async () => {
      const wrapper = await mountView(BailBackApplyView, APPLICANT)

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const text = actionText(wrapper)
      expect(text).toContain('保存')
      expect(text).toContain('提交申请')
      expect(text).not.toContain('回退')
      expect(wrapper.text()).not.toContain('附件区域')
    })

    it('审批办理态：待办理徽标与回退/调度按钮；归档态隐藏全部业务按钮', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'
      const oprateWrapper = await mountView(BailBackApplyView, ASSIGNEE)
      expect(oprateWrapper.find('.status-badge').text()).toBe('待办理')
      expect(actionText(oprateWrapper)).toContain('回退')
      expect(actionText(oprateWrapper)).not.toContain('保存')

      for (const key of Object.keys(routeQuery)) delete routeQuery[key]
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'
      const archivedWrapper = await mountView(BailBackApplyView, APPLICANT)
      expect(archivedWrapper.find('.status-badge').text()).toBe('已归档')
      const archivedText = actionText(archivedWrapper)
      expect(archivedText).not.toContain('保存')
      expect(archivedText).not.toContain('回退')
      expect(archivedText).not.toContain('提交')
    })

    it('保存：载荷为扁平表单 + wfBaseMsg 四键 + backDate 毫秒，无 attachs 与 applyMan/applyDate', async () => {
      const wrapper = await mountView(BailBackApplyView, APPLICANT)
      const vm = wrapper.vm

      vm.form.wfId = 3
      vm.form.bidName = '福厦高铁二标段'
      vm.form.backAmount = '50'
      vm.form.backDate = new Date(2026, 6, 15)
      await flushPromises()

      await findButton(wrapper, '保存')!.trigger('click')
      await flushPromises()

      expect(projectBidApi.saveDepBackApi).toHaveBeenCalledTimes(1)
      const payload = lastPayload(projectBidApi.saveDepBackApi)
      expect(payload.wfBaseMsg).toEqual({
        wfId: 3,
        wfTitle: '张三_福厦高铁二标段_保证金返还申请',
        importance: '1',
        nextStaffId: ''
      })
      expect(payload.backDate).toBe(new Date(2026, 6, 15).getTime())
      expect(payload.attachs).toBeUndefined()
      expect(payload.applyMan).toBeUndefined()
      expect(payload.applyDate).toBeUndefined()
      expect(vm.form.wfInstId).toBe('9002')
    })

    it('提交：项目/保证金类型/返还金额/返还日期缺失时按旧规则逐项拦截', async () => {
      const wrapper = await mountView(BailBackApplyView, APPLICANT)
      const vm = wrapper.vm
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      await findButton(wrapper, '提交申请')!.trigger('click')
      await flushPromises()
      expect(warnSpy).toHaveBeenCalledWith('请选择项目！')

      vm.form.bidName = '福厦高铁二标段'
      await flushPromises()
      await findButton(wrapper, '提交申请')!.trigger('click')
      await flushPromises()
      expect(warnSpy).toHaveBeenCalledWith('请选择保证金类型')

      vm.form.depositType = '1'
      vm.form.backAmount = 'abc'
      await flushPromises()
      await findButton(wrapper, '提交申请')!.trigger('click')
      await flushPromises()
      expect(warnSpy).toHaveBeenCalledWith('返还金额必须为有效数字')

      vm.form.backAmount = '50'
      await flushPromises()
      await findButton(wrapper, '提交申请')!.trigger('click')
      await flushPromises()
      expect(warnSpy).toHaveBeenCalledWith('请选择返还日期')

      vm.form.backDate = new Date(2026, 6, 15)
      await flushPromises()
      await findButton(wrapper, '提交申请')!.trigger('click')
      await flushPromises()
      expect(projectBidApi.submitDepBackApi).toHaveBeenCalledTimes(1)
    })

    it('选单回填：BidProjectSelectModal confirm 回填 bidId/bidName/projectCode/projectCateName', async () => {
      const wrapper = await mountView(BailBackApplyView, APPLICANT)
      const vm = wrapper.vm

      wrapper.findComponent(BidProjectSelectModal).vm.$emit('confirm', {
        bidId: 'B-009',
        projectName: '福州绕城高速',
        projectCode: 'XM-2026-009',
        projectCateName: '市政工程'
      })
      await flushPromises()

      expect(vm.form.bidId).toBe('B-009')
      expect(vm.form.bidName).toBe('福州绕城高速')
      expect(vm.form.projectCode).toBe('XM-2026-009')
      expect(vm.form.projectCateName).toBe('市政工程')
    })

    it('详情回填：只读态 backDate 格式化为文本', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'
      vi.spyOn(projectBidApi, 'getDepBackApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 10, wfId: 2, wfTitle: '历史返还单', importance: '0' },
        bidName: '福州绕城高速',
        backDate: '2026-07-15 00:00:00',
        backAmount: 50
      })

      const wrapper = await mountView(BailBackApplyView, APPLICANT)
      const vm = wrapper.vm
      expect(vm.form.backDate).toBe('2026-07-15')
      expect(vm.form.wfTitle).toBe('历史返还单')
    })

    it('万元提示：返还金额达 10000 时弹出提示弹窗', async () => {
      const wrapper = await mountView(BailBackApplyView, APPLICANT)
      const vm = wrapper.vm

      vm.form.backAmount = 15000
      await flushPromises()
      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(true)
    })
  })

  /* ------------------------------------------------------------------ */
  /* 三、项目保函开具申请                                                 */
  /* ------------------------------------------------------------------ */

  describe('LetterOfGuaranteeApplyView 项目保函开具申请', () => {
    it('新建态：填写中徽标与保存/提交按钮，渲染六大分区与填表说明', async () => {
      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const text = actionText(wrapper)
      expect(text).toContain('保存')
      expect(text).toContain('提交申请')
      expect(text).not.toContain('回退')
      expect(wrapper.text()).toContain('保函开具要素')
      expect(wrapper.text()).toContain('保函费用')
      expect(wrapper.text()).toContain('农民工保函效期至少一年起')
    })

    it('审批办理态：待办理徽标与回退/调度按钮；归档态隐藏全部业务按钮', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'
      const oprateWrapper = await mountView(LetterOfGuaranteeApplyView, ASSIGNEE)
      expect(oprateWrapper.find('.status-badge').text()).toBe('待办理')
      expect(actionText(oprateWrapper)).toContain('回退')
      expect(actionText(oprateWrapper)).not.toContain('保存')

      for (const key of Object.keys(routeQuery)) delete routeQuery[key]
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'
      const archivedWrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      expect(archivedWrapper.find('.status-badge').text()).toBe('已归档')
      const archivedText = actionText(archivedWrapper)
      expect(archivedText).not.toContain('保存')
      expect(archivedText).not.toContain('回退')
      expect(archivedText).not.toContain('提交')
    })

    it('保存：载荷为 extend + attachList + wfBaseMsg 五键，空串转 null、日期转毫秒', async () => {
      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      const vm = wrapper.vm

      vm.form.wfInstId = 10
      vm.form.wfId = 4
      vm.form.projectName = '福厦高铁二标段'
      vm.form.projectId = 'P-1'
      vm.form.validityEndDate = '2027-06-30'
      vm.form.desiredIssuanceDate = '2026-07-01'
      vm.form.winningBidder = ''
      vm.form.requiresTransferIssuance = true
      vm.attachs?.push({ fileId: 3, fileName: '招标文件.pdf' })
      await flushPromises()

      await findButton(wrapper, '保存')!.trigger('click')
      await flushPromises()

      expect(projectBidApi.saveProjectGuaranteeApi).toHaveBeenCalledTimes(1)
      const payload = lastPayload(projectBidApi.saveProjectGuaranteeApi)
      // wfBaseMsg 五键（旧 :1136-1142，含 wfInstId，与保证金两表单四键不同）
      expect(payload.wfBaseMsg).toEqual({
        wfInstId: 10,
        wfId: 4,
        wfTitle: '张三_福厦高铁二标段_项目保函开具申请',
        importance: '1',
        nextStaffId: ''
      })
      const extend = payload.projectGuaranteeApplicationExtend as Record<string, unknown>
      expect(extend.projectName).toBe('福厦高铁二标段')
      expect(extend.projectId).toBe('P-1')
      // 空串转 null（旧「关键修复1」）
      expect(extend.winningBidder).toBeNull()
      // 日期判空后转毫秒（旧「关键修复2」）
      expect(extend.validityEndDate).toBe(new Date('2027-06-30').getTime())
      expect(extend.desiredIssuanceDate).toBe(new Date('2026-07-01').getTime())
      // 布尔值不受空串规则影响
      expect(extend.requiresTransferIssuance).toBe(true)
      // 删除 applyMan/applyDate
      expect(extend.applyMan).toBeUndefined()
      expect(extend.applyDate).toBeUndefined()
      // 附件挂 attachList（旧 initformInfo），extend 内亦残留一份（契约保留）
      expect(payload.attachList).toEqual([{ fileId: 3, fileName: '招标文件.pdf' }])
      expect(extend.attachs).toEqual([{ fileId: 3, fileName: '招标文件.pdf' }])
      expect(vm.form.wfInstId).toBe('9003')
    })

    it('提交：未选项目被「请选择项目」拦截，选项目后触发 submitProjectGuaranteeApi', async () => {
      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      const vm = wrapper.vm
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      await findButton(wrapper, '提交申请')!.trigger('click')
      await flushPromises()
      expect(warnSpy).toHaveBeenCalledWith('请选择项目！')
      expect(projectBidApi.submitProjectGuaranteeApi).not.toHaveBeenCalled()

      vm.form.projectName = '福厦高铁二标段'
      vm.form.projectId = 'P-1'
      await flushPromises()
      await findButton(wrapper, '提交申请')!.trigger('click')
      await flushPromises()
      expect(projectBidApi.submitProjectGuaranteeApi).toHaveBeenCalledTimes(1)
    })

    it('选单回填：BuildProjectSelectModal(flag=2) confirm 回填项目六项', async () => {
      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      const vm = wrapper.vm

      const modal = wrapper.findComponent(BuildProjectSelectModal)
      expect(modal.props('flag')).toBe(2)
      modal.vm.$emit('confirm', {
        projectId: 'P-77',
        projectName: '漳州跨海大桥',
        provinceName: '福建省',
        cityName: '漳州市',
        bidDate: '2026-03-10 00:00:00',
        bidPrice: 88000,
        period: '24个月'
      })
      await flushPromises()

      expect(vm.form.projectId).toBe('P-77')
      expect(vm.form.projectName).toBe('漳州跨海大桥')
      expect(vm.form.projectAddress).toBe('福建省漳州市')
      expect(vm.form.bidDate).toBe('2026-03-10 00:00:00')
      expect(vm.form.bidPrice).toBe(88000)
      expect(vm.form.period).toBe('24个月')
    })

    it('联动：界面输入保函金额自动换算占比，且输入值进入 composable 表单', async () => {
      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      const vm = wrapper.vm

      vm.form.projectId = 'P-1'
      vm.form.bidPrice = 100
      await flushPromises()

      // 经 FlowFieldGrid 内建数字输入触发 update:modelValue + change（旧 @input 链路）
      await wrapper.find('#field-guaranteeAmountYuan').setValue('1000000')
      await flushPromises()

      // 输入值合并进 composable 闭包内的 reactive 表单（非视图层副本）
      expect(vm.form.guaranteeAmountYuan).toBe('1000000')
      // 旧 computeRatio：(1000000/100)/100 = 100（百分比形式，:1005-1010）
      expect(vm.form.amountToBidRatioPercent).toBe(100)
    })

    it('联动：未选项目时输入业务字段告警并清空（旧 checkProjectIdAndWarn）', async () => {
      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      const vm = wrapper.vm
      const warnSpy = vi.spyOn(ElMessage, 'warning')

      // projectId 为空时输入中标人：告警并清空（旧 :943-952）
      await wrapper.find('#field-winningBidder').setValue('宏发路桥集团')
      await flushPromises()

      expect(warnSpy).toHaveBeenCalledWith('请先选择保函开具的相关项目')
      expect(vm.form.winningBidder).toBe('')

      // 选项目后同样输入不再被拦截
      vm.form.projectId = 'P-1'
      await flushPromises()
      await wrapper.find('#field-winningBidder').setValue('宏发路桥集团')
      await flushPromises()
      expect(vm.form.winningBidder).toBe('宏发路桥集团')
    })

    it('联动：界面输入押金/手续费按旧公式计算比例与总费用', async () => {
      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      const vm = wrapper.vm

      vm.form.projectId = 'P-1'
      vm.form.guaranteeAmountYuan = 1000000
      await flushPromises()

      await wrapper.find('#field-depositAmountYuan').setValue('100000')
      await flushPromises()
      // 旧 computeRatio 原样复刻：(100000/1000000)/100 = 0.001（分母按万元口径除 100，
      // 保函押金/保函金额两侧均为元，此处为旧代码疑似问题，见任务汇报，行为保持原样）
      expect(vm.form.depositRatioPercent).toBe(0.001)

      await wrapper.find('#field-handlingFeeYuan').setValue('5000')
      await flushPromises()
      expect(vm.form.totalCostYuan).toBe(5000)

      await wrapper.find('#field-additionalFeesYuan').setValue('1200')
      await flushPromises()
      expect(vm.form.totalCostYuan).toBe(6200)
    })

    it('联动：有效期类型二选一字段的条件渲染与互相清空', async () => {
      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      const vm = wrapper.vm

      // 默认两个条件字段均不渲染（旧 validityType 初始 null）
      expect(wrapper.find('#field-guaranteeDurationDays').exists()).toBe(false)
      expect(wrapper.text()).not.toContain('保函有效期(截止时间)')

      // 按时长：渲染时长字段，经分区事件切换类型清空截止日期（旧 :924-935）
      vm.form.projectId = 'P-1'
      vm.form.validityType = 'duration'
      vm.form.validityEndDate = '2027-06-30'
      await flushPromises()
      expect(wrapper.find('#field-guaranteeDurationDays').exists()).toBe(true)

      wrapper
        .findComponent(GuaranteeElementsSection)
        .vm.$emit('field-change', 'validityType', 'end_date')
      await flushPromises()
      expect(vm.form.guaranteeDurationDays).toBe('')
      expect(wrapper.find('#field-guaranteeDurationDays').exists()).toBe(false)
      expect(wrapper.text()).toContain('保函有效期(截止时间)')

      wrapper
        .findComponent(GuaranteeElementsSection)
        .vm.$emit('field-change', 'validityType', 'duration')
      await flushPromises()
      expect(vm.form.validityEndDate).toBe('')
      expect(wrapper.find('#field-guaranteeDurationDays').exists()).toBe(true)
    })

    it('金额提示：保函开具金额达 1 亿元（单位为元）才弹提示', async () => {
      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      const vm = wrapper.vm

      vm.form.guaranteeAmountYuan = 50000
      await flushPromises()
      expect(wrapper.findComponent(WanAmountTipDialog).props('visible')).toBe(false)

      vm.form.guaranteeAmountYuan = 100000000
      await flushPromises()
      const dialog = wrapper.findComponent(WanAmountTipDialog)
      expect(dialog.props('visible')).toBe(true)
      expect(dialog.props('unit')).toBe('元')
    })

    it('详情回填：extend 与 attachList 回填，日期字段格式化', async () => {
      routeQuery.wfInstId = '10'
      vi.spyOn(projectBidApi, 'getProjectGuaranteeInfoApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 10, wfId: 4, wfTitle: '历史保函单', importance: '0' },
        projectGuaranteeApplicationExtend: {
          wfInstId: 10,
          projectName: '漳州跨海大桥',
          projectId: 'P-77',
          validityType: 'end_date',
          validityEndDate: '2027-06-30 00:00:00',
          desiredIssuanceDate: '2026-07-01 00:00:00',
          applyDate: '2026-06-01 00:00:00'
        },
        attachList: [{ fileId: 5, fileName: '中标通知书.pdf' }]
      })

      const wrapper = await mountView(LetterOfGuaranteeApplyView, APPLICANT)
      const vm = wrapper.vm

      expect(vm.form.projectName).toBe('漳州跨海大桥')
      expect(vm.form.validityType).toBe('end_date')
      expect(vm.form.validityEndDate).toBe('2027-06-30')
      expect(vm.form.desiredIssuanceDate).toBe('2026-07-01')
      expect(vm.form.applyDate).toBe('2026-06-01')
      expect(vm.attachs).toEqual([{ fileId: 5, fileName: '中标通知书.pdf' }])
      expect(wrapper.text()).toContain('保函有效期(截止时间)')
    })
  })

  /* ------------------------------------------------------------------ */
  /* 四、纯函数层（旧公式与校验规则复刻）                                   */
  /* ------------------------------------------------------------------ */

  describe('bailGuaranteePure 纯函数', () => {
    it('computeRatioPercent / computeTotalCostYuan 复刻旧公式', () => {
      // 旧 computeRatio（:1005-1010）：(分子/分母)/100，保留 6 位小数
      expect(computeRatioPercent(1000000, 100)).toBe(100)
      // 保函押金/保函金额两侧均为元，旧代码仍按「分母万元」口径除 100，得 0.001
      // （疑似问题已登记，行为原样复刻）
      expect(computeRatioPercent(100000, 1000000)).toBe(0.001)
      expect(computeRatioPercent(1, 3)).toBe(0.003333)
      // 无效输入返回 null
      expect(computeRatioPercent('', 100)).toBeNull()
      expect(computeRatioPercent(10, 0)).toBeNull()
      expect(computeRatioPercent(-1, 100)).toBeNull()
      expect(computeRatioPercent('abc', 'def')).toBeNull()

      // 旧 calculateTotalCost（:937-941）：手续费 + 交通/撤销费，空值按 0
      expect(computeTotalCostYuan(5000, 1200)).toBe(6200)
      expect(computeTotalCostYuan('', '')).toBe(0)
      expect(computeTotalCostYuan('5000', '')).toBe(5000)
    })

    it('resolveGuaranteeFieldEffects 复刻各字段联动与正数校验', () => {
      // 保函金额 → 占比换算
      expect(
        resolveGuaranteeFieldEffects('guaranteeAmountYuan', {
          guaranteeAmountYuan: 1000000,
          bidPrice: 100
        }).patch
      ).toEqual({ amountToBidRatioPercent: 100 })

      // 保函押金 → 正数校验 + 押金比例换算
      const depositEffect = resolveGuaranteeFieldEffects('depositAmountYuan', {
        depositAmountYuan: 100000,
        guaranteeAmountYuan: 1000000
      })
      expect(depositEffect.patch).toEqual({ depositRatioPercent: 0.001 })
      expect(depositEffect.warning).toBeUndefined()

      // 非正数押金：告警并清空，比例同时清空
      const invalidEffect = resolveGuaranteeFieldEffects('depositAmountYuan', {
        depositAmountYuan: -5,
        guaranteeAmountYuan: 1000000
      })
      expect(invalidEffect.warning).toBe('请输入大于0的有效数值')
      expect(invalidEffect.patch.depositAmountYuan).toBe('')
      expect(invalidEffect.patch.depositRatioPercent).toBe('')

      // 手续费/其他费用 → 总费用合计
      expect(
        resolveGuaranteeFieldEffects('handlingFeeYuan', {
          handlingFeeYuan: 5000,
          additionalFeesYuan: 1200
        }).patch
      ).toEqual({ totalCostYuan: 6200 })

      // 有效期类型切换 → 清空另一字段
      expect(
        resolveGuaranteeFieldEffects('validityType', {
          validityType: 'duration',
          validityEndDate: '2027-06-30',
          guaranteeDurationDays: '12个月'
        }).patch
      ).toEqual({ validityEndDate: '' })
      expect(
        resolveGuaranteeFieldEffects('validityType', {
          validityType: 'end_date',
          validityEndDate: '2027-06-30',
          guaranteeDurationDays: '12个月'
        }).patch
      ).toEqual({ guaranteeDurationDays: '' })
    })

    it('校验规则与辅助函数复刻旧语义', () => {
      // 旧 validateAndSetPositiveInteger（:954-966）：必须大于 0，0 与 '0.00' 均不通过
      expect(isPositiveAmount(100)).toBe(true)
      expect(isPositiveAmount('100')).toBe(true)
      expect(isPositiveAmount(0)).toBe(false)
      expect(isPositiveAmount('0')).toBe(false)
      expect(isPositiveAmount('0.00')).toBe(false)
      expect(isPositiveAmount(-1)).toBe(false)

      // 保证金支付：分支 1 跳过 depositDesc
      const baseForm = {
        bidName: '项目',
        wfTitle: '标题',
        openDate: '2026-06-01',
        depositType: '1',
        deposit: '50',
        bidAmount: '12000',
        transferAmount: '50',
        endDate: '2026-06-20',
        outName: '宏发',
        outAccount: '6222',
        outBank: '中国银行',
        depositDesc: ''
      }
      expect(validateBailPayForm({ ...baseForm }, '1').valid).toBe(true)
      // 旧 is_positive：值为 0 时放行（validator.js:85 backVal == 0）
      expect(validateBailPayForm({ ...baseForm, deposit: '0' }, '1').valid).toBe(true)
      expect(validateBailPayForm({ ...baseForm }, '2')).toEqual({
        valid: false,
        message: '请描述各方保证金的配比关系及利息情况'
      })
      expect(validateBailPayForm({ ...baseForm, bidName: '' }, '2')).toEqual({
        valid: false,
        message: '请选择项目！'
      })
      expect(validateBailPayForm({ ...baseForm, deposit: '-1' }, '1')).toEqual({
        valid: false,
        message: '投标保证金必须为有效数字'
      })

      // 保证金返还：按旧插入顺序逐项拦截
      expect(validateBailBackForm({})).toEqual({ valid: false, message: '请选择项目！' })
      expect(validateBailBackForm({ bidName: '项目' })).toEqual({
        valid: false,
        message: '标题不能为空'
      })
      expect(validateBailBackForm({ bidName: '项目', wfTitle: '标题', depositType: '1' })).toEqual({
        valid: false,
        message: '返还金额必须为有效数字'
      })

      // 保函：仅项目必填（旧 min_value/integer/numeric 规则在旧 validator 中无实现）
      expect(validateGuaranteeForm({})).toEqual({ valid: false, message: '请选择项目！' })
      expect(validateGuaranteeForm({ projectName: '项目' }).valid).toBe(true)

      // oldViewMode：''/0/'0' 为万元旧视图（旧 :614）
      expect(isOldViewMode('')).toBe(true)
      expect(isOldViewMode(0)).toBe(true)
      expect(isOldViewMode('0')).toBe(true)
      expect(isOldViewMode(1)).toBe(false)
      expect(isOldViewMode(undefined)).toBe(false)

      // 保函提交侧日期：空值 null，否则毫秒
      expect(toTimestampOrNull('')).toBeNull()
      expect(toTimestampOrNull(null)).toBeNull()
      expect(toTimestampOrNull('2027-06-30')).toBe(new Date('2027-06-30').getTime())

      // 防回归：取消勾选转开清空目标银行名称，清空有效期类型同步清空时长与截止日期
      expect(
        resolveGuaranteeFieldEffects('requiresTransferIssuance', {
          requiresTransferIssuance: false,
          transferringBankName: '中国银行福州分行'
        }).patch
      ).toEqual({ transferringBankName: '' })
      expect(
        resolveGuaranteeFieldEffects('validityType', {
          validityType: null,
          validityEndDate: '2027-06-30',
          guaranteeDurationDays: '12个月'
        }).patch
      ).toEqual({ validityEndDate: '', guaranteeDurationDays: '' })
    })
  })
})
