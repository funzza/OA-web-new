/**
 * 合同变更流程（/flow/AlterationOfContract）返工缺陷专项回归测试（任务卡 T-0099）
 * 覆盖：
 * - 第 1 轮 #1/#2/#3/#4：切单防选人串单、sessionKey 透传、原合同/已签附件请求序号失效、归档/终态强制只读、水合时序
 * - 第 2 轮缺陷 #1：首次保存草稿分配 wfInstId 延续同单在途附件上传
 * - 第 2 轮缺陷 #2：撤销/撤回/回退/回跳全链路会话绑定（确认前切单、请求发出后切单、同会话回归）
 * - 第 2 轮缺陷 #3（方案 5-A1）：草稿 save 发 '' 防伪 0、显式填 0 放行、旧草稿切类 submit 传 0 覆写清零与归档零污染、只读详情隔离展示
 * - 第 4 轮缺陷（r4-c）：提交等待 checkManTaskApi / 选人确认期间清空必填金额同步二次校验拦截，显式 0 与正数双路径回归
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import { createMockUserInfo } from '../../../../helpers'
import { useAuthStore } from '@/stores/auth'
import * as fileApi from '@/api/file'
import * as contractManageApi from '@/api/flow/contract-manage'
import * as instApi from '@/api/flow/inst'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import type { UploadedFileItem } from '@/api/file'
import type { ContractAttachFileItem, ContractChangeEntity } from '@/api/flow/contract-manage/types'
import type { FlowActionVisibility, FlowState } from '@/flow/types'
import BackDirectDialog from '@/flow/components/BackDirectDialog.vue'
import AlterationOfContractView from '@/modules/flow/contract-manage/views/AlterationOfContractView.vue'
import ContractChangeSelectDialog from '@/modules/flow/contract-manage/components/contract-alteration/ContractChangeSelectDialog.vue'
import {
  PERSISTED_AMOUNT_CLEAR_BLOCK_MESSAGE,
  createInitialPersistedAmountFlags,
  markPersistedAmountFlagsFromDetail,
  markPersistedAmountFlagsFromPayload,
  validateContractAlterationForSave,
  validateContractAlterationForSubmit
} from '@/modules/flow/contract-manage/composables/useAlterationOfContractForm'

const routerPushMock = vi.fn()
const routerBackMock = vi.fn()
const currentRouteState = reactive({
  path: '/flow/AlterationOfContract',
  query: {} as Record<string, string>
})

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => currentRouteState,
    useRouter: () => ({
      push: routerPushMock,
      back: routerBackMock
    })
  }
})

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

const CONFIRM_BOX_DATA: MessageBoxData = Object.assign('confirm' as const, {
  value: '',
  action: 'confirm' as const
})

function createDeferred<T>(): Deferred<T> {
  let resolveFn!: (value: T) => void
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve
  })
  return { promise, resolve: resolveFn }
}

/** 模拟后端 Jackson BigDecimal("") -> null 与 tk.mybatis updateByPrimaryKeySelective */
interface SimulatedChangeDbRow {
  wfInstId: string
  contractId: string
  changeCategory: number | null
  revisedContractAmount: number | null
  paidAmount: number | null
  receivedInvoiceAmount: number | null
  settlementAmount: number | null
}

function parseJacksonBigDecimal(val: number | string | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isNaN(num) ? null : num
}

function serializeJacksonNullToEmpty(val: number | null): number | string {
  return val === null ? '' : val
}

function simulateInsertChangeRow(
  wfInstId: string,
  incoming: ContractChangeEntity
): SimulatedChangeDbRow {
  return {
    wfInstId,
    contractId: String(incoming.contractId ?? ''),
    changeCategory: parseJacksonBigDecimal(incoming.changeCategory),
    revisedContractAmount: parseJacksonBigDecimal(incoming.revisedContractAmount),
    paidAmount: parseJacksonBigDecimal(incoming.paidAmount),
    receivedInvoiceAmount: parseJacksonBigDecimal(incoming.receivedInvoiceAmount),
    settlementAmount: parseJacksonBigDecimal(incoming.settlementAmount)
  }
}

function simulateUpdateByPrimaryKeySelective(
  dbRow: SimulatedChangeDbRow,
  incoming: ContractChangeEntity
): SimulatedChangeDbRow {
  const next: SimulatedChangeDbRow = { ...dbRow }
  const nextCategory = parseJacksonBigDecimal(incoming.changeCategory)
  if (nextCategory !== null) next.changeCategory = nextCategory
  const nextRevised = parseJacksonBigDecimal(incoming.revisedContractAmount)
  if (nextRevised !== null) next.revisedContractAmount = nextRevised
  const nextPaid = parseJacksonBigDecimal(incoming.paidAmount)
  if (nextPaid !== null) next.paidAmount = nextPaid
  const nextInvoiced = parseJacksonBigDecimal(incoming.receivedInvoiceAmount)
  if (nextInvoiced !== null) next.receivedInvoiceAmount = nextInvoiced
  const nextSettlement = parseJacksonBigDecimal(incoming.settlementAmount)
  if (nextSettlement !== null) next.settlementAmount = nextSettlement
  return next
}

/** 模拟后端 BackupServiceImpl:1257-1259,1898 归档无条件回写原合同 change_price */
function simulateBackupContractDoChange(
  originContract: { contractPrice: number; changeType: number | null; changePrice: number | null },
  changeRow: SimulatedChangeDbRow
) {
  return {
    ...originContract,
    changeType: changeRow.changeCategory,
    changePrice: changeRow.revisedContractAmount
  }
}

describe('AlterationOfContractView 返工缺陷专项回归（#1/#2/#3/#4/#5）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    currentRouteState.path = '/flow/AlterationOfContract'
    currentRouteState.query = {}
    useAuthStore().userInfo = createMockUserInfo({ userId: 1001, userName: '张三', userType: 3 })
    vi.spyOn(contractManageApi, 'getEsignEnableStatusApi').mockResolvedValue(true)
    vi.spyOn(contractManageApi, 'getContractOriginalFilesApi').mockResolvedValue([])
    vi.spyOn(contractManageApi, 'getContractSignedFilesApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pages: 0,
      pageNum: 1,
      pageSize: 10
    })
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pages: 0,
      pageNum: 1,
      pageSize: 10
    })
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  })

  it('缺陷 #1 & #2：A 单打开选人窗或延迟 checkManTaskApi 返回后切至 B 单，绝不提交且递增 sessionKey', async () => {
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply' }
    const checkManDeferred1 = createDeferred<boolean>()
    const checkManDeferred2 = createDeferred<boolean>()
    const checkManSpy = vi
      .spyOn(instApi, 'checkManTaskApi')
      .mockResolvedValueOnce(true)
      .mockReturnValueOnce(checkManDeferred1.promise)
      .mockReturnValueOnce(checkManDeferred2.promise)
    const submitSpy = vi.spyOn(contractManageApi, 'submitContractChangeApi').mockResolvedValue('1')
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const getFlowShell = () => wrapper.findComponent({ name: 'FlowShell' })
    const getAttachSection = () => wrapper.findComponent({ name: 'ContractSignAttachmentSection' })
    const initialSessionKey = Number(getAttachSection().props('sessionKey'))
    expect(initialSessionKey).toBeGreaterThan(0)

    // 场景 1：A 单已打开选人弹窗 -> 切至 B 单 -> 旧/新 FlowShell 确认选人均不提交、不提示、不回跳
    wrapper.vm.form.projectId = '3001'
    wrapper.vm.form.contractId = '7001'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = 'A单解除'
    const flowShellA = getFlowShell()
    flowShellA.vm.$emit('submit')
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(true)

    currentRouteState.query = { wfId: '8802', tacheCode: 'wfApply' }
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(false)
    const sessionKeyAfterB = Number(getAttachSection().props('sessionKey'))
    expect(sessionKeyAfterB).toBeGreaterThan(initialSessionKey)

    flowShellA.vm.$emit('confirmDealMan', { staffId: 9009, staffName: '审批人' })
    getFlowShell().vm.$emit('confirmDealMan', { staffId: 9009, staffName: '审批人' })
    await flushPromises()
    expect(submitSpy).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    // 场景 2：B 单发起提交，checkManTaskApi 挂起期间切至 C 单，随后延迟返回 true 须保持关窗并阻断提交
    wrapper.vm.form.projectId = '3002'
    wrapper.vm.form.contractId = '7002'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = 'B单解除'
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    currentRouteState.query = { wfId: '8803', tacheCode: 'wfApply' }
    await flushPromises()

    checkManDeferred1.resolve(true)
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(false)
    getFlowShell().vm.$emit('confirmDealMan', { staffId: 9010, staffName: '审批人2' })
    await flushPromises()
    expect(submitSpy).not.toHaveBeenCalled()

    // 场景 3：C 单发起提交，checkManTaskApi 挂起期间切至 D 单，随后延迟返回 false 须拦截 submitContractChangeApi
    wrapper.vm.form.projectId = '3003'
    wrapper.vm.form.contractId = '7003'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = 'C单解除'
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    currentRouteState.query = { wfId: '8804', tacheCode: 'wfApply' }
    await flushPromises()

    checkManDeferred2.resolve(false)
    await flushPromises()
    expect(checkManSpy).toHaveBeenCalledTimes(3)
    expect(submitSpy).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    successSpy.mockRestore()
    wrapper.unmount()
  })

  it('缺陷 #1（审批流转）：延迟 checkManTaskApi 返回 false 时切单后阻断 finishTaskApi', async () => {
    currentRouteState.query = {
      wfInstId: '9101',
      procInstId: '7101',
      tacheCode: 'audit',
      taskId: '6101',
      userId: '1001',
      isH: '0'
    }
    vi.spyOn(contractManageApi, 'getContractChangeInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: '9101', wfId: '8801', wfTitle: '审批中' },
      contractChangeExtend: { applyMan: 2002, finishState: 0, changeCategory: 2, remark: '解除' }
    })
    const finishCheckDeferred = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi').mockReturnValueOnce(finishCheckDeferred.promise)
    const finishSpy = vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await wrapper.find('.ack-btn').trigger('click')
    await flushPromises()

    // 切至新单后原单 checkManTaskApi 才返回 false
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply' }
    await flushPromises()
    finishCheckDeferred.resolve(false)
    await flushPromises()

    expect(finishSpy).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    successSpy.mockRestore()
    wrapper.unmount()
  })

  it('缺陷 #3：选项目 A + 合同 A 附件挂起后切换项目 B，晚到响应必须被丢弃', async () => {
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply' }
    const origDeferred = createDeferred<ContractAttachFileItem[]>()
    const signedDeferred = createDeferred<ContractAttachFileItem[]>()
    vi.spyOn(contractManageApi, 'getContractOriginalFilesApi').mockReturnValueOnce(
      origDeferred.promise
    )
    vi.spyOn(contractManageApi, 'getContractSignedFilesApi').mockReturnValueOnce(
      signedDeferred.promise
    )

    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const buildDialog = wrapper.findComponent({ name: 'OaBuildProjectSelectDialog' })
    const contractDialog = wrapper.findComponent(ContractChangeSelectDialog)

    buildDialog.vm.$emit('confirm', { projectId: 'P-A', projectName: '项目A' })
    await flushPromises()
    contractDialog.vm.$emit('confirm', {
      contractId: 'C-A',
      contractName: '项目A合同',
      contractPrice: 50000
    })
    await flushPromises()

    // 尚未返回附件时立即切至项目 B（尚未选新合同）
    buildDialog.vm.$emit('confirm', { projectId: 'P-B', projectName: '项目B' })
    await flushPromises()

    // 项目 A 晚到附件返回
    origDeferred.resolve([{ fileId: 'stale-orig', fileName: '项目A原合同.pdf' }])
    signedDeferred.resolve([{ fileId: 'stale-signed', fileName: '项目A已签合同.pdf' }])
    await flushPromises()

    expect(wrapper.vm.form.projectId).toBe('P-B')
    expect(wrapper.vm.form.contractId).toBe('')
    expect(wrapper.vm.originalContractFileList).toEqual([])
    expect(wrapper.vm.signedFileList).toEqual([])

    wrapper.unmount()
  })

  it('缺陷 #4：归档裸链接与 finishState 终态强制锁定只读（含管理员），正常草稿与待办审批不受影响', async () => {
    const infoSpy = vi.spyOn(contractManageApi, 'getContractChangeInfoApi')

    // 1. 归档裸链接 ?wfInstId=9201（发起人视角 & 管理员视角）
    infoSpy.mockResolvedValue({
      wfBaseMsg: { wfInstId: '9201', wfId: '8801', wfTitle: '归档单' },
      contractChangeExtend: { applyMan: 1001, finishState: 0, changeCategory: 2, remark: '归档' }
    })
    currentRouteState.query = { wfInstId: '9201' }
    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const getFlowShell = () => wrapper.findComponent({ name: 'FlowShell' })
    const assertLockedReadonly = () => {
      const flowShell = getFlowShell()
      const state = flowShell.props('state') as FlowState
      const actions = flowShell.props('actions') as FlowActionVisibility
      expect(state.isH).toBe(true)
      expect(state.isFormEdit).toBe(false)
      expect(actions.showSave).toBe(false)
      expect(actions.showSubmit).toBe(false)
      expect(actions.showCancel).toBe(false)
      expect(actions.showFinishProc).toBe(false)
      expect(actions.showPrint).toBe(true)
    }
    assertLockedReadonly()

    // 切换为管理员仍必须锁定只读
    useAuthStore().userInfo = createMockUserInfo({ userId: 1, userName: '管理员', userType: 1 })
    await flushPromises()
    assertLockedReadonly()

    // 2. finishState 为 1 / '1' / 2 时即便带 isH=0&tacheCode=wfApply 仍强制只读
    useAuthStore().userInfo = createMockUserInfo({ userId: 1001, userName: '张三', userType: 3 })
    for (const terminalState of [1, '1', 2, '2']) {
      infoSpy.mockResolvedValueOnce({
        wfBaseMsg: { wfInstId: '9202', wfId: '8801', wfTitle: '终态单' },
        contractChangeExtend: {
          applyMan: 1001,
          finishState: terminalState,
          changeCategory: 2,
          remark: '已完结'
        }
      })
      currentRouteState.query = {
        wfInstId: '9202',
        isH: '0',
        tacheCode: 'wfApply',
        userId: String(terminalState)
      }
      await flushPromises()
      assertLockedReadonly()
    }

    // 3. finishState 为 '' / 0 / '0' 时正常草稿可编辑
    for (const activeState of ['', 0, '0']) {
      infoSpy.mockResolvedValueOnce({
        wfBaseMsg: { wfInstId: '9203', wfId: '8801', wfTitle: '草稿单' },
        contractChangeExtend: {
          applyMan: 1001,
          finishState: activeState,
          changeCategory: 2,
          remark: '草稿'
        }
      })
      currentRouteState.query = {
        wfInstId: '9203',
        procInstId: '',
        tacheCode: '',
        taskId: '',
        isH: '0',
        userId: String(activeState || 'empty')
      }
      await flushPromises()
      const flowShell = getFlowShell()
      const state = flowShell.props('state') as FlowState
      const actions = flowShell.props('actions') as FlowActionVisibility
      expect(state.isH).toBe(false)
      expect(state.isFormEdit).toBe(true)
      expect(actions.showSave).toBe(true)
      expect(actions.showSubmit).toBe(true)
    }

    // 4. 正常待办审批态（finishState=0）不受影响
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9204', wfId: '8801', wfTitle: '待办单' },
      contractChangeExtend: { applyMan: 2002, finishState: 0, changeCategory: 2, remark: '待办' }
    })
    currentRouteState.query = {
      wfInstId: '9204',
      procInstId: '7204',
      tacheCode: 'audit',
      taskId: '6204',
      isH: '0',
      userId: '1001'
    }
    await flushPromises()
    const todoFlowShell = getFlowShell()
    const todoState = todoFlowShell.props('state') as FlowState
    const todoActions = todoFlowShell.props('actions') as FlowActionVisibility
    expect(todoState.isH).toBe(false)
    expect(todoState.isOprate).toBe(true)
    expect(todoActions.showFinishProc).toBe(true)

    wrapper.unmount()
  })

  it('第 2 轮缺陷 #1：新建变更草稿上传先发起、首次保存草稿先返回新 wfInstId、上传随后返回时附件完整保留', async () => {
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply' }
    const uploadDeferred = createDeferred<UploadedFileItem[]>()
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockReturnValueOnce(uploadDeferred.promise)
    const saveSpy = vi
      .spyOn(contractManageApi, 'saveContractChangeApi')
      .mockResolvedValueOnce('99501')
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    wrapper.vm.form.projectId = '3001'
    wrapper.vm.form.projectName = '项目A'
    wrapper.vm.form.contractId = '7001'
    wrapper.vm.form.contractName = '原合同'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = '首次保存草稿'

    // 1. 先触发附件上传（在途挂起）
    const fileInput = wrapper.find<HTMLInputElement>(
      '.contract-sign-attach-section .hidden-file-input'
    )
    Object.defineProperty(fileInput.element, 'files', {
      value: [new File(['alteration-draft'], '变更草稿附件.pdf')],
      configurable: true
    })
    await fileInput.trigger('change')
    await flushPromises()

    // 2. 首次保存草稿先返回新 wfInstId（同单 sessionKey 绝不变，ContractFlowSessionGuard / FlowShell 不重载）
    const flowShellBefore = wrapper.findComponent({ name: 'FlowShell' })
    const attachSectionBefore = wrapper.findComponent({ name: 'ContractSignAttachmentSection' })
    const flowShellElBefore = flowShellBefore.element
    const attachSectionElBefore = attachSectionBefore.element
    const sessionKeyBefore = Number(attachSectionBefore.props('sessionKey'))
    flowShellBefore.vm.$emit('save')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.form.wfInstId).toBe('99501')
    const flowShellAfter = wrapper.findComponent({ name: 'FlowShell' })
    const attachSectionAfter = wrapper.findComponent({ name: 'ContractSignAttachmentSection' })
    expect(Number(attachSectionAfter.props('sessionKey'))).toBe(sessionKeyBefore)
    expect(flowShellAfter.element).toBe(flowShellElBefore)
    expect(attachSectionAfter.element).toBe(attachSectionElBefore)

    // 3. 在途上传随后成功返回：必须保留在当前表单附件列表中
    uploadDeferred.resolve([
      { fileId: 'att-new-1', fileName: '变更草稿附件.pdf', filePath: '/upload/att-new-1.pdf' }
    ])
    await flushPromises()

    expect(wrapper.vm.attachs).toHaveLength(1)
    expect(wrapper.vm.attachs[0]?.fileId).toBe('att-new-1')
    expect(wrapper.vm.attachs[0]?.fileName).toBe('变更草稿附件.pdf')

    successSpy.mockRestore()
    wrapper.unmount()
  })

  it('第 2 轮缺陷 #2：撤销/撤回确认前切单、请求发出后切单阻断串单与误回跳，同会话与回退正常闭环', async () => {
    const infoSpy = vi.spyOn(contractManageApi, 'getContractChangeInfoApi')
    infoSpy.mockImplementation(async (wfInstId) => ({
      wfBaseMsg: { wfInstId: String(wfInstId), wfId: '8801', wfTitle: `变更单-${wfInstId}` },
      contractChangeExtend: {
        wfInstId: String(wfInstId),
        projectId: '3001',
        contractId: '7001',
        applyMan: 1001,
        finishState: 0,
        changeCategory: 2,
        remark: '测试'
      }
    }))

    const cancelConfirmDeferred1 = createDeferred<MessageBoxData>()
    const cancelApiDeferred = createDeferred<''>()
    const recallConfirmDeferred1 = createDeferred<MessageBoxData>()
    const recallApiDeferred = createDeferred<''>()
    const bSaveDeferred = createDeferred<string>()

    const confirmSpy = vi
      .spyOn(ElMessageBox, 'confirm')
      .mockReturnValueOnce(cancelConfirmDeferred1.promise) // 场景 1：撤销确认前切单
      .mockResolvedValueOnce(CONFIRM_BOX_DATA) // 场景 2：撤销请求发出后切单
      .mockResolvedValueOnce(CONFIRM_BOX_DATA) // 场景 3：撤销同会话正常
      .mockReturnValueOnce(recallConfirmDeferred1.promise) // 场景 4：撤回确认前切单
      .mockResolvedValueOnce(CONFIRM_BOX_DATA) // 场景 5：撤回请求发出后切单
      .mockResolvedValueOnce(CONFIRM_BOX_DATA) // 场景 6：撤回同会话正常
    const closeBoxSpy = vi.spyOn(ElMessageBox, 'close').mockImplementation(() => undefined)
    const cancelApiSpy = vi
      .spyOn(instApi, 'cancelProcessApi')
      .mockReturnValueOnce(cancelApiDeferred.promise)
      .mockResolvedValueOnce('')
    const recallApiSpy = vi
      .spyOn(instApi, 'recallProcessApi')
      .mockReturnValueOnce(recallApiDeferred.promise)
      .mockResolvedValueOnce('')
    vi.spyOn(contractManageApi, 'saveContractChangeApi').mockReturnValueOnce(bSaveDeferred.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    currentRouteState.query = {
      wfInstId: '9501',
      procInstId: '7501',
      tacheCode: 'wfApply',
      taskId: '6501',
      isH: '0'
    }
    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const getFlowShell = () => wrapper.findComponent({ name: 'FlowShell' })

    // 场景 1：撤销确认前切单 -> 关闭确认窗，旧确认延迟 resolve 不发 API、不提示、不回跳
    getFlowShell().vm.$emit('cancel')
    await flushPromises()
    currentRouteState.query = {
      wfInstId: '9502',
      procInstId: '7502',
      tacheCode: 'wfApply',
      taskId: '6502',
      isH: '0'
    }
    await flushPromises()
    expect(closeBoxSpy).toHaveBeenCalled()

    cancelConfirmDeferred1.resolve(CONFIRM_BOX_DATA)
    await flushPromises()
    expect(cancelApiSpy).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    // 场景 2：撤销请求发出后切单 -> B 单复位 submitting，B 单发起保存中时 A 单返回不提示、不回跳、不脏改 B 单 submitting
    getFlowShell().vm.$emit('cancel')
    await flushPromises()
    expect(cancelApiSpy).toHaveBeenCalledTimes(1)
    expect(cancelApiSpy).toHaveBeenLastCalledWith({
      wfInstId: '9502',
      note: '',
      taskId: '6502'
    })
    expect(getFlowShell().props('submitting')).toBe(true)

    currentRouteState.query = {
      wfInstId: '9503',
      procInstId: '7503',
      tacheCode: 'wfApply',
      taskId: '6503',
      isH: '0'
    }
    await flushPromises()
    expect(getFlowShell().props('submitting')).toBe(false)

    // B 单自身进入保存中，验证 A 单晚到 finally 不得把 B 单 submitting 清成 false
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(getFlowShell().props('submitting')).toBe(true)

    cancelApiDeferred.resolve('')
    await flushPromises()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(getFlowShell().props('submitting')).toBe(true)

    bSaveDeferred.resolve('9503')
    await flushPromises()
    expect(getFlowShell().props('submitting')).toBe(false)
    successSpy.mockClear()

    // 场景 3：撤销同会话正常执行 -> 校验确认文案、成功提示与回跳
    getFlowShell().vm.$emit('cancel')
    await flushPromises()
    expect(confirmSpy).toHaveBeenNthCalledWith(
      3,
      '撤销后，流程将全部结束，确认提交?',
      '提示',
      expect.objectContaining({
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    )
    expect(cancelApiSpy).toHaveBeenCalledTimes(2)
    expect(cancelApiSpy).toHaveBeenLastCalledWith({
      wfInstId: '9503',
      note: '',
      taskId: '6503'
    })
    expect(successSpy).toHaveBeenCalledWith('取消成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)

    successSpy.mockClear()
    routerBackMock.mockClear()

    // 场景 4：撤回确认前切单 -> 不发 recallProcessApi、不提示、不回跳
    getFlowShell().vm.$emit('recall')
    await flushPromises()
    currentRouteState.query = {
      wfInstId: '9504',
      procInstId: '7504',
      tacheCode: 'wfApply',
      taskId: '6504',
      isH: '0'
    }
    await flushPromises()
    recallConfirmDeferred1.resolve(CONFIRM_BOX_DATA)
    await flushPromises()
    expect(recallApiSpy).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    // 场景 5：撤回请求发出后切单 -> 不提示、不回跳且不破坏新单 submitting
    getFlowShell().vm.$emit('recall')
    await flushPromises()
    expect(recallApiSpy).toHaveBeenCalledTimes(1)
    expect(recallApiSpy).toHaveBeenLastCalledWith({ taskId: '6504' })
    expect(getFlowShell().props('submitting')).toBe(true)

    currentRouteState.query = {
      wfInstId: '9505',
      procInstId: '7505',
      tacheCode: 'wfApply',
      taskId: '6505',
      isH: '0'
    }
    await flushPromises()
    expect(getFlowShell().props('submitting')).toBe(false)

    recallApiDeferred.resolve('')
    await flushPromises()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    // 场景 6：撤回同会话正常执行 -> 校验确认文案、成功提示与回跳
    getFlowShell().vm.$emit('recall')
    await flushPromises()
    expect(confirmSpy).toHaveBeenNthCalledWith(
      6,
      '您确定要撤回流程吗?',
      '提示',
      expect.objectContaining({
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    )
    expect(recallApiSpy).toHaveBeenCalledTimes(2)
    expect(recallApiSpy).toHaveBeenLastCalledWith({ taskId: '6505' })
    expect(successSpy).toHaveBeenCalledWith('撤回成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)

    // 场景 7：回退弹窗切单后晚到 backSuccess 被拦截，同会话正常提示并回跳
    successSpy.mockClear()
    routerBackMock.mockClear()
    const staleFlowShell = getFlowShell()
    staleFlowShell.vm.$emit('backDirect')
    await flushPromises()
    expect(getFlowShell().props('showBackDialog')).toBe(true)

    currentRouteState.query = {
      wfInstId: '9506',
      procInstId: '7506',
      tacheCode: 'audit',
      taskId: '6506',
      isH: '0'
    }
    await flushPromises()
    expect(getFlowShell().props('showBackDialog')).toBe(false)
    staleFlowShell.vm.$emit('backSuccess')
    getFlowShell().vm.$emit('backSuccess')
    await flushPromises()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    getFlowShell().vm.$emit('backDirect')
    await flushPromises()
    getFlowShell().vm.$emit('backSuccess')
    await flushPromises()
    expect(successSpy).toHaveBeenCalledWith('回退成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)

    confirmSpy.mockRestore()
    closeBoxSpy.mockRestore()
    successSpy.mockRestore()
    wrapper.unmount()
  })

  it('第 2 轮缺陷 #3（方案 5-A1 场景 1 & 2）：草稿保存不写伪 0 拦截留空重开提交，用户显式填 0 正常回填放行', async () => {
    const dbStore = new Map<string, SimulatedChangeDbRow>()
    let seqId = 9800

    const infoSpy = vi
      .spyOn(contractManageApi, 'getContractChangeInfoApi')
      .mockImplementation(async (wfInstId) => {
        const row = dbStore.get(String(wfInstId))
        return {
          wfBaseMsg: { wfInstId: String(wfInstId), wfId: '8801', wfTitle: '变更草稿' },
          contractChangeExtend: {
            wfInstId: String(wfInstId),
            projectId: '3001',
            projectName: '项目A',
            contractId: '7001',
            contractName: '原合同',
            changeCategory: row?.changeCategory ?? '',
            originalContractAmount: 100000,
            revisedContractAmount: serializeJacksonNullToEmpty(row?.revisedContractAmount ?? null),
            paidAmount: serializeJacksonNullToEmpty(row?.paidAmount ?? null),
            receivedInvoiceAmount: serializeJacksonNullToEmpty(row?.receivedInvoiceAmount ?? null),
            settlementAmount: serializeJacksonNullToEmpty(row?.settlementAmount ?? null),
            applyMan: 1001,
            applyManName: '张三',
            finishState: 0,
            remark: '草稿说明'
          }
        }
      })

    const saveSpy = vi
      .spyOn(contractManageApi, 'saveContractChangeApi')
      .mockImplementation(async (payload) => {
        const existingId = String(payload.contractChangeExtend.wfInstId || '')
        const id = existingId || String(++seqId)
        const current = dbStore.get(id)
        dbStore.set(
          id,
          current
            ? simulateUpdateByPrimaryKeySelective(current, payload.contractChangeExtend)
            : simulateInsertChangeRow(id, payload.contractChangeExtend)
        )
        return id
      })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    const submitSpy = vi.spyOn(contractManageApi, 'submitContractChangeApi').mockResolvedValue('1')
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))

    // 场景 1A：新建「解除(2)」草稿保存 -> 切回「变更(1)」留空保存 -> 重开草稿 -> 提交被必填校验拦截
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply' }
    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const getFlowShell = () => wrapper.findComponent({ name: 'FlowShell' })

    wrapper.vm.form.projectId = '3001'
    wrapper.vm.form.contractId = '7001'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = '解除草稿'
    await flushPromises()

    getFlowShell().vm.$emit('save')
    await flushPromises()
    const draftIdA = String(wrapper.vm.form.wfInstId)
    expect(saveSpy.mock.calls[0][0].contractChangeExtend.revisedContractAmount).toBe('')
    expect(dbStore.get(draftIdA)?.revisedContractAmount).toBeNull()

    // 切回变更(1)且不填金额，再次保存草稿
    wrapper.vm.form.changeCategory = '1'
    await flushPromises()
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(saveSpy.mock.calls[1][0].contractChangeExtend.revisedContractAmount).toBe('')
    expect(dbStore.get(draftIdA)?.revisedContractAmount).toBeNull()

    // 重开该草稿并直接点击提交：必须拦截
    currentRouteState.query = { wfInstId: draftIdA, isH: '0', tacheCode: 'wfApply' }
    await flushPromises()
    expect(wrapper.vm.form.changeCategory).toBe('1')
    expect(wrapper.vm.form.revisedContractAmount).toBe('')
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('请填写变更后金额')
    expect(submitSpy).not.toHaveBeenCalled()

    // 场景 1B（对称验证）：新建「变更(1)」/「解除(2)」草稿 -> 切「中止(3)」三项留空保存 -> 重开 -> 提交拦截
    warnSpy.mockClear()
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply', userId: 'sym' }
    await flushPromises()
    wrapper.vm.form.projectId = '3001'
    wrapper.vm.form.contractId = '7001'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = '解除转中止草稿'
    await flushPromises()
    getFlowShell().vm.$emit('save')
    await flushPromises()
    const draftIdB = String(wrapper.vm.form.wfInstId)
    expect(dbStore.get(draftIdB)?.paidAmount).toBeNull()
    expect(dbStore.get(draftIdB)?.receivedInvoiceAmount).toBeNull()
    expect(dbStore.get(draftIdB)?.settlementAmount).toBeNull()

    wrapper.vm.form.changeCategory = '3'
    await flushPromises()
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(dbStore.get(draftIdB)?.paidAmount).toBeNull()

    currentRouteState.query = { wfInstId: draftIdB, isH: '0', tacheCode: 'wfApply' }
    await flushPromises()
    expect(wrapper.vm.form.changeCategory).toBe('3')
    expect(wrapper.vm.form.paidAmount).toBe('')
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('请填写已支付金额')
    expect(submitSpy).not.toHaveBeenCalled()

    // 场景 2A：「变更(1)」明确填写 0 保存 -> 重开回填 '0' -> 提交校验放行
    wrapper.vm.form.changeCategory = '1'
    await flushPromises()
    wrapper.vm.form.revisedContractAmount = '0'
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(dbStore.get(draftIdB)?.revisedContractAmount).toBe(0)

    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: draftIdB, wfId: '8801', wfTitle: '变更0元草稿' },
      contractChangeExtend: {
        wfInstId: draftIdB,
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: 1,
        originalContractAmount: 100000,
        revisedContractAmount: '0',
        paidAmount: '',
        receivedInvoiceAmount: '',
        settlementAmount: '',
        applyMan: 1001,
        applyManName: '张三',
        finishState: 0,
        remark: '零元变更'
      }
    })
    currentRouteState.query = { wfInstId: draftIdB, isH: '0', tacheCode: 'wfApply', userId: 'z1' }
    await flushPromises()
    expect(wrapper.vm.form.revisedContractAmount).toBe('0')
    expect(validateContractAlterationForSubmit(wrapper.vm.form).valid).toBe(true)
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].contractChangeExtend.revisedContractAmount).toBe('0')
    expect(submitSpy.mock.calls[0][0].contractChangeExtend.paidAmount).toBe(0)

    // 场景 2B：「中止(3)」三项明确填写 0 保存 -> 重开回填 '0' -> 提交校验放行
    wrapper.vm.form.changeCategory = '3'
    await flushPromises()
    wrapper.vm.form.paidAmount = '0'
    wrapper.vm.form.receivedInvoiceAmount = '0'
    wrapper.vm.form.settlementAmount = '0'
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(dbStore.get(draftIdB)?.paidAmount).toBe(0)
    expect(dbStore.get(draftIdB)?.receivedInvoiceAmount).toBe(0)
    expect(dbStore.get(draftIdB)?.settlementAmount).toBe(0)

    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: draftIdB, wfId: '8801', wfTitle: '中止0元草稿' },
      contractChangeExtend: {
        wfInstId: draftIdB,
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: 3,
        originalContractAmount: 100000,
        revisedContractAmount: '',
        paidAmount: '0',
        receivedInvoiceAmount: '0',
        settlementAmount: '0',
        applyMan: 1001,
        applyManName: '张三',
        finishState: 0,
        remark: '零元中止'
      }
    })
    currentRouteState.query = { wfInstId: draftIdB, isH: '0', tacheCode: 'wfApply', userId: 'z3' }
    await flushPromises()
    expect(wrapper.vm.form.paidAmount).toBe('0')
    expect(wrapper.vm.form.receivedInvoiceAmount).toBe('0')
    expect(wrapper.vm.form.settlementAmount).toBe('0')
    expect(validateContractAlterationForSubmit(wrapper.vm.form).valid).toBe(true)
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(2)
    expect(submitSpy.mock.calls[1][0].contractChangeExtend.revisedContractAmount).toBe(0)
    expect(submitSpy.mock.calls[1][0].contractChangeExtend.paidAmount).toBe('0')

    successSpy.mockRestore()
    warnSpy.mockRestore()
    wrapper.unmount()
  })

  it('第 2 轮缺陷 #3（方案 5-A1 场景 3 & 4）：旧草稿切类 submit 显式传 0 覆写清零防归档污染，只读详情严格按分类隔离展示', async () => {
    let persistedRowCancel: SimulatedChangeDbRow = {
      wfInstId: '9901',
      contractId: '7001',
      changeCategory: 1,
      revisedContractAmount: 120000,
      paidAmount: null,
      receivedInvoiceAmount: null,
      settlementAmount: null
    }
    let persistedRowStop: SimulatedChangeDbRow = {
      wfInstId: '9902',
      contractId: '7001',
      changeCategory: 1,
      revisedContractAmount: 120000,
      paidAmount: null,
      receivedInvoiceAmount: null,
      settlementAmount: null
    }
    const originContract = {
      contractPrice: 100000,
      changeType: null as number | null,
      changePrice: null as number | null
    }

    const infoSpy = vi.spyOn(contractManageApi, 'getContractChangeInfoApi')
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9901', wfId: '8801', wfTitle: '张三_项目A_合同变更_申请' },
      contractChangeExtend: {
        wfInstId: '9901',
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: 1,
        originalContractAmount: 100000,
        revisedContractAmount: 120000,
        paidAmount: '',
        receivedInvoiceAmount: '',
        settlementAmount: '',
        applyMan: 1001,
        applyManName: '张三',
        finishState: 0,
        remark: '原变更草稿'
      }
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    const submitSpy = vi
      .spyOn(contractManageApi, 'submitContractChangeApi')
      .mockImplementation(async (payload) => {
        const instId = String(payload.contractChangeExtend.wfInstId)
        if (instId === '9901') {
          persistedRowCancel = simulateUpdateByPrimaryKeySelective(
            persistedRowCancel,
            payload.contractChangeExtend
          )
        } else if (instId === '9902') {
          persistedRowStop = simulateUpdateByPrimaryKeySelective(
            persistedRowStop,
            payload.contractChangeExtend
          )
        }
        return instId
      })
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    // 场景 3A：旧变更草稿(120000) -> 切「解除(2)」-> submit 显式传 0 覆写库列，归档回写 changePrice === 0
    currentRouteState.query = { wfInstId: '9901', isH: '0', tacheCode: 'wfApply' }
    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(wrapper.vm.form.revisedContractAmount).toBe(120000)

    wrapper.vm.form.changeCategory = '2'
    await flushPromises()
    wrapper.findComponent({ name: 'FlowShell' }).vm.$emit('submit')
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(1)
    const cancelSubmitExt = submitSpy.mock.calls[0][0].contractChangeExtend
    expect(cancelSubmitExt.revisedContractAmount).toBe(0)
    expect(cancelSubmitExt.paidAmount).toBe(0)
    expect(cancelSubmitExt.receivedInvoiceAmount).toBe(0)
    expect(cancelSubmitExt.settlementAmount).toBe(0)
    expect(persistedRowCancel.revisedContractAmount).toBe(0)
    const archivedAfterCancel = simulateBackupContractDoChange(originContract, persistedRowCancel)
    expect(archivedAfterCancel.changeType).toBe(2)
    expect(archivedAfterCancel.changePrice).toBe(0)
    expect((archivedAfterCancel.changePrice ?? 0) > 0).toBe(false)

    // 场景 3B：旧变更草稿(120000) -> 切「中止(3)」填三项金额 -> submit 显式传 revisedContractAmount: 0 覆写库列
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9902', wfId: '8801', wfTitle: '张三_项目A_合同变更_申请' },
      contractChangeExtend: {
        wfInstId: '9902',
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: 1,
        originalContractAmount: 100000,
        revisedContractAmount: 120000,
        paidAmount: '',
        receivedInvoiceAmount: '',
        settlementAmount: '',
        applyMan: 1001,
        applyManName: '张三',
        finishState: 0,
        remark: '原变更草稿2'
      }
    })
    currentRouteState.query = { wfInstId: '9902', isH: '0', tacheCode: 'wfApply' }
    await flushPromises()

    wrapper.vm.form.changeCategory = '3'
    await flushPromises()
    wrapper.vm.form.paidAmount = 30000
    wrapper.vm.form.receivedInvoiceAmount = 20000
    wrapper.vm.form.settlementAmount = 35000
    wrapper.findComponent({ name: 'FlowShell' }).vm.$emit('submit')
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(2)
    const stopSubmitExt = submitSpy.mock.calls[1][0].contractChangeExtend
    expect(stopSubmitExt.revisedContractAmount).toBe(0)
    expect(stopSubmitExt.paidAmount).toBe(30000)
    expect(stopSubmitExt.receivedInvoiceAmount).toBe(20000)
    expect(stopSubmitExt.settlementAmount).toBe(35000)
    expect(persistedRowStop.revisedContractAmount).toBe(0)
    const archivedAfterStop = simulateBackupContractDoChange(originContract, persistedRowStop)
    expect(archivedAfterStop.changeType).toBe(3)
    expect(archivedAfterStop.changePrice).toBe(0)

    // 场景 4：只读详情态（isH='1'）按 changeCategory 仅展示当前分类金额字段、隐藏并置空非当前分类字段
    // 4A：变更(1) 只读态
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9911', wfId: '8801', wfTitle: '只读变更单' },
      contractChangeExtend: {
        wfInstId: '9911',
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: 1,
        originalContractAmount: 100000,
        revisedContractAmount: 128000,
        paidAmount: 0,
        receivedInvoiceAmount: 0,
        settlementAmount: 0,
        applyMan: 1001,
        finishState: 1,
        remark: '变更已归档'
      }
    })
    currentRouteState.query = { wfInstId: '9911', isH: '1' }
    await flushPromises()
    expect(wrapper.vm.form.revisedContractAmount).toBe(128000)
    expect(wrapper.vm.form.paidAmount).toBe('')
    expect(wrapper.vm.form.receivedInvoiceAmount).toBe('')
    expect(wrapper.vm.form.settlementAmount).toBe('')
    expect(wrapper.text()).toContain('原合同金额(元)')
    expect(wrapper.text()).toContain('变更后金额(元)')
    expect(wrapper.text()).not.toContain('已付金额(元)')
    expect(wrapper.text()).not.toContain('已收发票(元)')
    expect(wrapper.text()).not.toContain('结算金额(元)')

    // 4B：解除(2) 只读态
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9912', wfId: '8801', wfTitle: '只读解除单' },
      contractChangeExtend: {
        wfInstId: '9912',
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: 2,
        originalContractAmount: 100000,
        revisedContractAmount: 0,
        paidAmount: 0,
        receivedInvoiceAmount: 0,
        settlementAmount: 0,
        applyMan: 1001,
        finishState: 1,
        remark: '解除已归档'
      }
    })
    currentRouteState.query = { wfInstId: '9912', isH: '1' }
    await flushPromises()
    expect(wrapper.vm.form.revisedContractAmount).toBe('')
    expect(wrapper.vm.form.paidAmount).toBe('')
    expect(wrapper.vm.form.receivedInvoiceAmount).toBe('')
    expect(wrapper.vm.form.settlementAmount).toBe('')
    expect(wrapper.text()).not.toContain('变更后金额(元)')
    expect(wrapper.text()).not.toContain('已付金额(元)')
    expect(wrapper.text()).not.toContain('已收发票(元)')
    expect(wrapper.text()).not.toContain('结算金额(元)')

    // 4C：中止(3) 只读态
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9913', wfId: '8801', wfTitle: '只读中止单' },
      contractChangeExtend: {
        wfInstId: '9913',
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: 3,
        originalContractAmount: 100000,
        revisedContractAmount: 0,
        paidAmount: 30000,
        receivedInvoiceAmount: 20000,
        settlementAmount: 35000,
        applyMan: 1001,
        finishState: 1,
        remark: '中止已归档'
      }
    })
    currentRouteState.query = { wfInstId: '9913', isH: '1' }
    await flushPromises()
    expect(wrapper.vm.form.revisedContractAmount).toBe('')
    expect(wrapper.vm.form.paidAmount).toBe(30000)
    expect(wrapper.vm.form.receivedInvoiceAmount).toBe(20000)
    expect(wrapper.vm.form.settlementAmount).toBe(35000)
    expect(wrapper.text()).not.toContain('变更后金额(元)')
    expect(wrapper.text()).toContain('已付金额(元)')
    expect(wrapper.text()).toContain('已收发票(元)')
    expect(wrapper.text()).toContain('结算金额(元)')

    successSpy.mockRestore()
    wrapper.unmount()
  })

  it('水合时序：编辑态草稿（contractId 为空）水合后异步 watch 绝不误清金额或已回填附件的 corporateSeal', async () => {
    const infoSpy = vi.spyOn(contractManageApi, 'getContractChangeInfoApi')

    // 场景 1：contractId 为空且 changeCategory=1、signatory 仅空白，异步 watch 不得误清金额与 corporateSeal
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9301', wfId: '8801', wfTitle: '未选合同变更草稿' },
      contractChangeExtend: {
        wfInstId: '9301',
        projectId: '3001',
        projectName: '项目A',
        contractId: '',
        contractName: '',
        changeCategory: 1,
        revisedContractAmount: 88000,
        signatory: '   ',
        applyMan: 1001,
        applyManName: '张三',
        finishState: 0,
        remark: '草稿1'
      },
      attaches: [{ fileId: 'f1', fileName: 'a.pdf', corporateSeal: true, sealList: [] }]
    })
    currentRouteState.query = { wfInstId: '9301', isH: '0', tacheCode: 'wfApply' }
    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.vm.form.changeCategory).toBe('1')
    expect(wrapper.vm.form.revisedContractAmount).toBe(88000)
    expect(wrapper.vm.attachs[0]?.corporateSeal).toBe(true)

    // 场景 2：切至 contractId 为空且 changeCategory=3 的草稿，保留三项中止金额与 corporateSeal
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9302', wfId: '8801', wfTitle: '未选合同中止草稿' },
      contractChangeExtend: {
        wfInstId: '9302',
        projectId: '3001',
        projectName: '项目A',
        contractId: '',
        contractName: '',
        changeCategory: 3,
        paidAmount: 12000,
        receivedInvoiceAmount: 8000,
        settlementAmount: 15000,
        signatory: '   ',
        applyMan: 1001,
        applyManName: '张三',
        finishState: 0,
        remark: '草稿3'
      },
      attaches: [{ fileId: 'f2', fileName: 'b.pdf', corporateSeal: true, sealList: [] }]
    })
    currentRouteState.query = { wfInstId: '9302', isH: '0', tacheCode: 'wfApply' }
    await flushPromises()

    expect(wrapper.vm.form.changeCategory).toBe('3')
    expect(wrapper.vm.form.paidAmount).toBe(12000)
    expect(wrapper.vm.form.receivedInvoiceAmount).toBe(8000)
    expect(wrapper.vm.form.settlementAmount).toBe(15000)
    expect(wrapper.vm.attachs[0]?.corporateSeal).toBe(true)

    wrapper.unmount()
  })

  it('第 3 轮缺陷 #1：A 单 checkManTaskApi 挂起切 B 单且 B 单先开选人窗，A 单晚到 true/false 绝不覆盖 B 单回调或串单提交', async () => {
    const checkDeferredA1 = createDeferred<boolean>()
    const checkDeferredB1 = createDeferred<boolean>()
    const checkDeferredA2 = createDeferred<boolean>()
    const checkDeferredB2 = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi')
      .mockReturnValueOnce(checkDeferredA1.promise)
      .mockReturnValueOnce(checkDeferredB1.promise)
      .mockReturnValueOnce(checkDeferredA2.promise)
      .mockReturnValueOnce(checkDeferredB2.promise)

    const submitSpy = vi.spyOn(contractManageApi, 'submitContractChangeApi').mockResolvedValue('1')
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    // 轮次 1：A1 挂起 -> 切 B1 且 B1 先返回 true 打开选人窗 -> A1 后返回 true -> 确认选人仅提交 B1
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply', userId: 'r3-a1' }
    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const getFlowShell = () => wrapper.findComponent({ name: 'FlowShell' })

    wrapper.vm.form.projectId = '3001'
    wrapper.vm.form.contractId = 'CONTRACT-A1'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = 'A1单提交'
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(getFlowShell().props('submitting')).toBe(true)

    // 切至 B1 单
    currentRouteState.query = { wfId: '8802', tacheCode: 'wfApply', userId: 'r3-b1' }
    await flushPromises()
    expect(getFlowShell().props('submitting')).toBe(false)

    wrapper.vm.form.projectId = '3002'
    wrapper.vm.form.contractId = 'CONTRACT-B1'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = 'B1单提交'
    getFlowShell().vm.$emit('submit')
    await flushPromises()

    // B1 先返回 true 打开选人窗
    checkDeferredB1.resolve(true)
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(true)

    // A1 后返回 true：不得覆盖 B1 的 pendingStaffHandler，不得关闭 B1 选人窗，不得触发 A1 提交
    checkDeferredA1.resolve(true)
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(true)
    expect(submitSpy).not.toHaveBeenCalled()

    // 确认选人：仅提交 B1 单，A1 零提交
    getFlowShell().vm.$emit('confirmDealMan', { staffId: 7788, staffName: '审批员B1' })
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].contractChangeExtend.contractId).toBe('CONTRACT-B1')
    expect(submitSpy.mock.calls[0][0].wfBaseMsg.nextStaffId).toBe(7788)
    expect(successSpy).toHaveBeenCalledWith('提交成功！')

    // 轮次 2：A2 挂起 -> 切 B2 且 B2 先返回 true 打开选人窗 -> A2 后返回 false -> 确认选人仅提交 B2
    submitSpy.mockClear()
    successSpy.mockClear()
    currentRouteState.query = { wfId: '8803', tacheCode: 'wfApply', userId: 'r3-a2' }
    await flushPromises()
    wrapper.vm.form.projectId = '3003'
    wrapper.vm.form.contractId = 'CONTRACT-A2'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = 'A2单提交'
    getFlowShell().vm.$emit('submit')
    await flushPromises()

    currentRouteState.query = { wfId: '8804', tacheCode: 'wfApply', userId: 'r3-b2' }
    await flushPromises()
    wrapper.vm.form.projectId = '3004'
    wrapper.vm.form.contractId = 'CONTRACT-B2'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = 'B2单提交'
    getFlowShell().vm.$emit('submit')
    await flushPromises()

    checkDeferredB2.resolve(true)
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(true)

    checkDeferredA2.resolve(false)
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(true)
    expect(submitSpy).not.toHaveBeenCalled()

    getFlowShell().vm.$emit('confirmDealMan', { staffId: 7799, staffName: '审批员B2' })
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].contractChangeExtend.contractId).toBe('CONTRACT-B2')
    expect(submitSpy.mock.calls[0][0].wfBaseMsg.nextStaffId).toBe(7799)

    successSpy.mockRestore()
    wrapper.unmount()
  })

  it('第 3 轮缺陷 #2：A 单真实 BackDirectDialog 挂起 backDirectApi 后切 B 单并打开回退窗，A 单晚到成功绝不关 B 单弹窗、不提示、不回跳', async () => {
    vi.spyOn(contractManageApi, 'getContractChangeInfoApi').mockImplementation(
      async (wfInstId) => ({
        wfBaseMsg: { wfInstId: String(wfInstId), wfId: '8801', wfTitle: `审批单-${wfInstId}` },
        contractChangeExtend: {
          wfInstId: String(wfInstId),
          projectId: '3001',
          contractId: '7001',
          applyMan: 2002,
          finishState: 0,
          changeCategory: 2,
          remark: '审批中'
        }
      })
    )
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([
      { key: 'act-apply', label: '发起申请' }
    ])
    const backDirectDeferredA = createDeferred<''>()
    const backDirectDeferredB = createDeferred<''>()
    const backDirectSpy = vi
      .spyOn(instApi, 'backDirectApi')
      .mockReturnValueOnce(backDirectDeferredA.promise)
      .mockReturnValueOnce(backDirectDeferredB.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    currentRouteState.query = {
      wfInstId: '9601',
      procInstId: '7601',
      tacheCode: 'audit',
      taskId: 'task-A',
      userId: '1001',
      isH: '0'
    }
    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const getFlowShell = () => wrapper.findComponent({ name: 'FlowShell' })

    // 1. A 单打开真实 BackDirectDialog，选中回退节点并触发确认（backDirectApi 挂起）
    const flowShellA = getFlowShell()
    const flowShellElA = flowShellA.element
    flowShellA.vm.$emit('backDirect')
    await flushPromises()
    expect(flowShellA.props('showBackDialog')).toBe(true)

    const backDialogA = wrapper.findComponent(BackDirectDialog)
    backDialogA.findComponent({ name: 'ElSelect' }).vm.$emit('update:modelValue', 'act-apply')
    await flushPromises()
    backDialogA.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(backDirectSpy).toHaveBeenCalledTimes(1)
    expect(backDirectSpy).toHaveBeenLastCalledWith({
      taskId: 'task-A',
      toActInstId: 'act-apply',
      note: ''
    })

    // 2. 切至 B 单并打开 B 单的 BackDirectDialog（ContractFlowSessionGuard :key 切换重建新外壳）
    currentRouteState.query = {
      wfInstId: '9602',
      procInstId: '7602',
      tacheCode: 'audit',
      taskId: 'task-B',
      userId: '1001',
      isH: '0'
    }
    await flushPromises()
    const flowShellB = getFlowShell()
    expect(flowShellB.element).not.toBe(flowShellElA)
    expect(flowShellB.props('showBackDialog')).toBe(false)

    flowShellB.vm.$emit('backDirect')
    await flushPromises()
    expect(flowShellB.props('showBackDialog')).toBe(true)

    // 3. A 单挂起的 backDirectApi 晚到成功：旧 BackDirectDialog 发出 update:modelValue(false) 与 success
    // 须全部被 ContractFlowSessionGuard 固化的 boundSession 拦截丢弃
    backDirectDeferredA.resolve('')
    await flushPromises()
    expect(getFlowShell().props('showBackDialog')).toBe(true)
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()

    // 4. B 单自身回退确认成功：正常关窗、提示并回跳
    const backDialogB = wrapper.findComponent(BackDirectDialog)
    backDialogB.findComponent({ name: 'ElSelect' }).vm.$emit('update:modelValue', 'act-apply')
    await flushPromises()
    backDialogB.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(backDirectSpy).toHaveBeenCalledTimes(2)
    expect(backDirectSpy).toHaveBeenLastCalledWith({
      taskId: 'task-B',
      toActInstId: 'act-apply',
      note: ''
    })
    backDirectDeferredB.resolve('')
    await flushPromises()
    expect(getFlowShell().props('showBackDialog')).toBe(false)
    expect(successSpy).toHaveBeenCalledWith('回退成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)

    successSpy.mockRestore()
    wrapper.unmount()
  })

  it('第 3 轮缺陷 #3（Owner 终审方案 5-A1-Guard 全链路 4 场景）：逐列已落库非空标志前置拦截与切单全量复位', async () => {
    // 0. 纯函数边界校验：0 / '0' 置 true，'' / null / undefined 保持 false
    const unitFlags = createInitialPersistedAmountFlags()
    markPersistedAmountFlagsFromDetail(unitFlags, {
      contractChangeExtend: {
        revisedContractAmount: 0,
        paidAmount: '0',
        receivedInvoiceAmount: '',
        settlementAmount: null
      }
    })
    expect(unitFlags).toEqual({
      revisedContractAmount: true,
      paidAmount: true,
      receivedInvoiceAmount: false,
      settlementAmount: false
    })
    markPersistedAmountFlagsFromPayload(unitFlags, {
      wfBaseMsg: { wfInstId: '1', wfId: '8801', wfTitle: '测试', importance: '1' },
      contractChangeExtend: {
        revisedContractAmount: '',
        paidAmount: '',
        receivedInvoiceAmount: 0,
        settlementAmount: ''
      },
      attaches: [],
      fileSealList: []
    })
    expect(unitFlags.revisedContractAmount).toBe(true)
    expect(unitFlags.receivedInvoiceAmount).toBe(true)
    expect(unitFlags.settlementAmount).toBe(false)
    expect(
      validateContractAlterationForSave(
        {
          wfInstId: '1',
          wfId: '8801',
          wfTitle: '',
          importance: '1',
          nextStaffId: '',
          applyMan: 1001,
          applyManName: '张三',
          projectId: '3001',
          projectName: '项目A',
          contractId: '7001',
          contractName: '原合同',
          changeCategory: '1',
          changeCategoryName: '变更',
          originalContractAmount: 100000,
          revisedContractAmount: '',
          paidAmount: '',
          receivedInvoiceAmount: '',
          settlementAmount: '',
          signatory: '',
          signatoryPrincipal: '',
          signatoryPhone: '',
          remark: '说明'
        },
        unitFlags
      )
    ).toEqual({ valid: false, message: PERSISTED_AMOUNT_CLEAR_BLOCK_MESSAGE })

    // 构建真实模拟后端库表（Jackson "" -> BigDecimal null + updateByPrimaryKeySelective 跳过 null）
    const dbStore = new Map<string, SimulatedChangeDbRow>()
    let seqId = 9950

    const infoSpy = vi
      .spyOn(contractManageApi, 'getContractChangeInfoApi')
      .mockImplementation(async (wfInstId) => {
        const row = dbStore.get(String(wfInstId))
        return {
          wfBaseMsg: { wfInstId: String(wfInstId), wfId: '8801', wfTitle: '合同变更单' },
          contractChangeExtend: {
            wfInstId: String(wfInstId),
            projectId: '3001',
            projectName: '项目A',
            contractId: '7001',
            contractName: '原合同',
            changeCategory: row?.changeCategory ?? '',
            originalContractAmount: 100000,
            revisedContractAmount: serializeJacksonNullToEmpty(row?.revisedContractAmount ?? null),
            paidAmount: serializeJacksonNullToEmpty(row?.paidAmount ?? null),
            receivedInvoiceAmount: serializeJacksonNullToEmpty(row?.receivedInvoiceAmount ?? null),
            settlementAmount: serializeJacksonNullToEmpty(row?.settlementAmount ?? null),
            applyMan: 1001,
            applyManName: '张三',
            finishState: 0,
            remark: '说明'
          }
        }
      })

    const saveSpy = vi
      .spyOn(contractManageApi, 'saveContractChangeApi')
      .mockImplementation(async (payload) => {
        const existingId = String(payload.contractChangeExtend.wfInstId || '')
        const id = existingId || String(++seqId)
        const current = dbStore.get(id)
        dbStore.set(
          id,
          current
            ? simulateUpdateByPrimaryKeySelective(current, payload.contractChangeExtend)
            : simulateInsertChangeRow(id, payload.contractChangeExtend)
        )
        return id
      })

    const submitSpy = vi
      .spyOn(contractManageApi, 'submitContractChangeApi')
      .mockImplementation(async (payload) => {
        const existingId = String(payload.contractChangeExtend.wfInstId || '')
        const id = existingId || String(++seqId)
        const current = dbStore.get(id)
        dbStore.set(
          id,
          current
            ? simulateUpdateByPrimaryKeySelective(current, payload.contractChangeExtend)
            : simulateInsertChangeRow(id, payload.contractChangeExtend)
        )
        return id
      })

    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))

    // 场景 1：「解除(2)」正式提交（库表写入 revisedContractAmount=0 等 4 列 0）
    // -> 退回发起人（tacheCode=wfApply, procInstId=5001）重开
    // -> 切「变更(1)」留空点保存 -> 前置拦截且未发 save，重开仍是原解除单无法绕过
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply' }
    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const getFlowShell = () => wrapper.findComponent({ name: 'FlowShell' })

    wrapper.vm.form.projectId = '3001'
    wrapper.vm.form.contractId = '7001'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = '解除申请'
    await flushPromises()

    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)
    const returnedInstId = String(seqId)
    expect(dbStore.get(returnedInstId)?.revisedContractAmount).toBe(0)
    expect(dbStore.get(returnedInstId)?.paidAmount).toBe(0)

    // 退回发起人重开
    saveSpy.mockClear()
    warnSpy.mockClear()
    currentRouteState.query = {
      wfInstId: returnedInstId,
      procInstId: '5001',
      tacheCode: 'wfApply',
      taskId: '8001',
      isH: '0'
    }
    await flushPromises()
    expect(wrapper.vm.form.changeCategory).toBe('2')
    expect(wrapper.vm.form.revisedContractAmount).toBe('')

    // 切「变更(1)」留空点保存 -> 必须前置拦截
    wrapper.vm.form.changeCategory = '1'
    await flushPromises()
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith(PERSISTED_AMOUNT_CLEAR_BLOCK_MESSAGE)
    expect(saveSpy).not.toHaveBeenCalled()

    // 对称检查：切「中止(3)」三项留空点保存同样前置拦截
    warnSpy.mockClear()
    wrapper.vm.form.changeCategory = '3'
    await flushPromises()
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith(PERSISTED_AMOUNT_CLEAR_BLOCK_MESSAGE)
    expect(saveSpy).not.toHaveBeenCalled()

    // 重开该退回单：库表仍是原解除单（changeCategory=2），无法绕过校验
    currentRouteState.query = {
      wfInstId: returnedInstId,
      procInstId: '5001',
      tacheCode: 'wfApply',
      taskId: '8001',
      isH: '0',
      userId: 'reopen-check'
    }
    await flushPromises()
    expect(wrapper.vm.form.changeCategory).toBe('2')

    // 场景 2A：同一退回单切「变更(1)」后用户明确填写 0 -> 保存成功（0）-> 重开回填 '0' -> 提交校验放行
    warnSpy.mockClear()
    submitSpy.mockClear()
    wrapper.vm.form.changeCategory = '1'
    await flushPromises()
    wrapper.vm.form.revisedContractAmount = '0'
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy.mock.calls[0][0].contractChangeExtend.revisedContractAmount).toBe('0')
    expect(dbStore.get(returnedInstId)?.changeCategory).toBe(1)
    expect(dbStore.get(returnedInstId)?.revisedContractAmount).toBe(0)

    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: returnedInstId, wfId: '8801', wfTitle: '退回改零元变更' },
      contractChangeExtend: {
        wfInstId: returnedInstId,
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: 1,
        originalContractAmount: 100000,
        revisedContractAmount: '0',
        paidAmount: 0,
        receivedInvoiceAmount: 0,
        settlementAmount: 0,
        applyMan: 1001,
        applyManName: '张三',
        finishState: 0,
        remark: '零元变更'
      }
    })
    currentRouteState.query = {
      wfInstId: returnedInstId,
      procInstId: '5001',
      tacheCode: 'wfApply',
      taskId: '8001',
      isH: '0',
      userId: 'zero-change'
    }
    await flushPromises()
    expect(wrapper.vm.form.revisedContractAmount).toBe('0')
    expect(validateContractAlterationForSubmit(wrapper.vm.form).valid).toBe(true)
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)

    // 场景 2B（中止对称场景）：同一退回单切「中止(3)」三项明确填写 0 -> 保存成功 -> 重开回填 '0' -> 提交放行
    saveSpy.mockClear()
    submitSpy.mockClear()
    wrapper.vm.form.changeCategory = '3'
    await flushPromises()
    wrapper.vm.form.paidAmount = '0'
    wrapper.vm.form.receivedInvoiceAmount = '0'
    wrapper.vm.form.settlementAmount = '0'
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(dbStore.get(returnedInstId)?.changeCategory).toBe(3)
    expect(dbStore.get(returnedInstId)?.paidAmount).toBe(0)

    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: returnedInstId, wfId: '8801', wfTitle: '退回改零元中止' },
      contractChangeExtend: {
        wfInstId: returnedInstId,
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: 3,
        originalContractAmount: 100000,
        revisedContractAmount: 0,
        paidAmount: '0',
        receivedInvoiceAmount: '0',
        settlementAmount: '0',
        applyMan: 1001,
        applyManName: '张三',
        finishState: 0,
        remark: '零元中止'
      }
    })
    currentRouteState.query = {
      wfInstId: returnedInstId,
      procInstId: '5001',
      tacheCode: 'wfApply',
      taskId: '8001',
      isH: '0',
      userId: 'zero-stop'
    }
    await flushPromises()
    expect(wrapper.vm.form.paidAmount).toBe('0')
    expect(wrapper.vm.form.receivedInvoiceAmount).toBe('0')
    expect(wrapper.vm.form.settlementAmount).toBe('0')
    expect(validateContractAlterationForSubmit(wrapper.vm.form).valid).toBe(true)
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)

    // 场景 3：同会话先以「变更(1)」填 120000 保存（标志置 true）-> 切「解除(2)」保存 -> 再切回「变更(1)」留空点保存 -> 前置拦截
    saveSpy.mockClear()
    warnSpy.mockClear()
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply', userId: 'same-session-guard' }
    await flushPromises()

    wrapper.vm.form.projectId = '3001'
    wrapper.vm.form.contractId = '7001'
    wrapper.vm.form.changeCategory = '1'
    wrapper.vm.form.revisedContractAmount = 120000
    wrapper.vm.form.remark = '首次变更保存'
    await flushPromises()
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)

    wrapper.vm.form.changeCategory = '2'
    await flushPromises()
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(2)

    wrapper.vm.form.changeCategory = '1'
    await flushPromises()
    expect(wrapper.vm.form.revisedContractAmount).toBe('')
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith(PERSISTED_AMOUNT_CLEAR_BLOCK_MESSAGE)
    expect(saveSpy).toHaveBeenCalledTimes(2)

    // 场景 4：从已落非空列单据切单至全新单 -> 标志全量复位 false；
    // 新单未落非空列的「解除(2)」草稿保存 -> 切回「变更(1)」留空保存 -> 正常放行保存且重开提交被拦截
    saveSpy.mockClear()
    warnSpy.mockClear()
    submitSpy.mockClear()
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply', userId: 'fresh-reset-check' }
    await flushPromises()

    wrapper.vm.form.projectId = '3001'
    wrapper.vm.form.contractId = '7001'
    wrapper.vm.form.changeCategory = '2'
    wrapper.vm.form.remark = '全新解除草稿'
    await flushPromises()
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    const freshDraftId = String(wrapper.vm.form.wfInstId)
    expect(dbStore.get(freshDraftId)?.revisedContractAmount).toBeNull()

    wrapper.vm.form.changeCategory = '1'
    await flushPromises()
    getFlowShell().vm.$emit('save')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(2)
    expect(warnSpy).not.toHaveBeenCalled()
    expect(dbStore.get(freshDraftId)?.revisedContractAmount).toBeNull()

    // 重开该新草稿并点击提交：仍必须被必填校验拦截
    currentRouteState.query = { wfInstId: freshDraftId, isH: '0', tacheCode: 'wfApply' }
    await flushPromises()
    expect(wrapper.vm.form.changeCategory).toBe('1')
    expect(wrapper.vm.form.revisedContractAmount).toBe('')
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('请填写变更后金额')
    expect(submitSpy).not.toHaveBeenCalled()

    successSpy.mockRestore()
    warnSpy.mockRestore()
    wrapper.unmount()
  })

  it('第 4 轮缺陷（r4-c）：免选人直提与选人确认前同步二次校验拦截等待期清空必填项，显式 0 与正数正常双路径提交', async () => {
    const returnedInstId = '99101'
    const persistedZeroRow: SimulatedChangeDbRow = {
      wfInstId: returnedInstId,
      contractId: '7001',
      changeCategory: 2,
      revisedContractAmount: 0,
      paidAmount: 0,
      receivedInvoiceAmount: 0,
      settlementAmount: 0
    }

    vi.spyOn(contractManageApi, 'getContractChangeInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: returnedInstId, wfId: '8801', wfTitle: '已存0退回单' },
      contractChangeExtend: {
        wfInstId: returnedInstId,
        projectId: '3001',
        projectName: '项目A',
        contractId: '7001',
        contractName: '原合同',
        changeCategory: persistedZeroRow.changeCategory,
        originalContractAmount: 100000,
        revisedContractAmount: serializeJacksonNullToEmpty(persistedZeroRow.revisedContractAmount),
        paidAmount: serializeJacksonNullToEmpty(persistedZeroRow.paidAmount),
        receivedInvoiceAmount: serializeJacksonNullToEmpty(persistedZeroRow.receivedInvoiceAmount),
        settlementAmount: serializeJacksonNullToEmpty(persistedZeroRow.settlementAmount),
        applyMan: 1001,
        applyManName: '张三',
        finishState: 0,
        remark: '退回重写说明'
      }
    })

    const directCheckDeferred = createDeferred<boolean>()
    const staffCheckDeferred = createDeferred<boolean>()
    const stopCheckDeferred = createDeferred<boolean>()
    const checkManSpy = vi
      .spyOn(instApi, 'checkManTaskApi')
      .mockReturnValueOnce(directCheckDeferred.promise) // 场景 1：免选人直提（退回单已存 0）
      .mockReturnValueOnce(staffCheckDeferred.promise) // 场景 2：选人确认路径（变更金额清空）
      .mockReturnValueOnce(stopCheckDeferred.promise) // 场景 3：选人确认路径（中止三项清空）
      .mockResolvedValueOnce(false) // 场景 4A：显式 '0' 免选人直提
      .mockResolvedValueOnce(true) // 场景 4B：显式 '0' 选人确认
      .mockResolvedValueOnce(false) // 场景 4C：正数金额免选人直提
      .mockResolvedValueOnce(true) // 场景 4D：正数金额选人确认

    const submitSpy = vi
      .spyOn(contractManageApi, 'submitContractChangeApi')
      .mockResolvedValue(returnedInstId)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))

    currentRouteState.query = {
      wfInstId: returnedInstId,
      procInstId: '5101',
      tacheCode: 'wfApply',
      taskId: '8101',
      isH: '0'
    }
    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const getFlowShell = () => wrapper.findComponent({ name: 'FlowShell' })

    // 场景 1：免选人直提路径（已存 0 的退回单）
    // 切「变更(1)」填 '50000' 点击提交（checkManTaskApi 挂起）-> 检查期间清空 -> 返回 false -> 二次校验拦下
    wrapper.vm.form.changeCategory = '1'
    await flushPromises()
    wrapper.vm.form.revisedContractAmount = '50000'
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(getFlowShell().props('submitting')).toBe(true)

    wrapper.vm.form.revisedContractAmount = ''
    directCheckDeferred.resolve(false)
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(0)
    expect(warnSpy).toHaveBeenCalledWith('请填写变更后金额')
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(getFlowShell().props('submitting')).toBe(false)

    // 场景 2：选人确认路径
    // 填 '50000' 点击提交（checkManTaskApi 挂起）-> 检查期间清空 -> 返回 true 打开选人窗 -> 确认办理人 -> 二次校验拦下
    warnSpy.mockClear()
    wrapper.vm.form.revisedContractAmount = '50000'
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(getFlowShell().props('submitting')).toBe(true)

    wrapper.vm.form.revisedContractAmount = ''
    staffCheckDeferred.resolve(true)
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(true)
    expect(getFlowShell().props('submitting')).toBe(false)

    getFlowShell().vm.$emit('confirmDealMan', { staffId: 9011, staffName: '审批人A' })
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(0)
    expect(warnSpy).toHaveBeenCalledWith('请填写变更后金额')
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(false)
    expect(getFlowShell().props('submitting')).toBe(false)

    // 场景 3：「中止(3)」选人确认期间清空已支付金额同样被二次校验拦下
    warnSpy.mockClear()
    wrapper.vm.form.changeCategory = '3'
    await flushPromises()
    wrapper.vm.form.paidAmount = '1000'
    wrapper.vm.form.receivedInvoiceAmount = '2000'
    wrapper.vm.form.settlementAmount = '3000'
    getFlowShell().vm.$emit('submit')
    await flushPromises()

    stopCheckDeferred.resolve(true)
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(true)

    wrapper.vm.form.paidAmount = ''
    getFlowShell().vm.$emit('confirmDealMan', { staffId: 9012, staffName: '审批人B' })
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(0)
    expect(warnSpy).toHaveBeenCalledWith('请填写已支付金额')
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(getFlowShell().props('submitting')).toBe(false)

    // 场景 4A：显式填写 '0' — 免选人直提正常提交 1 次并成功回跳
    warnSpy.mockClear()
    successSpy.mockClear()
    routerBackMock.mockClear()
    submitSpy.mockClear()
    wrapper.vm.form.changeCategory = '1'
    await flushPromises()
    wrapper.vm.form.revisedContractAmount = '0'
    getFlowShell().vm.$emit('submit')
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].contractChangeExtend.revisedContractAmount).toBe('0')
    expect(warnSpy).not.toHaveBeenCalled()
    expect(successSpy).toHaveBeenCalledWith('提交成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(getFlowShell().props('submitting')).toBe(false)

    // 场景 4B：显式填写 '0' — 选人确认正常提交 1 次并成功回跳
    warnSpy.mockClear()
    successSpy.mockClear()
    routerBackMock.mockClear()
    submitSpy.mockClear()
    wrapper.vm.form.revisedContractAmount = '0'
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(true)

    getFlowShell().vm.$emit('confirmDealMan', { staffId: 9013, staffName: '审批人C' })
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].contractChangeExtend.revisedContractAmount).toBe('0')
    expect(submitSpy.mock.calls[0][0].wfBaseMsg.nextStaffId).toBe(9013)
    expect(warnSpy).not.toHaveBeenCalled()
    expect(successSpy).toHaveBeenCalledWith('提交成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(getFlowShell().props('submitting')).toBe(false)

    // 场景 4C：正常正数金额 — 免选人直提正常提交 1 次并成功回跳
    warnSpy.mockClear()
    successSpy.mockClear()
    routerBackMock.mockClear()
    submitSpy.mockClear()
    wrapper.vm.form.revisedContractAmount = '68000'
    getFlowShell().vm.$emit('submit')
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].contractChangeExtend.revisedContractAmount).toBe('68000')
    expect(warnSpy).not.toHaveBeenCalled()
    expect(successSpy).toHaveBeenCalledWith('提交成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(getFlowShell().props('submitting')).toBe(false)

    // 场景 4D：正常正数金额 — 选人确认正常提交 1 次并成功回跳
    warnSpy.mockClear()
    successSpy.mockClear()
    routerBackMock.mockClear()
    submitSpy.mockClear()
    wrapper.vm.form.revisedContractAmount = '88000'
    getFlowShell().vm.$emit('submit')
    await flushPromises()
    expect(getFlowShell().props('showSelDealManDialog')).toBe(true)

    getFlowShell().vm.$emit('confirmDealMan', { staffId: 9014, staffName: '审批人D' })
    await flushPromises()

    expect(checkManSpy).toHaveBeenCalledTimes(7)
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].contractChangeExtend.revisedContractAmount).toBe('88000')
    expect(submitSpy.mock.calls[0][0].wfBaseMsg.nextStaffId).toBe(9014)
    expect(warnSpy).not.toHaveBeenCalled()
    expect(successSpy).toHaveBeenCalledWith('提交成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(getFlowShell().props('submitting')).toBe(false)

    successSpy.mockRestore()
    warnSpy.mockRestore()
    wrapper.unmount()
  })
})
