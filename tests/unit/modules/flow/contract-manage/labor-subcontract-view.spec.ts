import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import { createMockUserInfo } from '../../../../helpers'
import * as fileApi from '@/api/file'
import * as contractApi from '@/api/flow/contract-manage'
import * as instApi from '@/api/flow/inst'
import * as buildApi from '@/api/project/build'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import * as coreHttp from '@/core/http'
import * as lodop from '@/core/lodop'
import * as platformFile from '@/core/platform/file'
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import type { LaborSubcontractFormState } from '@/api/flow/contract-manage/labor-subcontract-types'
import {
  LaborSubcontractBaseSection,
  LaborSubcontractManagementSection,
  LaborSubcontractPriceSection
} from '@/modules/flow/contract-manage/components/labor-subcontract'
import { flowContractManageRoutes } from '@/modules/flow/contract-manage/routes'
import { createInitialLaborSubcontractForm } from '@/modules/flow/contract-manage/utils/laborSubcontractPure'
import LaborSubcontractView from '@/modules/flow/contract-manage/views/LaborSubcontractView.vue'
import { useAuthStore } from '@/stores/auth'

const routeQuery = reactive<Record<string, string>>({})
const routerPushMock = vi.fn()
const routerBackMock = vi.fn()

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => ({ path: '/flow/LaborSubcontract', query: routeQuery }),
    useRouter: () => ({
      push: routerPushMock,
      back: routerBackMock,
      replace: vi.fn(),
      options: { history: { state: { back: '/flow/waitdeal' } } }
    })
  }
})

const CONFIRM_BOX_DATA: MessageBoxData = Object.assign('confirm' as const, {
  value: '',
  action: 'confirm' as const
})
const EMPTY_PAGE = { list: [], total: 0, pageSize: 10, pages: 0 }

const makeUser = (userId: number, userName: string, userType = 3, orgName = '合约法务部') =>
  createMockUserInfo({ userId, userName, orgId: userType === 1 ? 1 : 100, orgName, userType })
const CREATOR_USER = makeUser(10, '发起人甲')
const APPROVER_USER = makeUser(20, '审批人乙')
const ADMIN_USER = makeUser(99, '系统管理员', 1, '信息中心')

function resetRouteQuery(next?: Record<string, string>) {
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  if (next) Object.assign(routeQuery, next)
}

const parseKv = (s: string) => Object.fromEntries(s.split('|').map((pair) => pair.split('=')))

const COMPLETE_FIELDS = parseKv(
  'wfId=304|applyMan=10|applyManName=发起人甲|orgName=合约法务部|applyDate=2026-12-01|' +
    'xmqc=昌九高速改扩建项目|htyf=赣江劳务分包有限公司|gcmc=桥梁下部结构工程|gcdd=江西省南昌市|' +
    'lwfbzymc=墩柱钢筋绑扎劳务作业|lwfbzhfw=K10+000-K15+200|lwfbsgbw=左幅1#-20#桥墩|' +
    'lwfbnr=钢筋加工及模板安装|htqdrq=2026-12-01|zzssl=3|htjk=1|htjkName=固定综合单价合同|' +
    'zdhtzj=1200000|htqsrq=2026-12-10|jgyszlpd=0|jgyszlpdName=合格|jgyspdzl=1|jgyspdzlName=优良|' +
    'qxzrq=2|yqjgwyj=5000|lsjrgdj=320|htydfwwshclj=1.2|cldsshpcj=1.5|yfgjsbbzwyj=2|' +
    'lybzjzhtzjbl=5|myzqjsrq=25|zffs=0|zffsName=银行转账|zgzfbl=85|yfycqcwyj=3000|' +
    'qrwglwsljjjxq=15|bhtqddd=江西南昌|yffddbr=王法定|yfnsrsbh=91360100MA0000001X|' +
    'yfyhlb=建设银行|yfkhyh=建行南昌高新支行|yfkhhhh=105421000001|yfkhhzh=36050154010000008888|' +
    'yffrzsd=南昌市高新区火炬大街1号|yftxdz=南昌市高新区火炬大街1号|yfyzbm=330096|yflxdh=13800138000'
) as Partial<LaborSubcontractFormState>

function buildCompleteForm(patch?: Partial<LaborSubcontractFormState>): LaborSubcontractFormState {
  return { ...createInitialLaborSubcontractForm(), ...COMPLETE_FIELDS, ...patch }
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

  vi.spyOn(contractApi, 'getLaborSubcontractInfoApi').mockResolvedValue({})
  vi.spyOn(contractApi, 'saveLaborSubcontractApi').mockResolvedValue('70001')
  vi.spyOn(contractApi, 'submitLaborSubcontractApi').mockResolvedValue('70002')
  vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([])
  vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({ pageInfo: EMPTY_PAGE })
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue('')
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([])
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(lodop, 'printWithFallback').mockResolvedValue({ channel: 'browser', ok: true })
  vi.spyOn(platformFile, 'saveBlob').mockResolvedValue(undefined)
})

describe('LaborSubcontractView 路由接线、初始化、选单与详情回填', () => {
  it('routes.ts 已注册 /flow/LaborSubcontract 且大小写不敏感兼容 /flow/laborsubcontract', () => {
    const matched = flowContractManageRoutes.find((r) => r.path === '/flow/LaborSubcontract')
    expect(matched?.name).toBe('LaborSubcontract')
    expect(matched?.meta).toEqual({ title: '合同编辑-劳务分包合同', skipMenuAuth: true })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      sensitive: false,
      strict: false,
      routes: flowContractManageRoutes
    })
    const lower = testRouter.resolve('/flow/laborsubcontract?wfId=304')
    expect(lower.name).toBe('LaborSubcontract')
    expect(lower.query.wfId).toBe('304')
    expect(lower.meta.skipMenuAuth).toBe(true)
  })

  it('新建态初始化编辑人/默认甲方/7 大章节并支持工程项目选单联动填充', async () => {
    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.vm.flowState.isFormEdit).toBe(true)
    expect(wrapper.vm.form).toMatchObject({
      applyMan: '10',
      applyManName: '发起人甲',
      orgName: '合约法务部',
      htjf: '江西省宏发路桥建筑工程有限公司'
    })
    expect(wrapper.vm.flowActions).toMatchObject({
      showSave: true,
      showSubmit: true,
      showPrint: true
    })
    expect(wrapper.text()).toContain('合同概况与工程内容')
    expect(wrapper.text()).toContain('合同附表基础与动态清单')
    expect(wrapper.text()).toContain('合同附件')

    const pickBtn = findButton(wrapper, '选择项目')
    expect(pickBtn).toBeDefined()
    await pickBtn!.trigger('click')
    await flushPromises()

    const dialog = wrapper.findComponent(OaBuildProjectSelectDialog)
    expect(dialog.props('visible')).toBe(true)
    dialog.vm.$emit('confirm', {
      projectId: 'P-101',
      projectName: '沪昆高速扩容工程',
      provinceName: '江西省',
      cityName: '上饶市'
    })
    await flushPromises()

    expect(wrapper.vm.form).toMatchObject({
      xmqc: '沪昆高速扩容工程',
      gcmc: '沪昆高速扩容工程',
      xmmc: '沪昆高速扩容工程',
      gcdd: '江西省上饶市',
      xmdd: '江西省上饶市'
    })
  })

  it('详情态正确反序列化 htjk/质量/zffs/gcmcGcmcjhtd/year-month-day 并联动计算大写与保证金', async () => {
    vi.spyOn(contractApi, 'getLaborSubcontractInfoApi').mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '8101', wfId: '304', wfTitle: '历史劳务分包合同' },
      laborSubcontractExtend: {
        ...parseKv(
          'wfInstId=8101|applyManName=发起人甲|orgName=合约法务部|applyDate=2026-11-20|' +
            'xmqc=赣粤高速维修工程|htjk=①|zdhtzj=500000|lybzjzhtzjbl=10|jgyszlpd=合格|' +
            'jgyspdzl=优良|zffs=建行E信通|gcmcGcmcjhtd=A1标段桥梁工程|year=2026|month=11|day=20'
        ),
        applyMan: 10,
        finishState: 0
      }
    })
    resetRouteQuery({ wfInstId: '8101', tacheCode: 'wfApply', isH: '0', userId: '10' })
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.vm.form).toMatchObject({
      xmqc: '赣粤高速维修工程',
      htjk: '0',
      htjkName: '固定总价合同',
      jgyszlpd: '0',
      jgyspdzl: '1',
      zffs: '2',
      gcmcjhtd: 'A1标段桥梁工程',
      htqdrq: '2026-11-20'
    })
    expect(wrapper.text()).toContain('伍拾万元整')
    expect(wrapper.text()).toContain('50000')
  })

  it('清空日期选择器与质量下拉不抛 TypeError，且全量浅拷贝更新仅清除变更字段的 fieldErrors', async () => {
    const withRaw = (base: LaborSubcontractFormState, entries: Array<[string, unknown]>) => {
      const copy = { ...base }
      for (const [k, v] of entries) Reflect.set(copy, k, v)
      return copy
    }
    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const wrapper = mountView()
    await flushPromises()
    Object.assign(wrapper.vm.form, buildCompleteForm())
    wrapper.vm.fieldErrors = {
      xmqc: '请输入项目全称！',
      htyf: '请输入合同乙方！',
      htqsrq: '请选择合同起始日期！',
      jgyszlpd: '请选择交工验收质量评定！'
    }
    await flushPromises()

    // 1. FlowFieldGrid 清空合同签订/起始日期（null）：归一为空串且保留无关字段报错
    const baseGrid = wrapper
      .findComponent(LaborSubcontractBaseSection)
      .findAllComponents(FlowFieldGrid)[1]
    const priceSec = wrapper.findComponent(LaborSubcontractPriceSection)
    baseGrid?.vm.$emit('update:modelValue', withRaw(wrapper.vm.form, [['htqdrq', null]]))
    priceSec
      .findComponent(FlowFieldGrid)
      .vm.$emit('update:modelValue', withRaw(wrapper.vm.form, [['htqsrq', null]]))
    await flushPromises()
    expect(wrapper.vm.form).toMatchObject({ htqdrq: '', htqsrq: '' })
    expect(wrapper.vm.fieldErrors).toEqual({
      xmqc: '请输入项目全称！',
      htyf: '请输入合同乙方！',
      jgyszlpd: '请选择交工验收质量评定！'
    })

    // 2. 子组件直传含 null 的全量补丁给 handleFormUpdate（验证组合式独立兜底）
    wrapper.vm.form.htqsrq = '2026-12-10'
    priceSec.vm.$emit('update-form', withRaw(wrapper.vm.form, [['htqsrq', null]]))
    await flushPromises()
    expect(wrapper.vm.form.htqsrq).toBe('')

    // 3. 清空交工/竣工质量下拉（undefined）：归一为空串与 Name，保留 xmqc/htyf 错误
    const qualityGrid = wrapper
      .findComponent(LaborSubcontractManagementSection)
      .findAllComponents(FlowFieldGrid)[0]
    qualityGrid?.vm.$emit(
      'update:modelValue',
      withRaw(wrapper.vm.form, [
        ['jgyszlpd', undefined],
        ['jgyspdzl', undefined]
      ])
    )
    await flushPromises()
    expect(wrapper.vm.form).toMatchObject({
      jgyszlpd: '',
      jgyszlpdName: '',
      jgyspdzl: '',
      jgyspdzlName: ''
    })
    expect(wrapper.vm.fieldErrors).toEqual({
      xmqc: '请输入项目全称！',
      htyf: '请输入合同乙方！'
    })

    // 4. 仅修改 xmqc（整表浅拷贝）：只清除 xmqc 错误，htyf 错误仍保留
    baseGrid?.vm.$emit('update:modelValue', { ...wrapper.vm.form, xmqc: '修订后项目全称' })
    await flushPromises()
    expect(wrapper.vm.form.xmqc).toBe('修订后项目全称')
    expect(wrapper.vm.fieldErrors).toEqual({ htyf: '请输入合同乙方！' })
  })
})

describe('LaborSubcontractView 提交/审批/打印与 Word 安全导出', () => {
  it('提交校验拦截缺项并在选人确认期间改坏必填项时二次拦截，完整提交与审批/打印闭环正常', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const submitSpy = vi.spyOn(contractApi, 'submitLaborSubcontractApi').mockResolvedValue('70002')
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValueOnce(true).mockResolvedValueOnce(false)

    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const wrapper = mountView()
    await flushPromises()

    // 1. 缺项提交被校验拦截并设置 fieldErrors
    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('请输入项目全称！')
    expect(wrapper.vm.fieldErrors.xmqc).toBe('请输入项目全称！')
    expect(submitSpy).not.toHaveBeenCalled()

    // 2. 填全后发起提交进入选人弹窗，但在确认前清空必填项 -> 二次同步校验拦截
    Object.assign(wrapper.vm.form, buildCompleteForm())
    await flushPromises()
    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(wrapper.vm.actionController.selDealManVisible.value).toBe(true)
    wrapper.vm.form.xmqc = ''
    wrapper
      .findComponent(FlowShell)
      .vm.$emit('confirmDealMan', { staffId: 88, staffName: '审校人' })
    await flushPromises()
    expect(submitSpy).not.toHaveBeenCalled()

    // 3. 补回后免选人直提成功并回跳 + 4. 打印经平台适配器触发
    wrapper.vm.form.xmqc = '昌九高速改扩建项目'
    await findButton(wrapper, '提交申请')!.trigger('click')
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledWith('提交成功！')
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    await findButton(wrapper, '打印')!.trigger('click')
    await flushPromises()
    expect(lodop.printWithFallback).toHaveBeenCalledTimes(1)
  })

  it('Word 合同导出经 POST downloadBlob（零 ?token=）+ platform/file saveBlob，防连点且失败降级提示', async () => {
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => ({ close: vi.fn() }))
    const mockBlob = new Blob(['word-xml-content'], { type: 'application/msword' })
    let resolveBlob!: (val: { blob: Blob; filename: string }) => void
    const pendingBlob = new Promise<{ blob: Blob; filename: string }>((r) => {
      resolveBlob = r
    })
    const downloadSpy = vi
      .spyOn(coreHttp, 'downloadBlob')
      .mockReturnValueOnce(pendingBlob)
      .mockRejectedValueOnce(new Error('network down'))

    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const wrapper = mountView()
    await flushPromises()
    Object.assign(wrapper.vm.form, buildCompleteForm({ xmqc: '赣州大桥项目' }))
    await flushPromises()

    const exportBtn = wrapper.find('.action-btn-export-word')
    await exportBtn.trigger('click')
    await exportBtn.trigger('click')
    await flushPromises()
    expect(wrapper.vm.wordExporting).toBe(true)
    expect(downloadSpy).toHaveBeenCalledTimes(1)
    const [urlArg, queryArg, fallbackFilename, reqConfig] = downloadSpy.mock.calls[0]
    expect([urlArg, queryArg, fallbackFilename, reqConfig?.method]).toEqual([
      '/contract/generate/laborSubcontract',
      undefined,
      '劳务分包合同.doc',
      'POST'
    ])
    expect(urlArg).not.toContain('token=')

    resolveBlob({ blob: mockBlob, filename: 'document.doc' })
    await flushPromises()
    expect(platformFile.saveBlob).toHaveBeenCalledWith(mockBlob, '赣州大桥项目_劳务分包合同.doc')
    expect(successSpy).toHaveBeenCalledWith('劳务分包合同 Word 导出成功')
    expect(wrapper.vm.wordExporting).toBe(false)

    await exportBtn.trigger('click')
    await flushPromises()
    expect(errorSpy).toHaveBeenCalledWith('劳务分包合同 Word 导出失败，请稍后重试')
    expect(wrapper.vm.wordExporting).toBe(false)
  })

  it('裸 ?wfInstId= 入口与非 0 终态强制锁定只读（含管理员），finishState=""/0/"0" 与待办审批不受影响', async () => {
    const infoSpy = vi.spyOn(contractApi, 'getLaborSubcontractInfoApi')
    const mockDetail = (id: string, finishState: number | string) =>
      infoSpy.mockResolvedValueOnce({
        wfBaseMsg: { wfInstId: id, wfId: '304' },
        laborSubcontractExtend: { wfInstId: id, applyMan: 10, finishState }
      })

    // 1. 裸 ?wfInstId=8201 对发起人和管理员均锁只读
    for (const user of [CREATOR_USER, ADMIN_USER]) {
      useAuthStore().userInfo = { ...user }
      mockDetail('8201', 0)
      resetRouteQuery({ wfInstId: '8201' })
      const wrapper = mountView()
      await flushPromises()
      expect(wrapper.vm.flowState).toMatchObject({ isH: true, isFormEdit: false })
      expect(wrapper.vm.flowActions).toMatchObject({
        showSave: false,
        showSubmit: false,
        showCancel: false,
        showPrint: true
      })
      wrapper.unmount()
    }

    // 2. finishState 非 0（1/'1'/2）强制锁只读，""/0/'0' 放行草稿编辑
    useAuthStore().userInfo = { ...CREATOR_USER }
    for (const finishState of [1, '1', 2, '', 0, '0'] as const) {
      const expectReadonly = finishState === 1 || finishState === '1' || finishState === 2
      mockDetail('8202', finishState)
      resetRouteQuery({ wfInstId: '8202', tacheCode: 'wfApply', isH: '0', userId: '10' })
      const wrapper = mountView()
      await flushPromises()
      expect(wrapper.vm.flowState).toMatchObject({
        isH: expectReadonly,
        isFormEdit: !expectReadonly
      })
      expect(wrapper.vm.flowActions.showSave).toBe(!expectReadonly)
      wrapper.unmount()
    }

    // 3. 待办审批态（finishState: 0）支持审批提交、撤回与撤销
    useAuthStore().userInfo = { ...APPROVER_USER }
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRM_BOX_DATA)
    mockDetail('8203', 0)
    resetRouteQuery({
      wfInstId: '8203',
      procInstId: '6203',
      tacheCode: 'wfApprove',
      taskId: '5203',
      isH: '0',
      userId: '20'
    })
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.vm.flowState.isOprate).toBe(true)
    expect(wrapper.vm.flowActions.showFinishProc).toBe(true)
    wrapper.vm.opinion = '同意劳务分包条款'
    await findButton(wrapper, '提交')!.trigger('click')
    await flushPromises()
    expect(instApi.finishTaskApi).toHaveBeenCalledWith({ taskId: '5203', note: '同意劳务分包条款' })
  })
})
