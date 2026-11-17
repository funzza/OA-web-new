import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import InterTransferApplyView from '@/modules/flow/fin-expense/views/InterTransferApplyView.vue'
import ExpenseApprovalView from '@/modules/flow/fin-expense/views/ExpenseApprovalView.vue'
import { flowFinExpenseRoutes } from '@/modules/flow/fin-expense/routes'
import {
  useInterTransferForm,
  validateInterTransfer
} from '@/modules/flow/fin-expense/composables/useInterTransferForm'
import {
  useExpenseApprovalForm,
  validateExpenseApproval,
  validateExpenseApprovalForSubmit,
  shouldRevertPayTypeSelection
} from '@/modules/flow/fin-expense/composables/useExpenseApprovalForm'
import { useAuthStore } from '@/stores/auth'
import * as finExpenseApi from '@/api/flow/fin-expense'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import type {
  InterTransferFormModel,
  ExpenseApprovalFormModel
} from '@/modules/flow/fin-expense/types'

interface TransferVm {
  form: InterTransferFormModel
}
interface ExpenseVm {
  form: ExpenseApprovalFormModel
}

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn() })
}))

function fillInterTransfer(form: InterTransferFormModel) {
  form.openAccountName = '甲公司'
  form.outBankName = '工商银行'
  form.outAccount = '62220001'
  form.outMoney = '1000'
  form.inOpenAccountName = '乙公司'
  form.inBankName = '建设银行'
  form.inAccount = '62220002'
  form.inMoney = '1000'
  form.purpose = '资金周转'
  form.remark = '内部调拨'
}

function fillExpenseApproval(form: ExpenseApprovalFormModel) {
  form.applyManName = '张三'
  form.payTypes = ['1']
  form.payCompanys = ['2']
  form.payMoney = '500'
  form.payMonth = '2024-03'
  form.outName = '丙公司'
  form.outAccount = '62220003'
  form.outBank = '中国银行'
  form.remark = '费用支付'
  form.isProject = '1'
  form.bidId = 'B1'
  form.projectName = '项目甲'
  form.projectCode = 'PC1'
}

describe('T-0052 分片 A：内转资金申请 + 费用审批单', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '1001',
      userName: '张三',
      orgId: '2001',
      orgName: '财务部',
      entId: '1'
    } as never

    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockImplementation((keyCode: string) => {
      if (keyCode === 'payTypeList') {
        return Promise.resolve([
          { keyValue: '1', valueName: '社保' },
          { keyValue: '3', valueName: '五险' },
          { keyValue: '6', valueName: '在途' }
        ] as never)
      }
      if (keyCode === 'payCompany') {
        return Promise.resolve([{ keyValue: '2', valueName: '甲公司' }] as never)
      }
      return Promise.resolve([] as never)
    })
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({ list: [], total: 0 } as never)
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false as never)
    vi.spyOn(finExpenseApi, 'saveInterTransferApi').mockResolvedValue({ wfInstId: 1 } as never)
    vi.spyOn(finExpenseApi, 'submitInterTransferApi').mockResolvedValue({ wfInstId: 1 } as never)
    vi.spyOn(finExpenseApi, 'saveExpApprovalApi').mockResolvedValue({ wfInstId: 1 } as never)
    vi.spyOn(finExpenseApi, 'submitExpApprovalApi').mockResolvedValue({ wfInstId: 1 } as never)
  })

  /* ---------------- 内转资金申请 · composable 逻辑 ---------------- */
  describe('内转资金申请 · composable 逻辑', () => {
    it('wfTitle 计算为四段拼接', () => {
      const { form, defWfTitle } = useInterTransferForm()
      form.applyManName = '张三'
      form.inOpenAccountName = '乙公司'
      form.inMoney = '100'
      expect(defWfTitle.value).toBe('张三_乙公司_金额:100(元)_内转资金申请')
    })

    it('必填校验：逐条缺失返回对应文案，全填通过', () => {
      const { form } = useInterTransferForm()
      expect(validateInterTransfer(form)).toBe('汇出开户单位名称不能为空')
      form.openAccountName = '甲公司'
      expect(validateInterTransfer(form)).toBe('转出银行名称不能为空')
      form.outBankName = '工行'
      expect(validateInterTransfer(form)).toBe('汇出账号不能为空')
      form.outAccount = '6222'
      expect(validateInterTransfer(form)).toBe('汇出金额必须为有效数字')
      form.outMoney = '100'
      expect(validateInterTransfer(form)).toBe('汇入开户单位名称不能为空')
      form.inOpenAccountName = '乙公司'
      expect(validateInterTransfer(form)).toBe('转入银行名称不能为空')
      form.inBankName = '建行'
      expect(validateInterTransfer(form)).toBe('汇入账号不能为空')
      form.inAccount = '6223'
      expect(validateInterTransfer(form)).toBe('汇入金额必须为有效数字')
      form.inMoney = '100'
      expect(validateInterTransfer(form)).toBe('用途不能为空')
      form.purpose = '周转'
      expect(validateInterTransfer(form)).toBe('备注不能为空')
      form.remark = '调拨'
      expect(validateInterTransfer(form)).toBe('')
    })

    it('载荷组装：扁平值 + 内嵌 4 键 wfBaseMsg + delete applyMan/applyDate + attachs', () => {
      const { form, buildPayload } = useInterTransferForm()
      form.wfId = 'W1'
      form.applyManName = '张三'
      form.inOpenAccountName = '乙公司'
      form.inMoney = '100'
      form.openAccountName = '甲公司'
      const payload = buildPayload()
      expect(payload.applyMan).toBeUndefined()
      expect(payload.applyDate).toBeUndefined()
      expect(payload.openAccountName).toBe('甲公司')
      expect(payload.wfBaseMsg).toEqual({
        wfId: 'W1',
        wfTitle: '张三_乙公司_金额:100(元)_内转资金申请',
        importance: '1',
        nextStaffId: null
      })
      expect(payload.attachs).toEqual([])
    })

    it('详情回填：扁平 DTO 路径，applyDate 格式化、attachs 取 res.attachs', async () => {
      routeQuery.wfInstId = '888'
      vi.spyOn(finExpenseApi, 'getInterTransferApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 888, importance: '2' },
        openAccountName: '甲公司',
        outMoney: '100',
        inMoney: '200',
        applyDate: 1700000000000,
        attachs: [{ fileId: 'f1', fileName: 'a.pdf' }]
      } as never)
      const { form, attaches, init } = useInterTransferForm()
      await init()
      expect(form.importance).toBe('2')
      expect(form.openAccountName).toBe('甲公司')
      expect(form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(attaches.value).toEqual([{ fileId: 'f1', fileName: 'a.pdf' }])
    })
  })

  /* ---------------- 费用审批单 · composable 逻辑 ---------------- */
  describe('费用审批单 · composable 逻辑', () => {
    it('wfTitle 计算：isProject=1 带项目名，isProject=0 为双下划线', () => {
      const { form, defWfTitle } = useExpenseApprovalForm()
      form.applyManName = '张三'
      form.isProject = '1'
      form.projectName = '项目甲'
      expect(defWfTitle.value).toBe('张三_项目甲_费用审批单（不用于费用报销）')
      form.isProject = '0'
      expect(defWfTitle.value).toBe('张三__费用审批单（不用于费用报销）')
    })

    it('通用必填校验：逐条缺失返回对应文案，bidId 仅 isProject=1 时必填', () => {
      const { form } = useExpenseApprovalForm()
      expect(validateExpenseApproval(form)).toBe('付款类型不能为空')
      form.payTypes = ['1']
      expect(validateExpenseApproval(form)).toBe('付款单位不能为空')
      form.payCompanys = ['2']
      expect(validateExpenseApproval(form)).toBe('付款金额必须为有效数字')
      form.payMoney = '500'
      expect(validateExpenseApproval(form)).toBe('付款日期不能为空')
      form.payMonth = '2024-03'
      expect(validateExpenseApproval(form)).toBe('收款单位不能为空')
      form.outName = '丙'
      expect(validateExpenseApproval(form)).toBe('收款单位账号不能为空')
      form.outAccount = '6222'
      expect(validateExpenseApproval(form)).toBe('收款单位开户行不能为空')
      form.outBank = '中行'
      expect(validateExpenseApproval(form)).toBe('备注不能为空')
      form.remark = '备注'
      // isProject 默认 '1'，bidId 为空 → 请选择项目
      expect(validateExpenseApproval(form)).toBe('请选择项目！')
      form.bidId = 'B1'
      expect(validateExpenseApproval(form)).toBe('')
      // isProject=0 时 bidId 不再必填
      form.isProject = '0'
      form.bidId = ''
      expect(validateExpenseApproval(form)).toBe('')
    })

    it('提交前校验：按 projectName/payTypes/payCompanys 顺序，再跑通用必填', () => {
      const { form } = useExpenseApprovalForm()
      form.isProject = '1'
      form.projectName = ''
      expect(validateExpenseApprovalForSubmit(form)).toBe('请选择项目！')
      form.projectName = '项目甲'
      form.payTypes = []
      expect(validateExpenseApprovalForSubmit(form)).toBe('请选择付款类型！')
      form.payTypes = ['1']
      form.payCompanys = []
      expect(validateExpenseApprovalForSubmit(form)).toBe('请选择付款单位！')
      form.payCompanys = ['2']
      // 三条额外校验通过后落入通用必填：payMoney 为空
      expect(validateExpenseApprovalForSubmit(form)).toBe('付款金额必须为有效数字')
    })

    it('付款类型互斥：含 3 或 6 且多选时回退，单选/普通多选不动', () => {
      expect(shouldRevertPayTypeSelection(['1', '3'])).toBe(true)
      expect(shouldRevertPayTypeSelection(['1', '6'])).toBe(true)
      expect(shouldRevertPayTypeSelection([3, 1])).toBe(true)
      expect(shouldRevertPayTypeSelection(['3'])).toBe(false)
      expect(shouldRevertPayTypeSelection(['1', '2'])).toBe(false)

      const { form, handlePayTypeChange } = useExpenseApprovalForm()
      const warnSpy = vi.spyOn(ElMessage, 'warning')
      form.payTypes = ['1', '3']
      handlePayTypeChange(['1', '3'])
      expect(warnSpy).toHaveBeenCalledWith('请先取消已选类别！(五险/在途类付款需单独申请)')
      expect(form.payTypes).toEqual(['1'])

      warnSpy.mockClear()
      form.payTypes = ['1', '2']
      handlePayTypeChange(['1', '2'])
      expect(warnSpy).not.toHaveBeenCalled()
      expect(form.payTypes).toEqual(['1', '2'])
    })

    it('载荷组装：finexpense(wfCode/payMonth 时间戳/delete applyManName,applyDate) + 5 键 wfBaseMsg + 顶层透传', () => {
      const { form, buildPayload } = useExpenseApprovalForm()
      form.applyManName = '张三'
      form.isProject = '1'
      form.projectName = '项目甲'
      form.payTypes = ['1']
      form.payCompanys = ['2']
      form.payMoney = '500'
      form.payMonth = '2024-03'
      form.outName = '丙'
      const payload = buildPayload()
      expect(payload.finexpense.wfCode).toBe('finexpense')
      expect(payload.finexpense.applyManName).toBeUndefined()
      expect(payload.finexpense.applyDate).toBeUndefined()
      expect(payload.finexpense.payMonth).toBe(new Date('2024-03').getTime())
      expect(payload.wfBaseMsg.isHide).toBeUndefined()
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_项目甲_费用审批单（不用于费用报销）')
      expect(payload.fileInfos).toEqual([])
      expect(payload.payTypes).toEqual(['1'])
      expect(payload.payCompanys).toEqual(['2'])
    })

    it('详情回填：finexpense 实体 + 顶层 payTypes/payCompanys + fileInfos + 日期格式化', async () => {
      routeQuery.wfInstId = '999'
      vi.spyOn(finExpenseApi, 'getExpApprovalApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 999 },
        finexpense: {
          isProject: '1',
          bidId: 'B1',
          projectName: '项目甲',
          projectCode: 'PC1',
          payMoney: '500',
          applyDate: 1700000000000,
          payMonth: 1700000000000
        },
        fileInfos: [{ fileId: 'f2', fileName: 'b.pdf' }],
        payTypes: ['1', '3'],
        payCompanys: ['2']
      } as never)
      const { form, attaches, init } = useExpenseApprovalForm()
      await init()
      expect(form.projectName).toBe('项目甲')
      expect(form.projectCode).toBe('PC1')
      expect(form.bidId).toBe('B1')
      expect(form.payTypes).toEqual(['1', '3'])
      expect(form.payCompanys).toEqual(['2'])
      expect(attaches.value).toEqual([{ fileId: 'f2', fileName: 'b.pdf' }])
      expect(form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(form.payMonth).toMatch(/^\d{4}-\d{2}$/)
      expect(form.isProjectName).toBe('是')
    })

    it('详情回填：后端 isProject 为 Integer 1 时规范化为字符串，isProjectName 派生为「是」', async () => {
      routeQuery.wfInstId = '999'
      vi.spyOn(finExpenseApi, 'getExpApprovalApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 999 },
        finexpense: { isProject: 1, bidId: 'B1', projectName: '项目甲' }
      } as never)
      const { form, init } = useExpenseApprovalForm()
      await init()
      // el-select 选项值为字符串 '1'/'0'（旧 b-form-select :71-75），必须规范化后才能匹配到 label
      expect(form.isProject).toBe('1')
      expect(form.isProjectName).toBe('是')
      expect(form.bidId).toBe('B1')
    })

    it('详情回填：后端 isProject 为 Integer 0 时规范化为字符串，isProjectName 派生为「否」', async () => {
      routeQuery.wfInstId = '999'
      vi.spyOn(finExpenseApi, 'getExpApprovalApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 999 },
        finexpense: { isProject: 0 }
      } as never)
      const { form, init } = useExpenseApprovalForm()
      await init()
      expect(form.isProject).toBe('0')
      expect(form.isProjectName).toBe('否')
    })

    it('详情回填：后端 isProject 为空串 ""（Jackson2Object null 序列化）时兜底为 "1"', async () => {
      routeQuery.wfInstId = '999'
      vi.spyOn(finExpenseApi, 'getExpApprovalApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 999 },
        finexpense: { isProject: '' }
      } as never)
      const { form, init } = useExpenseApprovalForm()
      await init()
      expect(form.isProject).toBe('1')
      expect(form.isProjectName).toBe('是')
    })

    it('Live-1 防回归：flowFinExpenseRoutes 全部 8 条路由均配置 skipMenuAuth: true', () => {
      expect(flowFinExpenseRoutes).toHaveLength(8)
      for (const route of flowFinExpenseRoutes) {
        expect(route.meta?.skipMenuAuth).toBe(true)
      }
    })

    it('isProject 切为否时清空项目相关字段', () => {
      const { form, handleIsProjectChange } = useExpenseApprovalForm()
      form.bidId = 'B1'
      form.projectName = '项目甲'
      form.projectCode = 'PC1'
      handleIsProjectChange('0')
      expect(form.isProject).toBe('0')
      expect(form.isProjectName).toBe('否')
      expect(form.bidId).toBe('')
      expect(form.projectName).toBe('')
      expect(form.projectCode).toBe('')
    })
  })

  /* ---------------- 视图层 ---------------- */
  describe('内转资金申请视图', () => {
    it('新建模式初始化申请人/日期并渲染标题与关键字段标签', async () => {
      const wrapper = mount(InterTransferApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const vm = wrapper.vm as unknown as TransferVm
      expect(wrapper.text()).toContain('内转资金申请')
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(wrapper.text()).toContain('开户单位名称')
      expect(wrapper.text()).toContain('转出银行名称')
      expect(wrapper.text()).toContain('金额（元）')
      expect(wrapper.text()).toContain('用途')
    })

    it('编辑态显示保存/提交，归档态不显示（打印常驻）', async () => {
      const wrapper = mount(InterTransferApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      expect(wrapper.findAll('button').find((b) => b.text().includes('保存'))).toBeDefined()
      expect(wrapper.findAll('button').find((b) => b.text().includes('提交申请'))).toBeDefined()

      routeQuery.isH = '1'
      routeQuery.wfInstId = '777'
      vi.spyOn(finExpenseApi, 'getInterTransferApi').mockResolvedValue({
        wfBaseMsg: { wfInstId: 777 },
        openAccountName: '甲公司'
      } as never)
      const archived = mount(InterTransferApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      expect(archived.findAll('button').find((b) => b.text().includes('保存'))).toBeUndefined()
      expect(archived.findAll('button').find((b) => b.text().includes('提交申请'))).toBeUndefined()
      expect(archived.findAll('button').find((b) => b.text().includes('打印'))).toBeDefined()
    })

    it('点击保存调用 saveInterTransferApi 且参数形状正确', async () => {
      const saveSpy = vi
        .spyOn(finExpenseApi, 'saveInterTransferApi')
        .mockResolvedValue({ wfInstId: 123 })
      const wrapper = mount(InterTransferApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const vm = wrapper.vm as unknown as TransferVm
      fillInterTransfer(vm.form)
      await flushPromises()
      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn!.trigger('click')
      await flushPromises()
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          openAccountName: '甲公司',
          outMoney: '1000',
          inMoney: '1000',
          wfBaseMsg: expect.objectContaining({ wfTitle: expect.any(String) })
        })
      )
    })

    it('保存不执行业务校验：空表单点击保存仍调用保存接口', async () => {
      const saveSpy = vi
        .spyOn(finExpenseApi, 'saveInterTransferApi')
        .mockResolvedValue({ wfInstId: 1 })
      const wrapper = mount(InterTransferApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      // 不填任何字段直接点保存：对齐旧 onSave 无校验，接口仍被调用
      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn!.trigger('click')
      await flushPromises()
      expect(saveSpy).toHaveBeenCalled()
    })

    it('点击提交调用 submitInterTransferApi 且参数形状正确', async () => {
      const submitSpy = vi
        .spyOn(finExpenseApi, 'submitInterTransferApi')
        .mockResolvedValue({ wfInstId: 123 })
      const wrapper = mount(InterTransferApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const vm = wrapper.vm as unknown as TransferVm
      fillInterTransfer(vm.form)
      await flushPromises()
      const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
      await submitBtn!.trigger('click')
      await flushPromises()
      expect(submitSpy).toHaveBeenCalledWith(expect.objectContaining({ openAccountName: '甲公司' }))
    })
  })

  describe('费用审批单视图', () => {
    it('新建模式初始化部门并渲染填表说明与字典选项', async () => {
      const wrapper = mount(ExpenseApprovalView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const vm = wrapper.vm as unknown as ExpenseVm
      expect(wrapper.text()).toContain('费用审批单（不用于费用报销）')
      expect(vm.form.orgName).toBe('财务部')
      expect(wrapper.text()).toContain('是否与项目关联')
      expect(wrapper.text()).toContain('社保')
      expect(wrapper.text()).toContain('五险')
      expect(wrapper.text()).toContain('甲公司')
      // 填表说明（旧 :203-210）
      expect(wrapper.text()).toContain('税金款上传未结清税款截图')
    })

    it('isProject 切换时项目字段显隐', async () => {
      const wrapper = mount(ExpenseApprovalView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const vm = wrapper.vm as unknown as ExpenseVm
      // 默认 isProject='1' → 项目字段可见
      expect(wrapper.find('.project-select-input').exists()).toBe(true)
      vm.form.isProject = '0'
      await flushPromises()
      expect(wrapper.find('.project-select-input').exists()).toBe(false)
    })

    it('项目弹窗确认后写入 bidId/projectCode/projectName', async () => {
      const wrapper = mount(ExpenseApprovalView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const dialog = wrapper.findComponent({ name: 'FinExpenseBidProjectSelectDialog' })
      expect(dialog.exists()).toBe(true)
      dialog.vm.$emit('confirm', { bidId: 'B9', projectCode: 'PC9', projectName: '漳州跨海大桥' })
      await flushPromises()
      const vm = wrapper.vm as unknown as ExpenseVm
      expect(vm.form.bidId).toBe('B9')
      expect(vm.form.projectCode).toBe('PC9')
      expect(vm.form.projectName).toBe('漳州跨海大桥')
    })

    it('点击保存调用 saveExpApprovalApi 且参数形状正确', async () => {
      const saveSpy = vi
        .spyOn(finExpenseApi, 'saveExpApprovalApi')
        .mockResolvedValue({ wfInstId: 456 })
      const wrapper = mount(ExpenseApprovalView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const vm = wrapper.vm as unknown as ExpenseVm
      fillExpenseApproval(vm.form)
      await flushPromises()
      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn!.trigger('click')
      await flushPromises()
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          finexpense: expect.objectContaining({ wfCode: 'finexpense', outName: '丙公司' }),
          wfBaseMsg: expect.objectContaining({ wfTitle: expect.any(String) }),
          fileInfos: expect.anything(),
          payTypes: ['1'],
          payCompanys: ['2']
        })
      )
    })

    it('保存不执行业务校验：空表单点击保存仍调用保存接口', async () => {
      const saveSpy = vi
        .spyOn(finExpenseApi, 'saveExpApprovalApi')
        .mockResolvedValue({ wfInstId: 1 })
      const wrapper = mount(ExpenseApprovalView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      // 不填任何字段直接点保存：对齐旧 onSave 无校验，接口仍被调用
      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn!.trigger('click')
      await flushPromises()
      expect(saveSpy).toHaveBeenCalled()
    })
  })
})
