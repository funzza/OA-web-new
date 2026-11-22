import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, {
  ElCheckboxGroup,
  ElMessage,
  ElMessageBox,
  type MessageBoxData
} from 'element-plus'
import FinancialInvitationApplyView from '@/modules/flow/admin-general/views/FinancialInvitationApplyView.vue'
import StateOutApplyView from '@/modules/flow/admin-general/views/StateOutApplyView.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { UploadedFileItem } from '@/api/file'
import * as adminGeneralApi from '@/api/flow/admin-general'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import {
  buildFinPayPayload,
  buildStayEntity,
  buildStayPayload,
  normalizeAttachFileType,
  resolveAttachFileType,
  validateFinPaySubmit,
  withAttachType
} from '@/modules/flow/admin-general/composables/finPayStayPure'
import type { FinPayFormModel, StayFormModel } from '@/modules/flow/admin-general/types'
import {
  buildFinPayWfTitle,
  buildStayWfTitle
} from '@/modules/flow/admin-general/utils/adminGeneralPure'

interface FinPayVm {
  form: FinPayFormModel
}

interface StayVm {
  form: StayFormModel
}

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 请款单表单工厂（键集与 FinPayFormModel 一致） */
function createFinPayForm(overrides: Partial<FinPayFormModel> = {}): FinPayFormModel {
  return {
    nextStaffId: null,
    wfInstId: null,
    wfId: null,
    attachs: [],
    wfTitle: '',
    importance: '1',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    projectName: '',
    projectId: '',
    projectCode: '',
    depositDisplay: '',
    transferAmount: '',
    orgname: '',
    outBank: '',
    outName: '',
    outAccount: '',
    jbName: '',
    zzinfo: '',
    remark: '',
    zzremark: '',
    contant: '',
    depositDesc: '',
    depositType: '4',
    ...overrides
  }
}

/** 入退宿表单工厂（键集与 StayFormModel 一致） */
function createStayForm(overrides: Partial<StayFormModel> = {}): StayFormModel {
  return {
    nextStaffId: null,
    wfInstId: null,
    wfId: null,
    wfTitle: '',
    stayPerson: '',
    sex: '',
    sexName: '',
    stayNumber: '',
    inOutStayName: '',
    inOutStay: '',
    isContinue: '',
    isContinueName: '',
    remark: '',
    phone: '',
    applyManName: '',
    applyMan: '',
    applyDate: '',
    orgName: '',
    ...overrides
  }
}

function mountFinPay() {
  return mount(FinancialInvitationApplyView, { global: { plugins: [ElementPlus] } })
}

function mountStay() {
  return mount(StateOutApplyView, { global: { plugins: [ElementPlus] } })
}

describe('行政请款与后勤住宿分片纯函数（finPayStayPure）', () => {
  describe('请款单载荷组装（复刻旧 FinancialInvitationApply.vue:823-848）', () => {
    it('finPay 含模型全部键与 attachs、删 applyMan/applyDate，wfBaseMsg 含 wfInstId', () => {
      const attachs: UploadedFileItem[] = [{ fileId: 1, fileName: '资金申请单.pdf' }]
      const form = createFinPayForm({
        wfInstId: 10,
        wfId: 1,
        wfTitle: '张三_申请金额:  1000(元)_转出账号名称:  某某公司_自营项目支付请款单',
        applyMan: 101,
        applyManName: '张三',
        applyDate: '2026-01-01',
        projectName: '测试项目',
        projectId: 55,
        projectCode: 'P-2026-001',
        depositDisplay: '1000',
        transferAmount: '200',
        orgname: '某某公司',
        outBank: '中国银行某某分行',
        jbName: '',
        depositType: '4'
      })

      const payload = buildFinPayPayload(form, attachs)

      // 顶层键集与旧 initformInfo 返回值一致
      expect(Object.keys(payload)).toEqual(['finPay', 'attachs', 'wfBaseMsg'])
      // finPay：删 applyMan/applyDate，保留 attachs 与死字段 jbName/depositType
      expect(payload.finPay).not.toHaveProperty('applyMan')
      expect(payload.finPay).not.toHaveProperty('applyDate')
      expect(payload.finPay.attachs).toBe(attachs)
      expect(payload.finPay.projectName).toBe('测试项目')
      expect(payload.finPay.projectCode).toBe('P-2026-001')
      expect(payload.finPay.jbName).toBe('')
      expect(payload.finPay.depositType).toBe('4')
      expect(payload.finPay.wfTitle).toBe(form.wfTitle)
      // attachs 顶层与 finPay.attachs 同源（旧 param.attachs = formInfo.attachs）
      expect(payload.attachs).toBe(attachs)
      // wfBaseMsg 键序与旧一致：wfId、wfTitle、importance、nextStaffId、wfInstId
      expect(Object.keys(payload.wfBaseMsg)).toEqual([
        'wfId',
        'wfTitle',
        'importance',
        'nextStaffId',
        'wfInstId'
      ])
      expect(payload.wfBaseMsg.wfInstId).toBe(10)
      expect(payload.wfBaseMsg.importance).toBe('1')
      // 旧 :837 formInfo.wfBaseMsg = wfBaseMsg：finPay 实体内嵌与顶层同一个 wfBaseMsg
      // （冗余键按「接口契约零改动」原样保留）
      expect(payload.finPay.wfBaseMsg).toBe(payload.wfBaseMsg)
      expect(payload.finPay.wfBaseMsg).toEqual({
        wfId: 1,
        wfTitle: '张三_申请金额:  1000(元)_转出账号名称:  某某公司_自营项目支付请款单',
        importance: '1',
        nextStaffId: null,
        wfInstId: 10
      })
      // finPay 内 wfBaseMsg 位于全部表单键之后（旧 formInfo 先装表单值再挂 wfBaseMsg）
      const finPayKeys = Object.keys(payload.finPay)
      expect(finPayKeys[finPayKeys.length - 1]).toBe('wfBaseMsg')
    })
  })

  describe('入退宿载荷组装（复刻旧 StateOutApply.vue:518-542）', () => {
    it('stay 附加 wfCode、删 applyManName/applyDate，fileInfos 与 wfBaseMsg 键集正确', () => {
      const fileInfos: UploadedFileItem[] = [{ fileId: 7, fileName: '证明材料.jpg' }]
      const form = createStayForm({
        wfInstId: 20,
        wfId: 2,
        wfTitle: '张三_入退宿申请单',
        stayPerson: '李四',
        sex: '1',
        sexName: '男',
        stayNumber: 'A-101',
        inOutStay: '1',
        inOutStayName: '入宿',
        isContinue: '0',
        isContinueName: '否',
        applyMan: 101,
        applyManName: '张三',
        applyDate: '2026-01-01'
      })

      const payload = buildStayPayload(form, fileInfos)

      expect(Object.keys(payload)).toEqual(['stay', 'wfBaseMsg', 'fileInfos'])
      expect(payload.stay.wfCode).toBe('stateOutApply')
      expect(payload.stay).not.toHaveProperty('applyManName')
      expect(payload.stay).not.toHaveProperty('applyDate')
      expect(payload.stay.stayPerson).toBe('李四')
      expect(payload.stay.sexName).toBe('男')
      expect(payload.stay.wfInstId).toBe(20)
      expect(payload.fileInfos).toBe(fileInfos)
      expect(Object.keys(payload.wfBaseMsg)).toEqual(['wfInstId', 'wfId', 'wfTitle', 'nextStaffId'])
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_入退宿申请单')
    })

    it('buildStayEntity 不修改入参（纯函数）', () => {
      const form = createStayForm({ stayPerson: '李四' })
      const snapshot = { ...form }
      buildStayEntity(form)
      expect(form).toEqual(snapshot)
    })
  })

  describe('请款单提交校验（复刻旧 onSubmit :852-869 规则链）', () => {
    const validForm = createFinPayForm({
      wfTitle: '张三_申请金额:  1000(元)_转出账号名称:  某某公司_自营项目支付请款单',
      applyManName: '张三',
      projectName: '测试项目',
      depositDisplay: '1000',
      transferAmount: '200',
      outBank: '中国银行某某分行'
    })

    it('全部通过时放行', () => {
      expect(validateFinPaySubmit(validForm)).toEqual({ valid: true, message: '' })
    })

    it('项目未选先拦截并提示“请选择项目！”', () => {
      const result = validateFinPaySubmit({ ...validForm, projectName: '' })
      expect(result).toEqual({ valid: false, message: '请选择项目！' })
    })

    it('申请人空提示“申请人不能为空”', () => {
      expect(validateFinPaySubmit({ ...validForm, applyManName: '' })).toEqual({
        valid: false,
        message: '申请人不能为空'
      })
    })

    it('申请金额空提示“申请金额必须为有效数字”', () => {
      expect(validateFinPaySubmit({ ...validForm, depositDisplay: '' })).toEqual({
        valid: false,
        message: '申请金额必须为有效数字'
      })
    })

    it('累计付款金额空提示“本项目转款合计必须为有效数字”', () => {
      expect(validateFinPaySubmit({ ...validForm, transferAmount: '' })).toEqual({
        valid: false,
        message: '本项目转款合计必须为有效数字'
      })
    })

    it('累计付款金额为负（is_positive 不通过）提示同一文案', () => {
      expect(validateFinPaySubmit({ ...validForm, transferAmount: '-5' })).toEqual({
        valid: false,
        message: '本项目转款合计必须为有效数字'
      })
    })

    it('转出开户行空提示“转出开户行不能为空”', () => {
      expect(validateFinPaySubmit({ ...validForm, outBank: '' })).toEqual({
        valid: false,
        message: '转出开户行不能为空'
      })
    })

    it('流程标题空提示“标题不能为空”', () => {
      expect(validateFinPaySubmit({ ...validForm, wfTitle: '' })).toEqual({
        valid: false,
        message: '标题不能为空'
      })
    })
  })

  describe('附件与标题助手', () => {
    it('withAttachType 上传回补 attachType 与 fileType，已补全项原样返回', () => {
      const uploaded = withAttachType({ fileId: 1, fileName: 'a.pdf' }, 2)
      expect(uploaded).toEqual({ fileId: 1, fileName: 'a.pdf', attachType: 2, fileType: 'pdf' })

      const patched = { fileId: 1, fileName: 'a.pdf', attachType: 2, fileType: 'pdf' }
      expect(withAttachType(patched, 2)).toEqual(patched)

      // 字符串类型 attachType 也按 Number 归一匹配，已补全项原样返回（引用不变）
      const strType = {
        fileId: 2,
        fileName: 'b.png',
        attachType: '3',
        fileType: 'png'
      } as unknown as UploadedFileItem
      expect(withAttachType(strType, 3)).toBe(strType)
    })

    it('normalizeAttachFileType 与 resolveAttachFileType 复刻旧扩展名截取语义', () => {
      expect(normalizeAttachFileType({ fileId: 1, fileName: '报告.docx' })).toEqual({
        fileId: 1,
        fileName: '报告.docx',
        fileType: 'docx'
      })
      expect(resolveAttachFileType('no-extension')).toBe('no-extension')
      expect(resolveAttachFileType('')).toBe('')
    })

    it('buildFinPayWfTitle 拼接金额/账号/流程标题（含两个半角空格）', () => {
      expect(
        buildFinPayWfTitle({
          userName: '张三',
          depositDisplay: 1000,
          orgname: '某某公司',
          flowTitle: '自营项目支付请款单'
        })
      ).toBe('张三_申请金额:  1000(元)_转出账号名称:  某某公司_自营项目支付请款单')
      expect(buildStayWfTitle('张三')).toBe('张三_入退宿申请单')
    })
  })
})

describe('请款单申请视图（FinancialInvitationApplyView.vue）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const user: UserInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    useAuthStore().userInfo = user

    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
      { keyValue: '1', valueName: '备案A' },
      { keyValue: '2', valueName: '备案B' }
    ])
    vi.spyOn(adminGeneralApi, 'getFinPayInfoApi').mockResolvedValue({
      wfBaseMsg: {},
      finPay: {},
      attachs: []
    })
    vi.spyOn(adminGeneralApi, 'saveFinPayApi').mockResolvedValue(10)
    vi.spyOn(adminGeneralApi, 'submitFinPayApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(ElMessageBox, 'alert').mockResolvedValue('confirm' as unknown as MessageBoxData)
  })

  it('新建态：payType=1 标题为自营项目支付请款单并渲染保存/提交按钮', async () => {
    routeQuery.payType = '1'

    const wrapper = mountFinPay()
    await flushPromises()

    expect(wrapper.find('.form-heading h1').text()).toContain('自营项目支付请款单')
    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交申请')
    expect(actionText).not.toContain('回退')

    const vm = wrapper.vm as unknown as FinPayVm
    // 新建态默认值（旧 init :657-663）
    expect(vm.form.applyMan).toBe(101)
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(vm.form.importance).toBe('1')
    expect(vm.form.depositType).toBe('4')
    expect(vm.form.wfTitle).toBe('张三_申请金额:  (元)_转出账号名称:  _自营项目支付请款单')
  })

  it('新建态：payType 非 1 标题为自营项目管理费用支付请款单', async () => {
    const wrapper = mountFinPay()
    await flushPromises()

    expect(wrapper.find('.form-heading h1').text()).toContain('自营项目管理费用支付请款单')
    const vm = wrapper.vm as unknown as FinPayVm
    expect(vm.form.wfTitle).toBe('张三_申请金额:  (元)_转出账号名称:  _自营项目管理费用支付请款单')
  })

  it('详情回填：合并 wfBaseMsg+finPay，showNewAttach=1 渲染四分区并补全 fileType', async () => {
    routeQuery.wfInstId = '10'
    vi.spyOn(adminGeneralApi, 'getFinPayInfoApi').mockResolvedValue({
      wfBaseMsg: {
        wfInstId: 10,
        wfId: 1,
        wfTitle: '旧标题',
        importance: '1',
        nextStaffId: null
      },
      finPay: {
        wfInstId: 10,
        wfId: 1,
        projectName: '测试项目',
        projectId: 55,
        projectCode: 'P-2026-001',
        depositDisplay: '1000',
        transferAmount: '200',
        orgname: '某某公司',
        outBank: '中国银行某某分行',
        outName: '账户A',
        outAccount: '622200001112222',
        zzinfo: '2026年01月01日中行付款100万',
        zzremark: '转账备注',
        remark: '备注',
        contant: ['1'],
        depositDesc: '已开票',
        applyMan: 101,
        applyManName: '张三',
        applyDate: 1767225600000,
        showNewAttach: 1
      },
      attachs: [{ fileId: 99, fileName: '资金申请单.pdf', attachType: 1 }]
    })

    const wrapper = mountFinPay()
    await flushPromises()

    const vm = wrapper.vm as unknown as FinPayVm
    expect(vm.form.projectName).toBe('测试项目')
    expect(vm.form.projectId).toBe(55)
    expect(vm.form.projectCode).toBe('P-2026-001')
    expect(vm.form.depositDisplay).toBe('1000')
    expect(vm.form.transferAmount).toBe('200')
    expect(vm.form.outBank).toBe('中国银行某某分行')
    expect(vm.form.contant).toEqual(['1'])
    expect(vm.form.applyDate).toBe('2026-01-01')
    // 附件补全 fileType（旧 getDetail :706-710）
    expect(vm.form.attachs[0]).toEqual({
      fileId: 99,
      fileName: '资金申请单.pdf',
      attachType: 1,
      fileType: 'pdf'
    })
    // 编辑态标题按当前值重算（复刻旧 computed ok() 仅在编辑态被访问）
    expect(vm.form.wfTitle).toBe(
      '张三_申请金额:  1000(元)_转出账号名称:  某某公司_自营项目管理费用支付请款单'
    )

    // showNewAttach=1：四个附件分区（旧 :198-270）
    const labels = wrapper.findAll('.attach-label').map((node) => node.text())
    expect(labels).toEqual(['资金申请单：', '合作方签字扫描件：', '合作方签字照片：', '小视频：'])
    expect(wrapper.text()).toContain('资金申请单.pdf')
    // 合同备案字典渲染（旧 :649-651,168）
    expect(wrapper.text()).toContain('备案A')
  })

  it('详情回填：showNewAttach=0 渲染单一附件上传分区', async () => {
    routeQuery.wfInstId = '10'
    vi.spyOn(adminGeneralApi, 'getFinPayInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 10, wfId: 1 },
      finPay: { projectName: '测试项目', applyMan: 101, showNewAttach: 0 },
      attachs: []
    })

    const wrapper = mountFinPay()
    await flushPromises()

    const labels = wrapper.findAll('.attach-label').map((node) => node.text())
    expect(labels).toEqual(['附件上传：'])
  })

  it('提交校验失败：未选项目弹 warning 且不调提交接口', async () => {
    const wrapper = mountFinPay()
    await flushPromises()

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
    expect(submitBtn).toBeDefined()

    await submitBtn!.trigger('click')
    await flushPromises()

    expect(warningSpy).toHaveBeenCalledWith('请选择项目！')
    expect(adminGeneralApi.submitFinPayApi).not.toHaveBeenCalled()
  })

  it('保存草稿：空金额前置拦截防后端 500 NPE（LI-080），填有效金额后载荷形状与旧 initformInfo 一致', async () => {
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    const wrapper = mountFinPay()
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(warningSpy).toHaveBeenCalledWith('请先填写申请金额后再保存草稿')
    expect(adminGeneralApi.saveFinPayApi).not.toHaveBeenCalled()

    const vm = wrapper.vm as unknown as FinPayVm
    vm.form.depositDisplay = '1000'
    await flushPromises()

    await saveBtn!.trigger('click')
    await flushPromises()

    expect(adminGeneralApi.saveFinPayApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(adminGeneralApi.saveFinPayApi).mock.calls[0][0]
    expect(Object.keys(payload)).toEqual(['finPay', 'attachs', 'wfBaseMsg'])
    expect(payload.finPay).not.toHaveProperty('applyMan')
    expect(payload.finPay).not.toHaveProperty('applyDate')
    expect(payload.finPay).toHaveProperty('attachs')
    expect(payload.finPay).toHaveProperty('jbName')
    expect(payload.wfBaseMsg).toHaveProperty('wfInstId')
    // 新建态 wfInstId 为 null，按载荷口径收敛为缺省（旧同因 query 缺省而缺省）
    expect(payload.wfBaseMsg.wfInstId).toBeUndefined()
    // 旧 :837：finPay 实体内嵌与顶层同一个 wfBaseMsg（冗余键原样保留）
    expect(payload.finPay.wfBaseMsg).toBe(payload.wfBaseMsg)
    // 合同备案未勾选时空值载荷为 ''（旧 :489 初值口径）
    expect(payload.finPay.contant).toBe('')
  })

  it('提交成功：checkManTaskApi=false 直提并回写 nextStaffId 语义', async () => {
    const wrapper = mountFinPay()
    await flushPromises()

    const vm = wrapper.vm as unknown as FinPayVm
    vm.form.projectName = '测试项目'
    vm.form.depositDisplay = '1000'
    vm.form.transferAmount = '200'
    vm.form.orgname = '某某公司'
    vm.form.outBank = '中国银行某某分行'
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(instApi.checkManTaskApi).toHaveBeenCalled()
    expect(adminGeneralApi.submitFinPayApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(adminGeneralApi.submitFinPayApi).mock.calls[0][0]
    expect(payload.finPay.projectName).toBe('测试项目')
    expect(payload.finPay.orgname).toBe('某某公司')
    // 旧 :837：finPay 实体内嵌与顶层同一个 wfBaseMsg
    expect(payload.finPay.wfBaseMsg).toBe(payload.wfBaseMsg)
    expect(payload.finPay.wfBaseMsg).toHaveProperty('wfInstId')
    expect(payload.wfBaseMsg.wfTitle).toBe(
      '张三_申请金额:  1000(元)_转出账号名称:  某某公司_自营项目管理费用支付请款单'
    )
  })

  it("合同备案：字符串初态复刻旧单选语义（后选替换先选，空选载荷为 ''）", async () => {
    const wrapper = mountFinPay()
    await flushPromises()

    const vm = wrapper.vm as unknown as FinPayVm
    const group = wrapper.findComponent(ElCheckboxGroup)

    // 勾选第一项：赋值为字符串
    group.vm.$emit('update:modelValue', ['1'])
    await flushPromises()
    expect(vm.form.contant).toBe('1')

    // 勾选另一项：后选替换先选（桥接 getter 重新派生，前一项自动取消）
    group.vm.$emit('update:modelValue', ['1', '2'])
    await flushPromises()
    expect(vm.form.contant).toBe('2')

    // 全部取消：回到空串（与旧 :489 初值口径一致）
    group.vm.$emit('update:modelValue', [])
    await flushPromises()
    expect(vm.form.contant).toBe('')
  })

  it('合同备案：详情回填数组时呈多选语义', async () => {
    routeQuery.wfInstId = '10'
    vi.spyOn(adminGeneralApi, 'getFinPayInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 10, wfId: 1 },
      finPay: { projectName: '测试项目', applyMan: 101, contant: ['1', '2'], showNewAttach: 0 },
      attachs: []
    })

    const wrapper = mountFinPay()
    await flushPromises()

    const vm = wrapper.vm as unknown as FinPayVm
    expect(vm.form.contant).toEqual(['1', '2'])

    const group = wrapper.findComponent(ElCheckboxGroup)
    // 数组初态：勾选状态变更赋数组（多选）
    group.vm.$emit('update:modelValue', ['1'])
    await flushPromises()
    expect(vm.form.contant).toEqual(['1'])

    group.vm.$emit('update:modelValue', ['1', '2'])
    await flushPromises()
    expect(vm.form.contant).toEqual(['1', '2'])
  })

  it('累计付款金额达到五位数时弹一次性提示（旧 :548-555 改 ElMessageBox.alert）', async () => {
    const wrapper = mountFinPay()
    await flushPromises()

    const alertSpy = vi.mocked(ElMessageBox.alert)
    alertSpy.mockClear()
    const vm = wrapper.vm as unknown as FinPayVm

    vm.form.transferAmount = '10000'
    await flushPromises()
    expect(alertSpy).toHaveBeenCalledTimes(1)
    expect(String(alertSpy.mock.calls[0][0])).toContain('金额单位为万元')

    // hasShowTransfer 守卫：只弹一次
    vm.form.transferAmount = '20000'
    await flushPromises()
    expect(alertSpy).toHaveBeenCalledTimes(1)
  })
})

describe('入退宿申请视图（StateOutApplyView.vue）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const user: UserInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    useAuthStore().userInfo = user

    vi.spyOn(adminGeneralApi, 'getStayInfoApi').mockResolvedValue({
      wfBaseMsg: {},
      stay: {},
      fileInfos: []
    })
    vi.spyOn(adminGeneralApi, 'saveStayApi').mockResolvedValue(20)
    vi.spyOn(adminGeneralApi, 'submitStayApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  })

  it('新建态：渲染入退宿申请单标题与保存/提交按钮，标签无必填星号', async () => {
    const wrapper = mountStay()
    await flushPromises()

    expect(wrapper.find('.form-heading h1').text()).toContain('入退宿申请单')
    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交申请')

    const vm = wrapper.vm as unknown as StayVm
    expect(vm.form.applyMan).toBe(101)
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.orgName).toBe('技术部')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(vm.form.wfTitle).toBe('张三_入退宿申请单')

    // 无强制校验：字段标签均不带必填星号（旧 onSubmit/onSave 校验整体被注释；
    // FlowNavRail 图例中的“标记 *”星号不计入）
    expect(wrapper.findAll('.field-grid .required').length).toBe(0)
  })

  it('无校验保存：空表单直接放行且载荷形状与旧一致', async () => {
    const wrapper = mountStay()
    await flushPromises()

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(warningSpy).not.toHaveBeenCalled()
    expect(adminGeneralApi.saveStayApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(adminGeneralApi.saveStayApi).mock.calls[0][0]
    expect(Object.keys(payload)).toEqual(['stay', 'wfBaseMsg', 'fileInfos'])
    expect(payload.stay.wfCode).toBe('stateOutApply')
    expect(payload.stay).not.toHaveProperty('applyManName')
    expect(payload.stay).not.toHaveProperty('applyDate')
    expect(Object.keys(payload.wfBaseMsg)).toEqual(['wfInstId', 'wfId', 'wfTitle', 'nextStaffId'])
    expect(Array.isArray(payload.fileInfos)).toBe(true)
  })

  it('无校验提交：空表单直接放行（旧行为）', async () => {
    const wrapper = mountStay()
    await flushPromises()

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(warningSpy).not.toHaveBeenCalled()
    expect(instApi.checkManTaskApi).toHaveBeenCalled()
    expect(adminGeneralApi.submitStayApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(adminGeneralApi.submitStayApi).mock.calls[0][0]
    expect(payload.stay.wfCode).toBe('stateOutApply')
    expect(payload.fileInfos).toEqual([])
  })

  it('性别/入退住/长期入住选择时同步只读回显名（旧前端缺该联动）', async () => {
    const wrapper = mountStay()
    await flushPromises()

    const vm = wrapper.vm as unknown as StayVm
    // 第二张 FlowFieldGrid 为入退宿信息字段（首张为流程基础信息）
    const grid = wrapper.findAllComponents(FlowFieldGrid)[1]

    vm.form.sex = '1'
    grid.vm.$emit('change', 'sex', '1')
    vm.form.inOutStay = '0'
    grid.vm.$emit('change', 'inOutStay', '0')
    vm.form.isContinue = '1'
    grid.vm.$emit('change', 'isContinue', '1')
    await flushPromises()

    expect(vm.form.sexName).toBe('男')
    expect(vm.form.inOutStayName).toBe('退宿')
    expect(vm.form.isContinueName).toBe('是')
  })

  it('详情回填：合并 wfBaseMsg+stay、fileInfos 与 applyDate 格式化', async () => {
    routeQuery.wfInstId = '20'
    vi.spyOn(adminGeneralApi, 'getStayInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 20, wfId: 2, wfTitle: '张三_入退宿申请单', nextStaffId: null },
      stay: {
        stayPerson: '李四',
        sex: '1',
        sexName: '男',
        stayNumber: 'A-101',
        inOutStay: '1',
        inOutStayName: '入宿',
        isContinue: '0',
        isContinueName: '否',
        phone: '13800000000',
        remark: '长期入住',
        applyMan: 101,
        applyManName: '张三',
        applyDate: 1767225600000,
        orgName: '技术部'
      },
      fileInfos: [{ fileId: 7, fileName: '证明材料.jpg' }]
    })

    const wrapper = mountStay()
    await flushPromises()

    const vm = wrapper.vm as unknown as StayVm
    expect(vm.form.stayPerson).toBe('李四')
    expect(vm.form.sex).toBe('1')
    expect(vm.form.sexName).toBe('男')
    expect(vm.form.stayNumber).toBe('A-101')
    expect(vm.form.inOutStayName).toBe('入宿')
    expect(vm.form.isContinueName).toBe('否')
    expect(vm.form.phone).toBe('13800000000')
    expect(vm.form.applyDate).toBe('2026-01-01')
    // 附件（旧 getDetail :444）
    expect(wrapper.text()).toContain('证明材料.jpg')
    // 只读态下拉回显（旧 :70,90,110 显示 *Name）
    expect(wrapper.text()).toContain('男')
  })

  it('防回归：入退宿详情数值下拉键归一化为字符串，且跨单切换 route.query.wfInstId 完整重置残留字段', async () => {
    routeQuery.wfInstId = '20'
    vi.spyOn(adminGeneralApi, 'getStayInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 20, wfId: 2, wfTitle: '张三_入退宿申请单', nextStaffId: null },
      stay: {
        stayPerson: '李四',
        sex: 1,
        stayNumber: 'A-101',
        inOutStay: 0,
        isContinue: 1,
        phone: '13800000000',
        remark: '长期入住',
        applyMan: 101,
        applyManName: '张三',
        applyDate: 1767225600000,
        orgName: '技术部'
      },
      fileInfos: [{ fileId: 7, fileName: '证明材料.jpg' }]
    })

    const wrapper = mountStay()
    await flushPromises()
    const vm = wrapper.vm as unknown as StayVm

    expect(vm.form.sex).toBe('1')
    expect(vm.form.sexName).toBe('男')
    expect(vm.form.inOutStay).toBe('0')
    expect(vm.form.inOutStayName).toBe('退宿')
    expect(vm.form.isContinue).toBe('1')
    expect(vm.form.isContinueName).toBe('是')

    // 切换到无 remark/phone 的第 2 张单，确认旧字段被完整清空
    vi.spyOn(adminGeneralApi, 'getStayInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 21, wfId: 2, wfTitle: '王五_入退宿申请单', nextStaffId: null },
      stay: {
        stayPerson: '王五',
        sex: 0,
        inOutStay: 1,
        isContinue: 0,
        applyMan: 202,
        applyManName: '王五',
        applyDate: 1767225600000,
        orgName: '财务部'
      },
      fileInfos: []
    })
    routeQuery.wfInstId = '21'
    await flushPromises()

    expect(vm.form.stayPerson).toBe('王五')
    expect(vm.form.sex).toBe('0')
    expect(vm.form.sexName).toBe('女')
    expect(vm.form.stayNumber).toBe('')
    expect(vm.form.phone).toBe('')
    expect(vm.form.remark).toBe('')
  })
})
