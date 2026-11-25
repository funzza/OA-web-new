/**
 * T-0085 Slice C 专项单测：fin-expense 5 处双态混写 PII 脱敏拆分验真
 *
 * 验证铁律（phase0-fullstack-security-audit.md §1.4.2 & 任务卡 §2.2 / §5.2）：
 * 1. 编辑态（isFormEdit === true）：DOM 层 <el-input> 直接绑定原始 form.* 明文，
 *    输入变更直接写回原始字段，严禁写入星号掩码串污染提交载荷；
 *    ConstructorLicenceExpenseView 的 idCard 在 autoFill 下保持 :readonly="true"；
 * 2. 只读态（isFormEdit === false）：目标字段单元格不渲染 <el-input>，
 *    切换渲染 <OaSensitiveText> 默认脱敏掩码展示，页面不泄露完整明文且不篡改源值。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import ConstructorLicenceExpenseView from '@/modules/flow/fin-expense/views/ConstructorLicenceExpenseView.vue'
import ConstructorExpenseView from '@/modules/flow/fin-expense/views/ConstructorExpenseView.vue'
import ExpenseApprovalView from '@/modules/flow/fin-expense/views/ExpenseApprovalView.vue'
import InterTransferApplyView from '@/modules/flow/fin-expense/views/InterTransferApplyView.vue'
import { useAuthStore } from '@/stores/auth'
import * as finExpenseApi from '@/api/flow/fin-expense'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import { createMockUserInfo } from '../../../../helpers/router-pinia'

const SAMPLE_ID_CARD = '350102199001011234'
const MASKED_ID_CARD = '350102********1234'
const SAMPLE_BANK_A = '6222021200018888888'
const MASKED_BANK_A = '6222***********8888'
const SAMPLE_BANK_B = '6228480012345678901'
const MASKED_BANK_B = '6228***********8901'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

/** 按区块或整页内的字段标签查找对应字段容器 */
function findFieldByLabel(
  wrapper: Pick<VueWrapper, 'find' | 'findAll'>,
  label: string,
  sectionSelector?: string
) {
  const scope = sectionSelector ? wrapper.find(sectionSelector) : wrapper
  const cell = scope
    .findAll('.field-cell, .field-group')
    .find((node) => node.find('label').text().trim() === label)
  if (!cell) throw new Error(`未找到字段容器: ${label}`)
  return cell
}

describe('T-0085 fin-expense 5 处双态混写 PII 只读脱敏与编辑态零污染', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    const authStore = useAuthStore()
    authStore.userInfo = createMockUserInfo({
      userId: '1001',
      userName: '张三',
      orgId: '2001',
      orgName: '财务部',
      entId: '1',
      userType: 0
    })

    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
  })

  it('1 & 2) ConstructorLicenceExpenseView：idCard 与 bankAccount 编辑态 DOM 直绑明文，autoFill 保留 idCard 只读，只读态双脱敏', async () => {
    vi.spyOn(finExpenseApi, 'getConstructorLicenceExpenseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 701, wfTitle: '建造师证照费用', applyMan: '1001' },
      constructorLicenceCostExtend: {
        applyMan: '1001',
        ownerName: '李四',
        idCard: SAMPLE_ID_CARD,
        bank: '中国工商银行',
        bankAccount: SAMPLE_BANK_A
      },
      records: [],
      attaches: []
    })

    // 普通编辑态：idCard 与 bankAccount 均渲染 ElInput 并直绑明文原值（非 autoFill 时均非只读）
    routeQuery.wfInstId = '701'
    const editWrapper = mount(ConstructorLicenceExpenseView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    expect(editWrapper.findAllComponents(OaSensitiveText)).toHaveLength(0)
    const idCardCell = findFieldByLabel(editWrapper, '身份证号')
    const idCardInput = idCardCell.findComponent({ name: 'ElInput' })
    expect(idCardInput.exists()).toBe(true)
    expect(idCardInput.props('modelValue')).toBe(SAMPLE_ID_CARD)
    expect(idCardInput.props('readonly')).toBe(false)
    expect(idCardCell.find<HTMLInputElement>('input').element.value).toBe(SAMPLE_ID_CARD)

    const bankCell = findFieldByLabel(editWrapper, '银行账号')
    const bankInput = bankCell.findComponent({ name: 'ElInput' })
    expect(bankInput.exists()).toBe(true)
    expect(bankInput.props('modelValue')).toBe(SAMPLE_BANK_A)
    expect(bankInput.props('readonly')).toBe(false)
    expect(bankCell.find<HTMLInputElement>('input').element.value).toBe(SAMPLE_BANK_A)
    editWrapper.unmount()

    // autoFill 自动带出编辑态：idCard 仍直绑明文且严格保留 :readonly="true"，bankAccount 可编辑
    delete routeQuery.wfInstId
    routeQuery.licenceId = '888'
    vi.spyOn(finExpenseApi, 'getLicenceCostFlowByLicenceIdApi').mockResolvedValue({
      ownerInfoDto: {
        ownerName: '李四',
        constructorOrg: '福建建工集团',
        idCard: SAMPLE_ID_CARD
      },
      records: [],
      attaches: []
    })
    const autoFillWrapper = mount(ConstructorLicenceExpenseView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    expect(autoFillWrapper.vm.autoFill).toBe(true)
    expect(autoFillWrapper.findAllComponents(OaSensitiveText)).toHaveLength(0)
    const autoIdInput = findFieldByLabel(autoFillWrapper, '身份证号').findComponent({
      name: 'ElInput'
    })
    const autoBankInput = findFieldByLabel(autoFillWrapper, '银行账号').findComponent({
      name: 'ElInput'
    })
    expect(autoIdInput.props('modelValue')).toBe(SAMPLE_ID_CARD)
    expect(autoIdInput.props('readonly')).toBe(true)
    expect(autoBankInput.props('readonly')).toBe(false)
    autoFillWrapper.unmount()

    // 只读归档态：两处均无 ElInput，渲染 OaSensitiveText 掩码且不修改底层 form 原值
    delete routeQuery.licenceId
    routeQuery.wfInstId = '701'
    routeQuery.isH = '1'
    const roWrapper = mount(ConstructorLicenceExpenseView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    const roIdCell = findFieldByLabel(roWrapper, '身份证号')
    const roBankCell = findFieldByLabel(roWrapper, '银行账号')
    expect(roIdCell.findComponent({ name: 'ElInput' }).exists()).toBe(false)
    expect(roBankCell.findComponent({ name: 'ElInput' }).exists()).toBe(false)
    expect(roIdCell.findComponent(OaSensitiveText).props('type')).toBe('idCard')
    expect(roBankCell.findComponent(OaSensitiveText).props('type')).toBe('bankCard')
    expect(roIdCell.text()).toContain(MASKED_ID_CARD)
    expect(roBankCell.text()).toContain(MASKED_BANK_A)
    expect(roWrapper.text()).not.toContain(SAMPLE_ID_CARD)
    expect(roWrapper.text()).not.toContain(SAMPLE_BANK_A)
    expect(roWrapper.vm.form.idCard).toBe(SAMPLE_ID_CARD)
    expect(roWrapper.vm.form.bankAccount).toBe(SAMPLE_BANK_A)
    roWrapper.unmount()
  })

  it('3) ConstructorExpenseView：account 编辑态 DOM 直绑明文，只读态渲染 bankCard 掩码', async () => {
    vi.spyOn(finExpenseApi, 'getConstructorExpenseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 702, wfTitle: '建造师费用', applyMan: '1001' },
      constructorExpenseExtend: {
        applyMan: '1001',
        contractor: '李四',
        account: SAMPLE_BANK_A
      },
      attaches: []
    })

    routeQuery.wfInstId = '702'
    const editWrapper = mount(ConstructorExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const editCell = findFieldByLabel(editWrapper, '银行账号')
    const editInput = editCell.findComponent({ name: 'ElInput' })
    expect(editInput.exists()).toBe(true)
    expect(editInput.props('modelValue')).toBe(SAMPLE_BANK_A)
    expect(editCell.find<HTMLInputElement>('input').element.value).toBe(SAMPLE_BANK_A)
    expect(editWrapper.findAllComponents(OaSensitiveText)).toHaveLength(0)
    editWrapper.unmount()

    routeQuery.isH = '1'
    const roWrapper = mount(ConstructorExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const roCell = findFieldByLabel(roWrapper, '银行账号')
    expect(roCell.findComponent({ name: 'ElInput' }).exists()).toBe(false)
    expect(roCell.findComponent(OaSensitiveText).props('type')).toBe('bankCard')
    expect(roCell.text()).toContain(MASKED_BANK_A)
    expect(roWrapper.text()).not.toContain(SAMPLE_BANK_A)
    expect(roWrapper.vm.form.account).toBe(SAMPLE_BANK_A)
    roWrapper.unmount()
  })

  it('4) ExpenseApprovalView：outAccount 编辑态 DOM 直绑明文，只读态渲染 bankCard 掩码', async () => {
    vi.spyOn(finExpenseApi, 'getExpApprovalApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 703, wfTitle: '费用审批单', applyMan: '1001' },
      finexpense: {
        applyMan: '1001',
        isProject: '0',
        outAccount: SAMPLE_BANK_A
      },
      payTypes: [],
      payCompanys: [],
      fileInfos: []
    })

    routeQuery.wfInstId = '703'
    const editWrapper = mount(ExpenseApprovalView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const editCell = findFieldByLabel(editWrapper, '收款单位账号')
    const editInput = editCell.findComponent({ name: 'ElInput' })
    expect(editInput.exists()).toBe(true)
    expect(editInput.props('modelValue')).toBe(SAMPLE_BANK_A)
    expect(editCell.find<HTMLInputElement>('input').element.value).toBe(SAMPLE_BANK_A)
    expect(editWrapper.findAllComponents(OaSensitiveText)).toHaveLength(0)
    editWrapper.unmount()

    routeQuery.isH = '1'
    const roWrapper = mount(ExpenseApprovalView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const roCell = findFieldByLabel(roWrapper, '收款单位账号')
    expect(roCell.findComponent({ name: 'ElInput' }).exists()).toBe(false)
    expect(roCell.findComponent(OaSensitiveText).props('type')).toBe('bankCard')
    expect(roCell.text()).toContain(MASKED_BANK_A)
    expect(roWrapper.text()).not.toContain(SAMPLE_BANK_A)
    expect(roWrapper.vm.form.outAccount).toBe(SAMPLE_BANK_A)
    roWrapper.unmount()
  })

  it('5) InterTransferApplyView：outAccount 与 inAccount 编辑态 DOM 双直绑明文，只读态双掩码', async () => {
    vi.spyOn(finExpenseApi, 'getInterTransferApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 704, wfTitle: '内转资金申请', applyMan: '1001' },
      applyMan: '1001',
      outAccount: SAMPLE_BANK_A,
      inAccount: SAMPLE_BANK_B,
      attachs: []
    })

    routeQuery.wfInstId = '704'
    const editWrapper = mount(InterTransferApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const outEditCell = findFieldByLabel(editWrapper, '账号', '#section-out')
    const inEditCell = findFieldByLabel(editWrapper, '账号', '#section-in')
    expect(outEditCell.findComponent({ name: 'ElInput' }).props('modelValue')).toBe(SAMPLE_BANK_A)
    expect(outEditCell.find<HTMLInputElement>('input').element.value).toBe(SAMPLE_BANK_A)
    expect(inEditCell.findComponent({ name: 'ElInput' }).props('modelValue')).toBe(SAMPLE_BANK_B)
    expect(inEditCell.find<HTMLInputElement>('input').element.value).toBe(SAMPLE_BANK_B)
    expect(editWrapper.findAllComponents(OaSensitiveText)).toHaveLength(0)
    editWrapper.unmount()

    routeQuery.isH = '1'
    const roWrapper = mount(InterTransferApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const outRoCell = findFieldByLabel(roWrapper, '账号', '#section-out')
    const inRoCell = findFieldByLabel(roWrapper, '账号', '#section-in')
    expect(outRoCell.findComponent({ name: 'ElInput' }).exists()).toBe(false)
    expect(inRoCell.findComponent({ name: 'ElInput' }).exists()).toBe(false)
    expect(outRoCell.findComponent(OaSensitiveText).props('type')).toBe('bankCard')
    expect(inRoCell.findComponent(OaSensitiveText).props('type')).toBe('bankCard')
    expect(outRoCell.text()).toContain(MASKED_BANK_A)
    expect(inRoCell.text()).toContain(MASKED_BANK_B)
    expect(roWrapper.text()).not.toContain(SAMPLE_BANK_A)
    expect(roWrapper.text()).not.toContain(SAMPLE_BANK_B)
    expect(roWrapper.vm.form.outAccount).toBe(SAMPLE_BANK_A)
    expect(roWrapper.vm.form.inAccount).toBe(SAMPLE_BANK_B)
    roWrapper.unmount()
  })
})
