/**
 * T-0037 result-progress 组 —— 视图单元测试
 * 覆盖：EmployeeAssessmentResultView（默认参数/姓名定位/排序映射/月季详情分流/
 * LI-046 回填）、ResultManagementView 转发、ResultSummaryView（自动选部门/
 * 等级制切换/本地排序/导出 Blob）、ProgressManagementView（默认参数/状态筛选/
 * 重置/跳转契约/催办禁用）、ProgressDetailView（param 解析/停用过滤/契约参数/
 * 缺参保护），以及 MonthlyEvaluation/QuarterlyEvaluation 重定向核对。
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia, type Pinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import * as perfApi from '@/api/performance-v1'
import type { EvaluationFormDataMap, PerformanceFormJson } from '@/api/performance-v1'
import { performanceV1Routes } from '@/modules/performance-v1/routes'
import EmployeeAssessmentResultView from '@/modules/performance-v1/views/EmployeeAssessmentResultView.vue'
import ResultManagementView from '@/modules/performance-v1/views/ResultManagementView.vue'
import ResultSummaryView from '@/modules/performance-v1/views/ResultSummaryView.vue'
import ProgressManagementView from '@/modules/performance-v1/views/ProgressManagementView.vue'
import ProgressDetailView from '@/modules/performance-v1/views/ProgressDetailView.vue'
import AssessmentDetailDialog from '@/modules/performance-v1/components/AssessmentDetailDialog.vue'
import VFormJsonRenderer from '@/flow/dynamic-form/VFormJsonRenderer.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import {
  getCurrentMonthValue,
  getCurrentQuarter
} from '@/modules/performance-v1/composables/assessmentResultPure'
import mixedFixture from '../../../flow/dynamic-form/fixtures/mixed-v1-style.json'

/** 渲染器实例上测试关注的最小暴露面 */
interface RendererVmLike {
  formDataModel: EvaluationFormDataMap
  getWidgetRef(name: string): { disabled: boolean } | null
}

function page<T>(list: T[], total = list.length, pageSize = 20) {
  return { list, total, pageNo: 1, pageSize, pages: Math.ceil(total / pageSize) || 1 }
}

let router: Router
let pinia: Pinia

async function mountView(
  component: Parameters<typeof mount>[0],
  path?: string
): Promise<VueWrapper> {
  router = createRouter({ history: createMemoryHistory(), routes: performanceV1Routes })
  // 必须先完成一次导航再 isReady（未 push 时初始导航在 install 后才开始，isReady 永不就绪）
  await router.push(path ?? '/')
  await router.isReady()
  pinia = createPinia()
  const wrapper = mount(component, {
    global: { plugins: [ElementPlus, pinia, router] },
    attachTo: document.body
  })
  await flushPromises()
  return wrapper
}

function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

function emitTableEvent(wrapper: VueWrapper, event: string, payload: unknown) {
  wrapper.findComponent({ name: 'ElTable' }).vm.$emit(event, payload)
}

beforeEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
  const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.success>
  vi.spyOn(ElMessage, 'success').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(perfApi, 'listOrg').mockResolvedValue([
    { orgId: 1, orgName: '总部' },
    { orgId: 2, orgName: '项目部' }
  ])
  vi.spyOn(perfApi, 'listValidOrg').mockResolvedValue([
    { orgId: 1, orgName: '综合部' },
    { orgId: 2, orgName: '财务部' }
  ])
  vi.spyOn(perfApi, 'pageEmployeeAssessmentResult').mockResolvedValue(page([]))
  vi.spyOn(perfApi, 'getJson').mockResolvedValue(mixedFixture as PerformanceFormJson)
  vi.spyOn(perfApi, 'getNonOwnedProjectTeamEvaluationData').mockResolvedValue(null)
  vi.spyOn(perfApi, 'getOwnedProjectTeamEvaluationData').mockResolvedValue(null)
  vi.spyOn(perfApi, 'getSummaryByOrg').mockResolvedValue([])
  vi.spyOn(perfApi, 'exportSummaryByOrg').mockResolvedValue({
    blob: new Blob(),
    filename: '汇总.xls'
  })
  vi.spyOn(perfApi, 'getExaminer').mockResolvedValue(page([], 0, 10))
  vi.spyOn(perfApi, 'getSubordinatePerformanceAssessmentList').mockResolvedValue([])
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('EmployeeAssessmentResultView（含双路由转发）', () => {
  it('初始加载默认参数：月度+分数制+当年当月，pageSize=20（旧 :164-180/:247-255）', async () => {
    const wrapper = await mountView(EmployeeAssessmentResultView)
    expect(perfApi.pageEmployeeAssessmentResult).toHaveBeenCalledTimes(1)
    const now = new Date()
    expect(perfApi.pageEmployeeAssessmentResult).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 20,
        performanceCycle: 0,
        evaluationType: 0,
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        quarter: null,
        sortBy: null
      })
    )
    wrapper.unmount()
  })

  it('姓名定位模式：仅传 {pageNo,pageSize,staffName}，且回填后不二次查询（旧 :294-300/:332-339）', async () => {
    const wrapper = await mountView(EmployeeAssessmentResultView)
    vi.mocked(perfApi.pageEmployeeAssessmentResult).mockClear()
    vi.mocked(perfApi.pageEmployeeAssessmentResult).mockResolvedValue(
      page([
        {
          staffId: 5,
          staffName: '张三',
          performanceCycle: 1,
          evaluationType: 1,
          year: 2025,
          quarter: 3
        }
      ])
    )
    await wrapper.find('input[placeholder="员工姓名"]').setValue('张三')
    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    expect(perfApi.pageEmployeeAssessmentResult).toHaveBeenCalledTimes(1)
    expect(perfApi.pageEmployeeAssessmentResult).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 20,
      staffName: '张三'
    })
    // 回填为首条员工实际周期（季度 → 季度结果分类下拉出现、月份控件消失），无二次查询
    expect(wrapper.html()).toContain('季度结果分类')
    expect(wrapper.findAll('input[placeholder="选择考核月份"]').length).toBe(0)
    wrapper.unmount()
  })

  it('排序映射：sort-change → 服务端 sortBy/sortOrder 且回到第 1 页（旧 :386-405）', async () => {
    const wrapper = await mountView(EmployeeAssessmentResultView)
    emitTableEvent(wrapper, 'sort-change', { prop: 'kpiScore', order: 'descending' })
    await flushPromises()
    expect(perfApi.pageEmployeeAssessmentResult).toHaveBeenLastCalledWith(
      expect.objectContaining({ sortBy: 'kpiScore', sortOrder: 'desc', pageNo: 1 })
    )
    // 第三态取消
    emitTableEvent(wrapper, 'sort-change', { prop: 'kpiScore', order: null })
    await flushPromises()
    expect(perfApi.pageEmployeeAssessmentResult).toHaveBeenLastCalledWith(
      expect.objectContaining({ sortBy: null, sortOrder: null, pageNo: 1 })
    )
    // 点非排序列头清空服务端排序（旧 else 分支）
    emitTableEvent(wrapper, 'header-click', { sortable: false })
    await flushPromises()
    expect(perfApi.pageEmployeeAssessmentResult).toHaveBeenLastCalledWith(
      expect.objectContaining({ sortBy: null, sortOrder: null })
    )
    wrapper.unmount()
  })

  it('月度详情分流：getNonOwned 附 month(yyyy-MM)（旧 :509-525）', async () => {
    const wrapper = await mountView(EmployeeAssessmentResultView)
    vi.mocked(perfApi.pageEmployeeAssessmentResult).mockResolvedValue(
      page([{ staffId: 11, staffName: '甲', assessmentFinish: true, performanceCycle: 0 }])
    )
    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    await findButton(wrapper, '查看')!.trigger('click')
    await flushPromises()
    // LI-046：mixed 夹具含 radio 绑定 performance_evaluation_grade，int 2 → 字符串 '2' 回填
    vi.mocked(perfApi.getNonOwnedProjectTeamEvaluationData).mockResolvedValue(
      JSON.stringify({ performance_evaluation_grade: 2 })
    )
    // 显式驱动弹窗加载流程（与 @opened 同一路径），jsdom 下动画事件时序不确定
    const dialog = wrapper.findComponent(AssessmentDetailDialog)
    await (dialog.vm as { handleOpened(): Promise<void> }).handleOpened()
    await flushPromises()
    expect(perfApi.getJson).toHaveBeenCalledWith({ staffId: 11, entId: 1 })
    expect(perfApi.getNonOwnedProjectTeamEvaluationData).toHaveBeenCalledWith({
      staffId: 11,
      month: getCurrentMonthValue()
    })
    expect(perfApi.getOwnedProjectTeamEvaluationData).not.toHaveBeenCalled()
    const renderer = wrapper.findComponent(VFormJsonRenderer)
    expect(renderer.exists()).toBe(true)
    const vm = renderer.vm as Partial<RendererVmLike> as RendererVmLike
    expect(vm.formDataModel['performance_evaluation_grade']).toBe('2')
    // 全字段只读（旧 :545-546）
    expect(vm.getWidgetRef('performance_evaluation_grade')?.disabled).toBe(true)
    wrapper.unmount()
  })

  it('季度详情分流：getOwned 附 year+quarter（旧 :514-517，季度模式下 selectedMonth 为空）', async () => {
    const wrapper = await mountView(EmployeeAssessmentResultView)
    // 先切季度让筛选栏 year/quarter 有值（联动补丁，旧 :408-415）
    const cycleSelect = wrapper.findAllComponents({ name: 'ElSelect' })[0]
    cycleSelect.vm.$emit('update:modelValue', 1)
    cycleSelect.vm.$emit('change', 1)
    await flushPromises()
    vi.mocked(perfApi.pageEmployeeAssessmentResult).mockClear()
    vi.mocked(perfApi.pageEmployeeAssessmentResult).mockResolvedValue(
      page([{ staffId: 12, staffName: '乙', assessmentFinish: true, performanceCycle: 1 }])
    )
    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    await findButton(wrapper, '查看')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent(AssessmentDetailDialog)
    await (dialog.vm as { handleOpened(): Promise<void> }).handleOpened()
    await flushPromises()
    const now = new Date()
    expect(perfApi.getOwnedProjectTeamEvaluationData).toHaveBeenCalledWith({
      staffId: 12,
      year: now.getFullYear(),
      quarter: getCurrentQuarter(now)
    })
    expect(perfApi.getNonOwnedProjectTeamEvaluationData).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('详情周期兼容 Jackson2Object 空串与字符串（"" / "0" 走月度附 month，"1" 走季度附 year+quarter）', async () => {
    // 1. performanceCycle: '' -> 月度 getNonOwned 附 month
    vi.mocked(perfApi.pageEmployeeAssessmentResult).mockResolvedValue(
      page([{ staffId: 14, staffName: '丁', assessmentFinish: true, performanceCycle: '' }])
    )
    let wrapper = await mountView(EmployeeAssessmentResultView)
    await findButton(wrapper, '查看')!.trigger('click')
    await flushPromises()
    let dialog = wrapper.findComponent(AssessmentDetailDialog)
    await (dialog.vm as { handleOpened(): Promise<void> }).handleOpened()
    await flushPromises()
    expect(perfApi.getNonOwnedProjectTeamEvaluationData).toHaveBeenCalledWith({
      staffId: 14,
      month: getCurrentMonthValue()
    })
    expect(perfApi.getOwnedProjectTeamEvaluationData).not.toHaveBeenCalled()
    wrapper.unmount()

    // 2. performanceCycle: '0' -> 月度 getNonOwned 附 month
    vi.mocked(perfApi.getNonOwnedProjectTeamEvaluationData).mockClear()
    vi.mocked(perfApi.getOwnedProjectTeamEvaluationData).mockClear()
    vi.mocked(perfApi.pageEmployeeAssessmentResult).mockResolvedValue(
      page([{ staffId: 15, staffName: '戊', assessmentFinish: true, performanceCycle: '0' }])
    )
    wrapper = await mountView(EmployeeAssessmentResultView)
    await findButton(wrapper, '查看')!.trigger('click')
    await flushPromises()
    dialog = wrapper.findComponent(AssessmentDetailDialog)
    await (dialog.vm as { handleOpened(): Promise<void> }).handleOpened()
    await flushPromises()
    expect(perfApi.getNonOwnedProjectTeamEvaluationData).toHaveBeenCalledWith({
      staffId: 15,
      month: getCurrentMonthValue()
    })
    expect(perfApi.getOwnedProjectTeamEvaluationData).not.toHaveBeenCalled()
    wrapper.unmount()

    // 3. performanceCycle: '1' -> 季度 getOwned 附 year+quarter
    vi.mocked(perfApi.getNonOwnedProjectTeamEvaluationData).mockClear()
    vi.mocked(perfApi.getOwnedProjectTeamEvaluationData).mockClear()
    wrapper = await mountView(EmployeeAssessmentResultView)
    const cycleSelect = wrapper.findAllComponents({ name: 'ElSelect' })[0]
    cycleSelect.vm.$emit('update:modelValue', 1)
    cycleSelect.vm.$emit('change', 1)
    await flushPromises()
    vi.mocked(perfApi.pageEmployeeAssessmentResult).mockResolvedValue(
      page([{ staffId: 16, staffName: '己', assessmentFinish: true, performanceCycle: '1' }])
    )
    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    await findButton(wrapper, '查看')!.trigger('click')
    await flushPromises()
    dialog = wrapper.findComponent(AssessmentDetailDialog)
    await (dialog.vm as { handleOpened(): Promise<void> }).handleOpened()
    await flushPromises()
    const now = new Date()
    expect(perfApi.getOwnedProjectTeamEvaluationData).toHaveBeenCalledWith({
      staffId: 16,
      year: now.getFullYear(),
      quarter: getCurrentQuarter(now)
    })
    expect(perfApi.getNonOwnedProjectTeamEvaluationData).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('无详情权限行「查看」禁用（canViewResultDetail，旧 :451-453）', async () => {
    const wrapper = await mountView(EmployeeAssessmentResultView)
    vi.mocked(perfApi.pageEmployeeAssessmentResult).mockResolvedValue(
      page([{ staffId: 13, staffName: '丙' }])
    )
    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    const viewBtn = findButton(wrapper, '查看')!
    expect(viewBtn.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('ResultManagement 路由与 EmployeeAssessmentResult 复用同一实现（旧 index.js:175-182/247-254）', async () => {
    const wrapper = await mountView(ResultManagementView, '/performance/ResultManagement')
    expect(perfApi.pageEmployeeAssessmentResult).toHaveBeenCalled()
    expect(findButton(wrapper, '查询')).toBeTruthy()
    wrapper.unmount()
  })

  it('MonthlyEvaluation / QuarterlyEvaluation 重定向至员工考核结果（旧 index.js:199-214）', async () => {
    await mountView(ResultManagementView)
    await router.push('/performance/MonthlyEvaluation')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('EmployeeAssessmentResult')
    await router.push('/performance/QuarterlyEvaluation')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('EmployeeAssessmentResult')
  })
})

describe('ResultSummaryView', () => {
  it('装载后自动选第一个有效部门并查询（不传 monthYear，旧 :228-238/:167-173）', async () => {
    const wrapper = await mountView(ResultSummaryView, '/performance/resultSummary')
    expect(perfApi.listValidOrg).toHaveBeenCalled()
    expect(perfApi.getSummaryByOrg).toHaveBeenCalledWith({ orgId: 1 })
    expect(wrapper.text()).toContain('综合部')
    expect(wrapper.text()).toContain('绩效考核成绩汇总表')
    expect(wrapper.text()).not.toContain('请选择部门')
    wrapper.unmount()
  })

  it('返回等级制数据时列切换为等级制，空数据回落分数制（旧 :176-186）', async () => {
    vi.mocked(perfApi.getSummaryByOrg).mockResolvedValue([
      {
        index: 1,
        staffName: '甲',
        evaluationType: 1,
        gradeName: 'B',
        performanceCoefficient: '0.9'
      }
    ])
    const wrapper = await mountView(ResultSummaryView, '/performance/resultSummary')
    await flushPromises()
    expect(wrapper.text()).toContain('等级')
    expect(wrapper.text()).not.toContain('KPI指标')
    wrapper.unmount()

    vi.mocked(perfApi.getSummaryByOrg).mockResolvedValue([])
    const wrapper2 = await mountView(ResultSummaryView, '/performance/resultSummary')
    await flushPromises()
    expect(wrapper2.text()).toContain('KPI指标')
    wrapper2.unmount()
  })

  it('本地排序：totalScore 升序后首行为最低分（LI-119：ag-grid 本地排序等价）', async () => {
    vi.mocked(perfApi.getSummaryByOrg).mockResolvedValue([
      { index: 1, staffName: '甲', totalScore: 88 },
      { index: 2, staffName: '乙', totalScore: 72 },
      { index: 3, staffName: '丙', totalScore: 95 }
    ])
    const wrapper = await mountView(ResultSummaryView, '/performance/resultSummary')
    await flushPromises()
    const table = wrapper.findComponent({ name: 'ElTable' })
    const sortFn = Reflect.get(table.vm, 'sort') as (prop: string, order: string) => void
    sortFn.call(table.vm, 'totalScore', 'ascending')
    await flushPromises()
    const firstRow = wrapper.find('.el-table__body tbody tr')
    expect(firstRow.text()).toContain('乙')
    wrapper.unmount()
  })

  it('选择月度重查携带 monthYear；导出走 Blob 鉴权而非 window.open（LI-119，旧 :189-203）', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = await mountView(ResultSummaryView, '/performance/resultSummary')
    const datePicker = wrapper.findComponent({ name: 'ElDatePicker' })
    datePicker.vm.$emit('change', '2026-05')
    await flushPromises()
    expect(perfApi.getSummaryByOrg).toHaveBeenLastCalledWith({ orgId: 1, monthYear: '2026-05' })
    await findButton(wrapper, '导出数据')!.trigger('click')
    await flushPromises()
    expect(perfApi.exportSummaryByOrg).toHaveBeenCalledWith({ orgId: 1, monthYear: '2026-05' })
    expect(openSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('薪酬列显隐：roleId=2（HR）可见薪酬列，roleId=3 不可见（LI-014 前端显隐保持）', async () => {
    vi.mocked(perfApi.getSummaryByOrg).mockResolvedValue([{ index: 1, staffName: '甲' }])
    let wrapper = await mountView(ResultSummaryView, '/performance/resultSummary')
    useAuthStore(pinia).userInfo = {
      userId: 'u1',
      userName: '测试HR',
      roleId: '2'
    } as Partial<UserInfo> as UserInfo
    await flushPromises()
    expect(wrapper.text()).toContain('实发绩效工资（元）')
    wrapper.unmount()

    wrapper = await mountView(ResultSummaryView, '/performance/resultSummary')
    useAuthStore(pinia).userInfo = {
      userId: 'u2',
      userName: '普通用户',
      roleId: '3'
    } as Partial<UserInfo> as UserInfo
    await flushPromises()
    expect(wrapper.text()).not.toContain('实发绩效工资（元）')
    wrapper.unmount()
  })
})

describe('ProgressManagementView', () => {
  it('初始查询默认参数（旧 Index.vue orgParamData :69-74）', async () => {
    const wrapper = await mountView(ProgressManagementView, '/performance/progressManagement')
    expect(perfApi.getExaminer).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 10,
      orgId: '',
      state: ''
    })
    expect(wrapper.text()).toContain('需考核人数')
    expect(wrapper.find('.el-pagination').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('共 0 条')
    wrapper.unmount()
  })

  it('状态/部门变更即查（旧 :180-187）；重置恢复默认并重查（旧 :189-192）', async () => {
    const wrapper = await mountView(ProgressManagementView, '/performance/progressManagement')
    vi.mocked(perfApi.getExaminer).mockClear()
    const stateSelect = wrapper.findAllComponents({ name: 'ElSelect' })[1]
    stateSelect.vm.$emit('update:modelValue', 1)
    stateSelect.vm.$emit('change', 1)
    await flushPromises()
    expect(perfApi.getExaminer).toHaveBeenCalledWith(expect.objectContaining({ state: 1 }))

    await findButton(wrapper, '重置')!.trigger('click')
    await flushPromises()
    expect(perfApi.getExaminer).toHaveBeenLastCalledWith({
      pageNo: 1,
      pageSize: 10,
      orgId: '',
      state: ''
    })
    wrapper.unmount()
  })

  it('查看按 enableNumber 禁用；跳转 query 传整行 JSON（旧 :36/:159-161）；催办永久禁用', async () => {
    vi.mocked(perfApi.getExaminer).mockResolvedValue(
      page(
        [
          {
            examinerId: 7,
            examinerName: '王五',
            performanceEnableCount: 3,
            enableNumber: 3,
            state: 1
          },
          {
            examinerId: 8,
            examinerName: '赵六',
            performanceEnableCount: 0,
            enableNumber: 0,
            state: 0
          }
        ],
        2,
        10
      )
    )
    const wrapper = await mountView(ProgressManagementView, '/performance/progressManagement')
    await flushPromises()
    const buttons = wrapper.findAll('button').filter((item) => item.text().trim() === '查看')
    expect(buttons[0].attributes('disabled')).toBeUndefined()
    expect(buttons[1].attributes('disabled')).toBeDefined()
    await buttons[0].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/performance/progressDetail')
    expect(router.currentRoute.value.query.param).toBe(
      JSON.stringify({
        examinerId: 7,
        examinerName: '王五',
        performanceEnableCount: 3,
        enableNumber: 3,
        state: 1
      })
    )
    const urgeBtn = wrapper.findAll('button').find((item) => item.text().trim() === '催办')!
    expect(urgeBtn.attributes('disabled')).toBeDefined()
    expect(urgeBtn.attributes('title')).toBe('催办功能暂未开发完成噢! 请耐心等待')
    expect(buttons[0].classes()).toContain('is-link')
    expect(urgeBtn.classes()).toContain('is-link')
    expect(wrapper.find('.el-pagination').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('上页')
    expect(wrapper.text()).not.toContain('下页')
    wrapper.unmount()
  })

  it('「查看」按钮禁用态全分支：undefined / "" / null 不禁用，0 / "0" 禁用', async () => {
    vi.mocked(perfApi.getExaminer).mockResolvedValue(
      page(
        [
          { examinerId: 11, examinerName: '未传键', performanceEnableCount: 2, state: 1 },
          {
            examinerId: 12,
            examinerName: '空串',
            performanceEnableCount: 2,
            enableNumber: '',
            state: 1
          },
          {
            examinerId: 13,
            examinerName: '空值',
            performanceEnableCount: 2,
            enableNumber: null,
            state: 1
          },
          {
            examinerId: 14,
            examinerName: '数字零',
            performanceEnableCount: 0,
            enableNumber: 0,
            state: 0
          },
          {
            examinerId: 15,
            examinerName: '字符串零',
            performanceEnableCount: 0,
            enableNumber: '0',
            state: 0
          }
        ],
        5,
        10
      )
    )
    const wrapper = await mountView(ProgressManagementView, '/performance/progressManagement')
    await flushPromises()
    const buttons = wrapper.findAll('button').filter((item) => item.text().trim() === '查看')
    expect(buttons).toHaveLength(5)
    expect(buttons[0].attributes('disabled')).toBeUndefined()
    expect(buttons[1].attributes('disabled')).toBeUndefined()
    expect(buttons[2].attributes('disabled')).toBeUndefined()
    expect(buttons[3].attributes('disabled')).toBeDefined()
    expect(buttons[4].attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

describe('ProgressDetailView', () => {
  const paramRow = {
    examinerId: 9,
    examinerName: '王五',
    performanceEnableCount: 3,
    enableNumber: 3,
    state: 1
  }

  it('解析 query.param 显示摘要并按契约仅传 {evaluatorStaffId}（旧 :116-136，不传 performanceCycle）', async () => {
    vi.mocked(perfApi.getSubordinatePerformanceAssessmentList).mockResolvedValue([
      {
        staffName: '丙',
        disableAssessment: 0,
        formId: 'f1',
        employeeFormState: 1,
        employeeFormFillInTime: '2026-01-02',
        leaderFormFillInTime: '',
        performanceCycle: 0,
        evaluationType: 1,
        gradeName: 'B'
      },
      {
        staffName: '甲',
        disableAssessment: 1,
        formId: 'f1',
        employeeFormState: 1,
        employeeFormFillInTime: '2026-01-03',
        leaderFormFillInTime: '',
        performanceCycle: 0
      }
    ])
    const wrapper = await mountView(
      ProgressDetailView,
      '/performance/progressDetail?param=' + encodeURIComponent(JSON.stringify(paramRow))
    )
    expect(wrapper.text()).toContain('考核负责人: 王五')
    expect(wrapper.text()).toContain('需考核人数: 3')
    expect(wrapper.text()).toContain('状态: 已完成')
    expect(perfApi.getSubordinatePerformanceAssessmentList).toHaveBeenCalledTimes(1)
    expect(perfApi.getSubordinatePerformanceAssessmentList).toHaveBeenCalledWith({
      evaluatorStaffId: 9
    })
    // 停用行被前端过滤（旧 :137）
    expect(wrapper.text()).toContain('丙')
    expect(wrapper.text()).toContain('已于2026-01-02填写')
    expect(wrapper.text()).not.toContain('甲')
    // 评分/等级列走 getScoreDisplay（等级制显示等级名）
    expect(wrapper.text()).toContain('B')
    wrapper.unmount()
  })

  it('缺参/坏参安全解析：不调接口，摘要保持空白（旧抛错中断渲染的等价保护）', async () => {
    const wrapper = await mountView(ProgressDetailView, '/performance/progressDetail')
    expect(perfApi.getSubordinatePerformanceAssessmentList).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('状态: 未完成')
    wrapper.unmount()

    const wrapper2 = await mountView(
      ProgressDetailView,
      '/performance/progressDetail?param=not-json{'
    )
    expect(perfApi.getSubordinatePerformanceAssessmentList).not.toHaveBeenCalled()
    wrapper2.unmount()
  })

  it('同路径 route.query.param 切换（另一考核人 / 空参）与过期响应丢弃', async () => {
    let resolveFirst: (list: perfApi.SubordinateAssessmentItem[]) => void = () => {}
    vi.spyOn(perfApi, 'getSubordinatePerformanceAssessmentList').mockImplementation(
      ({ evaluatorStaffId }) => {
        if (Number(evaluatorStaffId) === 9) {
          return new Promise((resolve) => {
            resolveFirst = resolve
          })
        }
        return Promise.resolve([
          {
            staffName: '丁',
            disableAssessment: 0,
            formId: 'f2',
            employeeFormState: 0,
            employeeFormFillInTime: '',
            leaderFormFillInTime: '',
            performanceCycle: 1
          }
        ])
      }
    )

    const wrapper = await mountView(
      ProgressDetailView,
      '/performance/progressDetail?param=' + encodeURIComponent(JSON.stringify(paramRow))
    )
    const nextParam = {
      examinerId: 10,
      examinerName: '赵六',
      performanceEnableCount: 1,
      state: 0
    }
    await router.push(
      '/performance/progressDetail?param=' + encodeURIComponent(JSON.stringify(nextParam))
    )
    await flushPromises()

    expect(wrapper.text()).toContain('考核负责人: 赵六')
    expect(wrapper.text()).toContain('需考核人数: 1')
    expect(wrapper.text()).toContain('状态: 未完成')
    expect(wrapper.text()).toContain('丁')

    resolveFirst([
      {
        staffName: '过期员工丙',
        disableAssessment: 0,
        formId: 'f1',
        employeeFormState: 1,
        employeeFormFillInTime: '2026-01-02',
        leaderFormFillInTime: '',
        performanceCycle: 0
      }
    ])
    await flushPromises()
    expect(wrapper.text()).not.toContain('过期员工丙')
    expect(wrapper.text()).toContain('丁')

    await router.push('/performance/progressDetail')
    await flushPromises()
    expect(wrapper.text()).toContain('考核负责人:')
    expect(wrapper.text()).toContain('状态: 未完成')
    expect(wrapper.text()).not.toContain('赵六')
    expect(wrapper.text()).not.toContain('丁')
    expect(perfApi.getSubordinatePerformanceAssessmentList).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})
