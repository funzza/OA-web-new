/**
 * T-0069 Slice B：检测业务列表 / 详情视图加固单元测试
 * 对照旧前端 src/views/detectionServiceManagement 与后端 LabccController /
 * LabCcSubjectReportController / StmLabCc*Mapper.xml，覆盖：查询参数真值与分页判空
 * （旧 index.vue:135-144,225）、筛选重置与清除归一（旧 util.js:633-638）、完结二次确认
 * （旧 index.vue:269-277）、科目 / 报告 projectId=wfInstId 契约（LI-114，detail.vue:333-350）、
 * 同路由 ?wfInstId= 切换全字段重置（铁律5）、附件弹窗重置与空串（null->""）不转 0。
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessageBox, type MessageBoxData } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { useAuthStore } from '@/stores/auth'
import { bidDetectionRoutes } from '@/modules/bid-detection/routes'
import DetectionListView from '@/modules/bid-detection/views/DetectionListView.vue'
import DetectionDetailView from '@/modules/bid-detection/views/DetectionDetailView.vue'
import DetectionAttachDialog from '@/modules/bid-detection/components/DetectionAttachDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  buildFinishSubjectConfirmMessage,
  isDetectionProjectFinished,
  isSubjectFinished,
  isSubjectReportPassed,
  normalizeDetectionFilterValue,
  pickIdValue,
  toPageTotal,
  toRecordList
} from '@/modules/bid-detection/composables/detectionPure'

/* ------------------------------------------------------------------ 共享工具 */

const captured: Array<{ url: string; method: string; params: unknown; body: unknown }> = []

type RouteHandler = (config: InternalAxiosRequestConfig) => unknown

/** PageHelper 形态分页响应 */
function page<T>(list: T[]) {
  return { list, total: list.length, pageNum: 1, pageNo: 1, pageSize: 10, pages: 1 }
}

function ok<T>(data: T) {
  return { code: 0, data }
}

/** 旧 index.vue:135-144 paramDate 的 8 键默认值：空筛选项一律以空串提交 */
const DEFAULT_LIST_BODY = {
  projectName: '',
  projectLeader: '',
  contractType: '',
  projectFinishState: '',
  dateContractBegin: '',
  dateContractEnd: '',
  pageNo: 1,
  pageSize: 10
}

/** 进行中检测项目（StmLabCc 行，LabccController.java:137 返回 PageInfo<StmLabCc>） */
const LAB_LIST_ROW = {
  wfInstId: 777,
  projectName: '某某检测项目',
  projectAddr: '某市某路 1 号',
  totalServiceFee: '500000',
  payType: '银行转账',
  projectLeader: '李某',
  dateContract: '2026-01-15 00:00:00',
  projectFinishState: 0,
  contractType: 0
}

/** 检测项目详情（LabCcDetailDto = StmLabCc + contractTypeName + attaches） */
const LAB_DETAIL = {
  ...LAB_LIST_ROW,
  projectContents: '项目备注',
  contractTypeName: '合同',
  attaches: [{ fileId: 31, fileName: '检测合同.pdf' }]
}

/** 检测科目行（StmLabCcSubject，reportState 由后端 LabccController.java:161-175 计算） */
const LAB_SUBJECT = {
  seqId: 555,
  projectId: 777,
  typeName: '见证取样检测',
  amount: 1000,
  note: '备注',
  finishState: 0,
  reportState: 1
}

/** 检测报告行（StmLabCcSubjectReport，报告明细 / 用印记录两接口共用） */
const LAB_REPORT = {
  wfInstId: 888,
  subjectId: 555,
  reportCode: 'BG2026001',
  typeName: '见证取样检测',
  outputTime: '2026-02-01 00:00:00',
  client: '某建设单位'
}

const DEFAULT_ROUTES: Record<string, RouteHandler> = {
  '/busi/lab/getList': () => ok(page([LAB_LIST_ROW])),
  '/busi/lab/finishProject': () => ok(null),
  '/busi/lab/getDetail': () => ok(LAB_DETAIL),
  '/busi/lab/getSubjectList': () => ok(page([LAB_SUBJECT])),
  '/busi/lab/subjectReport/getReportDetailList': () => ok(page([LAB_REPORT])),
  '/busi/lab/subjectReport/getAttach': () => ok([{ fileId: 41, fileName: '检测报告.pdf' }]),
  '/busi/lab/subjectReport/finishSubject': () => ok(null)
}

/** 以 axios adapter 拦截请求：按 URL 子串路由返回 { code: 0, data }，并记录请求 */
function installAdapter(routes: Record<string, RouteHandler> = {}) {
  const merged = { ...DEFAULT_ROUTES, ...routes }
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? ''
    let body: unknown = config.data
    if (typeof config.data === 'string') body = JSON.parse(config.data)
    captured.push({
      url,
      method: String(config.method ?? '').toUpperCase(),
      params: config.params,
      body
    })
    const key = Object.keys(merged).find((item) => url.includes(item))
    const payload = await (key ? merged[key](config) : { code: 0, data: {} })
    return {
      data: payload,
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    } as AxiosResponse
  }
}

/** 内存路由：承载本模块路由，供 useRoute/useRouter 与跳转断言 */
function createTestRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null }, children: bidDetectionRoutes },
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

function mountOptions(router?: Router) {
  return { global: { plugins: router ? [ElementPlus, router] : [ElementPlus] } }
}

function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/**
 * 读取检测详情表单第 index 个只读输入框的值（el-input 的值在 DOM property，不进
 * wrapper.text()；instanceof 收窄类型，零强转）。顺序：0 项目名称 / 1 项目地址 /
 * 2 合同签订时间 / 3 合同金额 / 4 支付方式 / 5 合同类别 / 6 项目负责人（备注为 textarea）
 */
function detailFieldValue(wrapper: ReturnType<typeof mount>, index: number): string {
  const node = wrapper.findAll<HTMLInputElement>('.field-group input')[index]
  return node.element instanceof HTMLInputElement ? node.element.value : ''
}

/**
 * 二次确认兑现值：element-plus 的 MessageBoxData = MessageBoxInputData & Action
 * （对象与字符串字面量的交集联合，TS 层面不存在可直接满足的值）；本分片禁用兜底强转，
 * 收敛为一次明确的字面量断言，运行期该值不被检测域视图消费
 */
const CONFIRM_RESULT = 'confirm' as MessageBoxData

beforeEach(() => {
  vi.clearAllMocks()
  captured.length = 0
  setActivePinia(createPinia())
  useAuthStore().authMenuList = [
    { menuId: 1, menuName: '检测业务管理', menuUrl: '/detectionServiceManagement/index', state: 1 }
  ]
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRM_RESULT)
  installAdapter()
})

afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
  vi.restoreAllMocks()
})

/* ================================================================== 一、检测列表 */

describe('T-0069：检测业务列表查询参数真值与分页判空', () => {
  it('挂载即 POST /busi/lab/getList，全量 8 键空串提交并渲染列表列', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, mountOptions(router))
    await flushPromises()

    const listCall = captured.find((item) => item.url === '/busi/lab/getList')
    expect(listCall?.method).toBe('POST')
    // 查询参数真值：键与旧 index.vue:135-144 paramDate 逐字一致，空筛选项以空串提交
    expect(listCall?.body).toEqual(DEFAULT_LIST_BODY)
    expect(wrapper.text()).toContain('某某检测项目')
    expect(wrapper.text()).toContain('2026-01-15')
    wrapper.unmount()
  })

  it('分页判空：Jackson null->"" 的 list/total 不产生脏行与脏总数', async () => {
    installAdapter({ '/busi/lab/getList': () => ok({ list: '', total: '' }) })
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, mountOptions(router))
    await flushPromises()

    expect(wrapper.findComponent(OaTable).props('list')).toEqual([])
    expect(wrapper.findComponent(OaTable).props('total')).toBe(0)
    expect(wrapper.findAll('.el-table__row')).toHaveLength(0)
    wrapper.unmount()
  })
})

describe('T-0069：检测业务列表筛选条件重置（切条件 / 清空不留脏状态）', () => {
  it('填写后重置回默认；下拉 / 日期清除下发 null 归一空串，载荷键恒在', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, mountOptions(router))
    await flushPromises()

    // 填写项目名称后查询：携带真值且回第 1 页（旧 :251-255 onSearch）
    await wrapper.find('.query-input').find<HTMLInputElement>('input').setValue('某某')
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '查询')?.trigger('click')
    await flushPromises()
    expect(captured.find((item) => item.url === '/busi/lab/getList')?.body).toMatchObject({
      projectName: '某某',
      pageNo: 1
    })

    // 重置：8 键全部回到默认值，严禁残留上一条筛选（旧 :256-260 onReset）
    captured.length = 0
    await findButtonByText(wrapper, '重置')?.trigger('click')
    await flushPromises()
    expect(captured.find((item) => item.url === '/busi/lab/getList')?.body).toEqual(
      DEFAULT_LIST_BODY
    )

    // Element Plus 清除 el-select / el-date-picker 时下发 null，归一为空串提交
    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    const pickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    await selects[0].vm.$emit('update:modelValue', null)
    await selects[1].vm.$emit('update:modelValue', null)
    await pickers[0].vm.$emit('update:modelValue', null)
    await pickers[1].vm.$emit('update:modelValue', null)
    await flushPromises()

    captured.length = 0
    await findButtonByText(wrapper, '查询')?.trigger('click')
    await flushPromises()
    // 清除后不得留 null 脏状态：4 个筛选项仍以空串随载荷提交（对照旧 obj2String）
    expect(captured.find((item) => item.url === '/busi/lab/getList')?.body).toEqual(
      DEFAULT_LIST_BODY
    )
    wrapper.unmount()
  })
})

/* ================================================================== 二、完结确认 */

describe('T-0069：检测项目完结二次确认与状态刷新', () => {
  it('取消确认不下发；确认后以 wfInstId 完结并刷新列表，已结束项目禁用', async () => {
    installAdapter({
      '/busi/lab/getList': () =>
        ok(page([LAB_LIST_ROW, { ...LAB_LIST_ROW, wfInstId: 999, projectFinishState: 1 }]))
    })
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, mountOptions(router))
    await flushPromises()

    // 取消确认：严禁下发完结请求（旧 index.vue:272 msg.confirm 取消即中止）
    vi.mocked(ElMessageBox.confirm).mockRejectedValueOnce('cancel')
    captured.length = 0
    await findButtonByText(wrapper, '结束项目')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/busi/lab/finishProject')).toBe(false)

    // 已结束（projectFinishState=1）禁用；进行中可用
    const finishButtons = wrapper.findAll('button').filter((b) => b.text().trim() === '结束项目')
    expect(finishButtons[0].attributes('disabled')).toBeUndefined()
    expect(finishButtons[1].attributes('disabled')).toBeDefined()
    // 确认后以行 wfInstId 作 projectId 完结（旧 :273 同款传参），并刷新列表
    captured.length = 0
    await finishButtons[0].trigger('click')
    await flushPromises()
    const finishCall = captured.find((item) => item.url === '/busi/lab/finishProject')
    expect(finishCall?.method).toBe('GET')
    expect(finishCall?.params).toEqual({ projectId: 777 })
    expect(captured.some((item) => item.url === '/busi/lab/getList')).toBe(true)
    wrapper.unmount()
  })
})

/* ================================================================== 三、检测详情 */

describe('T-0069：检测详情科目 / 报告按 projectId=wfInstId 加载（LI-114）', () => {
  it('三个接口并发加载，科目与报告明细均传 projectId=wfInstId 且不带分页参数', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=777')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()

    const detailCall = captured.find((item) => item.url === '/busi/lab/getDetail')
    expect(detailCall?.method).toBe('GET')
    expect(detailCall?.params).toEqual({ wfInstId: '777' })
    // 旧 detail.vue:346-350 / :333-336 实传 wfInstId，且不带分页参数（后端默认 1/10）
    expect(captured.find((item) => item.url === '/busi/lab/getSubjectList')?.body).toEqual({
      projectId: '777'
    })
    expect(
      captured.find((item) => item.url === '/busi/lab/subjectReport/getReportDetailList')?.body
    ).toEqual({ projectId: '777' })
    wrapper.unmount()
  })
})

describe('T-0069：检测详情路由 ?wfInstId= 同路由切换全字段重置（铁律5）', () => {
  it('切换项目：先全量重置再重载，严禁残留上一条项目的表单 / 科目 / 报告 / 附件', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=777')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()
    expect(detailFieldValue(wrapper, 0)).toBe('某某检测项目')
    expect(wrapper.text()).toContain('见证取样检测')

    // 打开第一条项目报告的附件弹窗
    await findButtonByText(wrapper, '查看附件')?.trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(DetectionAttachDialog).props('attaches')).toHaveLength(1)

    // 第二个项目的请求挂起，先断言重置后的中间态
    let releaseSecondLoad: (() => void) | undefined
    const secondLoadGate = new Promise<void>((resolve) => {
      releaseSecondLoad = resolve
    })
    /** 请求已发出但暂不兑现：用于断言重置中间态 */
    const gated = (handler: () => unknown) => async () => {
      await secondLoadGate
      return handler()
    }
    installAdapter({
      '/busi/lab/getDetail': gated(() =>
        ok({ ...LAB_DETAIL, wfInstId: 888, projectName: '第二个检测项目', attaches: [] })
      ),
      '/busi/lab/getSubjectList': gated(() =>
        ok(page([{ ...LAB_SUBJECT, seqId: 666, projectId: 888, typeName: '室内环境检测' }]))
      ),
      '/busi/lab/subjectReport/getReportDetailList': gated(() =>
        ok(page([{ ...LAB_REPORT, wfInstId: 999, subjectId: 666, reportCode: 'BG2026002' }]))
      )
    })
    await router.push('/detectionServiceManagement/detail?wfInstId=888')
    // nextTick 冲完 watch 回调（同步重置），flushPromises 让 axios 链把新请求送到 adapter
    await nextTick()
    await flushPromises()

    // 全字段重置：表单 / 科目 / 报告 / 附件全部清空，无 777 残留
    expect(detailFieldValue(wrapper, 0)).toBe('')
    expect(detailFieldValue(wrapper, 3)).toBe('')
    expect(wrapper.text()).not.toContain('见证取样检测')
    expect(wrapper.text()).not.toContain('检测合同.pdf')
    expect(wrapper.findAll('.detection-subject-panel .el-table__row')).toHaveLength(0)
    expect(wrapper.findAll('.detection-report-panel .el-table__row')).toHaveLength(0)
    expect(wrapper.findComponent(DetectionAttachDialog).props('attaches')).toEqual([])
    // 新项目请求按新 wfInstId 重新下发
    expect(captured.filter((item) => item.url === '/busi/lab/getSubjectList').at(-1)?.body).toEqual(
      { projectId: '888' }
    )

    releaseSecondLoad?.()
    await flushPromises()
    expect(detailFieldValue(wrapper, 0)).toBe('第二个检测项目')
    expect(wrapper.text()).toContain('室内环境检测')
    wrapper.unmount()
  })
})

describe('T-0069：检测详情附件弹窗重置与空串防御', () => {
  it('附件弹窗关闭即清空列表：重开不残留上一条报告的附件', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=777')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()

    await findButtonByText(wrapper, '查看附件')?.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent(DetectionAttachDialog)
    expect(dialog.props('attaches')).toHaveLength(1)

    // 关闭弹窗（v-model 置 false）后附件列表必须清空
    await dialog.vm.$emit('update:modelValue', false)
    await flushPromises()
    expect(dialog.props('modelValue')).toBe(false)
    expect(dialog.props('attaches')).toEqual([])
    wrapper.unmount()
  })

  it('空串防御：详情 / 科目空串（Jackson null->""）回填空串，金额与状态严禁转 0', async () => {
    // 后端 Jackson2Object 全局把 null 序列化为空串，展示层严禁转 0
    const emptyDetail = {
      ...LAB_DETAIL,
      wfInstId: 555,
      projectName: '',
      projectAddr: '',
      totalServiceFee: '',
      payType: '',
      projectLeader: '',
      projectContents: '',
      dateContract: '',
      contractTypeName: '',
      attaches: []
    }
    const emptySubject = {
      ...LAB_SUBJECT,
      seqId: 556,
      projectId: 555,
      amount: '',
      note: '',
      finishState: '',
      reportState: ''
    }
    installAdapter({
      '/busi/lab/getDetail': () => ok(emptyDetail),
      '/busi/lab/getSubjectList': () => ok(page([emptySubject]))
    })
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=555')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()

    // 合同金额（输入框序号 3）与项目名称（序号 0）回填空串而非 '0' / 'NaN'
    expect(detailFieldValue(wrapper, 3)).toBe('')
    expect(detailFieldValue(wrapper, 0)).toBe('')
    // 科目金额列 / 状态列空串（subjectFinishStateText('') === ''）
    const subjectRow = wrapper.find('.detection-subject-panel .el-table__row')
    expect(subjectRow.findAll('td')[1].text()).toBe('')
    expect(subjectRow.findAll('td')[3].text()).toBe('')
    // reportState 空串 → 无「查看报告」按钮；finishState 空串 → 「结束」可用
    expect(findButtonByText(wrapper, '查看报告')).toBeUndefined()
    expect(wrapper.text()).toContain('报告未提交或未通过审核')
    expect(findButtonByText(wrapper, '结束')?.attributes('disabled')).toBeUndefined()
    // 结束科目确认文案走普通分支（空串严禁落入 Number('') === 0 的加强分支）
    await findButtonByText(wrapper, '结束')?.trigger('click')
    await flushPromises()
    const confirmMessage = vi.mocked(ElMessageBox.confirm).mock.calls.at(-1)?.[0]
    expect(confirmMessage).toBe(buildFinishSubjectConfirmMessage(''))
    expect(confirmMessage).not.toContain('该类别下没有已通过审核的检测报告')
    wrapper.unmount()
  })

  it('空串防御：列表项目状态 / 金额 / 合同类别同样不转 0', async () => {
    const emptyRow = {
      ...LAB_LIST_ROW,
      wfInstId: 555,
      projectName: '',
      totalServiceFee: '',
      projectLeader: '',
      dateContract: '',
      projectFinishState: '',
      contractType: ''
    }
    installAdapter({ '/busi/lab/getList': () => ok(page([emptyRow])) })
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, mountOptions(router))
    await flushPromises()

    const row = wrapper.find('.el-table__row')
    // 项目金额（第 4 列）/ 项目状态（第 6 列）空串，合同类别（第 2 列）展示 '/'
    expect(row.findAll('td')[3].text()).toBe('')
    expect(row.findAll('td')[5].text()).toBe('')
    expect(row.findAll('td')[1].text()).toBe('/')
    // projectFinishState 空串 → 结束项目按钮可用
    expect(findButtonByText(wrapper, '结束项目')?.attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })
})

/* ================================================================== 四、纯函数 */

describe('detectionPure：空串防御与判空纯函数', () => {
  it('状态旗标 / 主键判空、筛选归一与分页判空', () => {
    // 空串 / 空值不落入 Number("") === 0/1 分支（旧前端均为严格判等）
    expect(isDetectionProjectFinished('')).toBe(false)
    expect(isSubjectFinished('')).toBe(false)
    expect(isSubjectReportPassed(null)).toBe(false)
    expect(isSubjectReportPassed(1)).toBe(true)
    // 主键判空：空值返回 null，数字与字符串原样保留
    expect(pickIdValue('')).toBeNull()
    expect(pickIdValue(null)).toBeNull()
    expect(pickIdValue(0)).toBe(0)
    expect(pickIdValue('777')).toBe('777')
    // 筛选归一与分页判空
    expect(normalizeDetectionFilterValue(null)).toBe('')
    expect(normalizeDetectionFilterValue('0')).toBe('0')
    expect(toPageTotal('')).toBe(0)
    expect(toPageTotal(0)).toBe(0)
    expect(toRecordList('')).toEqual([])
    expect(toRecordList([{ wfInstId: 777 }])).toEqual([{ wfInstId: 777 }])
  })
})
