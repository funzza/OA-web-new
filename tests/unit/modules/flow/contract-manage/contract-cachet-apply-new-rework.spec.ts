import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, ElSelect, type MessageBoxData } from 'element-plus'
import { mockElMessageBoxConfirm } from '../../../../helpers/element-plus'
import FlowShell from '@/flow/components/FlowShell.vue'
import BackDirectDialog from '@/flow/components/BackDirectDialog.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import ContractCachetApplyNewView from '@/modules/flow/contract-manage/views/ContractCachetApplyNewView.vue'
import { ContractSignAttachmentSection } from '@/modules/flow/contract-manage/components/shared'
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import {
  buildContractCachetNewPayload,
  createInitialContractCachetNewForm,
  type ContractCachetNewFormState
} from '@/modules/flow/contract-manage/components/contract-cachet-new/contractCachetNewFormPure'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { UploadedFileItem } from '@/api/file'
import type { ProjectContractStats } from '@/api/flow/contract-manage'
import * as fileApi from '@/api/file'
import * as contractApi from '@/api/flow/contract-manage'
import * as dictApi from '@/api/sys/dict'
import * as buildApi from '@/api/project/build'
import * as instApi from '@/api/flow/inst'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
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

const CREATOR_USER: UserInfo = {
  userId: 10,
  userName: '发起人甲',
  loginCode: 'creator10',
  orgId: 10,
  orgName: '合约部',
  staffId: 1001,
  entId: 1,
  entName: '宏发路桥',
  userType: 3
}

const APPROVER_USER: UserInfo = {
  userId: 20,
  userName: '审批人乙',
  loginCode: 'approver20',
  orgId: 10,
  orgName: '合约部',
  staffId: 1002,
  entId: 1,
  entName: '宏发路桥',
  userType: 3
}

const ADMIN_USER: UserInfo = {
  userId: 99,
  userName: '系统管理员',
  loginCode: 'admin99',
  orgId: 1,
  orgName: '信息部',
  staffId: 1099,
  entId: 1,
  entName: '宏发路桥',
  userType: 1
}

function setUser(user: UserInfo) {
  const authStore = useAuthStore()
  authStore.userInfo = { ...user }
}

function resetRouteQuery(next?: Record<string, string>) {
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  if (next) {
    Object.assign(routeQuery, next)
  }
}

function createDeferred<T>() {
  let resolve!: (val: T) => void
  let reject!: (err: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function createConfirmAction(): MessageBoxData {
  return Object.assign('confirm' as const, {
    value: '',
    action: 'confirm' as const
  })
}

function buildValidForm(patch?: Partial<ContractCachetNewFormState>): ContractCachetNewFormState {
  return {
    ...createInitialContractCachetNewForm('', '820116725460992'),
    wfTitle: '发起人甲_高速项目工程分包合同(自营项目)_合同用章申报审批备案_甲公司',
    isProject: '1',
    projectId: '3001',
    projectName: '高速项目',
    projectPlace: '江西省',
    projectPrice: '1000',
    contractBigCategory: '2',
    contractCategory: '1',
    contractNum: 'HT-2026-009',
    contractName: '钢材采购合同',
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
    recMan: '10',
    applyMan: '10',
    ...patch
  }
}

function findButton(wrapper: Pick<VueWrapper, 'findAll'>, text: string) {
  return wrapper.findAll('button').find((btn) => btn.text().includes(text))
}

const mountedWrappers: Array<{ unmount: () => void }> = []

function mountView() {
  const wrapper = mount(ContractCachetApplyNewView, {
    global: { plugins: [ElementPlus] }
  })
  mountedWrappers.push(wrapper)
  return wrapper
}

afterEach(() => {
  while (mountedWrappers.length > 0) {
    mountedWrappers.pop()?.unmount()
  }
  vi.restoreAllMocks()
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  resetRouteQuery()
  setUser(CREATOR_USER)

  vi.spyOn(dictApi, 'getDictValuesApi').mockImplementation(async (code) => {
    if (code === 'humanContract') return [{ keyValue: '1', valueName: '分包类合同' }]
    if (code === 'materialContract') return [{ keyValue: '1', valueName: '采购类合同' }]
    if (code === 'mechanicalContract') return [{ keyValue: '1', valueName: '租赁类合同' }]
    if (code === 'otherContract') return [{ keyValue: '2', valueName: '其他类合同' }]
    return []
  })
  vi.spyOn(contractApi, 'getEsignEnableStatusApi').mockResolvedValue(false)
  vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockResolvedValue({})
  vi.spyOn(contractApi, 'saveContractCachetNewApi').mockResolvedValue('90001')
  vi.spyOn(contractApi, 'submitContractCachetNewApi').mockResolvedValue('90002')
  vi.spyOn(contractApi, 'getProjectContractStatsApi').mockResolvedValue({
    validContractsCount: 1,
    validContractsTotalAmount: '100',
    validContractTotalAmountMaterial: '100',
    validContractTotalAmountLabor: '',
    validContractTotalAmountMachine: '',
    validContractTotalAmountOther: '',
    pendingApprovalContractsCount: 0,
    pendingApprovalContractsTotalAmount: '',
    pendingApprovalContractTotalAmountMaterial: '',
    pendingApprovalContractTotalAmountLabor: '',
    pendingApprovalContractTotalAmountMachine: '',
    pendingApprovalContractTotalAmountOther: ''
  })
  vi.spyOn(contractApi, 'pageProjectBillMaterialGroupApi').mockResolvedValue({
    list: [{ materialName: 'HRB400钢筋', unitMaterial: '吨', quantityMaterial: 120 }],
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
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([])
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
    list: [],
    total: 0,
    pageSize: 20,
    pages: 0
  })
  vi.spyOn(lodop, 'printWithFallback').mockResolvedValue({ channel: 'browser', ok: true })
})

describe('缺陷 #1 & #2：切单旧选人防提交、延迟 checkManTaskApi 拦截与 sessionKey 透传', () => {
  it('A 单打开办理人弹窗后切到 B 单，触发选人确认绝不提交 A/B 单且同步递增 sessionKey', async () => {
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(true)
    vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockImplementation(async (id) => ({
      wfBaseMsg: { wfInstId: String(id), wfId: '820116725460992', wfTitle: `合同单-${id}` },
      pccRecord: {
        wfInstId: String(id),
        wfId: '820116725460992',
        recMan: 10,
        applyMan: 10,
        finishState: 0,
        isProject: 1,
        projectId: '3001',
        projectName: `项目-${id}`,
        contractBigCategory: 2,
        contractCategory: 1,
        contractNum: `HT-${id}`,
        contractName: `合同-${id}`,
        isContractModel: 1,
        taxTax: '13%专票',
        numTentative: 1,
        signatory: '甲公司',
        signatoryPrincipal: '李经理',
        signatoryPhone: '13800138000',
        contractSingnDate: '2026-11-20',
        contractOperantDate: '2026-11-21',
        contractPeriod: '1年',
        contractState: 1,
        contractAppoint: '月结80%',
        contractor: '王承包'
      }
    }))

    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '',
      tacheCode: 'wfApply',
      taskId: '',
      isH: '0',
      userId: '10'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm
    const sessionA = vm.formSessionKey

    // 校验 ContractSignAttachmentSection 透传了 sessionKey，并记录 A 单 FlowShell 实例
    const flowShellA = wrapper.findComponent(FlowShell)
    const attachCompA = wrapper.findComponent(ContractSignAttachmentSection)
    expect(attachCompA.props('sessionKey')).toBe(sessionA)

    // A 单点击提交，打开选人弹窗
    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(vm.actionController.selDealManVisible.value).toBe(true)

    // 切到 B 单，旧选人弹窗立即关闭且 sessionKey 递增、FlowShell/附件区重建为新会话实例
    routeQuery.wfInstId = '9002'
    await flushPromises()
    expect(vm.formSessionKey).toBeGreaterThan(sessionA)
    const attachCompB = wrapper.findComponent(ContractSignAttachmentSection)
    expect(attachCompB.props('sessionKey')).toBe(vm.formSessionKey)
    expect(vm.actionController.selDealManVisible.value).toBe(false)

    // 模拟旧实例滞留事件触发选人确认，断言不发送提交请求、不弹成功、不回跳
    flowShellA.vm.$emit('confirmDealMan', { staffId: 888, staffName: '审批人' })
    vm.actionController.handleStaffConfirmed({ staffId: 888, staffName: '审批人' })
    await flushPromises()
    expect(contractApi.submitContractCachetNewApi).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('A 单 checkManTaskApi 延迟返回 true 晚于切单 B 时，弹窗不打开且不提交/不提示/不回跳', async () => {
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const deferredCheck = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi').mockReturnValueOnce(deferredCheck.promise)

    resetRouteQuery({ wfId: '820116725460992', tacheCode: 'wfApply', isH: '0' })
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm
    Object.assign(vm.form, buildValidForm())
    await flushPromises()

    // 发起 A 单提交（checkManTaskApi 挂起）
    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()

    // 在 checkManTaskApi 返回前切至 B 单
    resetRouteQuery({
      wfInstId: '9002',
      wfId: '820116725460992',
      procInstId: '',
      tacheCode: '',
      taskId: '',
      isH: '0',
      userId: '10'
    })
    await flushPromises()

    // A 单延迟返回 true
    deferredCheck.resolve(true)
    await flushPromises()

    expect(vm.actionController.selDealManVisible.value).toBe(false)
    vm.actionController.handleStaffConfirmed({ staffId: 888, staffName: '审批人' })
    await flushPromises()
    expect(contractApi.submitContractCachetNewApi).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('A 单 checkManTaskApi 延迟返回 false 晚于切单 B 时，直接阻断提交且不弹成功/不回跳', async () => {
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const deferredCheck = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi').mockReturnValueOnce(deferredCheck.promise)

    resetRouteQuery({ wfId: '820116725460992', tacheCode: 'wfApply', isH: '0' })
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm
    Object.assign(vm.form, buildValidForm())
    await flushPromises()

    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()

    // 切至 B 单
    resetRouteQuery({
      wfInstId: '9002',
      wfId: '820116725460992',
      procInstId: '',
      tacheCode: '',
      taskId: '',
      isH: '0',
      userId: '10'
    })
    await flushPromises()

    // A 单延迟返回 false（免选人直提分支）
    deferredCheck.resolve(false)
    await flushPromises()

    expect(vm.actionController.selDealManVisible.value).toBe(false)
    expect(contractApi.submitContractCachetNewApi).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('待办审批「知晓」触发后 checkManTaskApi 延迟返回晚于切单 B 时，不调 finishTaskApi 且不弹成功/不回跳', async () => {
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const deferredCheck = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi').mockReturnValueOnce(deferredCheck.promise)
    setUser(APPROVER_USER)
    vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: '9001', wfId: '820116725460992', wfTitle: '待办单A' },
      pccRecord: { recMan: 10, applyMan: 10, finishState: 0 }
    })

    resetRouteQuery({
      wfInstId: '9001',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    await findButton(wrapper, '知晓')!.trigger('click')
    await flushPromises()

    // 切至 B 单
    routeQuery.wfInstId = '9002'
    routeQuery.taskId = '7002'
    await flushPromises()

    // A 单 checkManTaskApi 延迟返回 false
    deferredCheck.resolve(false)
    await flushPromises()

    expect(vm.actionController.selDealManVisible.value).toBe(false)
    expect(instApi.finishTaskApi).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('项目切换时旧项目延迟返回的合同统计响应被序号作废，不覆盖新项目结果', async () => {
    const deferredStatsA = createDeferred<ProjectContractStats>()
    const statsB: ProjectContractStats = {
      validContractsCount: 5,
      validContractsTotalAmount: '888',
      validContractTotalAmountMaterial: '888',
      validContractTotalAmountLabor: '',
      validContractTotalAmountMachine: '',
      validContractTotalAmountOther: '',
      pendingApprovalContractsCount: 0,
      pendingApprovalContractsTotalAmount: '',
      pendingApprovalContractTotalAmountMaterial: '',
      pendingApprovalContractTotalAmountLabor: '',
      pendingApprovalContractTotalAmountMachine: '',
      pendingApprovalContractTotalAmountOther: ''
    }
    vi.spyOn(contractApi, 'getProjectContractStatsApi')
      .mockReturnValueOnce(deferredStatsA.promise)
      .mockResolvedValueOnce(statsB)

    resetRouteQuery({ wfId: '820116725460992', tacheCode: 'wfApply' })
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm
    const dialog = wrapper.findComponent(OaBuildProjectSelectDialog)

    dialog.vm.$emit('confirm', { projectId: '3001', projectName: '项目A', bidPrice: 1000 })
    await flushPromises()
    dialog.vm.$emit('confirm', { projectId: '3002', projectName: '项目B', bidPrice: 2000 })
    await flushPromises()
    expect(vm.statsSummary.validContractsCount).toBe(5)

    // 项目 A 延迟响应到达，必须被静默丢弃
    deferredStatsA.resolve({
      ...statsB,
      validContractsCount: 99,
      validContractsTotalAmount: '999'
    })
    await flushPromises()
    expect(vm.statsSummary.validContractsCount).toBe(5)
    wrapper.unmount()
  })
})

describe('缺陷 #4：归档裸链接与 finishState 终态强制只读全场景', () => {
  it('归档/签章裸链接 ?wfInstId=9001 对发起人与管理员、finishState 为 1/2/0/"" 全量锁定只读', async () => {
    const users = [CREATOR_USER, ADMIN_USER]
    const finishStates: Array<number | string> = [1, 2, 0, '']

    for (const user of users) {
      for (const finishState of finishStates) {
        setUser(user)
        vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockResolvedValueOnce({
          wfBaseMsg: { wfInstId: '9001', wfId: '820116725460992', wfTitle: '归档合同单' },
          pccRecord: { recMan: 10, applyMan: 10, finishState }
        })
        resetRouteQuery({ wfInstId: '9001' })

        const wrapper = mountView()
        await flushPromises()
        const vm = wrapper.vm

        expect(vm.flowState.isH).toBe(true)
        expect(vm.flowState.isFormEdit).toBe(false)
        expect(vm.flowActions.showSave).toBe(false)
        expect(vm.flowActions.showSubmit).toBe(false)
        expect(vm.flowActions.showCancel).toBe(false)
        expect(vm.flowIsFinishState).toBe(Number(finishState) === 1 && finishState !== '')
        wrapper.unmount()
      }
    }
  })

  it('finishState 全枚举 ("", 0, "0", 1, "1", 2) 准确区分编辑态与终态只读，且 flowIsFinishState 仅 1/"1" 为真', async () => {
    const cases: Array<{
      finishState: number | string
      expectReadonly: boolean
      expectFinishStateFlag: boolean
    }> = [
      { finishState: '', expectReadonly: false, expectFinishStateFlag: false },
      { finishState: 0, expectReadonly: false, expectFinishStateFlag: false },
      { finishState: '0', expectReadonly: false, expectFinishStateFlag: false },
      { finishState: 1, expectReadonly: true, expectFinishStateFlag: true },
      { finishState: '1', expectReadonly: true, expectFinishStateFlag: true },
      { finishState: 2, expectReadonly: true, expectFinishStateFlag: false }
    ]

    for (const item of cases) {
      setUser(CREATOR_USER)
      vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockResolvedValueOnce({
        wfBaseMsg: { wfInstId: '9001', wfId: '820116725460992', wfTitle: '状态测试单' },
        pccRecord: { recMan: 10, applyMan: 10, finishState: item.finishState }
      })
      resetRouteQuery({
        wfInstId: '9001',
        procInstId: '',
        tacheCode: '',
        taskId: '',
        isH: '0',
        userId: '10'
      })

      const wrapper = mountView()
      await flushPromises()
      const vm = wrapper.vm

      expect(vm.flowState.isH).toBe(item.expectReadonly)
      expect(vm.flowActions.showSave).toBe(!item.expectReadonly)
      expect(vm.flowActions.showSubmit).toBe(!item.expectReadonly)
      expect(vm.flowActions.showCancel).toBe(!item.expectReadonly)
      expect(vm.flowIsFinishState).toBe(item.expectFinishStateFlag)
      wrapper.unmount()
    }
  })

  it('正常待办审批入口（finishState: 0）正常开放审批提交、回退与撤销按钮', async () => {
    setUser(APPROVER_USER)
    vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9001', wfId: '820116725460992', wfTitle: '待办审批合同单' },
      pccRecord: { recMan: 10, applyMan: 10, finishState: 0 }
    })
    resetRouteQuery({
      wfInstId: '9001',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    expect(vm.flowState.isH).toBe(false)
    expect(vm.flowState.isOprate).toBe(true)
    expect(vm.flowActions.showFinishProc).toBe(true)
    expect(vm.flowActions.showBackDirect).toBe(true)
    expect(vm.flowActions.showCancel).toBe(true)
    wrapper.unmount()
  })
})

describe('Owner 裁定 M1：材料清单归总区轻提示与载荷纯净性', () => {
  it('材料区展示轻提示文案，且保存/提交载荷不包含 materielName/materielUnit/materielNum', async () => {
    resetRouteQuery({ wfId: '820117768015872', tacheCode: 'wfApply' })
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    vm.form.projectId = '3001'
    vm.form.contractBigCategory = '2'
    await flushPromises()
    vm.form.contractCategory = '1'
    vm.form.materielName = 'HRB400钢筋'
    vm.form.materielUnit = '吨'
    vm.form.materielNum = '120'
    await flushPromises()

    expect(wrapper.text()).toContain('材料清单归总仅供审批参照，不随单据落库')

    const payload = buildContractCachetNewPayload(vm.form, [], false)
    const pccRecordKeys = Object.keys(payload.pccRecord)
    expect(pccRecordKeys).not.toContain('materielName')
    expect(pccRecordKeys).not.toContain('materielUnit')
    expect(pccRecordKeys).not.toContain('materielNum')
    wrapper.unmount()
  })
})

describe('第 2 轮返工缺陷 #1：新建草稿首次保存回填 wfInstId 延续同单在途附件上传', () => {
  it('上传先发起、首次保存草稿先返回新 wfInstId、上传随后返回成功时，新 wfInstId 与上传附件均完整保留', async () => {
    const deferredUpload = createDeferred<UploadedFileItem[]>()
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockReturnValueOnce(deferredUpload.promise)
    vi.spyOn(contractApi, 'saveContractCachetNewApi').mockResolvedValueOnce('9901')
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    resetRouteQuery({ wfId: '820116725460992', tacheCode: 'wfApply', isH: '0' })
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm
    const sessionBeforeSave = vm.formSessionKey

    // 1. 新建草稿先发起附件上传（挂起），并记录保存前 FlowShell 与附件区挂载 DOM 节点
    const flowShellElBeforeSave = wrapper.findComponent(FlowShell).element
    const attachSection = wrapper.findComponent(ContractSignAttachmentSection)
    const attachSectionElBeforeSave = attachSection.element
    const fileInput = attachSection.find('input[type="file"]')
    const mockFile = new File(['pdf-content'], '新草稿用章合同.pdf', { type: 'application/pdf' })
    Object.defineProperty(fileInput.element, 'files', {
      value: [mockFile],
      configurable: true
    })
    await fileInput.trigger('change')
    await flushPromises()
    expect(fileApi.uploadAttachmentApi).toHaveBeenCalledTimes(1)

    // 2. 上传仍在途时，首次保存草稿先返回新分配 wfInstId='9901'
    await findButton(wrapper, '保存')!.trigger('click')
    await flushPromises()
    expect(contractApi.saveContractCachetNewApi).toHaveBeenCalledTimes(1)
    expect(vm.form.wfInstId).toBe('9901')
    expect(vm.formSessionKey).toBe(sessionBeforeSave)
    expect(wrapper.findComponent(FlowShell).element).toBe(flowShellElBeforeSave)
    expect(wrapper.findComponent(ContractSignAttachmentSection).element).toBe(
      attachSectionElBeforeSave
    )

    // 3. 在途上传随后返回，断言附件完整落入表单附件区
    deferredUpload.resolve([
      {
        fileId: 'f-9901',
        fileName: '新草稿用章合同.pdf',
        filePath: '/files/f-9901.pdf'
      }
    ])
    await flushPromises()

    expect(vm.form.wfInstId).toBe('9901')
    expect(vm.attachs).toHaveLength(1)
    expect(vm.attachs[0]).toEqual(
      expect.objectContaining({
        fileId: 'f-9901',
        fileName: '新草稿用章合同.pdf',
        filePath: '/files/f-9901.pdf'
      })
    )
    expect(wrapper.text()).toContain('新草稿用章合同.pdf')
    wrapper.unmount()
  })
})

describe('第 2 轮返工缺陷 #2：撤销/撤回/回退/回跳全链路会话绑定', () => {
  function mockMultiOrderDetail() {
    vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockImplementation(async (id) => ({
      wfBaseMsg: { wfInstId: String(id), wfId: '820116725460992', wfTitle: `合同单-${id}` },
      pccRecord: {
        wfInstId: String(id),
        wfId: '820116725460992',
        recMan: 10,
        applyMan: 10,
        finishState: 0
      }
    }))
  }

  it('撤销：确认前切单（A 打开确认 → 切 B → 点确认）绝不调用 cancelProcessApi、不回跳、不弹成功提示', async () => {
    mockMultiOrderDetail()
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const closeSpy = vi.spyOn(ElMessageBox, 'close').mockImplementation(() => {})
    const deferredConfirm = createDeferred<MessageBoxData>()
    const confirmSpy = vi
      .spyOn(ElMessageBox, 'confirm')
      .mockReturnValueOnce(deferredConfirm.promise)

    setUser(CREATOR_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '',
      tacheCode: 'wfApply',
      taskId: '',
      isH: '0',
      userId: '10'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    await findButton(wrapper, '撤销')!.trigger('click')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledWith(
      '撤销后，流程将全部结束，确认提交?',
      '提示',
      expect.objectContaining({
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    )

    // 切至 B 单，确认弹窗触发关闭
    routeQuery.wfInstId = '9002'
    await flushPromises()
    expect(closeSpy).toHaveBeenCalled()

    // 滞留的旧确认框随后 resolve
    deferredConfirm.resolve(createConfirmAction())
    await flushPromises()

    expect(instApi.cancelProcessApi).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(routerPushMock).not.toHaveBeenCalled()
    expect(vm.actionController.submitting.value).toBe(false)
    wrapper.unmount()
  })

  it('撤销：请求发出后切单（A 确认挂起请求 → 切 B → 请求返回成功）B 不回跳、不弹成功提示且 B 的 submitting 不被脏改', async () => {
    mockMultiOrderDetail()
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    mockElMessageBoxConfirm('confirm')
    const deferredCancel = createDeferred<''>()
    vi.spyOn(instApi, 'cancelProcessApi').mockReturnValueOnce(deferredCancel.promise)

    setUser(APPROVER_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    await findButton(wrapper, '撤销')!.trigger('click')
    await flushPromises()
    expect(instApi.cancelProcessApi).toHaveBeenCalledWith({
      wfInstId: '9001',
      note: '',
      taskId: '7001'
    })
    expect(vm.actionController.submitting.value).toBe(true)

    // 切至 B 单，B 单初始 submitting 复位为 false
    routeQuery.wfInstId = '9002'
    routeQuery.taskId = '7002'
    await flushPromises()
    expect(vm.actionController.submitting.value).toBe(false)

    // 模拟 B 单正处于自身提交态
    vm.actionController.submitting.value = true

    // A 单在途撤销请求返回成功
    deferredCancel.resolve('')
    await flushPromises()

    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(routerPushMock).not.toHaveBeenCalled()
    expect(vm.actionController.submitting.value).toBe(true)
    wrapper.unmount()
  })

  it('撤回：确认前切单（A 打开确认 → 切 B → 点确认）绝不调用 recallProcessApi、不回跳、不弹成功提示', async () => {
    mockMultiOrderDetail()
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const closeSpy = vi.spyOn(ElMessageBox, 'close').mockImplementation(() => {})
    const deferredConfirm = createDeferred<MessageBoxData>()
    const confirmSpy = vi
      .spyOn(ElMessageBox, 'confirm')
      .mockReturnValueOnce(deferredConfirm.promise)

    // 发起人查看已发起且离开 wfApply 的流程单 -> isRecall = true
    setUser(CREATOR_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    await findButton(wrapper, '撤回')!.trigger('click')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledWith(
      '您确定要撤回流程吗?',
      '提示',
      expect.objectContaining({
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    )

    // 切至 B 单
    routeQuery.wfInstId = '9002'
    routeQuery.taskId = '7002'
    await flushPromises()
    expect(closeSpy).toHaveBeenCalled()

    // 旧确认窗随后 resolve
    deferredConfirm.resolve(createConfirmAction())
    await flushPromises()

    expect(instApi.recallProcessApi).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(vm.actionController.submitting.value).toBe(false)
    wrapper.unmount()
  })

  it('撤回：请求发出后切单（A 确认挂起请求 → 切 B → 请求返回成功）B 不回跳、不弹成功提示且 B 的 submitting 不被脏改', async () => {
    mockMultiOrderDetail()
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    mockElMessageBoxConfirm('confirm')
    const deferredRecall = createDeferred<''>()
    vi.spyOn(instApi, 'recallProcessApi').mockReturnValueOnce(deferredRecall.promise)

    setUser(CREATOR_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    await findButton(wrapper, '撤回')!.trigger('click')
    await flushPromises()
    expect(instApi.recallProcessApi).toHaveBeenCalledWith({ taskId: '7001' })
    expect(vm.actionController.submitting.value).toBe(true)

    // 切至 B 单，复位 submitting 后模拟 B 单正在提交
    routeQuery.wfInstId = '9002'
    routeQuery.taskId = '7002'
    await flushPromises()
    expect(vm.actionController.submitting.value).toBe(false)
    vm.actionController.submitting.value = true

    // A 单在途撤回请求完成
    deferredRecall.resolve('')
    await flushPromises()

    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(routerPushMock).not.toHaveBeenCalled()
    expect(vm.actionController.submitting.value).toBe(true)
    wrapper.unmount()
  })

  it('同会话正常撤销、撤回与回退成功均正常触发提示与回跳，且跨单滞留回退成功回调被阻断', async () => {
    mockMultiOrderDetail()
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    mockElMessageBoxConfirm('confirm')

    // 1. 同会话正常撤销
    setUser(APPROVER_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })
    const wrapperCancel = mountView()
    await flushPromises()
    await findButton(wrapperCancel, '撤销')!.trigger('click')
    await flushPromises()
    expect(instApi.cancelProcessApi).toHaveBeenCalledWith({
      wfInstId: '9001',
      note: '',
      taskId: '7001'
    })
    expect(successSpy).toHaveBeenCalledWith('取消成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(wrapperCancel.vm.actionController.submitting.value).toBe(false)
    wrapperCancel.unmount()

    // 2. 同会话正常撤回
    vi.clearAllMocks()
    mockElMessageBoxConfirm('confirm')
    setUser(CREATOR_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })
    const wrapperRecall = mountView()
    await flushPromises()
    await findButton(wrapperRecall, '撤回')!.trigger('click')
    await flushPromises()
    expect(instApi.recallProcessApi).toHaveBeenCalledWith({ taskId: '7001' })
    expect(successSpy).toHaveBeenCalledWith('撤回成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(wrapperRecall.vm.actionController.submitting.value).toBe(false)
    wrapperRecall.unmount()

    // 3. 回退弹窗：跨单滞留 back-success 阻断；同会话正常触发提示与回跳
    vi.clearAllMocks()
    setUser(APPROVER_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })
    const wrapperBack = mountView()
    await flushPromises()
    const flowShell = wrapperBack.findComponent(FlowShell)

    await findButton(wrapperBack, '回退')!.trigger('click')
    await flushPromises()
    expect(wrapperBack.vm.actionController.backDirectVisible.value).toBe(true)

    // 切单 B，回退窗关闭；若滞留事件触发 backSuccess，不得提示与回跳
    routeQuery.wfInstId = '9002'
    routeQuery.taskId = '7002'
    await flushPromises()
    expect(wrapperBack.vm.actionController.backDirectVisible.value).toBe(false)
    flowShell.vm.$emit('backSuccess')
    await flushPromises()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    // 同会话 B 单正常打开回退并成功回调
    await findButton(wrapperBack, '回退')!.trigger('click')
    await flushPromises()
    expect(wrapperBack.vm.actionController.backDirectVisible.value).toBe(true)
    const flowShellB = wrapperBack.findComponent(FlowShell)
    expect(flowShellB.element).not.toBe(flowShell.element)
    flowShellB.vm.$emit('backSuccess')
    await flushPromises()
    expect(wrapperBack.vm.actionController.backDirectVisible.value).toBe(false)
    expect(successSpy).toHaveBeenCalledWith('回退成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    wrapperBack.unmount()
  })
})

describe('第 3 轮返工：缺陷 #1 checkManTaskApi 会话序号隔离与缺陷 #2 FlowShell 会话守卫', () => {
  function mockEditableMultiOrderDetail() {
    vi.spyOn(contractApi, 'getContractCachetNewInfoApi').mockImplementation(async (id) => ({
      wfBaseMsg: { wfInstId: String(id), wfId: '820116725460992', wfTitle: `合同单-${id}` },
      pccRecord: {
        wfInstId: String(id),
        wfId: '820116725460992',
        recMan: 10,
        applyMan: 10,
        finishState: 0,
        isProject: 1,
        projectId: '3001',
        projectName: `项目-${id}`,
        contractBigCategory: 2,
        contractCategory: 1,
        contractNum: `HT-${id}`,
        contractName: `合同-${id}`,
        contractPrice: '500000',
        isContractModel: 1,
        taxTax: '13%专票',
        numTentative: 1,
        signatory: `签约方-${id}`,
        signatoryPrincipal: '李经理',
        signatoryPhone: '13800138000',
        contractSingnDate: '2026-11-20',
        contractOperantDate: '2026-11-21',
        contractPeriod: '1年',
        contractState: 1,
        contractAppoint: '月结80%',
        contractor: '王承包'
      }
    }))
  }

  it('缺陷 #1（提交）：A 单 checkManTaskApi 晚于 B 单返回 true 时绝不覆盖 B 单选人回调，确认选人仅提交 B 单', async () => {
    mockEditableMultiOrderDetail()
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const deferredCheckA = createDeferred<boolean>()
    const deferredCheckB = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi')
      .mockReturnValueOnce(deferredCheckA.promise)
      .mockReturnValueOnce(deferredCheckB.promise)

    setUser(CREATOR_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '',
      tacheCode: 'wfApply',
      taskId: '',
      isH: '0',
      userId: '10'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    // A 单发起提交，checkManTaskApi 挂起
    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(instApi.checkManTaskApi).toHaveBeenCalledTimes(1)

    // 切到 B 单并发起提交
    routeQuery.wfInstId = '9002'
    await flushPromises()
    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(instApi.checkManTaskApi).toHaveBeenCalledTimes(2)

    // B 单先返回 true 打开选人窗
    deferredCheckB.resolve(true)
    await flushPromises()
    expect(vm.actionController.selDealManVisible.value).toBe(true)

    // A 单晚到返回 true，必须被序号+会话直接拦截，绝不覆盖 B 单待确认回调
    deferredCheckA.resolve(true)
    await flushPromises()
    expect(vm.actionController.selDealManVisible.value).toBe(true)
    expect(contractApi.submitContractCachetNewApi).not.toHaveBeenCalled()

    // 在 B 单确认选人，断言仅提交 B 单，提示与回跳归属 B 单
    const flowShellB = wrapper.findComponent(FlowShell)
    flowShellB.vm.$emit('confirmDealMan', { staffId: 888, staffName: '审批人B' })
    await flushPromises()

    expect(contractApi.submitContractCachetNewApi).toHaveBeenCalledTimes(1)
    expect(contractApi.submitContractCachetNewApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pccRecord: expect.objectContaining({
          wfInstId: '9002',
          contractNum: 'HT-9002',
          nextStaffId: 888
        })
      })
    )
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledWith('提交成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(vm.actionController.submitting.value).toBe(false)
    wrapper.unmount()
  })

  it('缺陷 #1（提交免选人分支）：A 单 checkManTaskApi 晚于 B 单返回 false 时绝不直提 A 单，也不影响 B 单确认选人提交', async () => {
    mockEditableMultiOrderDetail()
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const deferredCheckA = createDeferred<boolean>()
    const deferredCheckB = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi')
      .mockReturnValueOnce(deferredCheckA.promise)
      .mockReturnValueOnce(deferredCheckB.promise)

    setUser(CREATOR_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '',
      tacheCode: 'wfApply',
      taskId: '',
      isH: '0',
      userId: '10'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()

    routeQuery.wfInstId = '9002'
    await flushPromises()
    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()

    // B 单先返回 true 打开选人窗
    deferredCheckB.resolve(true)
    await flushPromises()
    expect(vm.actionController.selDealManVisible.value).toBe(true)

    // A 单晚到返回 false（免选人分支），必须静默终止
    deferredCheckA.resolve(false)
    await flushPromises()
    expect(contractApi.submitContractCachetNewApi).not.toHaveBeenCalled()
    expect(vm.actionController.selDealManVisible.value).toBe(true)
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    // B 单确认选人正常提交 B 单
    wrapper
      .findComponent(FlowShell)
      .vm.$emit('confirmDealMan', { staffId: 889, staffName: '审批人B2' })
    await flushPromises()

    expect(contractApi.submitContractCachetNewApi).toHaveBeenCalledTimes(1)
    expect(contractApi.submitContractCachetNewApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pccRecord: expect.objectContaining({
          wfInstId: '9002',
          nextStaffId: 889
        })
      })
    )
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('缺陷 #1（待办审批 handleFinishProc）：A 单晚到 checkManTaskApi 返回 true/false 均不污染 B 单审批与选人回调', async () => {
    mockEditableMultiOrderDetail()
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    const deferredCheckA = createDeferred<boolean>()
    const deferredCheckB = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi')
      .mockReturnValueOnce(deferredCheckA.promise)
      .mockReturnValueOnce(deferredCheckB.promise)

    setUser(APPROVER_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm

    // 空意见拦截对齐 useFlowActionController
    await findButton(wrapper, '提交')!.trigger('click')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('请填写您的审批意见或建议')
    expect(instApi.checkManTaskApi).not.toHaveBeenCalled()

    // A 单填写意见并提交审批（checkManTaskApi 挂起）
    wrapper.findComponent(FlowShell).vm.$emit('update:opinion', '同意A单')
    await flushPromises()
    await findButton(wrapper, '提交')!.trigger('click')
    await flushPromises()
    expect(instApi.checkManTaskApi).toHaveBeenCalledWith({
      taskId: '7001',
      wfId: '820116725460992'
    })

    // 切 B 单填写意见并提交审批
    routeQuery.wfInstId = '9002'
    routeQuery.taskId = '7002'
    await flushPromises()
    wrapper.findComponent(FlowShell).vm.$emit('update:opinion', '同意B单')
    await flushPromises()
    await findButton(wrapper, '提交')!.trigger('click')
    await flushPromises()
    expect(instApi.checkManTaskApi).toHaveBeenCalledWith({
      taskId: '7002',
      wfId: '820116725460992'
    })

    // B 单先返回 true 打开选人窗，A 单随后返回 true 被丢弃
    deferredCheckB.resolve(true)
    await flushPromises()
    expect(vm.actionController.selDealManVisible.value).toBe(true)

    deferredCheckA.resolve(true)
    await flushPromises()
    expect(instApi.finishTaskApi).not.toHaveBeenCalled()
    expect(vm.actionController.selDealManVisible.value).toBe(true)

    // B 单确认选人，断言仅完成 B 单任务 7002
    wrapper
      .findComponent(FlowShell)
      .vm.$emit('confirmDealMan', { staffId: 777, staffName: '复核人B' })
    await flushPromises()

    expect(instApi.finishTaskApi).toHaveBeenCalledTimes(1)
    expect(instApi.finishTaskApi).toHaveBeenCalledWith({
      taskId: '7002',
      note: '同意B单',
      nextStaffId: 777
    })
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledWith('提交成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('缺陷 #2：A 单 BackDirectDialog 在途 backDirectApi 晚于切单并打开 B 单回退窗返回成功时，B 单回退弹窗保持打开且无提示/不回跳', async () => {
    mockEditableMultiOrderDetail()
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const deferredBackA = createDeferred<''>()
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([
      { key: 'act-1', label: '发起申请节点' }
    ])
    vi.spyOn(instApi, 'backDirectApi')
      .mockReturnValueOnce(deferredBackA.promise)
      .mockResolvedValueOnce('')

    setUser(APPROVER_USER)
    resetRouteQuery({
      wfInstId: '9001',
      wfId: '820116725460992',
      procInstId: '8001',
      tacheCode: 'wfApprove',
      taskId: '7001',
      isH: '0',
      userId: '20'
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm
    const flowShellA = wrapper.findComponent(FlowShell)

    // A 单打开 BackDirectDialog、选择退回节点并发起 backDirectApi（挂起）
    await findButton(wrapper, '回退')!.trigger('click')
    await flushPromises()
    expect(vm.actionController.backDirectVisible.value).toBe(true)

    const backDialogA = wrapper.findComponent(BackDirectDialog)
    backDialogA.findComponent(ElSelect).vm.$emit('update:modelValue', 'act-1')
    await flushPromises()
    backDialogA.findComponent(OaDialog).vm.$emit('confirm')
    await flushPromises()
    expect(instApi.backDirectApi).toHaveBeenCalledTimes(1)
    expect(instApi.backDirectApi).toHaveBeenCalledWith({
      taskId: '7001',
      toActInstId: 'act-1',
      note: ''
    })

    // 切到 B 单，并打开 B 单的 BackDirectDialog
    routeQuery.wfInstId = '9002'
    routeQuery.taskId = '7002'
    await flushPromises()
    expect(vm.actionController.backDirectVisible.value).toBe(false)
    const flowShellB = wrapper.findComponent(FlowShell)
    expect(flowShellB.element).not.toBe(flowShellA.element)

    await findButton(wrapper, '回退')!.trigger('click')
    await flushPromises()
    expect(vm.actionController.backDirectVisible.value).toBe(true)
    expect(flowShellB.props('showBackDialog')).toBe(true)

    // A 单挂起的 backDirectApi 晚到返回成功：其 update:modelValue(false) 与 success 均被 ContractFlowSessionGuard 隔离丢弃
    deferredBackA.resolve('')
    await flushPromises()

    expect(vm.actionController.backDirectVisible.value).toBe(true)
    expect(flowShellB.props('showBackDialog')).toBe(true)
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(routerPushMock).not.toHaveBeenCalled()

    // B 单自身确认回退成功，正常关闭弹窗、提示并回跳
    const backDialogB = wrapper.findComponent(BackDirectDialog)
    backDialogB.findComponent(ElSelect).vm.$emit('update:modelValue', 'act-1')
    await flushPromises()
    backDialogB.findComponent(OaDialog).vm.$emit('confirm')
    await flushPromises()

    expect(instApi.backDirectApi).toHaveBeenCalledTimes(2)
    expect(instApi.backDirectApi).toHaveBeenLastCalledWith({
      taskId: '7002',
      toActInstId: 'act-1',
      note: ''
    })
    expect(vm.actionController.backDirectVisible.value).toBe(false)
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledWith('回退成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})

describe('第 4 轮返工：提交等待 checkManTaskApi / 选人确认期间清空必填项二次同步校验拦截', () => {
  async function fillValidFormForSubmit(form: ContractCachetNewFormState) {
    Object.assign(form, buildValidForm())
    await flushPromises()
    // contractBigCategory 变更 watcher 会清空 contractCategory，等待 flush 后补齐合同类别
    form.contractCategory = '1'
    await flushPromises()
  }

  it('免选人直提路径：等待 checkManTaskApi 期间清空 contractName，检查返回 false 时被二次校验拦截且复位 submitting', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const deferredCheck = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi').mockReturnValueOnce(deferredCheck.promise)

    resetRouteQuery({ wfId: '820116725460992', tacheCode: 'wfApply', isH: '0' })
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm
    await fillValidFormForSubmit(vm.form)

    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(instApi.checkManTaskApi).toHaveBeenCalledTimes(1)
    expect(vm.actionController.submitting.value).toBe(true)

    // 等待 checkManTaskApi 返回期间清空必填项 contractName
    vm.form.contractName = ''
    await flushPromises()

    // 免选人直提分支返回 false
    deferredCheck.resolve(false)
    await flushPromises()

    expect(contractApi.submitContractCachetNewApi).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledWith('合同名称不能为空')
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(routerPushMock).not.toHaveBeenCalled()
    expect(vm.actionController.submitting.value).toBe(false)
    wrapper.unmount()
  })

  it('选人确认路径（检查期间清空）：等待 checkManTaskApi 期间清空 contractName，返回 true 打开选人窗后确认办理人被二次校验拦截', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const deferredCheck = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi').mockReturnValueOnce(deferredCheck.promise)

    resetRouteQuery({ wfId: '820116725460992', tacheCode: 'wfApply', isH: '0' })
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm
    await fillValidFormForSubmit(vm.form)

    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(instApi.checkManTaskApi).toHaveBeenCalledTimes(1)

    // 等待 checkManTaskApi 期间清空 contractName
    vm.form.contractName = ''
    await flushPromises()

    // checkManTaskApi 返回 true 正常打开选人窗
    deferredCheck.resolve(true)
    await flushPromises()
    expect(vm.actionController.selDealManVisible.value).toBe(true)
    expect(vm.actionController.submitting.value).toBe(false)

    // 确认办理人：在组装载荷与调 submit 接口前二次校验拦截
    wrapper
      .findComponent(FlowShell)
      .vm.$emit('confirmDealMan', { staffId: 888, staffName: '审批人甲' })
    await flushPromises()

    expect(contractApi.submitContractCachetNewApi).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledWith('合同名称不能为空')
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(routerPushMock).not.toHaveBeenCalled()
    expect(vm.actionController.selDealManVisible.value).toBe(false)
    expect(vm.actionController.submitting.value).toBe(false)
    wrapper.unmount()
  })

  it('选人确认路径（选人弹窗打开期间清空）：选人窗打开后清空 contractName 再确认办理人，同样被二次校验精准拦截', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValueOnce(true)

    resetRouteQuery({ wfId: '820116725460992', tacheCode: 'wfApply', isH: '0' })
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm
    await fillValidFormForSubmit(vm.form)

    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(vm.actionController.selDealManVisible.value).toBe(true)

    // 选人弹窗打开期间清空 contractName 后确认办理人
    vm.form.contractName = ''
    await flushPromises()
    wrapper
      .findComponent(FlowShell)
      .vm.$emit('confirmDealMan', { staffId: 889, staffName: '审批人乙' })
    await flushPromises()

    expect(contractApi.submitContractCachetNewApi).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledWith('合同名称不能为空')
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(routerPushMock).not.toHaveBeenCalled()
    expect(vm.actionController.submitting.value).toBe(false)
    wrapper.unmount()
  })

  it('正常提交回归：合法表单免选人直提与选人确认均正常调用 submitContractCachetNewApi 1 次并成功回跳', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    // 1. 免选人直提正常提交
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValueOnce(false)
    resetRouteQuery({ wfId: '820116725460992', tacheCode: 'wfApply', isH: '0' })
    const wrapperDirect = mountView()
    await flushPromises()
    await fillValidFormForSubmit(wrapperDirect.vm.form)

    await findButton(wrapperDirect, '提交申请')!.trigger('click')
    await flushPromises()

    expect(warnSpy).not.toHaveBeenCalled()
    expect(contractApi.submitContractCachetNewApi).toHaveBeenCalledTimes(1)
    expect(contractApi.submitContractCachetNewApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pccRecord: expect.objectContaining({
          contractName: '钢材采购合同'
        })
      })
    )
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledWith('提交成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(wrapperDirect.vm.actionController.submitting.value).toBe(false)
    wrapperDirect.unmount()

    // 2. 选人确认正常提交
    vi.clearAllMocks()
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValueOnce(true)
    resetRouteQuery({ wfId: '820116725460992', tacheCode: 'wfApply', isH: '0' })
    const wrapperStaff = mountView()
    await flushPromises()
    await fillValidFormForSubmit(wrapperStaff.vm.form)

    await findButton(wrapperStaff, '提交申请')!.trigger('click')
    await flushPromises()
    expect(wrapperStaff.vm.actionController.selDealManVisible.value).toBe(true)

    wrapperStaff
      .findComponent(FlowShell)
      .vm.$emit('confirmDealMan', { staffId: 890, staffName: '审批人丙' })
    await flushPromises()

    expect(warnSpy).not.toHaveBeenCalled()
    expect(contractApi.submitContractCachetNewApi).toHaveBeenCalledTimes(1)
    expect(contractApi.submitContractCachetNewApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pccRecord: expect.objectContaining({
          contractName: '钢材采购合同',
          nextStaffId: 890
        })
      })
    )
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledWith('提交成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(wrapperStaff.vm.actionController.submitting.value).toBe(false)
    wrapperStaff.unmount()
  })
})
