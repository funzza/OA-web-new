/**
 * 劳务分包合同（/flow/LaborSubcontract）会话隔离与跨单并发竞态回归测试（任务卡 T-0100）
 * 覆盖：
 * 1. 同单首次保存 '' -> newInstId 保持 formSessionKey 不变，保障在途附件上传连续完成；
 * 2. 跨单切路由递增 formSessionKey，精准丢弃旧单延迟返回的拉详情 / 附件上传 / Word 导出（绝不触发 saveBlob）；
 * 3. 跨单切路由拦截滞留 checkManTaskApi（true/false）、旧 FlowShell 选人确认与回退成功事件；
 * 4. 撤销 / 撤回确认前切单自动关窗阻断请求、请求发出后切单阻断提示/回跳且不污染新单 submitting。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import { createMockUserInfo } from '../../../../helpers'
import * as fileApi from '@/api/file'
import type { UploadedFileItem } from '@/api/file'
import * as contractApi from '@/api/flow/contract-manage'
import type {
  LaborSubcontractDetail,
  LaborSubcontractFormState,
  LaborSubcontractWordExportResult
} from '@/api/flow/contract-manage/labor-subcontract-types'
import * as instApi from '@/api/flow/inst'
import * as buildApi from '@/api/project/build'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import * as platformFile from '@/core/platform/file'
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import { LaborSubcontractAttachmentSection } from '@/modules/flow/contract-manage/components/labor-subcontract'
import { createInitialLaborSubcontractForm } from '@/modules/flow/contract-manage/utils/laborSubcontractPure'
import LaborSubcontractView from '@/modules/flow/contract-manage/views/LaborSubcontractView.vue'
import { useAuthStore } from '@/stores/auth'

const routeQuery = reactive<Record<string, string>>({})
const routerPushMock = vi.fn()
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/flow/LaborSubcontract', query: routeQuery }),
  useRouter: () => ({
    push: routerPushMock,
    back: routerBackMock,
    replace: vi.fn(),
    options: { history: { state: { back: '/flow/waitdeal' } } }
  })
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (err: unknown) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (val: T) => void
  let reject!: (err: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const CONFIRM_BOX_DATA: MessageBoxData = Object.assign('confirm' as const, {
  value: '',
  action: 'confirm' as const
})

const CREATOR_USER = createMockUserInfo({
  userId: 10,
  userName: '发起人甲',
  orgId: 100,
  orgName: '合约法务部',
  userType: 3
})

function resetRouteQuery(next?: Record<string, string>) {
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  if (next) Object.assign(routeQuery, next)
}

const EMPTY_PAGE = { list: [], total: 0, pageSize: 10, pages: 0 }

const VALID_FIELDS = Object.fromEntries(
  (
    'wfId=304|applyMan=10|applyManName=发起人甲|orgName=合约法务部|xmqc=高速项目A|' +
    'htyf=赣江劳务有限公司|gcmc=桥梁工程|gcdd=南昌|lwfbzymc=模板作业|lwfbzhfw=K1-K5|' +
    'lwfbsgbw=桥墩|lwfbnr=钢筋模板|htqdrq=2026-12-01|zzssl=3|htjk=0|htjkName=固定总价合同|' +
    'zdhtzj=500000|htqsrq=2026-12-05|jgyszlpd=0|jgyszlpdName=合格|jgyspdzl=0|jgyspdzlName=合格|' +
    'qxzrq=2|yqjgwyj=1000|lsjrgdj=300|htydfwwshclj=1.1|cldsshpcj=1.2|yfgjsbbzwyj=2|' +
    'myzqjsrq=25|zffs=0|zffsName=银行转账|zgzfbl=85|yfycqcwyj=2000|qrwglwsljjjxq=10|' +
    'bhtqddd=南昌|yffddbr=王法定|yfnsrsbh=91360100000000001X|yfyhlb=建行|' +
    'yfkhyh=建行南昌支行|yfkhhzh=360000001|yffrzsd=南昌市|yftxdz=南昌市|yflxdh=13800138000'
  )
    .split('|')
    .map((pair) => pair.split('='))
) as Partial<LaborSubcontractFormState>

function buildValidForm(patch?: Partial<LaborSubcontractFormState>): LaborSubcontractFormState {
  return { ...createInitialLaborSubcontractForm(), ...VALID_FIELDS, ...patch }
}

function findButton(wrapper: Pick<VueWrapper, 'findAll'>, text: string) {
  return wrapper.findAll('button').find((btn) => btn.text().includes(text))
}

const mountedWrappers: Array<{ unmount: () => void }> = []
function mountView() {
  const wrapper = mount(LaborSubcontractView, { global: { plugins: [ElementPlus] } })
  mountedWrappers.push(wrapper)
  return wrapper
}

afterEach(() => {
  while (mountedWrappers.length > 0) mountedWrappers.pop()?.unmount()
  vi.restoreAllMocks()
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  resetRouteQuery()
  useAuthStore().userInfo = { ...CREATOR_USER }

  vi.spyOn(contractApi, 'getLaborSubcontractInfoApi').mockImplementation(async (wfInstId) => ({
    wfBaseMsg: { wfInstId: String(wfInstId), wfId: '304', wfTitle: `劳务合同-${wfInstId}` },
    laborSubcontractExtend: {
      wfInstId: String(wfInstId),
      applyMan: 10,
      applyManName: '发起人甲',
      orgName: '合约法务部',
      finishState: 0,
      xmqc: `项目-${wfInstId}`
    }
  }))
  vi.spyOn(contractApi, 'saveLaborSubcontractApi').mockResolvedValue('99101')
  vi.spyOn(contractApi, 'submitLaborSubcontractApi').mockResolvedValue('99102')
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([])
  vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({ pageInfo: EMPTY_PAGE })
  vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([])
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(platformFile, 'saveBlob').mockResolvedValue(undefined)
})

describe('同单首存保持会话 & 跨单拉详情/上传/Word 导出回包丢弃', () => {
  it('同单首次保存 "" -> newInstId 保持 formSessionKey 与组件实例不变，在途附件上传完好保留', async () => {
    const uploadDeferred = createDeferred<UploadedFileItem[]>()
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockReturnValueOnce(uploadDeferred.promise)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const wrapper = mountView()
    await flushPromises()

    const sessionBefore = wrapper.vm.formSessionKey
    const shellElBefore = wrapper.findComponent(FlowShell).element
    const attachElBefore = wrapper.findComponent(LaborSubcontractAttachmentSection).element

    // 1. 发起在途附件上传
    const fileInput = wrapper.find<HTMLInputElement>('.labor-attach-section .hidden-file-input')
    Object.defineProperty(fileInput.element, 'files', {
      value: [new File(['labor-doc'], '分包资质.pdf', { type: 'application/pdf' })],
      configurable: true
    })
    await fileInput.trigger('change')
    await flushPromises()

    // 2. 首次保存草稿分配新 wfInstId='99101'：sessionKey 不变、组件不重建
    await findButton(wrapper, '保存')!.trigger('click')
    await flushPromises()
    expect(wrapper.vm.form.wfInstId).toBe('99101')
    expect(wrapper.vm.formSessionKey).toBe(sessionBefore)
    expect(wrapper.findComponent(FlowShell).element).toBe(shellElBefore)
    expect(wrapper.findComponent(LaborSubcontractAttachmentSection).element).toBe(attachElBefore)

    // 3. 在途上传随后返回：附件完整落入当前表单
    uploadDeferred.resolve([
      { fileId: 'f-101', fileName: '分包资质.pdf', filePath: '/upload/f-101.pdf' }
    ])
    await flushPromises()
    expect(wrapper.vm.form.attaches).toHaveLength(1)
    expect(wrapper.vm.form.attaches[0]?.fileId).toBe('f-101')
  })

  it('跨单切路由递增 formSessionKey，丢弃旧单延迟返回的拉详情、附件上传与 Word 导出回包', async () => {
    const detailA0Deferred = createDeferred<LaborSubcontractDetail>()
    const uploadADeferred = createDeferred<UploadedFileItem[]>()
    const wordADeferred = createDeferred<LaborSubcontractWordExportResult>()
    const wordBDeferred = createDeferred<LaborSubcontractWordExportResult>()

    vi.spyOn(contractApi, 'getLaborSubcontractInfoApi')
      .mockReturnValueOnce(detailA0Deferred.promise)
      .mockResolvedValueOnce({
        wfBaseMsg: { wfInstId: '9001', wfId: '304', wfTitle: 'A单合同' },
        laborSubcontractExtend: { wfInstId: '9001', applyMan: 10, finishState: 0, xmqc: 'A单项目' }
      })
      .mockResolvedValueOnce({
        wfBaseMsg: { wfInstId: '9002', wfId: '304', wfTitle: 'B单合同' },
        laborSubcontractExtend: { wfInstId: '9002', applyMan: 10, finishState: 0, xmqc: 'B单项目' }
      })
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockReturnValueOnce(uploadADeferred.promise)
    vi.spyOn(contractApi, 'exportLaborSubcontractWordApi')
      .mockReturnValueOnce(wordADeferred.promise)
      .mockReturnValueOnce(wordBDeferred.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    // 1. 先打开 A0 单（详情挂起），立刻切至 A 单（详情就绪）
    resetRouteQuery({ wfInstId: '9000', wfId: '304', tacheCode: 'wfApply', isH: '0', userId: '10' })
    const wrapper = mountView()
    await flushPromises()
    routeQuery.wfInstId = '9001'
    await flushPromises()
    const sessionA = wrapper.vm.formSessionKey
    expect(wrapper.vm.form.xmqc).toBe('A单项目')

    // 2. A 单就绪后触发上传与 Word 导出（均挂起）
    const fileInputA = wrapper.find<HTMLInputElement>('.labor-attach-section .hidden-file-input')
    Object.defineProperty(fileInputA.element, 'files', {
      value: [new File(['stale'], 'A单旧附件.pdf')],
      configurable: true
    })
    await fileInputA.trigger('change')
    await wrapper.find('.action-btn-export-word').trigger('click')
    await flushPromises()
    expect(wrapper.vm.wordExporting).toBe(true)

    // 3. 切至 B 单 -> sessionKey 递增且 wordExporting 复位
    routeQuery.wfInstId = '9002'
    await flushPromises()
    expect(wrapper.vm.formSessionKey).toBeGreaterThan(sessionA)
    expect(wrapper.vm.form.xmqc).toBe('B单项目')
    expect(wrapper.vm.wordExporting).toBe(false)

    // 4. B 单启动自己的 Word 导出
    await wrapper.find('.action-btn-export-word').trigger('click')
    await flushPromises()
    expect(wrapper.vm.wordExporting).toBe(true)

    // 5. A0 滞留详情、A 单滞留上传与 Word 导出晚到返回 -> 必须全部丢弃，不得污染 B 单或触发 saveBlob
    detailA0Deferred.resolve({
      wfBaseMsg: { wfInstId: '9000', wfId: '304', wfTitle: 'A0单脏数据' },
      laborSubcontractExtend: { wfInstId: '9000', applyMan: 10, finishState: 1, xmqc: 'A0污染项' }
    })
    uploadADeferred.resolve([
      { fileId: 'stale-f', fileName: 'A单旧附件.pdf', filePath: '/upload/stale.pdf' }
    ])
    wordADeferred.resolve({ blob: new Blob(['stale-word']), filename: 'A单旧合同.doc' })
    await flushPromises()

    expect(wrapper.vm.form.xmqc).toBe('B单项目')
    expect(wrapper.vm.flowState.isH).toBe(false)
    expect(wrapper.vm.form.attaches).toEqual([])
    expect(platformFile.saveBlob).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(wrapper.vm.wordExporting).toBe(true)

    // B 单自身 Word 导出完成 -> 正常 saveBlob
    const blobB = new Blob(['word-b'])
    wordBDeferred.resolve({ blob: blobB, filename: 'B单项目_劳务分包合同.doc' })
    await flushPromises()
    expect(platformFile.saveBlob).toHaveBeenCalledTimes(1)
    expect(platformFile.saveBlob).toHaveBeenCalledWith(blobB, 'B单项目_劳务分包合同.doc')
    expect(wrapper.vm.wordExporting).toBe(false)
  })
})

describe('跨单选人/提交/撤销/撤回/回退代际防串单', () => {
  it('A 单打开选人窗或 checkManTaskApi 挂起期间切至 B 单，旧选人确认与延迟返回均被阻断', async () => {
    const checkDeferredTrue = createDeferred<boolean>()
    const checkDeferredFalse = createDeferred<boolean>()
    vi.spyOn(instApi, 'checkManTaskApi')
      .mockResolvedValueOnce(true)
      .mockReturnValueOnce(checkDeferredTrue.promise)
      .mockReturnValueOnce(checkDeferredFalse.promise)
    const submitSpy = vi.spyOn(contractApi, 'submitLaborSubcontractApi').mockResolvedValue('1')
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const wrapper = mountView()
    await flushPromises()

    // 场景 1：打开选人窗后切单，旧 FlowShell 滞留 confirmDealMan 必须被丢弃
    Object.assign(wrapper.vm.form, buildValidForm())
    const shellA = wrapper.findComponent(FlowShell)
    shellA.vm.$emit('submit')
    await flushPromises()
    expect(wrapper.vm.actionController.selDealManVisible.value).toBe(true)

    resetRouteQuery({ wfId: '305', tacheCode: 'wfApply' })
    await flushPromises()
    expect(wrapper.vm.actionController.selDealManVisible.value).toBe(false)
    shellA.vm.$emit('confirmDealMan', { staffId: 777, staffName: '旧审批人' })
    wrapper
      .findComponent(FlowShell)
      .vm.$emit('confirmDealMan', { staffId: 777, staffName: '旧审批人' })
    await flushPromises()
    expect(submitSpy).not.toHaveBeenCalled()

    // 场景 2：checkManTaskApi 延迟返回 true 晚于切单 -> 不弹选人窗
    Object.assign(wrapper.vm.form, buildValidForm({ wfId: '305' }))
    wrapper.findComponent(FlowShell).vm.$emit('submit')
    await flushPromises()
    resetRouteQuery({ wfId: '306', tacheCode: 'wfApply' })
    await flushPromises()
    checkDeferredTrue.resolve(true)
    await flushPromises()
    expect(wrapper.vm.actionController.selDealManVisible.value).toBe(false)

    // 场景 3：checkManTaskApi 延迟返回 false 晚于切单 -> 不发提交请求
    Object.assign(wrapper.vm.form, buildValidForm({ wfId: '306' }))
    wrapper.findComponent(FlowShell).vm.$emit('submit')
    await flushPromises()
    resetRouteQuery({ wfId: '307', tacheCode: 'wfApply' })
    await flushPromises()
    checkDeferredFalse.resolve(false)
    await flushPromises()

    expect(submitSpy).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
  })

  it('撤销/撤回确认前切单关窗阻断、请求发出后切单阻断回跳与提交态污染，且拦截旧回退成功事件', async () => {
    const cancelConfirmDeferred = createDeferred<MessageBoxData>()
    const cancelApiDeferred = createDeferred<''>()
    const recallConfirmDeferred = createDeferred<MessageBoxData>()
    const bSaveDeferred = createDeferred<string>()

    vi.spyOn(ElMessageBox, 'confirm')
      .mockReturnValueOnce(cancelConfirmDeferred.promise)
      .mockResolvedValueOnce(CONFIRM_BOX_DATA)
      .mockReturnValueOnce(recallConfirmDeferred.promise)
    const closeBoxSpy = vi.spyOn(ElMessageBox, 'close').mockImplementation(() => undefined)
    const cancelSpy = vi
      .spyOn(instApi, 'cancelProcessApi')
      .mockReturnValueOnce(cancelApiDeferred.promise)
    const recallSpy = vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue('')
    vi.spyOn(contractApi, 'saveLaborSubcontractApi').mockReturnValueOnce(bSaveDeferred.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))

    resetRouteQuery({
      wfInstId: '9501',
      procInstId: '7501',
      tacheCode: 'wfApply',
      taskId: '6501',
      isH: '0',
      userId: '10'
    })
    const wrapper = mountView()
    await flushPromises()

    // 1. 撤销确认前切单 -> 自动关闭确认框，滞留确认不发 API
    wrapper.findComponent(FlowShell).vm.$emit('cancel')
    await flushPromises()
    routeQuery.wfInstId = '9502'
    routeQuery.taskId = '6502'
    await flushPromises()
    expect(closeBoxSpy).toHaveBeenCalled()
    cancelConfirmDeferred.resolve(CONFIRM_BOX_DATA)
    await flushPromises()
    expect(cancelSpy).not.toHaveBeenCalled()

    // 2. 撤销请求发出后切单 -> B 单正在保存时，A 单晚到返回不得清掉 B 单 submitting 或误回跳
    wrapper.findComponent(FlowShell).vm.$emit('cancel')
    await flushPromises()
    expect(cancelSpy).toHaveBeenCalledTimes(1)
    routeQuery.wfInstId = '9503'
    routeQuery.taskId = '6503'
    await flushPromises()
    expect(wrapper.vm.actionController.submitting.value).toBe(false)

    wrapper.findComponent(FlowShell).vm.$emit('save')
    await flushPromises()
    expect(wrapper.vm.actionController.submitting.value).toBe(true)

    cancelApiDeferred.resolve('')
    await flushPromises()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
    expect(wrapper.vm.actionController.submitting.value).toBe(true)

    bSaveDeferred.resolve('9503')
    await flushPromises()
    expect(wrapper.vm.actionController.submitting.value).toBe(false)
    successSpy.mockClear()

    // 3. 撤回确认前切单 + 旧 FlowShell 回退成功滞留事件均被阻断
    const shellBefore = wrapper.findComponent(FlowShell)
    shellBefore.vm.$emit('recall')
    shellBefore.vm.$emit('backDirect')
    await flushPromises()
    routeQuery.wfInstId = '9504'
    routeQuery.taskId = '6504'
    await flushPromises()

    recallConfirmDeferred.resolve(CONFIRM_BOX_DATA)
    shellBefore.vm.$emit('backSuccess')
    await flushPromises()
    expect(recallSpy).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(routerBackMock).not.toHaveBeenCalled()
  })

  it('跨单切路由作废 A 单在途上传 reject 报错弹窗，且拦截旧会话与只读态项目选单 confirm 污染', async () => {
    const uploadRejectDeferred = createDeferred<UploadedFileItem[]>()
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockReturnValueOnce(uploadRejectDeferred.promise)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => ({ close: vi.fn() }))

    resetRouteQuery({ wfInstId: '9601', wfId: '304', tacheCode: 'wfApply', isH: '0', userId: '10' })
    const wrapper = mountView()
    await flushPromises()
    const sessionA = wrapper.vm.formSessionKey

    // 1. A 单发起在途附件上传并打开工程项目选单弹窗
    const fileInputA = wrapper.find<HTMLInputElement>('.labor-attach-section .hidden-file-input')
    Object.defineProperty(fileInputA.element, 'files', {
      value: [new File(['err'], 'A单失败附件.pdf')],
      configurable: true
    })
    await fileInputA.trigger('change')
    await findButton(wrapper, '选择项目')!.trigger('click')
    await flushPromises()
    const dialogA = wrapper.findComponent(OaBuildProjectSelectDialog)
    expect(dialogA.props('visible')).toBe(true)

    // 2. 切至 B 单（可编辑草稿）-> A 单卸载，随后 A 单上传 reject 不得向 B 单弹出 ElMessage.error
    routeQuery.wfInstId = '9602'
    await flushPromises()
    expect(wrapper.vm.formSessionKey).toBeGreaterThan(sessionA)
    expect(wrapper.findComponent(OaBuildProjectSelectDialog).props('visible')).toBe(false)

    uploadRejectDeferred.reject(new Error('stale upload timeout'))
    await flushPromises()
    expect(errorSpy).not.toHaveBeenCalled()
    expect(wrapper.vm.form.attaches).toEqual([])

    // 3. 旧会话项目选单滞留 confirm / update:visible 事件不得覆写 B 单项目字段或重开弹窗
    const staleProject = {
      projectId: 'P-STALE',
      projectName: 'A单脏项目',
      provinceName: '江西省',
      cityName: '九江市'
    }
    dialogA.vm.$emit('update:visible', true)
    dialogA.vm.$emit('confirm', staleProject)
    await flushPromises()
    expect(wrapper.vm.form.xmqc).toBe('项目-9602')
    expect(wrapper.vm.form.gcmc).toBe('')
    expect(wrapper.vm.form.gcdd).toBe('')
    expect(wrapper.findComponent(OaBuildProjectSelectDialog).props('visible')).toBe(false)

    // 4. 切至裸 ?wfInstId= 只读单 C -> 即便当前会话项目选单触发 confirm，仍被 !isFormEdit 拦截
    resetRouteQuery({ wfInstId: '9603' })
    await flushPromises()
    expect(wrapper.vm.flowState.isFormEdit).toBe(false)
    wrapper.findComponent(OaBuildProjectSelectDialog).vm.$emit('confirm', staleProject)
    await flushPromises()
    expect(wrapper.vm.form.xmqc).toBe('项目-9603')
    expect(wrapper.vm.form.gcmc).toBe('')
    expect(wrapper.vm.form.xmmc).toBe('')
    expect(wrapper.vm.form.gcdd).toBe('')
    expect(wrapper.vm.form.xmdd).toBe('')
  })
})
