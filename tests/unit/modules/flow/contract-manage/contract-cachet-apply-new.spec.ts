import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { mockElMessageBoxAlert } from '../../../../helpers/element-plus'
import ContractCachetApplyNewView from '@/modules/flow/contract-manage/views/ContractCachetApplyNewView.vue'
import ContractMaterialGroupDialog from '@/modules/flow/contract-manage/components/contract-cachet-new/ContractMaterialGroupDialog.vue'
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import {
  applyContractCachetNewDetail,
  buildContractCachetNewPayload,
  createInitialContractCachetNewForm,
  validateContractCachetNewSubmit,
  type ContractCachetNewFormState
} from '@/modules/flow/contract-manage/components/contract-cachet-new/contractCachetNewFormPure'
import {
  CONTRACT_MANAGE_WORKFLOW_LIST,
  type ContractSignAttachItem
} from '@/modules/flow/contract-manage/types'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as contractApi from '@/api/flow/contract-manage'
import * as dictApi from '@/api/sys/dict'
import * as buildApi from '@/api/project/build'
import * as instApi from '@/api/flow/inst'
import * as lodop from '@/core/lodop'

const routeQuery = reactive<Record<string, string>>({})
const routerPushMock = vi.fn()
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({
    push: routerPushMock,
    back: routerBackMock,
    replace: vi.fn(),
    options: { history: { state: { back: '/flow/waitdeal' } } }
  })
}))

const CREATOR: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '合约部',
  staffId: 1001,
  entId: 1,
  entName: '宏发路桥',
  userType: 3
}

function setupUser(patch?: Partial<UserInfo>) {
  const authStore = useAuthStore()
  authStore.userInfo = { ...CREATOR, ...patch }
}

function findButton(wrapper: Pick<VueWrapper, 'findAll'>, text: string) {
  return wrapper.findAll('button').find((btn) => btn.text().includes(text))
}

function buildValidForm(patch?: Partial<ContractCachetNewFormState>): ContractCachetNewFormState {
  return {
    ...createInitialContractCachetNewForm('', '820116725460992'),
    wfTitle: '张三_高速项目工程分包合同(自营项目)_合同用章申报审批备案_甲公司',
    isProject: '1',
    projectId: '3001',
    projectName: '高速项目',
    projectPlace: '江西省',
    projectPrice: '1000',
    contractBigCategory: '2',
    contractCategory: '1',
    contractNum: 'HT-2026-001',
    contractName: '钢筋采购合同',
    contractPrice: '500000',
    isContractModel: '1',
    taxTax: '13%专票',
    numTentative: '1',
    signatory: '甲公司',
    signatoryPrincipal: '李经理',
    signatoryPhone: '13800138000',
    contractSingnDate: '2026-11-20',
    contractOperantDate: '2026-11-21',
    contractPeriod: '2026-11-21至2027-11-20',
    contractState: '1',
    contractAppoint: '月结80%',
    contractor: '王承包',
    ...patch
  }
}

function mountView() {
  return mount(ContractCachetApplyNewView, {
    global: { plugins: [ElementPlus] }
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  setupUser()

  vi.spyOn(dictApi, 'getDictValuesApi').mockImplementation(async (code) => {
    if (code === 'humanContract') return [{ keyValue: '1', valueName: '分包类合同' }]
    if (code === 'materialContract') return [{ keyValue: '1', valueName: '采购类合同' }]
    if (code === 'mechanicalContract') return [{ keyValue: '1', valueName: '租赁类合同' }]
    if (code === 'otherContract') return [{ keyValue: '2', valueName: '其他类合同' }]
    return []
  })
  vi.spyOn(contractApi, 'getEsignEnableStatusApi').mockResolvedValue(true)
  vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockResolvedValue({})
  vi.spyOn(contractApi, 'saveContractCachetNewApi').mockResolvedValue('90001')
  vi.spyOn(contractApi, 'submitContractCachetNewApi').mockResolvedValue('90002')
  vi.spyOn(contractApi, 'getProjectContractStatsApi').mockResolvedValue({
    validContractsCount: 2,
    validContractsTotalAmount: '250',
    validContractTotalAmountMaterial: '150',
    validContractTotalAmountLabor: '100',
    validContractTotalAmountMachine: '',
    validContractTotalAmountOther: '',
    pendingApprovalContractsCount: 1,
    pendingApprovalContractsTotalAmount: '50',
    pendingApprovalContractTotalAmountMaterial: '50',
    pendingApprovalContractTotalAmountLabor: '',
    pendingApprovalContractTotalAmountMachine: '',
    pendingApprovalContractTotalAmountOther: ''
  })
  vi.spyOn(contractApi, 'pageProjectBillMaterialGroupApi').mockResolvedValue({
    list: [
      {
        materialName: 'HRB400钢筋',
        unitMaterial: '吨',
        quantityMaterial: 120,
        preTaxUnitPriceMaterial: 3800,
        totalAmountMaterial: 456000
      }
    ],
    total: 1,
    pageSize: 10,
    pages: 1
  })
  vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([])
  vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
    pageInfo: { list: [], total: 0, pageSize: 5, pages: 0 }
  })
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(lodop, 'printWithFallback').mockResolvedValue({ channel: 'browser', ok: true })
})

describe('contractCachetNewFormPure 纯函数校验与载荷组装', () => {
  it('校验必填项、非法手机号、关联项目必选与未选印章阻断', () => {
    const emptyRes = validateContractCachetNewSubmit(
      createInitialContractCachetNewForm('', '820116725460992'),
      [],
      false
    )
    expect(emptyRes.valid).toBe(false)

    const badPhone = validateContractCachetNewSubmit(
      buildValidForm({ signatoryPhone: '12345' }),
      [],
      false
    )
    expect(badPhone).toEqual({ valid: false, message: '请输入合法的签约负责人手机号！' })

    const noProj = validateContractCachetNewSubmit(buildValidForm({ projectName: '' }), [], false)
    expect(noProj).toEqual({ valid: false, message: '请选择项目！' })

    const noSeal = validateContractCachetNewSubmit(
      buildValidForm(),
      [{ fileId: 'f1', fileName: 'a.pdf', disableSignStatus: false, sealList: [] }],
      true
    )
    expect(noSeal).toEqual({ valid: false, message: '盖章文件需选择用印！' })

    const okNonProject = validateContractCachetNewSubmit(
      buildValidForm({ isProject: '0', projectName: '', projectPrice: '' }),
      [{ fileId: 'f1', fileName: 'a.pdf', disableSignStatus: true, sealList: [] }],
      true
    )
    expect(okNonProject.valid).toBe(true)
  })

  it('构建提交载荷删除 recDate、转换日期时间戳并稳定组装非空 fileSealList 防 NPE', () => {
    const form = buildValidForm({ signatory: ' 宏发 供应链 ', recDate: '2026-11-30' })
    const attachs: ContractSignAttachItem[] = [
      {
        fileId: '101',
        fileName: '合同正文.pdf',
        disableSignStatus: false,
        corporateSeal: true,
        sealList: [{ seqId: '701', sealName: '公司合同章' }]
      },
      {
        fileId: '102',
        fileName: '无需盖章附件.pdf',
        disableSignStatus: true,
        corporateSeal: true,
        sealList: [{ seqId: '702', sealName: '公章' }]
      }
    ]
    const payload = buildContractCachetNewPayload(form, attachs, true)
    expect(payload.pccRecord.recDate).toBeUndefined()
    expect(payload.pccRecord.signatory).toBe('宏发供应链')
    expect(typeof payload.pccRecord.contractSingnDate).toBe('number')
    expect(typeof payload.pccRecord.contractOperantDate).toBe('number')
    expect(payload.fileSealList).toEqual([
      { fileId: '101', corporateSeal: true, sealIdList: ['701'] },
      { fileId: '102', corporateSeal: false, sealIdList: [] }
    ])

    const disabledPayload = buildContractCachetNewPayload(form, attachs, false)
    expect(disabledPayload.fileSealList).toEqual([])
  })

  it('详情回填兼容 Jackson 空串并修复旧前端“其他费”只读名称丢失', () => {
    const form = createInitialContractCachetNewForm()
    applyContractCachetNewDetail(form, {
      wfBaseMsg: { wfInstId: '5001', wfId: '820117768273920', wfTitle: '历史合同标题' },
      pccRecord: {
        isProject: 1,
        projectId: '3001',
        projectName: '示范项目',
        projectPrice: '',
        contractBigCategory: 4,
        contractCategory: 2,
        contractCategoryName: '其他类合同',
        contractState: 1,
        isContractModel: 0,
        reason: '业主指定范本',
        numTentative: '0',
        recMan: 101,
        recDate: '2026-11-01',
        contractSingnDate: '2026-11-02',
        contractOperantDate: '2026-11-03'
      }
    })
    expect(form.contractBigCategoryName).toBe('其他费')
    expect(form.contractStateName).toBe('履行中')
    expect(form.isContractModelName).toBe('否')
    expect(form.numTentativeName).toBe('否')
    expect(form.projectPrice).toBe('')
    expect(form.recDate).toBe('2026-11-01')
  })
})

describe('ContractCachetApplyNewView 全功能交互与状态机', () => {
  it('识别全部 8 类自营/合作合同 wfId 并按是否关联项目自动生成标题', async () => {
    for (const item of CONTRACT_MANAGE_WORKFLOW_LIST) {
      routeQuery.wfId = item.wfId
      routeQuery.tacheCode = 'wfApply'
      const wrapper = mountView()
      await flushPromises()
      const vm = wrapper.vm
      expect(wrapper.text()).toContain(item.wfName)
      expect(vm.form.wfTitle).toContain(`${item.typeLabel}${item.modeLabel}_合同用章申报审批备案_`)
      wrapper.unmount()
    }
  })

  it('选择工程项目后回填字段、自动加载已审/待审统计条并防御空串与五位数万元提示', async () => {
    const alertSpy = mockElMessageBoxAlert()
    routeQuery.wfId = '820116725460992'
    routeQuery.tacheCode = 'wfApply'

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    const dialog = wrapper.findComponent(OaBuildProjectSelectDialog)
    dialog.vm.$emit('confirm', {
      projectId: '3001',
      projectName: '赣州高速二标',
      contractor: '李承包',
      bidPrice: 12000,
      provinceName: '江西省'
    })
    await flushPromises()

    expect(vm.form.projectId).toBe('3001')
    expect(vm.form.projectName).toBe('赣州高速二标')
    expect(vm.form.projectPlace).toBe('江西省')
    expect(vm.form.contractor).toBe('李承包')
    expect(contractApi.getProjectContractStatsApi).toHaveBeenCalledWith('3001')
    expect(wrapper.text()).toContain('项目合同统计汇总')
    expect(wrapper.text()).toContain('2.08%')
    expect(alertSpy).toHaveBeenCalledTimes(1)

    // 切换不关联项目自动清空项目信息与统计条
    vm.form.isProject = '0'
    await flushPromises()
    expect(vm.form.projectId).toBe('')
    expect(vm.form.projectName).toBe('')
    expect(wrapper.text()).not.toContain('项目合同统计汇总')
    wrapper.unmount()
  })

  it('成本归集切换字典联动、材料清单归总弹窗查询/选用与关闭重开重置', async () => {
    routeQuery.wfId = '820117768015872'
    routeQuery.tacheCode = 'wfApply'
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    vm.form.projectId = '3001'
    vm.form.contractBigCategory = '2'
    await flushPromises()
    vm.form.contractCategory = '1'
    vm.form.materielName = 'HRB400钢筋'
    vm.form.materielNum = '120'
    await flushPromises()
    expect(vm.form.contractCategoryName).toBe('采购类合同')

    // 跨同 keyValue: '1' 大类切换（材料费 -> 机械费）必须无条件清空旧子类别、类别名称与材料字段
    vm.form.contractBigCategory = '3'
    await flushPromises()
    expect(vm.form.contractCategory).toBe('')
    expect(vm.form.contractCategoryName).toBe('')
    expect(vm.form.materielName).toBe('')
    expect(vm.form.materielNum).toBe('')

    vm.form.contractCategory = '1'
    await flushPromises()
    expect(vm.form.contractCategoryName).toBe('租赁类合同')

    // 切回材料费 + 采购类合同，验证材料清单归总弹窗查询/选用/重开重置
    vm.form.contractBigCategory = '2'
    await flushPromises()
    vm.form.contractCategory = '1'
    await flushPromises()

    const matDialog = mount(ContractMaterialGroupDialog, {
      props: { visible: true, projectId: '3001', selectable: true },
      attachTo: document.body,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(contractApi.pageProjectBillMaterialGroupApi).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: '3001', pageNo: 1, pageSize: 10 })
    )
    const bodyButtons = Array.from(document.body.querySelectorAll('button'))
    const pickBtn = bodyButtons.find((btn) => btn.textContent?.includes('选用'))
    expect(pickBtn).toBeDefined()
    pickBtn!.click()
    await flushPromises()
    expect(matDialog.emitted('select')?.[0]?.[0]).toEqual(
      expect.objectContaining({ materialName: 'HRB400钢筋' })
    )

    // 关闭重开后重置查询并再次拉取第 1 页
    await matDialog.setProps({ visible: false })
    await matDialog.setProps({ visible: true })
    await flushPromises()
    expect(contractApi.pageProjectBillMaterialGroupApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ projectId: '3001', pageNo: 1, pageSize: 10 })
    )
    matDialog.unmount()
    wrapper.unmount()
  })

  it('保存草稿更新 wfInstId、提交拦截未选章并在补齐印章后成功提交', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    routeQuery.wfId = '820116725460992'
    routeQuery.tacheCode = 'wfApply'

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    Object.assign(vm.form, buildValidForm({ recMan: '101', applyMan: '101' }))
    await flushPromises()
    vm.form.contractCategory = '1'
    vm.attachs.splice(0, vm.attachs.length, {
      fileId: 'f100',
      fileName: '定稿合同.pdf',
      disableSignStatus: false,
      corporateSeal: false,
      sealList: []
    })
    await flushPromises()

    await findButton(wrapper, '保存')!.trigger('click')
    await flushPromises()
    expect(contractApi.saveContractCachetNewApi).toHaveBeenCalledTimes(1)
    expect(vm.form.wfInstId).toBe('90001')

    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('盖章文件需选择用印！')
    expect(contractApi.submitContractCachetNewApi).not.toHaveBeenCalled()

    vm.attachs[0].sealList = [{ seqId: '888', sealName: '公司合同章' }]
    await flushPromises()
    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(contractApi.submitContractCachetNewApi).toHaveBeenCalledWith(
      expect.objectContaining({
        fileSealList: [{ fileId: 'f100', corporateSeal: false, sealIdList: ['888'] }]
      })
    )
    wrapper.unmount()
  })

  it('详情归档只读态、审批态「知晓」、打印与 route.query 切换全量重置', async () => {
    vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: '6001', wfId: '820117768081408', wfTitle: '合作分包归档单' },
      pccRecord: {
        recMan: 101,
        isProject: 1,
        projectId: '3001',
        projectName: '合作项目A',
        contractBigCategory: 4,
        contractCategory: 2,
        contractCategoryName: '其他类合同',
        contractState: 4,
        recDate: '2026-10-10'
      },
      fileInfos: [
        {
          fileId: 'f201',
          fileName: '正式合同.pdf',
          positioned: 1,
          sealList: [{ seqId: '901', sealName: '合同专用章' }]
        }
      ],
      onlineSealAttachInfos: [{ fileId: 'f202', fileName: '已签章合同.pdf' }]
    })

    // 1. 归档只读态 + 打印
    routeQuery.wfInstId = '6001'
    routeQuery.isH = '1'
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    expect(vm.form.contractBigCategoryName).toBe('其他费')
    expect(wrapper.text()).toContain('已签章合同.pdf')
    expect(wrapper.text()).toContain('查看签章进度')
    await findButton(wrapper, '打印')!.trigger('click')
    expect(lodop.printWithFallback).toHaveBeenCalledTimes(1)

    // 2. 切至待办审批态，触发「知晓」快捷审批
    routeQuery.isH = '0'
    routeQuery.procInstId = '7001'
    routeQuery.taskId = '8001'
    routeQuery.tacheCode = 'wfAudit'
    routeQuery.userId = '101'
    await flushPromises()

    const ackBtn = findButton(wrapper, '知晓')
    expect(ackBtn).toBeDefined()
    await ackBtn!.trigger('click')
    await flushPromises()
    expect(instApi.finishTaskApi).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: '8001', note: '知晓' })
    )

    // 3. 切回新建路由时全量重置，不残留旧单据数据与附件
    delete routeQuery.wfInstId
    delete routeQuery.procInstId
    delete routeQuery.taskId
    delete routeQuery.userId
    routeQuery.wfId = '820116725460992'
    routeQuery.tacheCode = 'wfApply'
    await flushPromises()

    expect(vm.form.wfInstId).toBe('')
    expect(vm.form.projectName).toBe('')
    expect(vm.form.contractBigCategory).toBe('')
    expect(vm.attachs).toHaveLength(0)
    expect(vm.signedAttachs).toHaveLength(0)
    wrapper.unmount()
  })
})
