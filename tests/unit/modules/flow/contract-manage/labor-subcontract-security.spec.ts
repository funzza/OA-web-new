/**
 * 劳务分包合同（/flow/LaborSubcontract）安全、雪花 ID 保位、详情四态锁写与卸载作废回归测试（任务卡 T-0100 返工）
 * 覆盖：① 64 位雪花 ID 两条全链路；② 已有单据详情挂起/失败/终态/正常四态锁写（含管理员）；
 * ③ 页面 unmount 后迟到的 Word 导出 Blob / 保存响应 / 审批响应全拦截。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import { AxiosHeaders, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import { createMockUserInfo } from '../../../../helpers'
import * as contractApi from '@/api/flow/contract-manage'
import type {
  LaborSubcontractDetail,
  LaborSubcontractFormState,
  LaborSubcontractSavePayload,
  LaborSubcontractWordExportResult
} from '@/api/flow/contract-manage/labor-subcontract-types'
import * as instApi from '@/api/flow/inst'
import { http } from '@/core/http'
import * as platformFile from '@/core/platform/file'
import { createInitialLaborSubcontractForm } from '@/modules/flow/contract-manage/utils/laborSubcontractPure'
import LaborSubcontractView from '@/modules/flow/contract-manage/views/LaborSubcontractView.vue'
import { useAuthStore } from '@/stores/auth'

const SNOWFLAKE_ID = '1577232787046400001'
const routeQuery = reactive<Record<string, string>>({})
const routerPushMock = vi.fn()
const routerBackMock = vi.fn()
const routerReplaceMock = vi.fn()
const historyState: { back: string | null } = { back: '/flow/waitdeal' }

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/flow/LaborSubcontract', query: routeQuery }),
  useRouter: () => ({
    push: routerPushMock,
    back: routerBackMock,
    replace: routerReplaceMock,
    options: { history: { state: historyState } }
  })
}))

function createDeferred<T>() {
  let resolve!: (val: T) => void
  let reject!: (err: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const CONFIRM_BOX = Object.assign('confirm' as const, {
  value: '',
  action: 'confirm' as const
}) as MessageBoxData
const EMPTY_PAGE = { list: [], total: 0, pageSize: 10, pages: 0 }
const LOCKED_ACTIONS = {
  showSave: false,
  showSubmit: false,
  showFinishProc: false,
  showBackDirect: false,
  showRecall: false,
  showCancel: false
}
const makeUser = (userId: number, userName: string, userType = 3) =>
  createMockUserInfo({ userId, userName, orgId: 100, orgName: '合约法务部', userType })
const CREATOR = makeUser(10, '发起人甲', 3)
const ADMIN = makeUser(99, '系统管理员', 1)
const VALID_KV = Object.fromEntries(
  (
    'wfId=304|applyMan=10|applyManName=发起人甲|orgName=合约法务部|xmqc=雪花项目|' +
    'htyf=赣江劳务有限公司|gcmc=桥梁工程|gcdd=南昌|lwfbzymc=钢筋作业|lwfbzhfw=K1-K3|' +
    'lwfbsgbw=桥墩|lwfbnr=钢筋绑扎|htqdrq=2026-12-01|zzssl=3|htjk=0|htjkName=固定总价合同|' +
    'zdhtzj=100000000|lybzjzhtzjbl=0.123456|htqsrq=2026-12-05|jgyszlpd=0|jgyszlpdName=合格|' +
    'jgyspdzl=0|jgyspdzlName=合格|qxzrq=2|yqjgwyj=1000|lsjrgdj=300|htydfwwshclj=1.1|' +
    'cldsshpcj=1.2|yfgjsbbzwyj=2|myzqjsrq=25|zffs=0|zffsName=银行转账|zgzfbl=85|' +
    'yfycqcwyj=2000|qrwglwsljjjxq=10|bhtqddd=南昌|yffddbr=王法定|yfnsrsbh=91360100000000001X|' +
    'yfyhlb=建行|yfkhyh=建行南昌支行|yfkhhzh=36050154010000008888|yffrzsd=南昌市|yftxdz=南昌市|' +
    'yflxdh=13800138000'
  )
    .split('|')
    .map((p) => p.split('='))
) as Partial<LaborSubcontractFormState>

const buildForm = (patch?: Partial<LaborSubcontractFormState>): LaborSubcontractFormState => ({
  ...createInitialLaborSubcontractForm(),
  ...VALID_KV,
  ...patch
})
const findButton = (wrapper: Pick<VueWrapper, 'findAll'>, text: string) =>
  wrapper.findAll('button').find((btn) => btn.text().includes(text))

const approveQuery = (wfInstId: string) => ({
  wfInstId,
  procInstId: '6801',
  tacheCode: 'wfApprove',
  taskId: '5801',
  isH: '0',
  userId: '99'
})

function resetRouteQuery(next?: Record<string, string>) {
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  if (next) Object.assign(routeQuery, next)
}

function runTransformResponse(config: AxiosRequestConfig, rawJson: string): unknown {
  const fns = Array.isArray(config.transformResponse)
    ? config.transformResponse
    : config.transformResponse
      ? [config.transformResponse]
      : []
  const internalCfg: InternalAxiosRequestConfig = { ...config, headers: new AxiosHeaders() }
  return fns.reduce<unknown>(
    (acc, fn) => (typeof fn === 'function' ? fn.call(internalCfg, acc, new AxiosHeaders()) : acc),
    rawJson
  )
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

const expectNoCalls = (...spies: Array<{ mock: { calls: ReadonlyArray<unknown> } }>) =>
  spies.forEach((s) => expect(s.mock.calls).toHaveLength(0))

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  resetRouteQuery()
  historyState.back = '/flow/waitdeal'
  useAuthStore().userInfo = { ...CREATOR }
  vi.spyOn(contractApi, 'getLaborSubcontractInfoApi').mockResolvedValue({})
  vi.spyOn(contractApi, 'saveLaborSubcontractApi').mockResolvedValue(SNOWFLAKE_ID)
  vi.spyOn(contractApi, 'submitLaborSubcontractApi').mockResolvedValue(SNOWFLAKE_ID)
  vi.spyOn(contractApi, 'exportLaborSubcontractWordApi').mockResolvedValue({
    blob: new Blob(['doc']),
    filename: '雪花项目_劳务分包合同.doc'
  })
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(platformFile, 'saveBlob').mockResolvedValue(undefined)
})

describe('缺陷 #1：64 位雪花 ID 双链路逐位保位', () => {
  it('已有 19 位雪花单据经真实 transformResponse 打开再保存与新建首存后提交，ID 均逐位一致', async () => {
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue(EMPTY_PAGE)

    let savedExistingPayload: LaborSubcontractSavePayload | undefined
    let submittedPayload: LaborSubcontractSavePayload | undefined
    const reqSpy = vi
      .spyOn(http, 'request')
      .mockImplementation(async (config: AxiosRequestConfig) => {
        if (config.url === '/busi/laborSubcontractController/info') {
          const raw = `{"code":0,"data":{"wfBaseMsg":{"wfInstId":${SNOWFLAKE_ID},"wfId":304,"wfTitle":"已有雪花单"},"laborSubcontractExtend":{"wfInstId":${SNOWFLAKE_ID},"applyMan":10,"finishState":0,"xmqc":"雪花已有项目"}}}`
          return (runTransformResponse(config, raw) as { data?: LaborSubcontractDetail }).data
        }
        if (config.url === '/busi/laborSubcontractController/save') {
          savedExistingPayload = config.data as LaborSubcontractSavePayload
          const parsed = runTransformResponse(
            config,
            `{"code":0,"msg":"ok","data":${SNOWFLAKE_ID}}`
          ) as { data?: string }
          return parsed.data
        }
        if (config.url === '/busi/laborSubcontractController/submit') {
          submittedPayload = config.data as LaborSubcontractSavePayload
          return SNOWFLAKE_ID
        }
        return ''
      })

    // 链路 1：已有 19 位雪花单据走真实 info transformResponse 回填并保存
    resetRouteQuery({
      wfInstId: SNOWFLAKE_ID,
      wfId: '304',
      tacheCode: 'wfApply',
      isH: '0',
      userId: '10'
    })
    const existing = mountView()
    await flushPromises()
    expect(existing.vm.detailLoadState).toBe('ready')
    expect(existing.vm.form.wfInstId).toBe(SNOWFLAKE_ID)
    await findButton(existing, '保存')!.trigger('click')
    await flushPromises()
    expect(savedExistingPayload?.wfBaseMsg.wfInstId).toBe(SNOWFLAKE_ID)
    expect(savedExistingPayload?.laborSubcontractExtend.wfInstId).toBe(SNOWFLAKE_ID)
    existing.unmount()

    // 链路 2：新建首存经真实 save transformResponse 解析长整 JSON 后继续提交
    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const created = mountView()
    await flushPromises()
    Object.assign(created.vm.form, buildForm())
    await flushPromises()
    await findButton(created, '保存')!.trigger('click')
    await flushPromises()
    expect(created.vm.form.wfInstId).toBe(SNOWFLAKE_ID)
    await findButton(created, '提交申请')!.trigger('click')
    await flushPromises()
    expect(reqSpy).toHaveBeenCalledTimes(4)
    expect(submittedPayload?.wfBaseMsg.wfInstId).toBe(SNOWFLAKE_ID)
    expect(submittedPayload?.laborSubcontractExtend.wfInstId).toBe(SNOWFLAKE_ID)
  })
})

describe('缺陷 #2 & #3：已有单据详情四态锁写（含管理员）& 页面 unmount 作废全部在途链路', () => {
  it('已有单据详情挂起/失败/终态/正常四态精准锁写与放行（管理员亦不可越权撤销/审批）', async () => {
    useAuthStore().userInfo = { ...ADMIN }
    const detailDeferred = createDeferred<LaborSubcontractDetail>()
    const infoSpy = vi
      .spyOn(contractApi, 'getLaborSubcontractInfoApi')
      .mockReturnValueOnce(detailDeferred.promise)
    const saveSpy = vi.spyOn(contractApi, 'saveLaborSubcontractApi')
    const finishSpy = vi.spyOn(instApi, 'finishTaskApi')
    const cancelSpy = vi.spyOn(instApi, 'cancelProcessApi')
    const recallSpy = vi.spyOn(instApi, 'recallProcessApi')
    const wordSpy = vi.spyOn(contractApi, 'exportLaborSubcontractWordApi')
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRM_BOX)

    resetRouteQuery(approveQuery('9801'))
    const w = mountView()
    await flushPromises()

    // 1. 挂起期（loading）：全部写/审/撤/导锁定，阻断管理员 cancelBranch4
    expect(w.vm.detailLoadState).toBe('loading')
    expect(w.vm.flowState).toMatchObject({
      isH: true,
      isFormEdit: false,
      isOprate: false,
      isCancel: false,
      statusBadgeText: '加载中'
    })
    expect(w.vm.flowActions).toMatchObject(LOCKED_ACTIONS)
    expect(w.find('.action-btn-export-word').attributes('disabled')).toBeDefined()
    w.vm.opinion = '管理员审批'
    await w.vm.handleSave()
    await w.vm.handleSubmit()
    await w.vm.handleFinishProc()
    w.vm.handleBackDirect()
    await w.vm.handleRecall()
    await w.vm.handleCancel()
    await w.vm.handleExportWord()
    expectNoCalls(saveSpy, finishSpy, cancelSpy, recallSpy, wordSpy)

    // 2. 失败期（error）：永久锁写并关闭打印与 Word 导出
    detailDeferred.reject(new Error('500'))
    await flushPromises()
    expect(w.vm.detailLoadState).toBe('error')
    expect(w.vm.flowState).toMatchObject({
      isH: true,
      isCancel: false,
      statusBadgeText: '加载失败'
    })
    expect(w.vm.flowActions.showPrint).toBe(false)
    expect(w.find('.action-btn-export-word').attributes('disabled')).toBeDefined()
    await w.vm.handleCancel()
    await w.vm.handleExportWord()
    expectNoCalls(cancelSpy, wordSpy)
    w.unmount()

    // 3. 终态 finishState=1：锁定只读，关闭所有写/审/撤，保留打印
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9802', wfId: '304' },
      laborSubcontractExtend: { wfInstId: '9802', applyMan: 10, finishState: 1 }
    })
    resetRouteQuery(approveQuery('9802'))
    const fin = mountView()
    await flushPromises()
    expect(fin.vm.detailLoadState).toBe('ready')
    expect(fin.vm.flowState.isH).toBe(true)
    expect(fin.vm.flowActions).toMatchObject({ ...LOCKED_ACTIONS, showPrint: true })
    fin.unmount()

    // 4. 正常 finishState=0：审批/回退/撤销与 Word 导出正常放行
    infoSpy.mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9803', wfId: '304' },
      laborSubcontractExtend: { wfInstId: '9803', applyMan: 10, finishState: 0 }
    })
    resetRouteQuery(approveQuery('9803'))
    const ok = mountView()
    await flushPromises()
    expect(ok.vm.detailLoadState).toBe('ready')
    expect(ok.vm.flowState).toMatchObject({ isH: false, isOprate: true })
    expect(ok.vm.flowActions).toMatchObject({
      showFinishProc: true,
      showBackDirect: true,
      showCancel: true
    })
    expect(ok.find('.action-btn-export-word').attributes('disabled')).toBeUndefined()
  })

  it('成功信封内空串/空对象/ID 不匹配（含被舍入 ID）均置 error 并彻底锁死全部写与审批动作', async () => {
    useAuthStore().userInfo = { ...ADMIN }
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRM_BOX)
    const saveSpy = vi.spyOn(contractApi, 'saveLaborSubcontractApi')
    const finishSpy = vi.spyOn(instApi, 'finishTaskApi')
    const cancelSpy = vi.spyOn(instApi, 'cancelProcessApi')
    const infoSpy = vi.spyOn(contractApi, 'getLaborSubcontractInfoApi')

    const invalidResponses: LaborSubcontractDetail[] = [
      {},
      { wfBaseMsg: '', laborSubcontractExtend: '' },
      { wfBaseMsg: { wfInstId: SNOWFLAKE_ID, wfId: '304' }, laborSubcontractExtend: {} },
      {
        wfBaseMsg: { wfInstId: '1577232787046400000', wfId: '304' },
        laborSubcontractExtend: { wfInstId: '1577232787046400000', applyMan: 10, finishState: 0 }
      },
      {
        wfBaseMsg: { wfInstId: SNOWFLAKE_ID, wfId: '304' },
        laborSubcontractExtend: { wfInstId: '99999', applyMan: 10, finishState: 0 }
      }
    ]

    for (const payload of invalidResponses) {
      infoSpy.mockResolvedValueOnce(payload)
      resetRouteQuery(approveQuery(SNOWFLAKE_ID))
      const w = mountView()
      await flushPromises()
      expect(w.vm.detailLoadState).toBe('error')
      expect(w.vm.isDetailConfirmed).toBe(false)
      expect(w.vm.flowActions).toMatchObject({ ...LOCKED_ACTIONS, showPrint: false })
      w.vm.opinion = '尝试越权审批'
      await w.vm.handleFinishProc()
      await w.vm.handleCancel()
      await w.vm.handleSave()
      w.unmount()
    }
    expectNoCalls(finishSpy, cancelSpy, saveSpy)

    // 经真实 getLaborSubcontractInfoApi 收到后端成功信封空串 "" 时同样落入 error 锁死状态
    infoSpy.mockRestore()
    vi.spyOn(http, 'request').mockResolvedValueOnce('')
    resetRouteQuery(approveQuery(SNOWFLAKE_ID))
    const emptyStrView = mountView()
    await flushPromises()
    expect(emptyStrView.vm.detailLoadState).toBe('error')
    expect(emptyStrView.vm.isDetailConfirmed).toBe(false)
    expect(emptyStrView.vm.flowActions).toMatchObject({ ...LOCKED_ACTIONS, showPrint: false })
  })

  it('前导零/格式异常显式 wfInstId 直接锁写且不调详情，合法草稿详情挂起期亦拦截保存与提交', async () => {
    const infoSpy = vi.spyOn(contractApi, 'getLaborSubcontractInfoApi')
    const saveSpy = vi.spyOn(contractApi, 'saveLaborSubcontractApi')
    const submitSpy = vi.spyOn(contractApi, 'submitLaborSubcontractApi')

    for (const badId of ['0009001', 'abc', '0']) {
      resetRouteQuery({ wfInstId: badId, wfId: '304', tacheCode: 'wfApply' })
      const w = mountView()
      await flushPromises()
      expect(w.vm.detailLoadState).toBe('error')
      expect(w.vm.isDetailConfirmed).toBe(false)
      expect(w.vm.form.wfInstId).toBe('')
      expect(w.vm.flowActions).toMatchObject({ ...LOCKED_ACTIONS, showPrint: false })
      Object.assign(w.vm.form, buildForm())
      await w.vm.handleSave()
      await w.vm.handleSubmit()
      w.unmount()
    }
    expect(infoSpy).not.toHaveBeenCalled()

    // 合法既有单据草稿态详情挂起期间，保存与提交均被阻断零发包
    const pendingDetail = createDeferred<LaborSubcontractDetail>()
    infoSpy.mockReturnValueOnce(pendingDetail.promise)
    resetRouteQuery({ wfInstId: '9001', wfId: '304', tacheCode: 'wfApply', isH: '0', userId: '10' })
    const loadingDraft = mountView()
    await flushPromises()
    expect(loadingDraft.vm.detailLoadState).toBe('loading')
    expect(loadingDraft.vm.isDetailConfirmed).toBe(false)
    Object.assign(loadingDraft.vm.form, buildForm({ wfInstId: '9001' }))
    await loadingDraft.vm.handleSave()
    await loadingDraft.vm.handleSubmit()
    expect(saveSpy).not.toHaveBeenCalled()
    expect(submitSpy).not.toHaveBeenCalled()
  })

  it('页面 unmount 后迟到的 Word 导出 Blob、保存响应与审批响应均被彻底拦截', async () => {
    const wordDef = createDeferred<LaborSubcontractWordExportResult>()
    const saveDef = createDeferred<string>()
    const finishDef = createDeferred<''>()
    vi.spyOn(contractApi, 'exportLaborSubcontractWordApi').mockReturnValueOnce(wordDef.promise)
    vi.spyOn(contractApi, 'saveLaborSubcontractApi').mockReturnValueOnce(saveDef.promise)
    vi.spyOn(instApi, 'finishTaskApi').mockReturnValueOnce(finishDef.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => ({ close: vi.fn() }))

    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const draft = mountView()
    await flushPromises()
    const pWord = draft.vm.handleExportWord()
    const pSave = draft.vm.handleSave()
    await flushPromises()
    draft.unmount()
    wordDef.resolve({ blob: new Blob(['late']), filename: '迟到合同.doc' })
    saveDef.resolve(SNOWFLAKE_ID)
    await Promise.all([pWord, pSave])
    await flushPromises()
    expect(platformFile.saveBlob).not.toHaveBeenCalled()
    expectNoCalls(successSpy, errorSpy, routerReplaceMock, routerBackMock)

    historyState.back = null
    useAuthStore().userInfo = { ...ADMIN }
    vi.spyOn(contractApi, 'getLaborSubcontractInfoApi').mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9810', wfId: '304' },
      laborSubcontractExtend: { wfInstId: '9810', applyMan: 10, finishState: 0 }
    })
    resetRouteQuery(approveQuery('9810'))
    const appr = mountView()
    await flushPromises()
    appr.vm.opinion = '同意'
    const pFin = appr.vm.handleFinishProc()
    await flushPromises()
    appr.unmount()
    finishDef.resolve('')
    await pFin
    await flushPromises()
    expectNoCalls(successSpy, routerReplaceMock, routerBackMock, routerPushMock)
  })
})
