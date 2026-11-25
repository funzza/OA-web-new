/**
 * 流程费用组视图冒烟与交互单元测试（任务卡 T-0036 · g4 组）
 * vi.mock 掉 src/api/stat 对应模块（含经其转发的 /wf/cate/list、/wf/list、系统字典），
 * 覆盖（`文件:行` 相对旧仓 D:/hf-project/oa/frontend/src/views/stat/）：
 * - /stat/rollback、/stat/timeout：孪生页初始化链（分类→名称→列表，processRollback/
 *   Index.vue:395-409）、默认参数上送（:226-238）、导出 fromFlag 5/6 与权限码双重校验
 *   （:41,356-358,412-442）、归档按钮组不回第 1 页（:497-500）、查询回第 1 页（:507-511）、
 *   行点击跳转（:472-496）
 * - /stat/ConstructorLicenceCost：countCost/pageCost 并发同参双发（:346-375）、
 *   4 统计位（:110-123）、列格式化（:132-157）、导出（:385-392）、查询不回第 1 页
 *   （:377-379）、重置回第 1 页（:380-383）
 * - /stat/PerformanceOfContract：默认参数无 cause 键（:147-157）、cause 选后随请求提交
 *   （:35，g4·G-11）、费用明细/附件弹窗（:82-87,297-326）、附件预览/下载
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElSelect, ElTable } from 'element-plus'
import StatProcessRollbackView from '@/modules/stat/views/StatProcessRollbackView.vue'
import StatProcessTimeoutView from '@/modules/stat/views/StatProcessTimeoutView.vue'
import StatConstructorLicenceCostView from '@/modules/stat/views/StatConstructorLicenceCostView.vue'
import StatPerformanceOfContractView from '@/modules/stat/views/StatPerformanceOfContractView.vue'
import OaTable from '@/components/table/OaTable.vue'
import { configurePermissionAccessor } from '@/core/permission'
import { fetchProcCostDateModDict } from '@/modules/stat/composables/processRollbackReportShared'
import {
  createProcStatDefaultParam,
  buildProcStatExportParams
} from '@/modules/stat/composables/useProcessRollbackStat'
import {
  constructorLicenceCostCountApi,
  constructorLicenceCostPageApi,
  exportConstructorLicenceCostApi,
  exportProcStatApi,
  getSmDictValByKeyCodeApi,
  listFlowCateApi,
  listFlowInfoApi,
  pageProcBackApi,
  pageProcOvertimeApi,
  performanceOfContractAttachesApi,
  performanceOfContractDetailApi,
  performanceOfContractPageApi
} from '@/api/stat'
import { useAuthStore } from '@/stores/auth'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../helpers/platformStubs'

const routerPushMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/stat/rollback', query: {} }),
  useRouter: () => ({ push: routerPushMock })
}))

vi.mock('@/api/stat', () => ({
  pageProcBackApi: vi.fn(),
  pageProcOvertimeApi: vi.fn(),
  exportProcStatApi: vi.fn(),
  listFlowCateApi: vi.fn(),
  listFlowInfoApi: vi.fn(),
  constructorLicenceCostCountApi: vi.fn(),
  constructorLicenceCostPageApi: vi.fn(),
  exportConstructorLicenceCostApi: vi.fn(),
  performanceOfContractPageApi: vi.fn(),
  performanceOfContractDetailApi: vi.fn(),
  performanceOfContractAttachesApi: vi.fn(),
  getSmDictValByKeyCodeApi: vi.fn()
}))

/** 挂载公共参数 */
function mountOptions() {
  return { global: { plugins: [ElementPlus] } }
}

/** 按钮文本查找 */
function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((b) => b.text().includes(text))
}

/** 共享 dateMod 字典加载（经被 mock 的 @/api/stat） */
describe('组内共享件 fetchProcCostDateModDict', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('成功透传字典数组；失败兜底空数组（契约 #62）', async () => {
    vi.mocked(getSmDictValByKeyCodeApi).mockResolvedValue([
      { keyValue: '30', valueName: '近三十天' }
    ])
    expect(await fetchProcCostDateModDict()).toEqual([{ keyValue: '30', valueName: '近三十天' }])

    vi.mocked(getSmDictValByKeyCodeApi).mockRejectedValue(new Error('boom'))
    expect(await fetchProcCostDateModDict()).toEqual([])
  })
})

describe('StatProcessRollbackView /stat/rollback', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    vi.clearAllMocks()
    routerPushMock.mockClear()
    setActivePinia(createPinia())
    configurePermissionAccessor({
      getPermissions: () => ['process:inst:exportProc'],
      getMenuList: () => []
    })
    vi.mocked(listFlowCateApi).mockResolvedValue([{ wfCateId: 1, cateName: '综合办公' }])
    vi.mocked(listFlowInfoApi).mockResolvedValue([{ wfId: 11, wfName: '请假流程' }])
    vi.mocked(pageProcBackApi).mockResolvedValue({
      list: [
        {
          wfCateName: '综合办公',
          wfName: '请假流程',
          wfTitle: '张三请假申请',
          isH: 0,
          createMan: '张三',
          createTime: '2026-11-11 10:00:00',
          actName: '部门审批',
          userName: '李四',
          processStateName: '在办',
          baseUrl: '/flow/holiday',
          wfInstId: 101,
          procInstId: 202,
          tacheCode: 'audit',
          taskId: 303,
          userId: 404
        }
      ],
      total: 1,
      pageSize: 10,
      pages: 1
    })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('初始化链：分类 → 流程名称 → 列表，默认参数逐键上送（旧:226-238,395-409）', async () => {
    wrapper = mount(StatProcessRollbackView, mountOptions())
    await flushPromises()

    expect(vi.mocked(listFlowCateApi).mock.calls[0]).toEqual([])
    expect(listFlowInfoApi).toHaveBeenCalledWith({ state: 1 })
    expect(pageProcBackApi).toHaveBeenCalledTimes(1)
    expect(pageProcBackApi).toHaveBeenCalledWith(createProcStatDefaultParam())
    expect(pageProcOvertimeApi).not.toHaveBeenCalled()

    // 表格列与行渲染
    const text = wrapper.text()
    expect(text).toContain('流程类型')
    expect(text).toContain('张三请假申请')
    expect(text).toContain('未归档')
    expect(text).toContain('李四')
  })

  it('行点击流程标题：router.push 拼六键 query（旧:472-496）', async () => {
    wrapper = mount(StatProcessRollbackView, mountOptions())
    await flushPromises()

    const link = wrapper.find('.proc-title-link')
    expect(link.text()).toBe('张三请假申请')
    await link.trigger('click')
    // 旧 :483-484 `(row.isH || '')`：isH=0 拼出空串（`isH=`），非 '0'
    expect(routerPushMock).toHaveBeenCalledWith(
      '/flow/holiday?wfInstId=101&procInstId=202&tacheCode=audit&taskId=303&isH=&userId=404'
    )
  })

  it('导出：有权限可见，fromFlag=5 且键集不含 importance/pageNo/pageSize（旧:412-442）', async () => {
    vi.mocked(exportProcStatApi).mockResolvedValue({ filename: '流程回退统计.xlsx' })
    wrapper = mount(StatProcessRollbackView, mountOptions())
    await flushPromises()

    const exportButton = findButton(wrapper, '导出')
    expect(exportButton).toBeDefined()
    await exportButton!.trigger('click')
    await flushPromises()

    expect(exportProcStatApi).toHaveBeenCalledWith(
      '5',
      buildProcStatExportParams(createProcStatDefaultParam())
    )
  })

  it('无权限：导出按钮不渲染（旧:41 isDownLoad 显隐）', async () => {
    configurePermissionAccessor({
      getPermissions: () => [],
      getMenuList: () => []
    })
    wrapper = mount(StatProcessRollbackView, mountOptions())
    await flushPromises()

    expect(findButton(wrapper, '导出')).toBeUndefined()
    expect(exportProcStatApi).not.toHaveBeenCalled()
  })

  it('归档按钮组只改 isH 即重查不回第 1 页；查询回第 1 页（旧:497-511）', async () => {
    wrapper = mount(StatProcessRollbackView, mountOptions())
    await flushPromises()

    // 先翻到第 3 页
    wrapper.findComponent(OaTable).vm.$emit('pagination-change', { pageNo: 3, pageSize: 10 })
    await flushPromises()
    expect(pageProcBackApi).toHaveBeenLastCalledWith({
      ...createProcStatDefaultParam(),
      pageNo: 3
    })

    // 点「未归档」：isH=0 且保持第 3 页
    const unarchived = findButton(wrapper, '未归档')
    await unarchived!.trigger('click')
    await flushPromises()
    expect(pageProcBackApi).toHaveBeenLastCalledWith({
      ...createProcStatDefaultParam(),
      pageNo: 3,
      isH: 0
    })

    // 点「查询」：回第 1 页（isH 保持 0，与旧 reloadData/onSearch 互不重置一致）
    const search = findButton(wrapper, '查询')
    await search!.trigger('click')
    await flushPromises()
    expect(pageProcBackApi).toHaveBeenLastCalledWith({
      ...createProcStatDefaultParam(),
      pageNo: 1,
      isH: 0
    })

    // 点「重置」：全参数回默认（含 isH=null、pageNo=1）
    const reset = findButton(wrapper, '重置')
    await reset!.trigger('click')
    await flushPromises()
    expect(pageProcBackApi).toHaveBeenLastCalledWith(createProcStatDefaultParam())
  })

  it('流程类型切换：清 wfId 并按三键联动重查流程名称（旧:513-523）', async () => {
    wrapper = mount(StatProcessRollbackView, mountOptions())
    await flushPromises()

    // 筛选区 el-select 顺序：0 流程类型、1 流程名称、2 创建日期
    const cateSelect = wrapper.findAllComponents(ElSelect)[0]
    cateSelect.vm.$emit('update:modelValue', 1)
    cateSelect.vm.$emit('change', 1)
    await flushPromises()

    expect(listFlowInfoApi).toHaveBeenLastCalledWith({ state: 1, deleteMark: 0, wfCateId: 1 })
  })
})

describe('StatProcessTimeoutView /stat/timeout', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    configurePermissionAccessor({
      getPermissions: () => ['process:inst:exportProc'],
      getMenuList: () => []
    })
    vi.mocked(listFlowCateApi).mockResolvedValue([])
    vi.mocked(listFlowInfoApi).mockResolvedValue([])
    vi.mocked(pageProcOvertimeApi).mockResolvedValue({
      list: [{ wfTitle: '超时流程', isH: 1, backFlag: 1 }],
      total: 1,
      pageSize: 10,
      pages: 1
    })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('孪生差异：走 pageProcOvertime 端点，导出 fromFlag=6（旧②:392,419）', async () => {
    vi.mocked(exportProcStatApi).mockResolvedValue({ filename: '流程超时统计.xlsx' })
    wrapper = mount(StatProcessTimeoutView, mountOptions())
    await flushPromises()

    expect(pageProcOvertimeApi).toHaveBeenCalledWith(createProcStatDefaultParam())
    expect(pageProcBackApi).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('已归档')

    await findButton(wrapper, '导出')!.trigger('click')
    await flushPromises()
    expect(exportProcStatApi).toHaveBeenCalledWith(
      '6',
      buildProcStatExportParams(createProcStatDefaultParam())
    )
  })
})

describe('StatConstructorLicenceCostView /stat/ConstructorLicenceCost', () => {
  let wrapper: VueWrapper

  const costParam = {
    pageNo: 1,
    pageSize: 10,
    entId: '1',
    cateName: '',
    ownerName: '',
    orgName: '',
    payMode: '',
    isCompany: '',
    addItems: '',
    payOut: '',
    dateMod: '',
    startTime: '',
    endTime: '',
    someYear: '',
    wfCode: 'constructorLicenceCost'
  }

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
    vi.mocked(getSmDictValByKeyCodeApi).mockResolvedValue([
      { keyValue: '90', valueName: '近九十天' }
    ])
    vi.mocked(constructorLicenceCostCountApi).mockResolvedValue({
      numPeople: 12,
      numLicence: 30,
      numCate: 5,
      numCost: '8800.50'
    })
    vi.mocked(constructorLicenceCostPageApi).mockResolvedValue({
      list: [
        {
          upCateName: '建造师',
          cateName: '一级建造师（建筑）',
          ownerName: '张三',
          idCard: '110101199001010011',
          constructorOrg: '工程一部',
          catePrice: 30000,
          payMode: 1,
          isCompany: 0,
          companyStandard: 0.8,
          addItems: 1,
          addItemsStandard: 0.25,
          amount: 24000,
          realAmount: 20000,
          payRemark: '按年计费',
          dateStart: '2026-01-05 10:00:00',
          dateEnd: '2026-12-31',
          applyManName: '王五',
          finishTime: '2026-01-06 09:30:00'
        }
      ],
      total: 1,
      pageSize: 10,
      pages: 1
    })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('挂载即双发 countCost/pageCost（同参）、加载 dateMod 字典（旧:303-312,346-375）', async () => {
    wrapper = mount(StatConstructorLicenceCostView, mountOptions())
    await flushPromises()

    expect(getSmDictValByKeyCodeApi).toHaveBeenCalledWith('dateMod')
    expect(constructorLicenceCostCountApi).toHaveBeenCalledWith(costParam)
    expect(constructorLicenceCostPageApi).toHaveBeenCalledWith(costParam)

    // 4 个统计位（旧:110-123）
    const text = wrapper.text()
    expect(text).toContain('人数')
    expect(text).toContain('12')
    expect(text).toContain('证照数量')
    expect(text).toContain('累计审批费用')
    expect(text).toContain('8800.50')
  })

  it('列格式化：计费周期/是否类/百分比/计费起止日期（旧:132-157,369-370）', async () => {
    wrapper = mount(StatConstructorLicenceCostView, mountOptions())
    await flushPromises()

    const text = wrapper.findComponent(ElTable).text()
    expect(text).toContain('年')
    expect(text).toContain('是')
    expect(text).toContain('80.0%')
    expect(text).toContain('25.0%')
    expect(text).toContain('2026-01-05')
    expect(text).toContain('2026-12-31')
  })

  it('导出费用明细：同参数、无权限码恒可点（旧:385-392，g4·G-07）', async () => {
    vi.mocked(exportConstructorLicenceCostApi).mockResolvedValue({
      filename: '建造师证照费用统计.xlsx'
    })
    wrapper = mount(StatConstructorLicenceCostView, mountOptions())
    await flushPromises()

    const exportButton = findButton(wrapper, '导出费用明细')
    expect(exportButton).toBeDefined()
    await exportButton!.trigger('click')
    await flushPromises()
    expect(exportConstructorLicenceCostApi).toHaveBeenCalledWith(costParam)
  })

  it('查询不回第 1 页、重置回第 1 页（旧:320-344,377-383）', async () => {
    wrapper = mount(StatConstructorLicenceCostView, mountOptions())
    await flushPromises()

    wrapper.findComponent(OaTable).vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(constructorLicenceCostPageApi).toHaveBeenLastCalledWith({ ...costParam, pageNo: 2 })

    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    expect(constructorLicenceCostPageApi).toHaveBeenLastCalledWith({ ...costParam, pageNo: 2 })

    await findButton(wrapper, '重置')!.trigger('click')
    await flushPromises()
    expect(constructorLicenceCostPageApi).toHaveBeenLastCalledWith(costParam)
  })

  it('身份证号列接入 OaSensitiveText 默认脱敏，点击显隐切换明文', async () => {
    wrapper = mount(StatConstructorLicenceCostView, mountOptions())
    await flushPromises()

    const tableText = wrapper.findComponent(ElTable).text()
    expect(tableText).toContain('110101********0011')
    expect(tableText).not.toContain('110101199001010011')

    const toggleBtn = wrapper.find('.oa-sensitive-toggle')
    expect(toggleBtn.exists()).toBe(true)
    await toggleBtn.trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(ElTable).text()).toContain('110101199001010011')
  })
})

describe('StatPerformanceOfContractView /stat/PerformanceOfContract', () => {
  let wrapper: VueWrapper
  let platformSpies: PlatformTestSpies

  const performanceParam = {
    pageNo: 1,
    pageSize: 10,
    applyManName: '',
    orgName: '',
    projectName: '',
    dateMod: '',
    startTime: '',
    endTime: '',
    someYear: ''
  }

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 1,
      userName: '测试员',
      loginCode: 'tester',
      staffId: 77,
      entId: 88
    }
    platformSpies = setupPlatformTestSpies()
    configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
    vi.mocked(getSmDictValByKeyCodeApi).mockResolvedValue([])
    vi.mocked(performanceOfContractPageApi).mockResolvedValue({
      list: [
        {
          applyManName: '李四',
          orgName: '经营部',
          createTime: '2026-11-01 09:00:00',
          projectName: '某产业园履约项目',
          causeName: '配合项目部履约检查',
          users: '王五,赵六',
          totalCost: 12600,
          wfInstId: 55
        }
      ],
      total: 1,
      pageSize: 10,
      pages: 1
    })
    vi.mocked(performanceOfContractDetailApi).mockResolvedValue([
      { name: '王五', standard: 3000, subtotal: 8000, remark: '住宿超标' }
    ])
    vi.mocked(performanceOfContractAttachesApi).mockResolvedValue([
      { fileId: 901, fileName: '履约附件.pdf' }
    ])
  })

  afterEach(() => {
    wrapper?.unmount()
    resetPlatformAdaptersForTest()
    vi.restoreAllMocks()
  })

  it('挂载即查列表，默认参数无 cause 键（旧:147-157,275-284）', async () => {
    wrapper = mount(StatPerformanceOfContractView, mountOptions())
    await flushPromises()

    expect(performanceOfContractPageApi).toHaveBeenCalledTimes(1)
    expect(performanceOfContractPageApi).toHaveBeenCalledWith(performanceParam)
    expect('cause' in (vi.mocked(performanceOfContractPageApi).mock.calls[0][0] as object)).toBe(
      false
    )
    expect(wrapper.text()).toContain('某产业园履约项目')
    expect(wrapper.text()).toContain('查看费用明细')
  })

  it('选过事由后 cause 随请求提交；重置后键消失（g4·G-11）', async () => {
    wrapper = mount(StatPerformanceOfContractView, mountOptions())
    await flushPromises()

    // 筛选区 el-select 顺序：0 事由、1 时间段（统计年份仅按年份模式显示）
    const causeSelect = wrapper.findAllComponents(ElSelect)[0]
    causeSelect.vm.$emit('update:modelValue', '1')
    await flushPromises()

    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    expect(performanceOfContractPageApi).toHaveBeenLastCalledWith({
      ...performanceParam,
      cause: '1'
    })

    await findButton(wrapper, '重置')!.trigger('click')
    await flushPromises()
    expect(performanceOfContractPageApi).toHaveBeenLastCalledWith(performanceParam)
  })

  it('查看费用明细：POST {wfInstId} 且成功后开弹窗展示 11 列（旧:82-84,297-317）', async () => {
    wrapper = mount(StatPerformanceOfContractView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '查看费用明细')!.trigger('click')
    await flushPromises()

    expect(performanceOfContractDetailApi).toHaveBeenCalledWith({ wfInstId: 55 })
    const bodyText = document.body.textContent ?? ''
    expect(bodyText).toContain('查看费用明细')
    expect(bodyText).toContain('出场人姓名')
    expect(bodyText).toContain('住宿超标')
  })

  it('查看附件：GET {wfInstId} 后弹窗预览/下载（旧:85-87,319-335）', async () => {
    wrapper = mount(StatPerformanceOfContractView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '查看附件')!.trigger('click')
    await flushPromises()

    expect(performanceOfContractAttachesApi).toHaveBeenCalledWith({ wfInstId: 55 })
    const bodyText = document.body.textContent ?? ''
    expect(bodyText).toContain('附件区域：')
    expect(bodyText).toContain('履约附件.pdf')

    // 预览：经平台适配器 openProtectedFilePreview（严禁传入 token 属性）
    const previewButton = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('预览')
    )
    previewButton!.click()
    await flushPromises()
    expect(platformSpies.file.openProtectedFilePreview).toHaveBeenCalledWith({
      fileId: 901,
      mode: 'preview',
      staffId: 77,
      entId: 88
    })
    const previewCallArg = platformSpies.file.openProtectedFilePreview.mock.calls[0]?.[0]
    expect(previewCallArg && 'token' in previewCallArg).toBe(false)

    // 下载：经平台适配器并携带 failOnMetadataError: true
    const downloadButton = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('下载')
    )
    downloadButton!.click()
    await flushPromises()
    expect(platformSpies.file.openProtectedFilePreview).toHaveBeenLastCalledWith({
      fileId: 901,
      mode: 'download',
      failOnMetadataError: true
    })

    // 元数据查询异常时静默收敛，不抛未捕获异常
    platformSpies.file.openProtectedFilePreview.mockRejectedValueOnce(new Error('meta error'))
    downloadButton!.click()
    await flushPromises()
    expect(platformSpies.file.openProtectedFilePreview).toHaveBeenCalledTimes(3)
  })
})
