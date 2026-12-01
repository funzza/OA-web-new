/**
 * 劳务分包合同（/flow/LaborSubcontract）真实路由 URL 守卫回归测试（任务卡 T-0100 返工）
 * 直接挂载真实 Vue Router（createRouter + createMemoryHistory + flowContractManageRoutes），
 * 端到端覆盖：
 * 1. 草稿链路显式空/无值(null)/纯空白/重复 wfInstId 参数全量锁写零发包；
 * 2. 待办审批链路（同源 flowCenterPure buildFlowDetailPath 含空 wfInstId= 及缺 wfInstId 但带 procInstId/taskId）
 *    全面锁死审批/回退/撤销且零调 checkManTaskApi/finishTaskApi；
 * 3. 真正缺省 wfInstId 新建链路（?wfId=304&tacheCode=wfApply）正常首存并继续提交保留 19 位雪花 ID。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import { createMockUserInfo } from '../../../../helpers'
import * as contractApi from '@/api/flow/contract-manage'
import type { LaborSubcontractFormState } from '@/api/flow/contract-manage/labor-subcontract-types'
import * as instApi from '@/api/flow/inst'
import * as platformFile from '@/core/platform/file'
import { buildFlowDetailPath } from '@/modules/flow/center/utils/flowCenterPure'
import { flowContractManageRoutes } from '@/modules/flow/contract-manage/routes'
import { createInitialLaborSubcontractForm } from '@/modules/flow/contract-manage/utils/laborSubcontractPure'
import LaborSubcontractView from '@/modules/flow/contract-manage/views/LaborSubcontractView.vue'
import { useAuthStore } from '@/stores/auth'

const SNOWFLAKE_ID = '1577232787046400001'
const EMPTY_PAGE = { list: [], total: 0, pageSize: 10, pages: 0 }
const CONFIRM_BOX = Object.assign('confirm' as const, {
  value: '',
  action: 'confirm' as const
}) as MessageBoxData
const LOCKED_ACTIONS = {
  showSave: false,
  showSubmit: false,
  showFinishProc: false,
  showBackDirect: false,
  showRecall: false,
  showCancel: false,
  showPrint: false
}
const CREATOR = createMockUserInfo({
  userId: 10,
  userName: '发起人甲',
  orgId: 100,
  orgName: '合约法务部',
  userType: 3
})
const ADMIN = createMockUserInfo({
  userId: 99,
  userName: '系统管理员',
  orgId: 1,
  orgName: '信息中心',
  userType: 1
})

const VALID_KV = Object.fromEntries(
  (
    'wfId=304|applyMan=10|applyManName=发起人甲|orgName=合约法务部|xmqc=真实路由项目|' +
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

const mountedWrappers: Array<{ unmount: () => void }> = []

async function mountAtUrl(url: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    sensitive: false,
    strict: false,
    routes: [
      { path: '/flow/waitdeal', name: 'WaitDealStub', component: { template: '<div />' } },
      ...flowContractManageRoutes
    ]
  })
  await router.push(url)
  await router.isReady()
  const wrapper = mount(LaborSubcontractView, {
    global: { plugins: [ElementPlus, router] }
  })
  mountedWrappers.push(wrapper)
  await flushPromises()
  return { wrapper, router }
}

afterEach(() => {
  while (mountedWrappers.length > 0) mountedWrappers.pop()?.unmount()
  vi.restoreAllMocks()
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  useAuthStore().userInfo = { ...CREATOR }
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRM_BOX)
  vi.spyOn(contractApi, 'getLaborSubcontractInfoApi').mockResolvedValue({})
  vi.spyOn(contractApi, 'saveLaborSubcontractApi').mockResolvedValue(SNOWFLAKE_ID)
  vi.spyOn(contractApi, 'submitLaborSubcontractApi').mockResolvedValue(SNOWFLAKE_ID)
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(platformFile, 'saveBlob').mockResolvedValue(undefined)
})

describe('真实 Vue Router 原始 query 守卫：草稿/待办损坏入口锁写 & 真正新建放行', () => {
  it('草稿链路显式空/无值(null)/纯空白/重复 wfInstId 均落入 error 并彻底锁死保存与提交', async () => {
    const infoSpy = vi.spyOn(contractApi, 'getLaborSubcontractInfoApi')
    const saveSpy = vi.spyOn(contractApi, 'saveLaborSubcontractApi')
    const submitSpy = vi.spyOn(contractApi, 'submitLaborSubcontractApi')

    const brokenDraftUrls = [
      '/flow/LaborSubcontract?wfInstId=&wfId=304&tacheCode=wfApply',
      '/flow/LaborSubcontract?wfInstId&wfId=304&tacheCode=wfApply',
      '/flow/LaborSubcontract?wfInstId=%20%20&wfId=304&tacheCode=wfApply',
      '/flow/LaborSubcontract?wfInstId=&wfInstId=9001&wfId=304&tacheCode=wfApply',
      '/flow/LaborSubcontract?wfInstId=9001&wfInstId=9002&wfId=304&tacheCode=wfApply'
    ]

    for (const url of brokenDraftUrls) {
      const { wrapper } = await mountAtUrl(url)
      expect(wrapper.vm.detailLoadState).toBe('error')
      expect(wrapper.vm.isDetailConfirmed).toBe(false)
      expect(wrapper.vm.form.wfInstId).toBe('')
      expect(wrapper.vm.flowActions).toMatchObject(LOCKED_ACTIONS)
      expect(wrapper.findAll('button').some((b) => b.text().includes('保存'))).toBe(false)
      expect(wrapper.findAll('button').some((b) => b.text().includes('提交申请'))).toBe(false)
      Object.assign(wrapper.vm.form, buildForm())
      await wrapper.vm.handleSave()
      await wrapper.vm.handleSubmit()
      wrapper.unmount()
    }

    expect(infoSpy).not.toHaveBeenCalled()
    expect(saveSpy).not.toHaveBeenCalled()
    expect(submitSpy).not.toHaveBeenCalled()
  })

  it('待办审批链路（flowCenterPure 同源空 wfInstId= 与缺 wfInstId 却带 procInstId/taskId）全锁审批零发包', async () => {
    useAuthStore().userInfo = { ...ADMIN }
    const infoSpy = vi.spyOn(contractApi, 'getLaborSubcontractInfoApi')
    const checkManSpy = vi.spyOn(instApi, 'checkManTaskApi')
    const finishSpy = vi.spyOn(instApi, 'finishTaskApi')
    const cancelSpy = vi.spyOn(instApi, 'cancelProcessApi')

    const flowCenterBrokenUrl = buildFlowDetailPath({
      baseUrl: '/flow/LaborSubcontract',
      wfInstId: '',
      procInstId: '6801',
      tacheCode: 'wfApprove',
      taskId: '5801',
      isH: 0,
      userId: '99'
    })
    const missingInstKeyUrl =
      '/flow/LaborSubcontract?procInstId=6801&tacheCode=wfApprove&taskId=5801&isH=0&userId=99'

    for (const url of [flowCenterBrokenUrl, missingInstKeyUrl]) {
      const { wrapper } = await mountAtUrl(url)
      expect(wrapper.vm.detailLoadState).toBe('error')
      expect(wrapper.vm.isDetailConfirmed).toBe(false)
      expect(wrapper.vm.flowState).toMatchObject({
        isH: true,
        isOprate: false,
        isCancel: false,
        statusBadgeText: '加载失败'
      })
      expect(wrapper.vm.flowActions).toMatchObject(LOCKED_ACTIONS)
      wrapper.vm.opinion = '尝试越权审批'
      await wrapper.vm.handleFinishProc()
      wrapper.vm.handleBackDirect()
      await wrapper.vm.handleCancel()
      wrapper.unmount()
    }

    expect(infoSpy).not.toHaveBeenCalled()
    expect(checkManSpy).not.toHaveBeenCalled()
    expect(finishSpy).not.toHaveBeenCalled()
    expect(cancelSpy).not.toHaveBeenCalled()
  })

  it('真正缺省 wfInstId 的新建入口正常进入 new 态，首存与继续提交均保留 19 位雪花 ID', async () => {
    const saveSpy = vi.spyOn(contractApi, 'saveLaborSubcontractApi')
    const submitSpy = vi.spyOn(contractApi, 'submitLaborSubcontractApi')

    const { wrapper } = await mountAtUrl('/flow/LaborSubcontract?wfId=304&tacheCode=wfApply')
    expect(wrapper.vm.detailLoadState).toBe('new')
    expect(wrapper.vm.isDetailConfirmed).toBe(true)
    expect(wrapper.vm.flowState.isFormEdit).toBe(true)
    expect(wrapper.vm.flowActions).toMatchObject({ showSave: true, showSubmit: true })

    Object.assign(wrapper.vm.form, buildForm())
    await flushPromises()
    await wrapper.vm.handleSave()
    await flushPromises()
    expect(wrapper.vm.form.wfInstId).toBe(SNOWFLAKE_ID)
    expect(saveSpy).toHaveBeenCalledTimes(1)

    await wrapper.vm.handleSubmit()
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0]?.[0]?.wfBaseMsg.wfInstId).toBe(SNOWFLAKE_ID)
    expect(submitSpy.mock.calls[0]?.[0]?.laborSubcontractExtend.wfInstId).toBe(SNOWFLAKE_ID)
  })
})
