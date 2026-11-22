/**
 * 我的绩效考核表——formChange 联动 composable 单测（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:576-729`、
 * `:1113-1192`。渲染层以假对象（fake renderer）承接，无真实后端（D19）。
 * 验证：分数联动回写、非法值清空、formLock 防递归与校验失败挂起、
 * 工作计划行序/前置行校验清空（'' 与 undefined 两种清空形态）。
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { ElMessage } from 'element-plus'
import { flushPromises, mount } from '@vue/test-utils'
import { h, ref } from 'vue'
import type { EvaluationFormDataMap, EvaluationFormFieldValue } from '@/api/performance-v1'
import type { VFormDataModel } from '@/flow/dynamic-form'
import { useMyReportFormChange } from '@/modules/performance-v1/composables/my-report/useMyReportFormChange'
import type { MyReportRendererApi } from '@/modules/performance-v1/composables/my-report/useMyReportBootstrap'

/** 假渲染层：model 为"渲染层已存在键"集合，setFieldValue 保持 hasOwnProperty 守卫语义 */
function createFakeRenderer(model: EvaluationFormDataMap): MyReportRendererApi {
  return {
    setFormJson: vi.fn(),
    setFormData: vi.fn((data: EvaluationFormDataMap | null | undefined) => {
      if (!data) return
      Object.keys(model).forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          model[key] = data[key]
        }
      })
    }),
    getFormData: vi.fn(() => Promise.resolve(model as VFormDataModel)),
    getFieldWidgets: vi.fn(() => []),
    disableWidgets: vi.fn(),
    setFieldValue: vi.fn((name: string, value: unknown) => {
      if (Object.prototype.hasOwnProperty.call(model, name)) {
        model[name] = value as EvaluationFormFieldValue
      }
    }),
    resetForm: vi.fn()
  }
}

function buildDeps(
  renderer: MyReportRendererApi,
  contentFormData: EvaluationFormDataMap = {},
  workPlan = false
) {
  const formLock = ref(false)
  const isWorkPlan = ref(workPlan)
  const contentFormDataRef = ref(contentFormData)
  const employeeList = ref<EvaluationFormDataMap>({})
  const leaderList = ref<EvaluationFormDataMap>({})
  const { handleFormChange } = useMyReportFormChange({
    formLock,
    isWorkPlan,
    contentFormData: contentFormDataRef,
    employeeList,
    leaderList,
    getRenderer: () => renderer
  })
  return { handleFormChange, formLock, employeeList, leaderList }
}

describe('useMyReportFormChange——指标评分表分数联动', () => {
  let warningSpy: MockInstance<typeof ElMessage.warning>

  beforeEach(() => {
    vi.useFakeTimers()
    const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.warning>
    warningSpy = vi.spyOn(ElMessage, 'warning').mockReturnValue(fakeMsgHandle)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('合法分数：小计+合计回写渲染层与 employeeList，formLock 计算期间锁定后解锁', async () => {
    const model: EvaluationFormDataMap = {
      employee_kpi_score_1: 15,
      employee_kpi_score_2: 20,
      employee_kpi_score_total: null,
      employee_all_score_total: null
    }
    const renderer = createFakeRenderer(model)
    const { handleFormChange, formLock, employeeList } = buildDeps(renderer)

    handleFormChange('employee_kpi_score_1', 15)
    // formLock 防递归：计算期间锁定（旧 :704）
    expect(formLock.value).toBe(true)
    await flushPromises()

    expect(renderer.setFormData).toHaveBeenCalledWith({
      employee_kpi_score_total: 35,
      employee_all_score_total: 35
    })
    expect(employeeList.value.employee_kpi_score_1).toBe(15)
    expect(employeeList.value.employee_kpi_score_total).toBe(35)
    expect(employeeList.value.employee_all_score_total).toBe(35)
    // 计算完成解锁（旧 :707）
    expect(formLock.value).toBe(false)
  })

  it('领导侧小计排除 explanation 键，合计写 leader_all_score_total', async () => {
    const model: EvaluationFormDataMap = {
      leader_kpi_score_1: 8,
      leader_kpi_score_1_explanation: '说明',
      leader_kpi_score_total: null,
      leader_all_score_total: null
    }
    const renderer = createFakeRenderer(model)
    const { handleFormChange, leaderList } = buildDeps(renderer)

    handleFormChange('leader_kpi_score_1', 8)
    await flushPromises()

    expect(leaderList.value.leader_kpi_score_total).toBe(8)
    expect(leaderList.value.leader_all_score_total).toBe(8)
  })

  it('非法分数（>100）：toast 警告并清空回写，不触发计算', async () => {
    const model: EvaluationFormDataMap = { leader_kpi_score_1: 200, leader_kpi_score_total: 0 }
    const renderer = createFakeRenderer(model)
    const { handleFormChange, formLock, employeeList } = buildDeps(renderer)

    handleFormChange('leader_kpi_score_1', 200)
    await flushPromises()

    expect(warningSpy).toHaveBeenCalledWith({
      message: '考核分数应为有效数字，请检查!',
      duration: 1500
    })
    expect(employeeList.value.leader_kpi_score_1).toBe('')
    expect(renderer.setFormData).toHaveBeenCalledWith({ leader_kpi_score_1: '' })
    expect(formLock.value).toBe(false)
  })

  it('formLock 锁定期间忽略 formChange（旧 :577-579）', () => {
    const renderer = createFakeRenderer({})
    const { handleFormChange, formLock } = buildDeps(renderer)
    formLock.value = true

    handleFormChange('employee_kpi_score_1', 10)

    expect(renderer.getFormData).not.toHaveBeenCalled()
    expect(renderer.setFormData).not.toHaveBeenCalled()
    expect(formLock.value).toBe(true)
  })

  it('渲染层校验失败（getFormData 拒绝）时挂起不回写、formLock 保持锁定（与旧一致）', async () => {
    const renderer = createFakeRenderer({})
    renderer.getFormData = vi.fn(() => Promise.reject(new Error('表单校验未通过')))
    const { handleFormChange, formLock } = buildDeps(renderer)

    handleFormChange('employee_kpi_score_1', 10)
    expect(formLock.value).toBe(true)
    await flushPromises()

    expect(renderer.setFormData).not.toHaveBeenCalled()
    expect(formLock.value).toBe(true)
  })

  it('非 score_数字 结尾字段不触发分数计算', () => {
    const renderer = createFakeRenderer({ leader_all_score_total: 0 })
    const { handleFormChange } = buildDeps(renderer)

    handleFormChange('leader_all_score_total', 10)

    expect(renderer.setFormData).not.toHaveBeenCalled()
  })
})

describe('useMyReportFormChange——工作计划表行序/前置行校验', () => {
  let warningSpy: MockInstance<typeof ElMessage.warning>

  beforeEach(() => {
    vi.useFakeTimers()
    const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.warning>
    warningSpy = vi.spyOn(ElMessage, 'warning').mockReturnValue(fakeMsgHandle)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("本季完成情况超出已填行数：警告并清空（setTimeout(0) 后 setFieldValue('')），不写 employeeList", async () => {
    const model: EvaluationFormDataMap = {
      main_tasks_qtr_1: '任务',
      completion_status_qtr_3: 1
    }
    const renderer = createFakeRenderer(model)
    const { handleFormChange, employeeList } = buildDeps(
      renderer,
      { main_tasks_qtr_1: '任务' },
      true
    )

    handleFormChange('completion_status_qtr_3', 1)
    expect(warningSpy).toHaveBeenCalledWith({
      message: '请汇报计划内的工作，如有其他事项，请填写在"临时增项工作中"',
      duration: 1500
    })
    // 该分支不写 employeeList（旧 :608-609 return）
    expect(employeeList.value.completion_status_qtr_3).toBeUndefined()

    await flushPromises()
    vi.runAllTimers()
    expect(renderer.setFieldValue).toHaveBeenCalledWith('completion_status_qtr_3', '')
  })

  it('本季任务行序上限内：正常记录 employeeList 不清空', () => {
    const renderer = createFakeRenderer({ main_tasks_qtr_1: '任务', completion_status_qtr_1: 1 })
    const { handleFormChange, employeeList } = buildDeps(
      renderer,
      { main_tasks_qtr_1: '任务' },
      true
    )

    handleFormChange('completion_status_qtr_1', 1)

    expect(warningSpy).not.toHaveBeenCalled()
    expect(employeeList.value.completion_status_qtr_1).toBe(1)
    expect(renderer.setFieldValue).not.toHaveBeenCalled()
  })

  it('前置行未填（本季日期改 planned_completion_date_qtr_2）：警告并置 undefined 清空', async () => {
    const model: EvaluationFormDataMap = { planned_completion_date_qtr_2: '2026-09-30' }
    const renderer = createFakeRenderer(model)
    const { handleFormChange, employeeList } = buildDeps(renderer, {}, true)

    handleFormChange('planned_completion_date_qtr_2', '2026-09-30')
    // 分派分支先同步记录 employeeList（旧 :619）
    expect(employeeList.value.planned_completion_date_qtr_2).toBe('2026-09-30')
    // 校验在 getFormData().then 内异步触发（与旧一致）
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith({
      message: '请检查是否填报了"主要工作内容"',
      duration: 1500
    })
    vi.runAllTimers()
    expect(renderer.setFieldValue).toHaveBeenCalledWith('planned_completion_date_qtr_2', undefined)
  })

  it('顺序校验：首行（序号 1）免校验直接记录', () => {
    const renderer = createFakeRenderer({ main_tasks_next_qtr_1: '下季计划' })
    const { handleFormChange, employeeList } = buildDeps(renderer, {}, true)

    handleFormChange('main_tasks_next_qtr_1', '下季计划')

    expect(renderer.getFormData).not.toHaveBeenCalled()
    expect(employeeList.value.main_tasks_next_qtr_1).toBe('下季计划')
  })

  it('顺序校验：前一行已填则放行', () => {
    const renderer = createFakeRenderer({ main_tasks_next_qtr_1: '行1' })
    const deps = buildDeps(renderer, {}, true)

    deps.handleFormChange('main_tasks_next_qtr_2', '行2')
    expect(warningSpy).not.toHaveBeenCalled()
    expect(deps.employeeList.value.main_tasks_next_qtr_2).toBe('行2')
    expect(renderer.setFieldValue).not.toHaveBeenCalled()
  })

  it('顺序校验：前一行未填则警告并置 undefined 清空', async () => {
    const renderer = createFakeRenderer({ main_tasks_next_qtr_1: '行1' })
    const { handleFormChange } = buildDeps(renderer, {}, true)

    // 直接填行3，行2 在渲染层与 employeeList 均未填 → 拦截
    handleFormChange('main_tasks_next_qtr_3', '行3')
    // 校验在 getFormData().then 内异步触发（与旧一致）
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith({ message: '请按次序填报工作内容', duration: 1500 })
    vi.runAllTimers()
    expect(renderer.setFieldValue).toHaveBeenCalledWith('main_tasks_next_qtr_3', undefined)
  })

  it('工作计划表内未命中 12 组前缀的键整体忽略（旧 prefixes 循环无匹配即跳过）', () => {
    const renderer = createFakeRenderer({})
    const { handleFormChange, employeeList } = buildDeps(renderer, {}, true)

    handleFormChange('employee_remark', 'x')

    expect(warningSpy).not.toHaveBeenCalled()
    expect(employeeList.value.employee_remark).toBeUndefined()
    expect(renderer.setFieldValue).not.toHaveBeenCalled()
  })

  it('组件卸载后 clearFormField 异步回调与 setTimeout(0) 均不再回写或翻转 formLock', async () => {
    const model: EvaluationFormDataMap = { main_tasks_qtr_1: '任务', completion_status_qtr_3: 1 }
    const renderer = createFakeRenderer(model)
    const formLock = ref(false)
    let triggerChange: ((fieldName: string, newValue: unknown) => void) | null = null

    const wrapper = mount({
      setup() {
        const { handleFormChange } = useMyReportFormChange({
          formLock,
          isWorkPlan: ref(true),
          contentFormData: ref({ main_tasks_qtr_1: '任务' }),
          employeeList: ref<EvaluationFormDataMap>({}),
          leaderList: ref<EvaluationFormDataMap>({}),
          getRenderer: () => renderer
        })
        triggerChange = handleFormChange
        return () => h('div')
      }
    })

    triggerChange!('completion_status_qtr_3', 1)
    await flushPromises()
    // 此时 setTimeout(0) 已挂起、尚未触发；卸载组件应清理定时器且跳过回写
    wrapper.unmount()
    vi.runAllTimers()
    expect(renderer.setFieldValue).not.toHaveBeenCalled()
    expect(formLock.value).toBe(true)
  })
})
